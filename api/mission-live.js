import { neon } from '@neondatabase/serverless'
import crypto from 'node:crypto'

const sql = neon(process.env.DATABASE_URL)
const COOKIE = 'tg_session'
let schemaReady = null

const json = (res, status, data) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.end(JSON.stringify(data))
}
const cookies = req => Object.fromEntries((req.headers?.cookie || '').split(';').filter(Boolean).map(v => {
  const i = v.indexOf('=')
  return [v.slice(0, i).trim(), decodeURIComponent(v.slice(i + 1))]
}))
const hash = value => crypto.createHash('sha256').update(value).digest('hex')
const body = req => new Promise((resolve, reject) => {
  let raw = ''
  req.on('data', chunk => {
    raw += chunk
    if (raw.length > 150_000) reject(new Error('Payload muito grande.'))
  })
  req.on('end', () => {
    try { resolve(raw ? JSON.parse(raw) : {}) } catch (e) { reject(e) }
  })
  req.on('error', reject)
})
const clamp = (v, min, max, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const clean = (v, max = 500) => String(v ?? '').trim().slice(0, max)
const validPoint = (lat, lng) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) &&
  Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180
const distanceMeters = (aLat, aLng, bLat, bLng) => {
  const rad = n => n * Math.PI / 180
  const dLat = rad(bLat - aLat), dLng = rad(bLng - aLng)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

async function currentUser(req) {
  const token = cookies(req)[COOKIE]
  if (!token) return null
  const rows = await sql`
    SELECT o.id,o.nickname,o.name,o.rank,o.role,o.photo_url,o.active
    FROM sessions s JOIN operators o ON o.id=s.operator_id
    WHERE s.token_hash=${hash(token)} AND s.expires_at>now() AND o.active=true
    LIMIT 1`
  return rows[0] || null
}
async function requireOperator(req, res) {
  const user = await currentUser(req)
  if (!user) { json(res, 401, { error: 'Faça login.' }); return null }
  if (!['operator', 'commander'].includes(user.role)) {
    json(res, 403, { error: 'Acesso restrito aos operadores.' }); return null
  }
  return user
}
async function requireCommander(req, res) {
  const user = await requireOperator(req, res)
  if (!user) return null
  if (user.role !== 'commander') {
    json(res, 403, { error: 'Ação exclusiva do comandante.' })
    return null
  }
  return user
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS game_live_locations (
          game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
          operator_id UUID NOT NULL REFERENCES operators(id) ON DELETE CASCADE,
          latitude DOUBLE PRECISION NOT NULL,
          longitude DOUBLE PRECISION NOT NULL,
          accuracy_m DOUBLE PRECISION,
          heading DOUBLE PRECISION,
          speed_mps DOUBLE PRECISION,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (game_id, operator_id)
        )`
      await sql`CREATE INDEX IF NOT EXISTS game_live_locations_updated_idx ON game_live_locations(game_id, updated_at DESC)`
      await sql`
        CREATE TABLE IF NOT EXISTS game_mission_objectives (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT,
          team_code TEXT NOT NULL DEFAULT 'BOTH' CHECK (team_code IN ('A','B','BOTH')),
          points INTEGER NOT NULL DEFAULT 10 CHECK (points BETWEEN 0 AND 1000),
          qr_token TEXT NOT NULL UNIQUE,
          latitude DOUBLE PRECISION,
          longitude DOUBLE PRECISION,
          radius_m INTEGER NOT NULL DEFAULT 40 CHECK (radius_m BETWEEN 10 AND 1000),
          active BOOLEAN NOT NULL DEFAULT TRUE,
          created_by UUID REFERENCES operators(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`
      await sql`CREATE INDEX IF NOT EXISTS game_mission_objectives_game_idx ON game_mission_objectives(game_id, active, created_at)`
      await sql`
        CREATE TABLE IF NOT EXISTS game_mission_objective_completions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          objective_id UUID NOT NULL REFERENCES game_mission_objectives(id) ON DELETE CASCADE,
          game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
          team_code TEXT NOT NULL CHECK (team_code IN ('A','B')),
          completed_by UUID REFERENCES operators(id) ON DELETE SET NULL,
          completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (objective_id, team_code)
        )`
      await sql`CREATE INDEX IF NOT EXISTS game_objective_completions_game_idx ON game_mission_objective_completions(game_id, completed_at DESC)`
      await sql`
        CREATE TABLE IF NOT EXISTS game_live_sightings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
          operator_id UUID NOT NULL REFERENCES operators(id) ON DELETE CASCADE,
          team_code TEXT NOT NULL CHECK (team_code IN ('A','B')),
          latitude DOUBLE PRECISION NOT NULL,
          longitude DOUBLE PRECISION NOT NULL,
          enemy_count INTEGER NOT NULL DEFAULT 1 CHECK (enemy_count BETWEEN 1 AND 50),
          note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes')
        )`
      await sql`CREATE INDEX IF NOT EXISTS game_live_sightings_active_idx ON game_live_sightings(game_id, team_code, expires_at DESC)`
    })().catch(error => {
      schemaReady = null
      throw error
    })
  }
  return schemaReady