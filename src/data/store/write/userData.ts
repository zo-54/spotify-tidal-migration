import { FileHandle } from 'node:fs/promises'

import { MusicService } from '../../../types'
import { USERS } from '../'
import { DataWriter } from './writer'

export class UserDataWriter<T extends string> extends DataWriter<T> {
	public static async new<T extends string>(musicService: MusicService, user: string, filename: string, headers: readonly T[]): Promise<UserDataWriter<T>> {
		const f = await DataWriter.createFile(headers, USERS.dirname, user, musicService, filename)

		return new UserDataWriter(f, headers)
	}

	protected override closeFn: () => Promise<void>

	private constructor(f: FileHandle, headers: readonly T[]) {
		super(f.createWriteStream({ autoClose: false }), headers)

		this.closeFn = f.close
	}
}
