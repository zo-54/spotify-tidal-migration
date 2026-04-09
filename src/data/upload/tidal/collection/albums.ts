import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'

import Logger from '../../../../status/log'
import { Download } from '../../../'
import { MultiPageFetcher } from '../../../fetch-pages/tidal'
import { UserDataReader, USERS } from '../../../store'
import { BaseDataType, RegisterFn } from '../../'
import { Auth, IAlbumsResourceObject, IAlbumsResponse } from '../'

const REQUIRED_SCOPES = new Set<string>([ 'collection.read', 'collection.write' ])
const ALBUMS_ENDPOINT = '/albums'
const USER_ID_VAR = '{userId}'
const COLLECTION_ENDPOINT_TEMPLATE = `/userCollections/${USER_ID_VAR}/relationships/albums`
const COUNTRY_CODE = 'AU'

export const registerAlbumsCollectionHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.SAVED_ALBUMS] = uploadUserAlbumsCollection
}

async function uploadUserAlbumsCollection(source: Download.MusicService, user: string, userId: string): Promise<void> {
	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)

	const newUPCs = await getUPCsFromFile(source, user)
	const existingUPCs = await getAlbumsCollection(instance, userId)

	const UPCsToAdd = newUPCs.difference(existingUPCs)

	const notFound = new Set<string>()

	for (const upc of UPCsToAdd) {
		const id = await getAlbumId(instance, upc)

		if (!id) {
			notFound.add(upc)

			continue
		}

		try {
			await saveAlbumToCollection(instance, userId, id)
		} catch (e) {
			Logger.error(e as Error)
		}
	}

	await logNotFound(source, user, notFound)
}

async function getUPCsFromFile(source: Download.MusicService, user: string): Promise<Set<string>> {
	const reader = await UserDataReader.open(source, user, USERS.musicServiceInfo[source].ALBUMS.filename, USERS.musicServiceInfo[source].ALBUMS.headers)

	const UPCs = new Set<string>()

	await reader.forEach((albumData) => {
		if (albumData.upc.trim() === '') throw new Error(`no upc found, album data:\n${JSON.stringify(albumData, undefined, 4)}`)

		UPCs.add(albumData.upc)
	})

	await reader.close()

	return UPCs
}

async function getAlbumsCollection(instance: AxiosInstance, userId: string): Promise<Set<string>> {
	const UPCs = new Set<string>()

	const fetcher = new MultiPageFetcher(instance, 'AU', 'en-AU', 'albums')

	const url = COLLECTION_ENDPOINT_TEMPLATE.replaceAll(USER_ID_VAR, userId)

	await fetcher.fetchAllPages<IAlbumsResourceObject>(url, (album) => {
		if (album.attributes) UPCs.add(album.attributes.barcodeId)
	})

	return UPCs
}

async function getAlbumId(instance: AxiosInstance, upc: string, retryCount: number = 0): Promise<string | null> {
	try {
		const resp = await instance.get<IAlbumsResponse>(ALBUMS_ENDPOINT, {
			params: {
				countryCode: COUNTRY_CODE,
				include: [],
				filter: { barcodeId: upc }
			}
		})

		const { data } = resp.data

		switch (data.length) {
		case 0:
			return null
		case 1:
			return data[0].id
		default: {
			const mostPopular = data.reduce((acc, curr): IAlbumsResourceObject => {
				if ((acc.attributes?.popularity ?? 0) < (curr.attributes?.popularity ?? 0)) return curr

				return acc
			}, data[0])

			return mostPopular.id
		}
		}
	} catch (e) {
		if (isAxiosError(e)) {
			if (e.status === 429) {
				if (retryCount > 5) throw new Error('maximum retries exceeded when attempting to get tidal album id')

				await setTimeout(5000 * (retryCount + 1))

				return getAlbumId(instance, upc, retryCount + 1)
			} else {
				Logger.error(`error in axios call when attempting to get tidal album by upc, upc: ${upc}, error: (${e.code}): ${e.message}`)

				return null
			}
		} else {
			throw e
		}
	}
}

async function saveAlbumToCollection(instance: AxiosInstance, userId: string, albumId: string, retryCount: number = 0) {
	const body: { data: [{ id: string, type: 'albums' }] } = {
		data: [
			{
				id: albumId,
				type: 'albums'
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

				return saveAlbumToCollection(instance, userId, albumId, retryCount + 1)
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

	const reader = await UserDataReader.open(source, user, USERS.musicServiceInfo[source].ALBUMS.filename, USERS.musicServiceInfo[source].ALBUMS.headers)

	await reader.forEach((album) => {
		if (notFound.has(album.upc)) {
			Logger.log(`\t${album.upc}\t${album.name} - ${album.artists}`)
		}
	})

	await reader.close()
}
