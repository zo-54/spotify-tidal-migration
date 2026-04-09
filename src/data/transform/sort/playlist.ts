import { SortMusicService } from '../types'
import { formatPlaylistRecord, PlaylistReader, PlaylistTrackRecord, PlaylistWriter } from '../../store'
import { sort } from './sort'

const maxFileBytes = 1 << 24 // 16 MB

export async function sortPlaylist(musicService: SortMusicService, playlistId: string) {
	//console.group('Sorting playlist alphabetically...')

	const tracks = await getDataFromFile(musicService, playlistId)

	await sort(
		tracks,
		{
			createReader: PlaylistReader.from,
			isBefore: trackIsBeforeAlphabetically,
			format: formatPlaylistRecord
		}
	)

	const writer = await PlaylistWriter.new(musicService, playlistId)
	const reader = PlaylistReader.from(tracks)

	await reader.forEach((track) => {
		writer.addRecord(track)
	})

	await writer.close()
	await reader.close()

	//console.log('Sort complete!')

	//console.groupEnd()
}

async function getDataFromFile(musicService: SortMusicService, playlistId: string): Promise<Buffer> {
	const reader = await PlaylistReader.open(musicService, playlistId)

	const fileBytes = reader.byteLength - reader.headerRowByteLength

	if (fileBytes > maxFileBytes) throw new Error('exceeded max file size for sorting playlist')

	const tracks = Buffer.alloc(fileBytes)

	await reader.readInto(tracks)
	await reader.close()

	return tracks
}

function trackIsBeforeAlphabetically(pivot: PlaylistTrackRecord, record: PlaylistTrackRecord): boolean {
	const mainArtistA = pivot.artists.split(',')[0].toUpperCase()
	const mainArtistB = record.artists.split(',')[0].toUpperCase()

	const artistCompare = mainArtistA.localeCompare(mainArtistB)

	if (artistCompare !== 0) return artistCompare > 0

	return pivot.name.toUpperCase().localeCompare(record.name.toUpperCase()) > 0
}
