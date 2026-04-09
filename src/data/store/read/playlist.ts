import { open } from 'node:fs/promises'
import { Readable } from 'node:stream'

import { MusicService } from '../../../types'
import { PLAYLISTS } from '../'
import { getFilepath } from '../utils/path'
import { DataReader } from './reader'

export class PlaylistReader extends DataReader<typeof PLAYLISTS.TRACKS.HEADERS[number]> {
	public static async open(musicService: MusicService, playlistId: string): Promise<PlaylistReader> {
		const { filepath } = getFilepath(PLAYLISTS.DIRNAME, musicService, `${playlistId}.csv`)

		const f = await open(filepath, 'r+')

		const size = (await f.stat()).size

		const r = f.createReadStream({ autoClose: false, start: DataReader.getHeaderRowByteLength(PLAYLISTS.TRACKS.HEADERS) })

		return new PlaylistReader(r, size, f.close)
	}

	public static from(buffer: Buffer): PlaylistReader {
		const r = Readable.from(buffer)

		return new PlaylistReader(
			r,
			buffer.byteLength,
			() => Promise.resolve()
		)
	}

	protected override bytes: number
	protected override closeFn: () => Promise<void>

	private constructor(r: Readable, byteSize: number, closeFn: () => Promise<void>) {
		super(r, PLAYLISTS.TRACKS.HEADERS)

		this.bytes = byteSize
		this.closeFn = closeFn
	}
}
