import { DataReader, DataRecord } from '../../store'

export async function sort<T extends string>(
	data: Buffer,
	{ createReader, isBefore, format }: {
		createReader: (data: Buffer) => DataReader<T>,
		isBefore: (pivot: DataRecord<T, string>, value: DataRecord<T, string>) => boolean,
		format: (record: DataRecord<T, string>) => string
	}
) {
	const reader = createReader(data)

	const {
		pivot,
		beforePivot: before,
		afterPivot: after
	} = await split(reader, isBefore, format)

	await reader.close()

	if (before.items > 1) await sort(before.data, { createReader, isBefore, format })
	if (after.items > 1) await sort(after.data, { createReader, isBefore, format })

	const combined = Buffer.concat([ before.data, pivot, after.data ])

	combined.copy(data)
}

interface ISplitResult {
	pivot: Buffer
	beforePivot: {
		data: Buffer
		items: number
	}
	afterPivot: {
		data: Buffer
		items: number
	}
}

export async function split<T extends string>(
	reader: DataReader<T>,
	shouldSortBefore: (pivot: DataRecord<T, string>, record: DataRecord<T, string>) => boolean,
	format: (record: DataRecord<T, string>) => string
): Promise<ISplitResult> {
	let pivot: DataRecord<T, string> | undefined = undefined

	let before = Buffer.from(''), beforeCount = 0
	let after = Buffer.from(''), afterCount = 0

	await reader.forEach((data) => {
		if (!pivot) {
			pivot = data
		} else {
			const line = Buffer.from(format(data))

			if (shouldSortBefore(pivot, data)) {
				before = Buffer.concat([ before, line ])
				beforeCount++
			} else {
				after = Buffer.concat([ after, line ])
				afterCount++
			}
		}
	})

	if (!pivot) throw new Error('no pivot found')

	return {
		pivot: Buffer.from(format(pivot)),
		beforePivot: {
			data: before,
			items: beforeCount
		},
		afterPivot: {
			data: after,
			items: afterCount
		}
	}
}
