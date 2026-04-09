import { SERVICE as SPOTIFY_APP_NAME } from './spotify'

export type AppName = typeof SPOTIFY_APP_NAME

interface ITokenResponse {
    access_token: string
    token_type: string
    expires_in: number
}

export interface IAppTokenResponse extends ITokenResponse {
    token_type: 'Bearer'
}

export interface IUserTokenResponse extends ITokenResponse {
    token_type: 'Bearer'
    scope: string
    refresh_token: string
}
