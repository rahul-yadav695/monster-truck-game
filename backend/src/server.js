import { createApp } from './app.js'
import { config } from './config.js'
import { store } from './store.js'

const app = createApp()

const server = app.listen(config.port, config.host, () => {
  const shown = config.host === '0.0.0.0' ? 'localhost' : config.host
  console.log(`Turbo Trucks API listening on http://${shown}:${config.port}`)
  console.log(`  data file: ${config.dataFile}`)
  console.log(`  profiles:  ${store.listProfiles().length}`)
})

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Set PORT to something else.`)
    process.exit(1)
  }
  throw err
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`\n${signal} received, saving and shutting down…`)
    server.close(() => store.flushSync())
  })
}
