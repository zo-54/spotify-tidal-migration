import axios, { AxiosInstance } from 'axios'
import { open } from 'node:fs/promises'

const CREDENTIALS_FILENAME = 'spotify-credentials.txt'
const ACCOUNTS_URL = 'https://accounts.spotify.com/api'

export async function getBasicAuthInstance(): Promise<AxiosInstance> {
	const token = await getBasicToken()

	return axios.create({
		baseURL: ACCOUNTS_URL,
		headers: {
			Authorization: `Basic ${token}`,
			'Content-Type': 'application/x-www-form-urlencoded'
		}
	})
}

async function getBasicToken(): Promise<string> {
	const f = await open(CREDENTIALS_FILENAME)

	const token = await f.readFile('base64')

	await f.close()

	return token
}
