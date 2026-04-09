import { CHAR, DataRecord, PLAYLISTS, PlaylistTrackRecord } from '../'

export function formatHeaders(headers: readonly string[]): string {
	return headers.join(',') + CHAR.NEWLINE
}

export function formatData<T extends string>(headers: readonly T[], data: DataRecord<T>): string {
	const values = headers.map((h): string => {
		let value = data[h]

		if (value === null || value === undefined) {
			value = ''
		}

		if (typeof value === 'number') {
			value = value.toFixed(0)
		}

		if (typeof value === 'boolean') {
			value = String(value)
		}

		value = value.replaceAll(CHAR.QUOTE, '\'')

		return value.includes(',') ? `${CHAR.QUOTE}${value}${CHAR.QUOTE}` : value
	})

	return values.join(',') + CHAR.NEWLINE
}

export function formatArtists(artists: { name: string }[]) {
	return artists.map((a) => a.name.replaceAll(',', '')).join(',')
}

export function formatPlaylistRecord(record: PlaylistTrackRecord): string {
	return formatData(PLAYLISTS.TRACKS.HEADERS, record)
}
