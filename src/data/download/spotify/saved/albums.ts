import { Status } from '../../../../status'
import { MultiPageFetcher } from '../../../fetch-pages/spotify'
import { formatArtists, UserDataWriter, USERS } from '../../../store'
import { BaseDataType, BaseMusicService, RegisterFn } from '../../'
import { Auth, IAlbumItem, getStatusId } from '../'

const REQUIRED_SCOPES = new Set<string>([ 'user-library-read' ])

const URL = 'https://api.spotify.com/v1/me/albums'
const SLICE_SIZE = 20

export const registerSavedAlbumsHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.SAVED_ALBUMS] = downloadUserSavedAlbums
}

async function downloadUserSavedAlbums(user: string): Promise<void> {
	const dm = await UserDataWriter.new(
		BaseMusicService.SPOTIFY,
		user,
		USERS.musicServiceInfo[BaseMusicService.SPOTIFY].ALBUMS.filename,
		USERS.musicServiceInfo[BaseMusicService.SPOTIFY].ALBUMS.headers
	)

	const statusTask = Status.for(getStatusId(user)).task(`${user}:albums`, 'Saved albums')

	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)
	const handler = new MultiPageFetcher(instance)
		.withSliceSize(SLICE_SIZE)
		.withStatusTask(statusTask)

	await handler.fetchAllPages<IAlbumItem>(URL, async ({ album, added_at }) => {
		dm.addRecord({
			spotify_id: album.id,
			name: album.name,
			artists: formatArtists(album.artists),
			release_date: album.release_date,
			total_tracks: album.total_tracks,
			added_at: added_at,
			isrc: album.external_ids.isrc,
			ean: album.external_ids.ean,
			upc: album.external_ids.upc
		})
	})

	await dm.close()

	statusTask.end()
}
