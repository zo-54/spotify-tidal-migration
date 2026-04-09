import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import Logger from '../../../../status/log'
import { Download } from '../../../'
import { MultiPageFetcher } from '../../../fetch-pages/tidal'
import { UserDataReader, USERS } from '../../../store'
import { BaseDataType, RegisterFn } from '../../'
import { Auth, ITracksResourceObject } from '../'
import { getTrackId } from '../tracks'

const REQUIRED_SCOPES = new Set<string>([ 'collection.read', 'collection.write' ])
const USER_ID_VAR = '{userId}'
const COLLECTION_ENDPOINT_TEMPLATE = `/userCollections/${USER_ID_VAR}/relationships/tracks`
const COUNTRY_CODE = 'AU'

export const registerTracksCollectionHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.SAVED_TRACKS] = uploadUserTracksCollection
}

async function uploadUserTracksCollection(source: Download.MusicService, user: string, userId: string): Promise<void> {
	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)

	const newISRCs = await getISRCsFromFile(source, user)
	const existingISRCs = await getTracksCollection(instance, userId)

	const ISRCsToAdd = newISRCs.difference(existingISRCs)

	Logger.log(`adding ${ISRCsToAdd.size} songs`)

	const notFound = new Set<string>()

	const percent_breakpoint = 0.01
	let i = -1, targetPercent = percent_breakpoint

	for (const isrc of ISRCsToAdd) {
		i++

		const percent = i / ISRCsToAdd.size

		if (percent >= targetPercent) {
			Logger.log(`${(percent * 100).toFixed(0)}%`, { target: 'console' })
		}

		while (percent >= targetPercent) {
			targetPercent += percent_breakpoint
		}

		const id = await getTrackId(instance, isrc)

		if (!id) {
			notFound.add(isrc)

			continue
		}

		try {
			await saveTrackToCollection(instance, userId, id)
		} catch (e) {
			Logger.error(e as Error)
		}
	}

	await logNotFound(source, user, notFound)
}

async function getISRCsFromFile(source: Download.MusicService, user: string): Promise<Set<string>> {
	const ISRCs = new Set<string>()

	const reader = await UserDataReader.open(source, user, USERS.musicServiceInfo[source].TRACKS.filename, USERS.musicServiceInfo[source].TRACKS.headers)

	await reader.forEach((track) => {
		if (track.isrc.trim() === '') throw new Error(`no isrc found, track data:\n${JSON.stringify(track, undefined, 4)}`)

		ISRCs.add(track.isrc.toUpperCase())
	})

	await reader.close()

	return ISRCs
}

async function getTracksCollection(instance: AxiosInstance, userId: string): Promise<Set<string>> {
	const ISRCs = new Set<string>()

	const fetcher = new MultiPageFetcher(instance, COUNTRY_CODE, 'en-AU', 'tracks')

	const url = COLLECTION_ENDPOINT_TEMPLATE.replaceAll(USER_ID_VAR, userId)

	await fetcher.fetchAllPages<ITracksResourceObject>(url, (track) => {
		if (track.attributes) ISRCs.add(track.attributes.isrc)
	})

	return ISRCs
}

async function saveTrackToCollection(instance: AxiosInstance, userId: string, trackId: string, retryCount: number = 0) {
	const body: { data: [{ id: string, type: 'tracks' }] } = {
		data: [
			{
				id: trackId,
				type: 'tracks'
			}
		]
	}

	const url = COLLECTION_ENDPOINT_TEMPLATE.replaceAll(USER_ID_VAR, userId)

	try {
		await instance.post(url, body, { params: { countryCode: COUNTRY_CODE } })
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to get tidal user id')

				await setTimeout(5000 * (retryCount + 1))

				return saveTrackToCollection(instance, userId, trackId, retryCount + 1)
			} else {
				throw new Error(`error in axios call when attempting to get tidal user id (${e.code}): ${e.message}`)
			}
		} else {
			throw e
		}
	}
}

async function logNotFound(source: Download.MusicService, user: string, notFound: Set<string>): Promise<void> {
	Logger.log(`${notFound.size} not found:`)

	const reader = await UserDataReader.open(source, user, USERS.musicServiceInfo[source].TRACKS.filename, USERS.musicServiceInfo[source].TRACKS.headers)

	await reader.forEach((track) => {
		if (notFound.has(track.isrc)) {
			Logger.log(`\t${track.isrc}\t${track.name} - ${track.artists}`)
		}
	})

	await reader.close()
}
