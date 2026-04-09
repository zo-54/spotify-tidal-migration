import { AxiosInstance, isAxiosError } from 'axios'
import { setTimeout } from 'node:timers/promises'
import { URLSearchParams } from 'node:url'

import { Logger, StatusTask } from '../../../status'
import { IPageResponse, IResourceObject, ResourceType } from './types'

type HandlerFn<T extends IResourceObject> = (data: T) => void | Promise<void>

export class MultiPageFetcher {
	private instance: AxiosInstance
	private countryCode: string
	private locale: string
	private type: ResourceType

	private statusTask: StatusTask | null = null

	constructor(instance: AxiosInstance, countryCode: string, locale: string, type: ResourceType) {
		this.instance = instance
		this.countryCode = countryCode
		this.locale = locale
		this.type = type
	}

	public withStatusTask(t: StatusTask): MultiPageFetcher {
		this.statusTask = t

		return this
	}

	public async fetchAllPages<T extends IResourceObject>(url: string, handler: HandlerFn<T>): Promise<void>
	public async fetchAllPages<T extends IResourceObject>(url: string | undefined | null, handler: HandlerFn<T>): Promise<void> {
		let retries = 0
		let sleepSecs = 5

		const params = new URLSearchParams({
			countryCode: this.countryCode,
			locale: this.locale,
			include: this.type
		})

		url += '?' + params.toString()

		while (url) {
			try {
				const resp = await this.instance.get<IPageResponse<T>>(url)

				sleepSecs = 5

				url = resp.data.links.next

				for (const item of resp.data.included ?? []) {
					await handler(item)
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
				} else if (isAxiosError(e) && retries < 3) {
					Logger.error(
						`An error occurred while fetching, err: code: ${e.code}, status: ${e.status}, message: ${e.message}`,
						{ outputToConsole: !this.statusTask }
					)

					retries++
				} else {
					throw e
				}

				break
			}
		}
	}
}
