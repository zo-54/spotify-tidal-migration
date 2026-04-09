import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import { Logger } from '../../../status'
import { ITracksResourceObject, ITracksResponse } from './'

const TRACKS_ENDPOINT = '/tracks'
const COUNTRY_CODE = 'AU'

export async function getTrackId(instance: AxiosInstance, isrc: string, retryCount: number = 0): Promise<string | null> {
	try {
		const resp = await instance.get<ITracksResponse>(TRACKS_ENDPOINT, {
			params: {
				countryCode: COUNTRY_CODE,
				include: [],
				filter: { isrc: isrc.toUpperCase() }
			}
		})

		const { data } = resp.data

		switch (data.length) {
		case 0:
			return null
		case 1:
			return data[0].id
		default: {
			const mostPopular = data.reduce((acc, curr): ITracksResourceObject => {
				if ((acc.attributes?.popularity ?? 0) < (curr.attributes?.popularity ?? 0)) return curr

				return acc
			}, data[0])

			return mostPopular.id
		}
		}
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to get tidal track id')

				await setTimeout(5000 * (retryCount + 1))

				return getTrackId(instance, isrc, retryCount + 1)
			} else {
				Logger.error(`error in axios call when attempting to get track by isrc, isrc: ${isrc}, error: (${e.code}): ${e.message}`, { outputToLogFile: false })

				return null
			}
		} else {
			throw e
		}
	}
}
