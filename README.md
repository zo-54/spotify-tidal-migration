# Spotify to Tidal music collection migration

I wrote this application to download collection information from Spotify and upload it to Tidal because my partner wanted to switch services and I told her we could save money on migration.

This solution is not 100% complete and has some flaws, but it was successful enough for us when we used it.

I have developed this with extensibility in mind, so implementation for the reverse process and for other music services is certainly possible in future.

## Prerequisites

Developer projects must be created for both Spotify and Tidal with the appropriate permissions (see code base for specific permissions required).

The `spotify-credentials.txt` and `tidal-credentials` files will need to be created, and the entire contents of each file should be:

```
<CLIENT_ID>:<CLIENT_SECRET>
```

using the respective information from each service.

## Authenticating

Upon running the script using `npm start`, the application will request that each user specified in the `config.ts` file will be required to log in to the service with their account.

Subsequent authentications will be performed with refresh tokens unless the permissions required by the app change.
