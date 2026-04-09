import { DataType as BaseDataType, MusicService as BaseMusicService } from '../../types'

export { BaseDataType, BaseMusicService }

export type DataType = BaseDataType.SAVED_ALBUMS | BaseDataType.SAVED_TRACKS | BaseDataType.PLAYLISTS
export type MusicService = BaseMusicService.SPOTIFY

export type Config = {
	source: MusicService
	userTasks: Map<string, Set<DataType>>
}

export type HandlerFn = (user: string) => Promise<void>

export interface IHandlerInfo {
	requiredScopes: Set<string>
	handler: HandlerFn
}

export interface IRegistrations {
	requiredScopes: Set<string>
	handlerMap: { [key in DataType]: HandlerFn }
}

export type RegisterFn = (curr: IRegistrations) => void
