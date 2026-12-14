import express from 'express'
import cors from 'cors'

const app = express()
app.disable('x-powered-by')
app.use(cors({ origin: process.env.CORS_ORIGIN ? [process.env.CORS_ORIGIN] : false }))
app.use(express.json({ limit: '64kb' }))

const key = process.env.HEVY_API_KEY
const allowed = [
  /^\/v1\/workouts(?:\/[^/]+)?$/,
  /^\/v1\/exercise_history(?:\/[^/]+)?$/,
  /^\/v1\/body_measurements(?:\/[^/]+)?$/,
]

app.use('/api/hevy', async (req, res) => {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Only GET requests are allowed' })
    return
  }
  if (!key) {
    res.status(503).json({ error: 'HEVY_API_KEY is not configured' })
    return
  }
  const upstreamPath = req.url.split('?')[0]
  if (!allowed.some((pattern) => pattern.test(upstreamPath))) {
    res.status(404).json({ error: 'Endpoint is not allowlisted' })
    return
  }
  const upstreamUrl = `https://api.hevyapp.com${upstreamPath}${req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''}`
  try {
    const response = await fetch(upstreamUrl, {
      headers: { 'api-key': key, accept: 'application/json' },
    })
    res.status(response.status)
    res.setHeader('cache-control', 'no-store')
    res.type('application/json').send(await response.text())
  } catch {
    res.status(502).json({ error: 'Hevy API is temporarily unavailable' })
  }
})

const port = Number(process.env.PORT ?? 8787)
app.listen(port, () => console.log(`Hevy read-only proxy listening on port ${port}`))
