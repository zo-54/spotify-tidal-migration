import csv from 'csv-parser'
import { FileHandle, open } from 'node:fs/promises'

import { Token, TokenType } from './token'

export { TokenType }

const FILENAME = 'tokens.csv'

enum Header {
	App = 'app',
	User = 'user_name',
	Scope = 'scope',
	Type = 'token_type',
	Token = 'token',
	Expiry = 'expiry_date'
}

export type ITokenRecord = {
	readonly [key in Header]: string
}

type State = 'new' | 'loading' | 'ready'

export class TokenManager {
	// ========== Static variables ==========
	private static state: State = 'new'
	private static readonly queue: (() => void)[] = []
	private static readonly tokens: Set<Token> = new Set<Token>()

	// ========== Static methods ==========
	public static for(app: string): TokenManager
	public static for(app: string, user: string, scopes: Set<string>): TokenManager
	public static for(app: string, user: string | null = null, scopes: Set<string> = new Set<string>()): TokenManager {
		return new TokenManager(app, user, scopes)
	}

	// ========== Private static methods ==========
	private static async save(token: Token): Promise<void> {
		await this.checkState()

		this.tokens.add(token)

		const f = await this.getTokensFileHandle()

		const line = Object.values(Header).map((h) => token[h])

		await f.write(line.join(',') + '\n')

		await f.close()
	}

	private static async getLatest(app: string, user: string | null, scopes: Set<string> | null, type: TokenType): Promise<string | null> {
		await this.checkState()

		let latest: Token | null = null

		for (const t of this.tokens) {
			if (!t.isFor(app, user) || !t.isType(type) || !t.hasScopes(scopes)) continue

			if (latest === null || t.expiresAfter(latest)) {
				latest = t
			}
		}

		return latest?.token ?? null
	}

	private static checkState(): Promise<void> {
		const init = async () => {
			const startTime = Date.now()

			const f = await this.getTokensFileHandle()

			const s = await f.stat()

			if (startTime <= s.birthtimeMs) {
				f.write(Object.values(Header).join(',') + '\n')
			}

			await this.loadAllFromFile(f)

			await f.close()

			for (const fn of this.queue) {
				fn()
			}
		}

		switch (this.state) {
		case 'ready':
			return this.purgeExpiredTokens()
		case 'new':
			return init()
		default:
			return new Promise<void>((resolve) => this.queue.push(resolve))
		}
	}

	private static loadAllFromFile(f: FileHandle): Promise<void> {
		return new Promise<void>((resolve) => {
			f.createReadStream()
				.pipe(csv({
					headers: Object.values(Header),
					skipLines: 1,
					mapHeaders: ({ header }) => header.trim(),
					mapValues: ({ value }) => value.trim()
				}))
				.on('data', (data) => {
					const record = Token.fromCSVRecord(data)

					if (record === null) return

					if (record.isExpired()) return

					this.tokens.add(record)
				})
				.on('end', () => {
					resolve()
				})
		})
	}

	private static async purgeExpiredTokens() {
		for (const t of this.tokens) {
			if (t.isExpired()) {
				this.tokens.delete(t)
			}
		}
	}

	private static getTokensFileHandle(): Promise<FileHandle> {
		return open(FILENAME, 'a+')
	}

	// ========== Instance variables ==========
	private app: string
	private user: string | null
	private scopes: Set<string> | null

	// ========== Constructor ==========
	private constructor(app: string)
	private constructor(app: string, user: string | null, scopes: Set<string> | string[] | null)
	private constructor(app: string, user: string | null = null, scopes: Set<string> | string[] | null = null) {
		this.app = app
		this.user = user
		this.scopes = user === null || scopes === null ? null : new Set<string>(Array.from(scopes))
	}

	// ========== Instance methods ==========
	add(type: TokenType, token: string): Promise<void>
	add(type: TokenType, token: string, expiry: Date): Promise<void>
	add(type: TokenType, token: string, expiry: Date | null = null): Promise<void> {
		const t = new Token(
			this.app,
			this.user,
			this.scopes,
			type,
			token,
			expiry
		)

		return TokenManager.save(t)
	}

	get(type: TokenType): Promise<string | null> {
		return TokenManager.getLatest(this.app, this.user, this.scopes, type)
	}

	async getAll(): Promise<Map<TokenType, string>> {
		const tokens = new Map<TokenType, string>()

		for (const t of Object.values(TokenType)) {
			const record = await TokenManager.getLatest(this.app, this.user, this.scopes, t)

			if (record !== null) tokens.set(t, record)
		}

		return tokens
	}
}
