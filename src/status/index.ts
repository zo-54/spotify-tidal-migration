import { MultiBar, Options, Presets } from 'cli-progress'

import Logger from './log'
import { StatusTask } from './task'

export { Logger, StatusTask }

const ETA_FORMAT = '{name}[{bar}] {percentage}%   (approx. {eta} secs remaining) {extraInfo}'
const TOTAL_FORMAT = '{name}[{bar}] {percentage}%   ({value} / {total}) {extraInfo}'

const DEFAULT_PRESET = Presets.shades_classic
const DEFAULT_OPTIONS: Options = {
	clearOnComplete: true,
	hideCursor: true,
	etaBuffer: 5000,
	emptyOnZero: true,
	autopadding: true
}

export class Status {
	private static activeInstance: Status | null = null

	static log(entry: string): void
	static log(target: 'console' | 'file', entry: string): void
	static log(arg0: string, arg1: string | undefined = undefined): void {
		const target = arg1 === undefined ? 'log' : (arg0 as 'console' | 'file')
		const entry = arg1 === undefined ? arg0 : arg1

		if (!entry.trim()) return

		if (target === 'console') {
			if (this.activeInstance) {
				this.activeInstance.log(entry)
			} else {
				Logger.log(entry, { outputToLogFile: false })
			}
		} else {
			Logger.log(entry, { outputToConsole: false })
		}
	}

	static for(id: string): Status {
		if (this.activeInstance && id === this.activeInstance.id) {
			return this.activeInstance
		} else if (!this.activeInstance) {
			return new Status(id)
		} else {
			throw new Error(`requested non-active status handler by id, active: ${this.activeInstance.id}, requested: ${id}`)
		}
	}

	private id: string
	private m: MultiBar
	private tasks: Map<string, StatusTask>
	private active: boolean

	constructor(id: string)
	constructor(id: string, title: string)
	constructor(id: string, showTotal: boolean)
	constructor(id: string, title: string, showTotal: boolean)
	constructor(id: string, arg1?: string | boolean, arg2?: boolean) {
		const title = typeof arg1 === 'string' ? arg1 : undefined
		const showTotal = typeof arg1 === 'boolean' ? arg1 : Boolean(arg2)

		const options = {
			...DEFAULT_OPTIONS,
			format: showTotal ? TOTAL_FORMAT : ETA_FORMAT
		}

		this.id = id
		this.m = new MultiBar(options, DEFAULT_PRESET)
		this.tasks = new Map<string, StatusTask>()
		this.active = true

		if (title) {
			this.log(title)
		}

		if (Status.activeInstance !== null && Status.activeInstance.active) {
			Status.activeInstance.end()
		}

		Status.activeInstance = this
	}

	end(): void {
		if (!this.active) return

		this.m.log('\tDone!\n')

		this.m.stop()
		this.active = false
	}

	private log(entry: string): void {
		if (!this.active) return

		if (!entry.trim()) return

		this.m.log(entry + '\n')
	}

	task(id: string): StatusTask
	task(id: string, name: string): StatusTask
	task(id: string, total: number): StatusTask
	task(id: string, name: string, total: number): StatusTask
	task(id: string, arg1: string | number | undefined = undefined, arg2: number | undefined = undefined): StatusTask {
		const name = typeof arg1 === 'string' ? arg1 : undefined
		const total = typeof arg1 === 'number' ? arg1 : arg2

		const t = this.tasks.get(id) ?? new StatusTask(id, this.m, name, total)

		this.tasks.set(id, t)

		return t
	}
}
