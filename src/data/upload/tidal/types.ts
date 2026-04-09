import { ILinks, IResourceObject } from '../../fetch-pages/tidal/types'

export interface IUserResponse {
	data: {
		id: string
	}
}

interface IResourceIdentifier {
	id: string
	type: string
}

interface IMultiRelationshipDataDocument {
	data?: IResourceIdentifier[]
	links: ILinks
}

export interface IAlbumsAttributes {
	title: string
	releaseDate?: string
	numberOfItems: number
	popularity: number
	barcodeId: string
}

export interface IAlbumsRelationships {
	artists: IMultiRelationshipDataDocument
}

export interface IAlbumsResourceObject extends IResourceObject {
	attributes?: IAlbumsAttributes
	relationships?: IAlbumsRelationships
}

interface ITracksAttributes {
	title: string
	popularity: number
	isrc: string
}

interface ITracksRelationships {
	albums: IMultiRelationshipDataDocument
	artists: IMultiRelationshipDataDocument
}

export interface ITracksResourceObject extends IResourceObject {
	attributes?: ITracksAttributes
	relationships?: ITracksRelationships
}

interface IPlaylistsAttributes {

	//title: string
	//popularity: number
}

interface IPlaylistsRelationships {

	//albums: IMultiRelationshipDataDocument
	//artists: IMultiRelationshipDataDocument
}

export interface IPlaylistsResourceObject extends IResourceObject {
	attributes?: IPlaylistsAttributes
	relationships?: IPlaylistsRelationships
}

export interface IAlbumsResponse {
	data: IAlbumsResourceObject[]
	links: ILinks
}

export interface ITracksResponse {
	data: ITracksResourceObject[]
}

export interface IPlaylistCreateRequest {
	data: {
		attributes: {
			name: string
			description?: string
			accessType: 'PUBLIC' | 'UNLISTED'
		}
		type: 'playlists'
	}
}

export interface IPlaylistCreateResponse {
	data: {
		id: string
	}
}
