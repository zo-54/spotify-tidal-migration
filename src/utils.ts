import { getRandomValues } from 'node:crypto'

export function generateRandomString(len: number = 16): string {
	const opts = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

	if (len > 128) len = 128

	if (len < 0) len = 0

	if (len === 0) return ''

	const values = getRandomValues(new Uint8Array(len))
	const chars = Array.from(values).map((v): string => opts[v % opts.length])

	return chars.join('')
}

export function base64URLEncode(value: string): string {
	return value
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=/g, '')
}

export function stripPunctation(value: string): string {
	return value.replaceAll(/[^a-zA-Z0-0 ]+/g, '')
}

/*
export function registerHandler(curr: IRegistrations, dataType: DataType, { requiredScopes, handler }: IHandlerInfo) {
	for (const s of requiredScopes) {
		curr.requiredScopes.add(s)
	}

	curr.handlerMap[dataType] = handler
}
*/
