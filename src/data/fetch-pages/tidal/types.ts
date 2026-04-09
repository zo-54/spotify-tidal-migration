export type ResourceType = 'albums' | 'playlists' | 'tracks' | 'items'

export interface IResourceObject {
	id: string
	type: string
}

export interface IPageResponse<T extends IResourceObject> {
	data: {
		id: string
		type: string
	}
	included?: T[]
	links: ILinks
}

export interface ILinks {
	self: string
	next?: string
	meta?: {
		nextCursor: string
	}
}
