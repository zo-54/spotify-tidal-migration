import axios, { AxiosInstance } from 'axios'

import { IAppTokenResponse, TokenManager, TokenType } from '../'
import { APP_NAME } from './'
import { getBasicAuthInstance } from './basic-auth'

export async function getAppAuthInstance(): Promise<AxiosInstance> {
	const token = await getAppBearer()

	return axios.create({ headers: { Authorization: `Bearer ${token}` } })
}

export async function getAppBearer(): Promise<string> {
	const token = await TokenManager.for(APP_NAME).get(TokenType.bearer)

	if (token !== null) return token

	return generateNewAppBearer()
}

async function generateNewAppBearer(): Promise<string> {
	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const response = await post<IAppTokenResponse>('/oauth2/token', { grant_type: 'client_credentials' })

	const { access_token: token, expires_in: validForSecs } = response.data

	const expiry = new Date(startTime + validForSecs * 1000)

	await TokenManager.for(APP_NAME).add(TokenType.bearer, token, expiry)

	return token
}
