import { AxiosInstance } from 'axios'

import { Status, StatusTask } from '../../../../status'
import { MultiPageFetcher } from '../../../fetch-pages/spotify'
import { formatArtists, PlaylistWriter } from '../../../store'
import { BaseMusicService } from '../../'
import { IPlaylistItem, IPlaylistTrackItem } from '../'

const SLICE_SIZE = 50

export async function downloadPlaylistTracks(instance: AxiosInstance, statusTask: StatusTask, playlist: IPlaylistItem): Promise<void> {
	statusTask.name = playlist.name

	const dm = await PlaylistWriter.new(BaseMusicService.SPOTIFY, playlist.id)

	const handler = new MultiPageFetcher(instance)
		.withSliceSize(SLICE_SIZE)
		.withStatusTask(statusTask)

	let count = 0
	let localCount = 0
	let invalidCount = 0

	await handler.fetchAllPages<IPlaylistTrackItem>(playlist.tracks.href, async (item) => {
		const { track, added_at, added_by: { id: added_by_id }, is_local } = item

		if (!track) {
			invalidCount++

			return
		}

		if (is_local) {
			localCount++

			return
		}

		dm.addRecord({
			spotify_id: track.id,
			name: track.name,
			artists: formatArtists(track.artists),
			album_id: track.album.id,
			album_name: track.album.name,
			release_date: track.album.release_date,
			track_number: track.track_number,
			added_by: added_by_id,
			added_at: added_at,
			is_local: is_local,
			isrc: track.external_ids.isrc,
			ean: track.external_ids.ean,
			upc: track.external_ids.upc
		})

		count++
	})

	Status.log(`${playlist.name} downloaded\n\t${count} tracks added, ${localCount} local tracks were skipped, ${invalidCount} errors encountered`)

	await dm.close()
}
