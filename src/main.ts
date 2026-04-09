import { config } from './config'
import { Download, Transform, Upload } from './data'
import Logger from './status/log'

async function main() {
	// Set up logging
	await Logger.init()

	// Download
	await Download.download(config.download)

	// Transform
	await Transform.transform(config.transform)

	// Upload
	await Upload.upload(config.upload)

	// End logging
	await Logger.close()
}

main().then(() => {
	Logger.log('Complete!')

	process.exit(0)
})
