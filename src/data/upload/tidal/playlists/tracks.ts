import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import { Logger, StatusTask } from '../../../../status'
import { Download } from '../../../'
import { MultiPageFetcher } from '../../../fetch-pages/tidal'
import { PlaylistReader } from '../../../store'
import { Auth, ITracksResourceObject } from '../'
import { getTrackId } from '../tracks'

export const REQUIRED_SCOPES = new Set<string>([ 'playlists.read', 'playlists.write' ])

const PLAYLIST_ID_VAR = '{playlistId}'
const PLAYLIST_ENDPOINT_TEMPLATE = `/playlists/${PLAYLIST_ID_VAR}/relationships/items`
const COUNTRY_CODE = 'AU'

const ISRCMap = new Map<string, string | null>()

export async function addTracksToPlaylist(t: StatusTask, source: Download.MusicService, user: string, playlistId: string, externalId: string): Promise<void> {
	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)

	const newISRCs = await getISRCsFromFile(source, externalId)
	const existingISRCs = await getPlaylistTracks(instance, playlistId)

	const ISRCsToAdd = newISRCs.difference(existingISRCs)

	const notFound = new Set<string>()

	t.total = ISRCsToAdd.size

	Logger.log(`Adding ${ISRCsToAdd.size} tracks to playlist`, { outputToConsole: false })

	for (const isrc of ISRCsToAdd) {
		const idFromMap = ISRCMap.get(isrc)

		const trackId = idFromMap === null ? undefined : idFromMap ?? await getTrackId(instance, isrc)

		if (!trackId) {
			notFound.add(isrc)

			ISRCMap.set(isrc, null)

			t.increment()

			continue
		}

		ISRCMap.set(isrc, trackId)

		try {
			await saveTrackToPlaylist(t, instance, playlistId, trackId)

			t.increment()
		} catch (e) {
			Logger.error(e as Error)
		}
	}

	if (notFound.size > 0) {
		await logNotFound(source, externalId, notFound)
	}
}

async function getISRCsFromFile(source: Download.MusicService, externalId: string): Promise<Set<string>> {
	const ISRCs = new Set<string>()

	const reader = await PlaylistReader.open(source, externalId)

	await reader.forEach((track) => {
		if (track.isrc.trim() === '') {
			Logger.log(`no isrc found for song with id: ${track.spotify_id} (${track.name || 'unknown track'} - ${track.artists || 'unkown artist(s)'})`)
		}

		ISRCs.add(track.isrc.toUpperCase())
	})

	await reader.close()

	return ISRCs
}

async function getPlaylistTracks(instance: AxiosInstance, playlistId: string): Promise<Set<string>> {
	const ISRCs = new Set<string>()

	const fetcher = new MultiPageFetcher(instance, COUNTRY_CODE, 'en-AU', 'items')

	const url = PLAYLIST_ENDPOINT_TEMPLATE.replaceAll(PLAYLIST_ID_VAR, playlistId)

	await fetcher.fetchAllPages<ITracksResourceObject>(url, (track) => {
		if (track.attributes) ISRCs.add(track.attributes.isrc)
	})

	return ISRCs
}

async function saveTrackToPlaylist(t: StatusTask, instance: AxiosInstance, playlistId: string, trackId: string, retryCount: number = 0) {
	const body: { data: [{ id: string, type: 'tracks' }] } = {
		data: [
			{
				id: trackId,
				type: 'tracks'
			}
		]
	}

	const url = PLAYLIST_ENDPOINT_TEMPLATE.replaceAll(PLAYLIST_ID_VAR, playlistId)

	try {
		await instance.post(url, body, { params: { countryCode: COUNTRY_CODE } })
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to get tidal user id')

				t.extraInfo = `Rate limit hit, slept for ${5000 * (retryCount + 1)} secs`

				await setTimeout(5000 * (retryCount + 1))

				t.extraInfo = undefined

				return saveTrackToPlaylist(t, instance, playlistId, trackId, retryCount + 1)
			} else if (isAxiosError(e) && retryCount < 3) {
				Logger.error(`An error occurred while fetching, err: code: ${e.code}, status: ${e.status}, message: ${e.message}`, { outputToConsole: false })
				t.extraInfo = `HTTP error: ${e.status}, retrying`

				return saveTrackToPlaylist(t, instance, playlistId, trackId, retryCount + 1)
			} else {
				throw e
			}
		} else {
			throw e
		}
	}
}

async function logNotFound(source: Download.MusicService, externalId: string, notFound: Set<string>): Promise<void> {
	Logger.group(`${notFound.size} not found:`, { outputToConsole: false })

	const reader = await PlaylistReader.open(source, externalId)

	await reader.forEach((track) => {
		if (notFound.has(track.isrc)) {
			Logger.log(`${track.isrc}\t${track.name} - ${track.artists}`, { outputToConsole: false })
		}
	})

	await reader.close()

	Logger.groupEnd({ outputToConsole: false })
}
