import { WriteStream } from 'node:fs'
import { FileHandle, open } from 'node:fs/promises'

import { ILogOptions } from './types'

const INDENTATION_STRING = '  '

let f: FileHandle
let w: WriteStream | null = null
let startTime: number = 0

let currIndentation: number = 0

async function init(): Promise<void> {
	f = await open(`log_${new Date().toISOString()}.txt`, 'w+')
	w = f.createWriteStream({ autoClose: false })
	startTime = Date.now()
}

function log(value: string): void
function log(value: string, options: ILogOptions): void
function log(value: string, { outputToConsole = true, outputToLogFile = true }: ILogOptions = {}): void {
	if (!w) throw new Error('Logging not initialised')

	if (outputToConsole) {
		console.log(value)
	}

	if (outputToLogFile) {
		w.write(`${getTimestamp()}${INDENTATION_STRING.repeat(currIndentation)}${value}\n`)
	}
}

function error(value: string | Error | undefined): void
function error(value: string | Error | undefined, options: ILogOptions): void
function error(value: string | Error | undefined, { outputToConsole = true, outputToLogFile = true }: ILogOptions = {}): void {
	if (!w) throw new Error('Logging not initialised')

	if (value === undefined) return

	if (outputToConsole) {
		console.error(value)
	}

	if (outputToLogFile) {
		w.write(`${getTimestamp()}${INDENTATION_STRING.repeat(currIndentation)}${value}\n`)
	}
}

function group(value: string): void
function group(value: string, options: ILogOptions): void
function group(value: string, { outputToConsole = true, outputToLogFile = true }: ILogOptions = {}): void {
	if (!w) throw new Error('Logging not initialised')

	if (outputToConsole) {
		console.group(value)
	}

	if (outputToLogFile) {
		w.write(`${getTimestamp()}${INDENTATION_STRING.repeat(currIndentation)}${value}\n`)

		currIndentation++
	}
}

function groupEnd(): void
function groupEnd(options: ILogOptions): void
function groupEnd({ outputToConsole = true, outputToLogFile = true }: ILogOptions = {}): void {
	if (!w) throw new Error('Logging not initialised')

	if (outputToConsole) {
		console.groupEnd()
	}

	if (outputToLogFile) {
		currIndentation--
	}
}

async function close(): Promise<void> {
	await f.close()
}

function getTimestamp(): string {
	const elapsed = Math.round((Date.now() - startTime) / 1000)

	const secs = elapsed % 60
	const mins = (elapsed - secs) / 60 % 60
	const hrs = (elapsed - mins * 60 - secs) / 3600 % 3600

	return `[${hrs.toString()}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}]${INDENTATION_STRING.repeat(4)}`.padStart(12)
}

export default {
	init,
	log,
	error,
	group,
	groupEnd,
	close
}
