import { Download, Transform, Upload } from './data'
import { MusicService, DataType } from './types'

interface IConfig {
	download: Download.Config
	transform: Transform.Config
	upload: Upload.Config
}

export const config: IConfig = {
	download: {
		source: MusicService.SPOTIFY,
		userTasks: new Map<string, Set<Download.DataType>>([
			[ '<user 1>', new Set([ DataType.SAVED_ALBUMS, DataType.SAVED_TRACKS, DataType.PLAYLISTS ]) ],
			[ '<user 2>', new Set([ DataType.SAVED_ALBUMS, DataType.SAVED_TRACKS, DataType.PLAYLISTS ]) ]
		])
	},
	transform: { sorts: new Set<Transform.ISortTask>() },
	upload: {
		destination: MusicService.TIDAL,
		userTasks: new Map<string, Upload.IUploadTask>([
			[
				'<user 1>',
				{
					source: MusicService.SPOTIFY,
					dataTypes: new Set<Upload.DataType>([
						DataType.SAVED_ALBUMS,
						DataType.SAVED_TRACKS,
						DataType.PLAYLISTS
					])
				}
			],
			[
				'<user 2>',
				{
					source: MusicService.SPOTIFY,
					dataTypes: new Set<Upload.DataType>([
						DataType.SAVED_ALBUMS,
						DataType.SAVED_TRACKS,
						DataType.PLAYLISTS
					])
				}
			]
		])
	}
}
