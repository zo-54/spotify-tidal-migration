import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import { Logger, Status, StatusTask } from '../../../../status'
import { MusicService } from '../../../../types'
import { Download } from '../../../'
import { MultiPageFetcher } from '../../../fetch-pages/tidal'
import { DataRecord, UserDataReader, UserDataWriter, USERS } from '../../../store'
import { BaseDataType, RegisterFn } from '../../'
import { Auth, getStatusId, IPlaylistCreateRequest, IPlaylistCreateResponse, IPlaylistsResourceObject } from '../'
import { addTracksToPlaylist, REQUIRED_SCOPES as TRACKS_REQUIRED_SCOPES } from './tracks'

const REQUIRED_SCOPES = new Set<string>([ 'collection.read', 'playlists.write', ...Array.from(TRACKS_REQUIRED_SCOPES) ])
const MUSIC_SERVICE = MusicService.TIDAL
const PLAYLISTS_MAP_FILENAME = 'playlists-sources.csv'
const PLAYLISTS_MAP_HEADERS = [ 'tidal_id', 'external_source', 'external_id' ] as const
const PLAYLISTS_ENDPOINT = '/playlists'
const USER_ID_VAR = '{userId}'
const COLLECTION_ENDPOINT_TEMPLATE = `/userCollections/${USER_ID_VAR}/relationships/playlists`
const COUNTRY_CODE = 'AU'

type PlaylistDataRecord = DataRecord<'external_id' | 'name' | 'description' | 'is_public', string>
type PlaylistMapRecord = DataRecord<typeof PLAYLISTS_MAP_HEADERS[number], string>

interface IPlaylistToAdd {
	name: string
	externalId: string
	payload: IPlaylistCreateRequest
}

interface IPlaylistToUpdate {
	name: string
	id: string
	externalId: string
}

export const registerPlaylistsHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.PLAYLISTS] = uploadUserPlaylists
}

async function uploadUserPlaylists<T extends Download.MusicService>(source: T, user: string, userId: string) {
	const task = Status.for(getStatusId(user)).task(`${user}:playlists`, `Playlists:      ${user}`, 2)

	const setupTask = task.addChild(`${user}:playlists:setup`, 'Setting up', 2)

	const getInstance = async () => await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)

	// ========== Get playlists data from source downloads ==========
	setupTask.name = `Reading user playlists info from ${source} downloads`

	const newPlaylists = await getPlaylistsFromFile(source, user)

	setupTask.increment()

	// ========== Get existing TIDAL playlists ==========
	setupTask.name = 'Getting user playlists from TIDAL'

	const existingPlaylists = await getExistingPlaylists(getInstance, source, user, userId)

	setupTask.increment()

	setupTask.end()

	const writer = await UserDataWriter.new(MUSIC_SERVICE, user, PLAYLISTS_MAP_FILENAME, PLAYLISTS_MAP_HEADERS)

	for (const p of existingPlaylists) {
		writer.addRecord(p)
	}

	const playlistsToAdd = new Set<IPlaylistToAdd>()
	const playlistsToUpdate = new Set<IPlaylistToUpdate>()

	for (const playlist of newPlaylists) {
		const existingPlaylist = Array.from(existingPlaylists).find((p) => p.external_id === playlist.external_id)

		if (existingPlaylist) {
			playlistsToUpdate.add({
				name: playlist.name,
				id: existingPlaylist.tidal_id,
				externalId: existingPlaylist.external_id
			})
		} else {
			playlistsToAdd.add({
				name: playlist.name,
				externalId: playlist.external_id,
				payload: {
					data: {
						attributes: {
							name: playlist.name,
							description: playlist.description.trim() !== '' ? playlist.description : undefined,
							accessType: playlist.is_public ? 'PUBLIC' : 'UNLISTED'
						},
						type: 'playlists'
					}
				}
			})
		}
	}

	await addPlaylists(getInstance, source, user, task, playlistsToAdd, (record) => writer.addRecord(record))
	await updatePlaylists(source, user, task, playlistsToUpdate)

	await writer.close()
	task.end()
}

async function addPlaylists(
	getInstance: () => Promise<AxiosInstance>,
	source: Download.MusicService,
	user: string,
	task: StatusTask,
	playlistsToAdd: Set<IPlaylistToAdd>,
	onPlaylistAdded: (record: PlaylistMapRecord) => void
) {
	const instance = await getInstance()

	const addTask = task.addChild(`${user}:playlists:add`, 'Adding new playlists')
	const addChildTask = addTask.addChild(`${user}:playlists:add:child`)

	addTask.total = playlistsToAdd.size

	for (const { name, externalId, payload } of playlistsToAdd) {
		Logger.group(`Adding playlist: ${name}`, { outputToConsole: false })

		try {
			const id = await createPlaylist(instance, payload)

			Logger.log(`Added successfully, tidal ID: ${id}`, { outputToConsole: false })

			onPlaylistAdded({
				tidal_id: id,
				external_source: source,
				external_id: externalId
			})

			addChildTask.name = name

			await addTracksToPlaylist(addChildTask, source, user, id, externalId)

			addTask.increment()
			addChildTask.reset()
		} catch (e) {
			Logger.error(e as Error)
		}

		Logger.groupEnd({ outputToConsole: false })
	}

	addTask.end()
	task.increment()
}

