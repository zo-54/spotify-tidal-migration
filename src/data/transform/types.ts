import { DataType as BaseDataType, MusicService } from '../../types'

export type SortDataType = BaseDataType.PLAYLIST_TRACKS
export type SortMusicService = MusicService.SPOTIFY
export type MapDataType = BaseDataType.PLAYLIST_TRACKS | BaseDataType.SAVED_TRACKS | BaseDataType.SAVED_ALBUMS

export interface ISortTask {
	musicService: SortMusicService
	dataType: SortDataType
	id: string
}

export type Config = {
	sorts: Set<ISortTask>
}
