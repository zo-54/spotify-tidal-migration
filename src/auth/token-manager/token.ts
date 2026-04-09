import { ITokenRecord } from './'

export enum TokenType {
    bearer = 'Bearer',
    refresh = 'refresh'
}

function parseTokenType(token: string): TokenType {
	if (Object.values(TokenType).includes(token as TokenType)) {
		return token as TokenType
	}

	throw new Error(`Cannot parse token type, invalid type: ${token}`)
}

export class Token implements ITokenRecord {
	// ========== Static methods ==========
	public static fromCSVRecord(record: ITokenRecord): Token {
		const {
			app,
			user_name: userString,
			scope,
			token_type,
			token,
			expiry_date
		} = record

		const user = userString === '' ? null : userString
		const scopes = scope?.split(' ') ?? []
		const type = parseTokenType(token_type)
		const expiry = expiry_date === '' ? null : new Date(Date.parse(expiry_date))

		return new Token(app, user, scopes, type, token, expiry)
	}

	// ========== Instance variables ==========
	public readonly app: string
	public readonly token: string

	private readonly user: string | null
	private readonly scopes: Set<string>
	private readonly type: TokenType
	private readonly expiry: Date | null

	// ========== Constructor ==========
	constructor(
		app: string,
		user: string | null,
		scopes: string[] | Set<string> | null,
		type: TokenType,
		token: string,
		expiry: Date | null
	) {
		this.app = app
		this.user = user
		this.scopes = new Set<string>(Array.from(scopes ?? []))
		this.type = type
		this.token = token
		this.expiry = expiry
	}

	// ========== Instance methods ==========
	public get user_name(): string {
		return this.user ?? ''
	}

	public get scope(): string {
		return Array.from(this.scopes).join(' ')
	}

	public get token_type(): string {
		return this.type
	}

	public get expiry_date(): string {
		return this.expiry?.toISOString() ?? ''
	}

	public isFor(app: string, user: string | null): boolean {
		return this.app === app && this.user === user
	}

	public isType(type: TokenType): boolean {
		return this.type === type
	}

	public isExpired(): boolean {
		return !this.expiresAfter(Date.now())
	}

	public expiresAfter(expiry: Date): boolean
	public expiresAfter(expiry: number): boolean
	public expiresAfter(otherToken: Token): boolean
	public expiresAfter(otherExpiry: Date | number | Token): boolean {
		if (otherExpiry instanceof Date) otherExpiry = otherExpiry.getTime()

		if (otherExpiry instanceof Token) otherExpiry = otherExpiry.expiry?.getDate() ?? Infinity

		const thisExpiry = this.expiry?.getTime() ?? Infinity

		return thisExpiry > otherExpiry
	}

	public hasScopes(scopes: string[] | Set<string> | null): boolean {
		const otherScopes = new Set<string>(scopes)

		return otherScopes.isSubsetOf(this.scopes)
	}
}
