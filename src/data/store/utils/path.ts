import { join } from 'node:path'

import { IDataFileInfo } from '../types'

const DATA_BASE_DIR = 'data'

export function getFilepath(...pathParts: string[]): IDataFileInfo {
	const filename = pathParts.pop()

	if (!filename) throw new Error('no path supplied to data manager')
	if (!filename.endsWith('.csv')) throw new Error('must provide filename ending in ".csv" to data manager')

	const dir = join(DATA_BASE_DIR, ...pathParts)

	const filepath = join(dir, filename)

	return { dir, filepath }
}
