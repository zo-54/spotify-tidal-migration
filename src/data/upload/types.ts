import { DataType as BaseDataType, MusicService as BaseMusicService } from '../../types'
import { Download } from '../'

export { BaseDataType, BaseMusicService }

export type DataType = BaseDataType.SAVED_ALBUMS | BaseDataType.SAVED_TRACKS | BaseDataType.PLAYLISTS
export type MusicService = BaseMusicService.TIDAL

export interface IUploadTask {
	source: Download.MusicService
	dataTypes: Set<DataType>
}

export type Config = {
	destination: MusicService
	userTasks: Map<string, IUploadTask>
}

export type HandlerFn = (source: Download.MusicService, user: string, userId: string) => Promise<void>

export interface IHandlerInfo {
	requiredScopes: Set<string>
	handler: HandlerFn
}

export interface IRegistrations {
	requiredScopes: Set<string>
	handlerMap: { [key in DataType]: HandlerFn }
}

export type RegisterFn = (curr: IRegistrations) => void
