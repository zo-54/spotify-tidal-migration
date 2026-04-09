import axios, { AxiosInstance, isAxiosError } from 'axios'
import express from 'express'
import { createHash } from 'node:crypto'
import { Server } from 'node:http'
import open from 'open'

import Logger from '../../status/log'
import { base64URLEncode, generateRandomString } from '../../utils'
import { IUserTokenResponse, TokenManager, TokenType } from '../'
import { getBasicAuthInstance } from './basic-auth'
import { APP_NAME, CLIENT_ID } from './'

const AUTH_HANDLER_PORT = 3001
const AUTH_HANDLER_ENDPOINT = '/auth_handler'

const AUTH_URL = 'https://login.tidal.com/authorize'
const REDIRECT_URL = `http://127.0.0.1:${AUTH_HANDLER_PORT}${AUTH_HANDLER_ENDPOINT}`

export async function getUserAuthInstance(user: string, scopes: Set<string>): Promise<AxiosInstance> {
	const token = await getUserBearer(user, scopes)

	return axios.create({
		headers: { Authorization: `Bearer ${token}` },
		baseURL: 'https://openapi.tidal.com/v2/'
	})
}

export async function getUserBearer(user: string, scopes: Set<string>): Promise<string> {
	const tokenManager = TokenManager.for(APP_NAME, user, scopes)
	const tokens = await tokenManager.getAll()

	// User has current non-expired bearer
	const bearerToken = tokens.get(TokenType.bearer)

	if (bearerToken !== undefined) {
		return bearerToken
	}

	// User has refresh token
	const refreshToken = tokens.get(TokenType.refresh)

	if (refreshToken !== undefined) {
		return newUserBearerFromRefreshToken(tokenManager, refreshToken)
	}

	Logger.log(user)

	return newUserBearerFromLogin(tokenManager, Array.from(scopes).join(' '))
}

async function newUserBearerFromLogin(tokenManager: TokenManager, scope: string): Promise<string> {
	//Logger.log('Getting new user bearer from login flow')

	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const codeVerifier = generateRandomString(64)
	const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64')

	const code = await requestUserLogin(scope, codeChallenge)

	try {
		const response = await post<IUserTokenResponse>(
			'/oauth2/token',
			{
				grant_type: 'authorization_code',
				client_id: CLIENT_ID,
				code: code,
				redirect_uri: REDIRECT_URL,
				code_verifier: codeVerifier
			}
		)

		const {
			access_token: bearerToken,
			expires_in: validForSecs,
			refresh_token: refreshToken
		} = response.data

		const expiry = new Date(startTime + validForSecs * 1000)

		await tokenManager.add(TokenType.bearer, bearerToken, expiry)
		await tokenManager.add(TokenType.refresh, refreshToken)

		return bearerToken
	} catch (e) {
		if (isAxiosError(e)) {
			Logger.error(e.cause)
			Logger.error(e.code)
			Logger.error(e.message)
		} else {
			Logger.error(e as Error)
		}

		throw new Error('token exchange failed')
	}
}

async function requestUserLogin(scope: string, codeChallenge: string): Promise<string> {
	const state = generateRandomString()

	const responsePromise = openResponseListener(state)

	await openLinkInBrowser(scope, state, codeChallenge)

	const code = await responsePromise

	return code
}

function openResponseListener(initalState: string): Promise<string> {
	return new Promise((resolve) => {
		const app = express()

		let server: Server | null = null

		app.get(AUTH_HANDLER_ENDPOINT, (req, res) => {
			res.send('You can now close this page')

			server?.close()

			const { code, state } = req.query as { code: string, state: string }

			if (!code) throw new Error('did not receive code')

			if (initalState !== state) throw new Error('states did not match')

			resolve(code)
		})

		server = app.listen(AUTH_HANDLER_PORT, () => {
			Logger.log('listening for response', { outputToLogFile: false })
		})
	})
}

async function openLinkInBrowser(scope: string, state: string, codeChallenge: string): Promise<void> {
	const url = new URL(AUTH_URL)

	url.searchParams.append('response_type', 'code')
	url.searchParams.append('client_id', CLIENT_ID)
	url.searchParams.append('redirect_uri', REDIRECT_URL)
	url.searchParams.append('scope', scope)
	url.searchParams.append('code_challenge_method', 'S256')
	url.searchParams.append('code_challenge', base64URLEncode(codeChallenge))
	url.searchParams.append('state', state)

	Logger.log(`Opening browser to visit:\n\n\t\t${url.toString()}\n\n`, { outputToLogFile: false })

	await open(url.toString())
}

async function newUserBearerFromRefreshToken(tokenManager: TokenManager, refreshToken: string): Promise<string> {
	Logger.log('Gettting new user bearer token from refresh token', { outputToConsole: false })

	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const response = await post(
		'/oauth2/token',
		{
			grant_type: 'refresh_token',
			refresh_token: refreshToken
		}
	)

	const {
		access_token: bearerToken,
		expires_in: validForSecs
	} = (response.data as IUserTokenResponse)

	const expiry = new Date(startTime + validForSecs * 1000)

	await tokenManager.add(TokenType.bearer, bearerToken, expiry)

	return bearerToken
}
