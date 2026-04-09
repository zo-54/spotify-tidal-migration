import { FileHandle } from 'node:fs/promises'

import { MusicService } from '../../../types'
import { DataRecord, PLAYLISTS } from '../'
import { DataWriter } from './writer'

export type PlaylistTrackRecord = DataRecord<typeof PLAYLISTS.TRACKS.HEADERS[number], string>


export class PlaylistWriter extends DataWriter<typeof PLAYLISTS.TRACKS.HEADERS[number]> {
	public static async new(app: MusicService, playlistId: string): Promise<PlaylistWriter> {
		const f = await DataWriter.createFile(PLAYLISTS.TRACKS.HEADERS, PLAYLISTS.DIRNAME, app, `${playlistId}.csv`)

		return new PlaylistWriter(f)
	}

	protected override closeFn: () => Promise<void>

	private constructor(f: FileHandle) {
		super(f.createWriteStream({ autoClose: false }), PLAYLISTS.TRACKS.HEADERS)

		this.closeFn = f.close
	}
}
