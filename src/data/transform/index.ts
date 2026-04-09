import { DataType } from '../../types'
import { sortPlaylist } from './sort'
import { Config, ISortTask } from './types'

export * from './types'

export async function transform({ sorts }: Config) {
	await doSorts(sorts)
}

async function doSorts(sorts: Set<ISortTask>) {
	// Check that some action is required
	if (sorts.size === 0) return

	const tasks: Promise<void>[] = []

	for (const t of sorts) {
		switch (t.dataType) {
		case DataType.PLAYLIST_TRACKS:
			tasks.push(sortPlaylist(t.musicService, t.id))
		}
	}

	await Promise.all(tasks)
}
