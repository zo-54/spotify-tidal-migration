import { AxiosInstance, AxiosRequestConfig, isAxiosError } from 'axios'

import { IPageResponse, IPageResponseItem } from './types'
import { StatusTask } from '../../../status'
import { setTimeout } from 'node:timers/promises'

type HandlerFn<T extends IPageResponseItem> = (data: T) => void | Promise<void>
type Params = AxiosRequestConfig['params']

export class MultiPageFetcher {
	private instance: AxiosInstance

	private sliceSize: number = 20
	private statusTask: StatusTask | null = null

	constructor(instance: AxiosInstance) {
		this.instance = instance
	}

	public withSliceSize(sliceSize: number): MultiPageFetcher {
		this.sliceSize = sliceSize

		return this
	}

	public withStatusTask(t: StatusTask): MultiPageFetcher {
		this.statusTask = t

		return this
	}

	public async fetchAllPages<T extends IPageResponseItem>(url: string, handler: HandlerFn<T>): Promise<void>
	public async fetchAllPages<T extends IPageResponseItem>(url: string, handler: HandlerFn<T>, params: Params): Promise<void>
	public async fetchAllPages<T extends IPageResponseItem>(url: string | undefined | null, handler: HandlerFn<T>, params?: Params): Promise<void> {
		let total = Infinity

		let sleepSecs = 5

		while (url) {
			try {
				const resp = await this.instance.get<IPageResponse<T>>(url, {
					params: {
						limit: this.sliceSize,
						...params
					}
				})

				sleepSecs = 5

				url = resp.data.next
				total = resp.data.total

				if (this.statusTask) {
					this.statusTask.total = total
				}

				for (const item of resp.data.items) {
					await handler(item)

					if (this.statusTask) {
						this.statusTask.increment()
					}
				}
			} catch (e) {
				if (isAxiosError(e) && e.status === 429) {
					if (sleepSecs > 160) {
						throw new Error('maximum retries exceeded')
					}

					if (this.statusTask) this.statusTask.extraInfo = `Rate limit hit, slept for ${sleepSecs} secs`

					await setTimeout(sleepSecs * 1000)

					if (this.statusTask) this.statusTask.extraInfo = undefined

					sleepSecs *= 2

					continue
				} else if (isAxiosError(e)) {
					if (this.statusTask) {
						this.statusTask.extraInfo = `HTTP ERROR: ${e.status}, retrying`

						await setTimeout(5000)

						this.statusTask.extraInfo = undefined
					} else {
						console.error(e.status)
						console.error(e.message)
					}
				} else {
					throw e
				}

				break
			}
		}
	}
}
