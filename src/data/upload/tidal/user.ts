import { isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import { Auth, IUserResponse } from './'

export const REQUIRED_SCOPES = new Set([ 'user.read' ])

export async function getUserId(user: string): Promise<string>
export async function getUserId(user: string, retryCount: number): Promise<string>
export async function getUserId(user: string, retryCount: number = 0): Promise<string> {
	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)

	try {
		const resp = await instance.get<IUserResponse>('/users/me')

		return resp.data.data.id
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to get tidal user id')

				await setTimeout(5000 * (retryCount + 1))

				return getUserId(user, retryCount + 1)
			} else {
				throw new Error(`error in axios call when attempting to get tidal user id (${e.code}): ${e.message}`)
			}
		} else {
			throw e
		}
	}
}
