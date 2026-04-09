import axios, { AxiosInstance } from 'axios'
import express from 'express'
import { Server } from 'node:http'
import open from 'open'

import { SERVICE, CLIENT_ID } from './'
import { getBasicAuthInstance } from './basic-auth'
import { IUserTokenResponse } from '../'
import { TokenManager } from '../token-manager'
import { TokenType } from '../token-manager/token'
import { generateRandomString } from '../../utils'


const AUTH_HANDLER_PORT = 3000
const AUTH_HANDLER_ENDPOINT = '/auth_handler'

const AUTH_URL = 'https://accounts.spotify.com/authorize'
const REDIRECT_URL = `http://127.0.0.1:${AUTH_HANDLER_PORT}${AUTH_HANDLER_ENDPOINT}`

export async function getUserAuthInstance(user: string, scopes: Set<string>): Promise<AxiosInstance> {
	const token = await getUserBearer(user, scopes)

	return axios.create({ headers: { Authorization: `Bearer ${token}` } })
}

export async function getUserBearer(user: string, scopes: Set<string>): Promise<string> {
	const tokenManager = TokenManager.for(SERVICE, user, scopes)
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

	return newUserBearerFromLogin(tokenManager, Array.from(scopes).join(' '))
}

async function newUserBearerFromLogin(tokenManager: TokenManager, scope: string): Promise<string> {
	//console.log('Getting new user bearer from login flow')

	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const code = await requestUserLogin(scope)

	const response = await post(
		'/token',
		{
			grant_type: 'authorization_code',
			code: code,
			redirect_uri: REDIRECT_URL
		}
	)

	const {
		access_token: bearerToken,
		expires_in: validForSecs,
		refresh_token: refreshToken
	} = (response.data as IUserTokenResponse)

	const expiry = new Date(startTime + validForSecs * 1000)

	await tokenManager.add(TokenType.bearer, bearerToken, expiry)
	await tokenManager.add(TokenType.refresh, refreshToken)

	return bearerToken
}

async function requestUserLogin(scope: string): Promise<string> {
	const randomString = generateRandomString()

	const responsePromise = openResponseListener(randomString)

	await openLinkInBrowser(scope, randomString)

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

			if (initalState !== state) throw new Error('states did not match')

			resolve(code)
		})

		server = app.listen(AUTH_HANDLER_PORT, () => {
			//console.log('listening for response')
		})
	})
}

async function openLinkInBrowser(scope: string, state: string): Promise<void> {
	const url = new URL(AUTH_URL)

	url.searchParams.append('response_type', 'code')
	url.searchParams.append('client_id', CLIENT_ID)
	url.searchParams.append('scope', scope)
	url.searchParams.append('redirect_uri', REDIRECT_URL)
	url.searchParams.append('state', state)
	url.searchParams.append('show_dialog', 'true')

	//console.log(`Opening browser to visit:\n\n\t\t${url.toString()}\n\n`)

	await open(url.toString())
}

async function newUserBearerFromRefreshToken(tokenManager: TokenManager, refreshToken: string): Promise<string> {
	//console.log('Gettting new user bearer token from refresh token')

	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const response = await post(
		'/token',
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
