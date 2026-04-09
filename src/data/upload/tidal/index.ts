import { setInterval } from 'node:timers/promises'

import * as Auth from '../../../auth/tidal'
import { Logger, Status } from '../../../status'
import { Download } from '../../'
import { BaseDataType, DataType, HandlerFn, IRegistrations } from '../types'
import { registerAlbumsCollectionHandler } from './collection/albums'
import { registerTracksCollectionHandler } from './collection/tracks'
import { registerPlaylistsHandler } from './playlists'
import { REQUIRED_SCOPES as UserIdRequiredScopes, getUserId } from './user'

export * from './types'

export { Auth }

const USER_PLACEHOLDER = '{user}'
const STATUS_HANDLER_ID = `uploads:${USER_PLACEHOLDER}`

export function getStatusId(user: string): string {
	return STATUS_HANDLER_ID.replaceAll(USER_PLACEHOLDER, user)
}

export async function uploadUserData(source: Download.MusicService, user: string, dataTypes: Set<DataType>) {
	const { requiredScopes, handlerMap } = registerTaskHandlers()

	for (const scope of UserIdRequiredScopes) {
		requiredScopes.add(scope)
	}

	const clear = await continuallyUpdateUserBearer(user, requiredScopes)

	const userId = await getUserId(user)

	const sh = new Status(getStatusId(user), `Uploading data for ${user} (user id: ${userId})`, true)

	for (const dataType of dataTypes) {
		await handlerMap[dataType](source, user, userId)
	}

	sh.end()
	clear()
}

function registerTaskHandlers(): IRegistrations {
	const getErrFn = (type: BaseDataType): HandlerFn => () => {
		throw new Error(`Not implemented: ${type}`)
	}

	const r: IRegistrations = {
		requiredScopes: new Set<string>(),
		handlerMap: {
			[BaseDataType.PLAYLISTS]: getErrFn(BaseDataType.PLAYLISTS),
			[BaseDataType.SAVED_TRACKS]: getErrFn(BaseDataType.SAVED_TRACKS),
			[BaseDataType.SAVED_ALBUMS]: getErrFn(BaseDataType.SAVED_ALBUMS)
		}
	}

	registerTracksCollectionHandler(r)
	registerAlbumsCollectionHandler(r)
	registerPlaylistsHandler(r)

	return r
}

function continuallyUpdateUserBearer(user: string, requiredScopes: Set<string>): Promise<() => void> {
	const updateBearer = async () => {
		await Auth.getUserBearer(user, requiredScopes)
		Logger.log(`Refreshed bearer token for user "${user}"`, { outputToConsole: false })
	}

	let done = false

	const clear = () => {
		done = true
	}

	let lastUpdate = Date.now()

	const runInterval = async () => {
		for await (const t of setInterval(1000, Date.now())) {
			if (done) break

			if (t - lastUpdate > 60 * 60 * 1000) {
				await updateBearer()
				lastUpdate = Date.now()
			}
		}
	}

	runInterval()

	return new Promise((resolve) => updateBearer().then(() => resolve(clear)))
}
