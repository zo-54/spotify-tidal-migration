import { Writable } from 'node:stream'
import { FileHandle, mkdir, open } from 'node:fs/promises'

import { formatData, formatHeaders } from '../utils/format'
import { getFilepath } from '../utils/path'
import { DataRecord } from '../types'

export abstract class DataWriter<T extends string> {
	protected static async createFile(headers: readonly string[], ...pathParts: string[]): Promise<FileHandle> {
		const { dir, filepath } = getFilepath(...pathParts)

		await mkdir(dir, { recursive: true })

		const f = await open(filepath, 'w+')

		await f.write(formatHeaders(headers))

		return f
	}

	private headers: readonly T[]
	private w: Writable

	protected abstract closeFn: () => Promise<void>

	protected constructor(w: Writable, headers: readonly T[]) {
		this.w = w
		this.headers = headers
	}

	public addRecord(data: DataRecord<T>) {
		this.w.write(formatData(this.headers, data))
	}

	public async close() {
		await this.closeFn()
	}
}
