import { MultiBar, SingleBar } from 'cli-progress'

const MAX_NAME_DISPLAY_LENGTH = 40
const LEVEL_NAME_INDENT = '  '
const BULLET = '‣ '

export class StatusTask {
	private id: string
	private bar: SingleBar
	private parent: MultiBar | StatusTask
	private children: Map<string, StatusTask> = new Map<string, StatusTask>()

	private get parentInfo(): { multiBar: MultiBar, level: number} {
		if (!this.parent) throw new Error('StatusTask not initialised yet, cannot get parent info')

		let multiBar: MultiBar | StatusTask = this.parent, level: number = 1

		while (multiBar instanceof StatusTask) {
			multiBar = multiBar.parent
			level++
		}

		return {
			multiBar,
			level
		}
	}

	private get multiBar(): MultiBar {
		return this.parentInfo.multiBar
	}

	private get level(): number {
		return this.parentInfo.level
	}

	constructor(id: string, parent: MultiBar | StatusTask)
	constructor(id: string, parent: MultiBar | StatusTask, name?: string)
	constructor(id: string, parent: MultiBar | StatusTask, total?: number)
	constructor(id: string, parent: MultiBar | StatusTask, name?: string, total?: number)
	constructor(id: string, parent: MultiBar | StatusTask, arg1: string | number | undefined = undefined, arg2: number = 0) {
		const name = typeof arg1 === 'string' && arg1.trim() ? arg1 : undefined
		const total = typeof arg1 === 'number' ? arg1 : arg2

		this.id = id
		this.parent = parent

		if (name) {
			this.bar = this.multiBar.create(total, 0, { name: this.padName(name), extraInfo: '' })
		} else {
			this.bar = this.multiBar.create(total, 0, { name: this.padName(''), extraInfo: '' })
		}
	}

	set name(name: string) {
		this.bar.update({ name: this.padName(name) })
	}

	set total(total: number) {
		this.bar.setTotal(total)
	}

	set extraInfo(info: string | undefined) {
		const extraInfo = info ?? ''

		this.bar.update({ extraInfo })
	}

	increment(): void {
		this.bar.increment()

		if (this.parent instanceof StatusTask) this.parent.bar.updateETA()
	}

	reset(): void {
		this.bar.start(0, 0, { name: this.padName(''), extraInfo: '' })
	}

	addChild(id: string): StatusTask
	addChild(id: string, name: string): StatusTask
	addChild(id: string, total: number): StatusTask
	addChild(id: string, name: string, total: number): StatusTask
	addChild(id: string, arg0: string | number | undefined = undefined, arg1: number | undefined = undefined): StatusTask {
		const name = typeof arg0 === 'string' && arg0.trim() ? arg0 : undefined
		const total = typeof arg0 === 'number' ? arg0 : arg1

		const t = new StatusTask(id, this, name, total)

		this.children.set(id, t)

		return t
	}

	removeChild(id: string): void {
		this.children.get(id)?.end()
	}

	end(): void {
		this.multiBar.remove(this.bar)

		if (this.parent instanceof StatusTask) {
			this.parent.children.delete(this.id)
		}

		for (const child of this.children.values()) {
			child.end()
		}
	}

	private padName(name: string): string {
		name = `${LEVEL_NAME_INDENT.repeat(this.level - 1)}${this.level >= 1 ? BULLET : ''}${name}`

		if (name.length > MAX_NAME_DISPLAY_LENGTH) name = name.slice(0, MAX_NAME_DISPLAY_LENGTH - 3) + '...'

		return name.padEnd(MAX_NAME_DISPLAY_LENGTH)
	}
}
