import { MusicService } from '../../types'
import { downloadUserData as downloadUserSpotifyData } from './spotify'
import { DataType, Config } from './types'

export * from './types'

export async function download({ source: musicService, userTasks }: Config) {
	// Check that some action is required
	if (!Array.from(userTasks.entries()).some(([ user, dataTypes ]) => user.trim() !== '' && dataTypes.size > 0)) return

	switch (musicService) {
	case MusicService.SPOTIFY:
		await doSpotifyDownloads(userTasks)
		break
	default:
		throw new Error('attempted to download data from unsupported music service')
	}
}

async function doSpotifyDownloads(config: Map<string, Set<DataType>>) {
	for (const [ user, dataTypes ] of config) {
		await downloadUserSpotifyData(user, dataTypes)
	}
}
