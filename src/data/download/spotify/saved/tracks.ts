import { Status } from '../../../../status'
import { MultiPageFetcher } from '../../../fetch-pages/spotify'
import { formatArtists, UserDataWriter, USERS } from '../../../store'
import { BaseDataType, BaseMusicService, RegisterFn } from '../../'
import { Auth, getStatusId, ITrackItem } from '../'

const REQUIRED_SCOPES = new Set<string>([ 'user-library-read' ])

const URL = 'https://api.spotify.com/v1/me/tracks'
const SLICE_SIZE = 20

export const registerSavedTracksHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.SAVED_TRACKS] = downloadUserSavedTracks
}

async function downloadUserSavedTracks(user: string) {
	const dm = await UserDataWriter.new(
		BaseMusicService.SPOTIFY,
		user,
		USERS.musicServiceInfo[BaseMusicService.SPOTIFY].TRACKS.filename,
		USERS.musicServiceInfo[BaseMusicService.SPOTIFY].TRACKS.headers
	)

	const statusTask = Status.for(getStatusId(user)).task(`${user}:tracks`, 'Saved tracks')

	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)
	const handler = new MultiPageFetcher(instance)
		.withSliceSize(SLICE_SIZE)
		.withStatusTask(statusTask)

	await handler.fetchAllPages<ITrackItem>(URL, async ({ track, added_at }) => {
		dm.addRecord({
			spotify_id: track.id,
			name: track.name,
			artists: formatArtists(track.artists),
			album_id: track.album.id,
			album_name: track.album.name,
			release_date: track.album.release_date,
			track_number: track.track_number,
			added_at: added_at,
			isrc: track.external_ids.isrc,
			ean: track.external_ids.ean,
			upc: track.external_ids.upc
		})
	})

	await dm.close()

	statusTask.end()
}
