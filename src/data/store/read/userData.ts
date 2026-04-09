import { open } from 'node:fs/promises'
import { Readable } from 'node:stream'

import { MusicService } from '../../../types'
import { USERS } from '../'
import { getFilepath } from '../utils/path'
import { DataReader } from './reader'

export class UserDataReader<T extends string> extends DataReader<T> {
	public static async open<T extends string>(musicService: MusicService, user: string, filename: string, headers: readonly T[]): Promise<UserDataReader<T>> {
		const { filepath } = getFilepath(USERS.dirname, user, musicService, filename)

		const f = await open(filepath, 'r+')

		const size = (await f.stat()).size

		const r = f.createReadStream({ autoClose: false, start: DataReader.getHeaderRowByteLength(headers) })

		return new UserDataReader(r, size, f.close, headers)
	}

	protected override bytes: number
	protected override closeFn: () => Promise<void>

	private constructor(r: Readable, byteSize: number, closeFn: () => Promise<void>, headers: readonly T[]) {
		super(r, headers)

		this.bytes = byteSize
		this.closeFn = closeFn
	}
}
