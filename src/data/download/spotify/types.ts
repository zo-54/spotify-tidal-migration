import { IPageResponseItem } from '../../fetch-pages/spotify/types'

export interface IAlbumItem extends IPageResponseItem {
	added_at: string
	album: {
		id: string
		name: string
		href: string
		total_tracks: number
		release_date: string
		artists: {
			id: string
			name: string
		}[]
		external_ids: {
			isrc: string
			ean: string
			upc: string
		}
	}
}

export interface ITrackItem extends IPageResponseItem {
	added_at: string
	track: {
		id: string
		name: string
		track_number: number
		artists: {
			name: string
		}[]
		album: {
			id: string
			name: string
			release_date: string
		}
		external_ids: {
			isrc: string
			ean: string
			upc: string
		}
	}
}

export interface IPlaylistItem extends IPageResponseItem {
	id: string
	name: string
	description: string
	href: string
	collaborative: boolean
	public: boolean
	owner: {
		id: string
		display_name: string | null | undefined
	}
	tracks: {
		href: string
		total: number
	}
}

export interface IPlaylistTrackItem extends ITrackItem {
	is_local: boolean
	added_by: {
		id: string
	}
}
