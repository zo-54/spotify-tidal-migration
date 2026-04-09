import { setTimeout } from 'node:timers/promises'

import * as Auth from '../../../auth/spotify'
import { Status } from '../../../status'
import { BaseDataType, DataType, HandlerFn, IRegistrations } from '../types'
import { registerPlaylistsHandler } from './playlists'
import { registerSavedAlbumsHandler } from './saved/albums'
import { registerSavedTracksHandler } from './saved/tracks'

export * from './types'

export { Auth }

const USER_PLACEHOLDER = '{user}'
const STATUS_HANDLER_ID = `downloads:${USER_PLACEHOLDER}`

const MS_BETWEEN_START_TASKS = 200

export function getStatusId(user: string): string {
	return STATUS_HANDLER_ID.replaceAll(USER_PLACEHOLDER, user)
}

export async function downloadUserData(user: string, dataTypes: Set<DataType>) {
	const { requiredScopes, handlerMap } = registerTaskHandlers()

	await Auth.getUserBearer(user, requiredScopes)

	const sh = new Status(getStatusId(user), `Downloading data for ${user}`)

	const tasks: Promise<void>[] = []

	for (const dataType of dataTypes) {
		tasks.push(handlerMap[dataType](user))
		await setTimeout(MS_BETWEEN_START_TASKS)
	}

	await Promise.all(tasks)

	sh.end()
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

	registerPlaylistsHandler(r)
	registerSavedAlbumsHandler(r)
	registerSavedTracksHandler(r)

	return r
}
