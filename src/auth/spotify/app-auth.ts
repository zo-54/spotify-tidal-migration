import { SERVICE } from './'
import { getBasicAuthInstance } from './basic-auth'
import { IAppTokenResponse } from '../'
import { TokenManager } from '../token-manager'
import { TokenType } from '../token-manager/token'

export async function getAppBearer(): Promise<string> {
	const token = await TokenManager.for(SERVICE).get(TokenType.bearer)

	if (token !== null) return token

	return generateNewAppBearer()
}

async function generateNewAppBearer(): Promise<string> {
	const { post } = await getBasicAuthInstance()

	const startTime = Date.now()

	const response = await post<IAppTokenResponse>('/token', { grant_type: 'client_credentials' })

	const { access_token: token, expires_in: validForSecs } = response.data

	const expiry = new Date(startTime + validForSecs * 1000)

	await TokenManager.for(SERVICE).add(TokenType.bearer, token, expiry)

	return token
}
