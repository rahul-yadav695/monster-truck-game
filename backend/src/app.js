import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import cors from 'cors'
import { config, ROOT } from './config.js'
import { api } from './routes.js'
import { rateLimit, notFound, errorHandler } from './middleware.js'

const CLIENT_DIST = path.resolve(ROOT, '..', 'frontend', 'dist')

export function createApp ({ serveClient = true } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(cors({
    origin (origin, cb) {
      // no Origin header = same-origin, curl, or the Vite dev proxy
      if (!origin || config.allowedOrigins.includes(origin)) return cb(null, true)
      cb(new Error(`origin not allowed: ${origin}`))
    },
    methods: ['GET', 'PUT', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Player-Id'],
    maxAge: 86_400
  }))

  app.use(express.json({ limit: config.bodyLimit }))
  app.use('/api', rateLimit(), api)

  // Serve the built client when it exists, so `npm start` alone gives a
  // playable game in production. In dev, Vite serves it instead.
  if (serveClient && fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
    app.use(express.static(CLIENT_DIST, { maxAge: '1h', index: false }))
    app.get(/^\/(?!api\/).*/, (req, res, next) => {
      if (req.method !== 'GET') return next()
      res.sendFile(path.join(CLIENT_DIST, 'index.html'))
    })
  }

  app.use(notFound)
  app.use(errorHandler)
  return app
}
