import { MusicService } from '../../types'
import { uploadUserData as uploadTidalUserData } from './tidal'
import { Config, IUploadTask } from './types'

export * from './types'

export async function upload({ destination, userTasks }: Config) {
	// Check that some action is required
	if (!Array.from(userTasks.entries()).some(([ user, tasks ]) => user.trim() !== '' && tasks.dataTypes.size > 0)) return

	switch (destination) {
	case MusicService.TIDAL:
		await doTidalUploads(userTasks)
		break
	default:
		throw new Error('attempted to upload data to unsupported music service')
	}
}

async function doTidalUploads(config: Map<string, IUploadTask>) {
	for (const [ user, task ] of config) {
		await uploadTidalUserData(task.source, user, task.dataTypes)
	}
}