async function createPlaylist(instance: AxiosInstance, payload: IPlaylistCreateRequest, retryCount: number = 0): Promise<string> {
	try {
		const { data: { data: { id } } } = await instance.post<IPlaylistCreateResponse>(PLAYLISTS_ENDPOINT, payload)

		return id
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to create playlist')

				await setTimeout(5000 * (retryCount + 1))

				return createPlaylist(instance, payload, retryCount + 1)
			} else {
				throw new Error(`error in axios call when attempting to create playlist (${e.code}): ${e.message}`)
			}
		} else {
			throw e
		}
	}
}

async function updatePlaylists(
	source: Download.MusicService,
	user: string,
	task: StatusTask,
	playlistsToUpdate: Set<IPlaylistToUpdate>
) {
	const updateTask = task.addChild(`${user}:playlists:update`, 'Updating existing playlists')
	const updateChildTask = updateTask.addChild(`${user}:playlists:update:child`)

	updateTask.total = playlistsToUpdate.size

	for (const { name, id, externalId } of playlistsToUpdate) {
		Logger.group(`Updating playlist: ${name}`, { outputToConsole: false })

		updateChildTask.name = name

		await addTracksToPlaylist(updateChildTask, source, user, id, externalId)

		updateChildTask.reset()
		updateTask.increment()

		Logger.groupEnd({ outputToConsole: false })
	}

	updateTask.end()
	task.increment()
}

async function getPlaylistsFromFile<T extends Download.MusicService>(source: T, user: string): Promise<Set<PlaylistDataRecord>> {
	const playlists = new Set<PlaylistDataRecord>()

	const reader = await UserDataReader.open(source, user, USERS.musicServiceInfo[source].PLAYLISTS.filename, USERS.musicServiceInfo[source].PLAYLISTS.headers)

	await reader.forEach((playlist) => {
		if (playlist.description.includes('<a href')) {
			Logger.log(`Ignoring description for playlist "${playlist.name}" due to it containing a link`, { outputToConsole: false })
		}

		playlists.add({
			external_id: getExternalId(source, playlist),
			name: playlist.name,
			description: playlist.description.includes('<a href') ? '' : playlist.description,
			is_public: playlist.public
		})
	})

	await reader.close()

	return playlists
}

async function getExistingPlaylists(
	getInstance: () => Promise<AxiosInstance>,
	source: Download.MusicService,
	user: string,
	userId: string
): Promise<Set<PlaylistMapRecord>> {
	const instance = await getInstance()

	const playlistsFromFile = new Set<PlaylistMapRecord>()

	try {
		const reader = await UserDataReader.open(MUSIC_SERVICE, user, PLAYLISTS_MAP_FILENAME, PLAYLISTS_MAP_HEADERS)

		await reader.forEach((p) => {
			if (p.external_source === source) playlistsFromFile.add(p)
		})

		await reader.close()
	} catch (e) {
		if (
			e &&
			typeof e === 'object' &&
			Object.hasOwn(e, 'code') &&
			(e as { code: unknown }).code === 'ENOENT'
		) return playlistsFromFile

		throw e
	}

	const playlistIdsFromCollection = new Set<string>()

	const fetcher = new MultiPageFetcher(instance, COUNTRY_CODE, 'en-AU', 'playlists')

	const url = COLLECTION_ENDPOINT_TEMPLATE.replaceAll(USER_ID_VAR, userId)

	await fetcher.fetchAllPages<IPlaylistsResourceObject>(url, (playlist) => {
		playlistIdsFromCollection.add(playlist.id)
	})

	const playlists = new Set<PlaylistMapRecord>()

	for (const p of playlistsFromFile) {
		if (p.external_id && playlistIdsFromCollection.has(p.tidal_id)) playlists.add(p)
	}

	return playlists
}

function getExternalId<T extends Download.MusicService>(source: T, record: DataRecord<string>): string {
	switch (source) {
	case Download.BaseMusicService.SPOTIFY:
		return (record as DataRecord<typeof USERS.musicServiceInfo.spotify.PLAYLISTS.headers[number], string>).spotify_id
	default:
		throw new Error('could not get external id from data record, unsupported source')
	}
}
