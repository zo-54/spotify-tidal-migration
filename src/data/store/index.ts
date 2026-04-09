import { MusicService } from '../../types'
import { IUserStoreInfo } from './types'

export * from './read'
export * from './types'
export * from './utils/format'
export * from './write'

export const CHAR = {
	NEWLINE: '\n',
	QUOTE: '`'
} as const

export const MAPPINGS = { DIRNAME: 'mapping' } as const

export const PLAYLISTS = {
	TRACKS: {
		HEADERS: [
			'spotify_id',
			'name',
			'artists',
			'album_id',
			'album_name',
			'release_date',
			'track_number',
			'added_by',
			'added_at',
			'is_local',
			'isrc',
			'ean',
			'upc'
		]
	},
	DIRNAME: 'playlists'
} as const

export const USERS: IUserStoreInfo = {
	musicServiceInfo: {
		[MusicService.SPOTIFY]: {
			ALBUMS: {
				filename: 'saved-albums.csv',
				headers: [ 'spotify_id', 'name', 'artists', 'release_date', 'total_tracks', 'added_at', 'isrc', 'ean', 'upc' ]
			},
			TRACKS: {
				filename: 'saved-tracks.csv',
				headers: [ 'spotify_id', 'name', 'artists', 'album_id', 'album_name', 'release_date', 'track_number', 'added_at', 'isrc', 'ean', 'upc' ]
			},
			PLAYLISTS: {
				filename: 'playlists.csv',
				headers: [ 'spotify_id', 'name', 'description', 'public', 'owner_id', 'owner_display_name' ]
			}
		}
	},
	dirname: 'users'
} as const
