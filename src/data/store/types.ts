import { Download } from '../'

type DataRecordValue = string | number | boolean | null | undefined

export type DataRecord<T extends string, V extends DataRecordValue = DataRecordValue> = { [key in T]: V}

export interface IDataFileInfo {
	dir: string
	filepath: string
}

type UserStoreDataType = 'ALBUMS' | 'TRACKS' | 'PLAYLISTS'

export type IUserStoreInfo = {
	musicServiceInfo: {
		[s in Download.MusicService]: {
			[d in UserStoreDataType]: {
				filename: string
				headers: readonly string[]
			}
		}
	}
	dirname: string
}
