import { Status } from '../../../../status'
import { MultiPageFetcher } from '../../../fetch-pages/spotify'
import { UserDataWriter, USERS } from '../../../store'
import { BaseDataType, BaseMusicService, RegisterFn } from '../../'
import { Auth, IPlaylistItem, getStatusId } from '../'
import { downloadPlaylistTracks } from './tracks'

const REQUIRED_SCOPES = new Set<string>([ 'playlist-read-private' ])

const URL = 'https://api.spotify.com/v1/me/playlists'
const SLICE_SIZE = 5
const FILENAME = 'playlists.csv'

export const registerPlaylistsHandler: RegisterFn = ({ requiredScopes, handlerMap }) => {
	for (const scope of REQUIRED_SCOPES) {
		requiredScopes.add(scope)
	}

	handlerMap[BaseDataType.PLAYLISTS] = downloadUserPlaylists
}

async function downloadUserPlaylists(user: string) {
	const dm = await UserDataWriter.new(BaseMusicService.SPOTIFY, user, FILENAME, USERS.musicServiceInfo[BaseMusicService.SPOTIFY].PLAYLISTS.headers)

	const statusTask = Status.for(getStatusId(user)).task(`${user}:playlists`, `Playlists:      ${user}`)
	const childTask = statusTask.addChild(`${user}:playlists:child`)

	const instance = await Auth.getUserAuthInstance(user, REQUIRED_SCOPES)
	const handler = new MultiPageFetcher(instance)
		.withSliceSize(SLICE_SIZE)
		.withStatusTask(statusTask)

	//let count = 0

	await handler.fetchAllPages<IPlaylistItem>(URL, async (item) => {
		dm.addRecord({
			spotify_id: item.id,
			name: item.name,
			description: item.description,
			public: item.public,
			owner_id: item.owner.id,
			owner_display_name: item.owner.display_name
		})

		childTask.reset()

		await downloadPlaylistTracks(instance, childTask, item)

		//count++
	})

	childTask.end()

	//console.log(`${count} playlists downloaded`)

	await dm.close()

	statusTask.end()
}
