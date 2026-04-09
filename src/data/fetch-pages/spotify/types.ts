export interface IPageResponseItem {}

export interface IPageResponse<T extends IPageResponseItem> {
	next: string | null | undefined
	total: number
	items: T[]
}
