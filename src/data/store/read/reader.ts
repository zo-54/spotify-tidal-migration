import csv from 'csv-parser'
import { Readable } from 'node:stream'

import { CHAR, formatHeaders } from '../'
import { DataRecord } from '../types'

export abstract class DataReader<T extends string> {
	protected static getHeaderRowByteLength(headers: readonly string[]): number {
		return Buffer.from(formatHeaders(headers)).byteLength
	}

	private headers: readonly T[]
	protected r: Readable

	protected abstract bytes: number
	protected abstract closeFn: () => Promise<void>

	protected constructor(r: Readable, headers: readonly T[]) {
		this.r = r
		this.headers = headers
	}

	public get byteLength(): number {
		return this.bytes
	}

	public get headerRowByteLength(): number {
		return DataReader.getHeaderRowByteLength(this.headers)
	}

	public async readInto(buffer: Buffer): Promise<number> {
		let pos = 0

		for await (const chunk of this.r) {
			const data = Buffer.from(chunk)

			pos += data.copy(buffer, pos)
		}

		return pos
	}

	public async forEach(handler: (data: DataRecord<T, string>) => void): Promise<void> {
		const parser = csv({
			headers: this.headers,
			mapHeaders: ({ header }) => header.trim(),
			mapValues: ({ value }) => value.trim(),
			escape: CHAR.QUOTE,
			quote: CHAR.QUOTE
		})

		await new Promise<void>((resolve) => {
			this.r.pipe(parser)
				.on('data', handler)
				.on('end', () => parser.end(() => resolve()))
		})
	}

	public async close(): Promise<void> {
		await this.closeFn()
	}
}
