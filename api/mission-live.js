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
}

async function gameRow(gameId) {
  return (await sql`
    SELECT g.id,g.title,g.game_date,g.game_time,g.status,g.location,g.maps_url,
      gf.name AS field_name,gf.address AS field_address,gf.maps_url AS field_maps_url,
      gm.team_a_name,gm.team_b_name
    FROM games g
    LEFT JOIN game_fields gf ON gf.id=g.field_id
    LEFT JOIN game_missions gm ON gm.game_id=g.id
    WHERE g.id=${gameId}
    LIMIT 1`)[0] || null
}

async function memberRow(gameId, user) {
  return (await sql`
    SELECT mm.team_code,o.nickname,o.name,o.rank,o.photo_url
    FROM game_mission_members mm
    JOIN operators o ON o.id=mm.operator_id
    JOIN game_participants gp ON gp.game_id=mm.game_id AND gp.operator_id=mm.operator_id
    WHERE mm.game_id=${gameId} AND mm.operator_id=${user.id}
      AND mm.team_code IN ('A','B') AND gp.response IN ('going','attended') AND o.active=true
    LIMIT 1`)[0] || null
}

async function activeGameFor(user) {
  if (user.role === 'commander') {
    return (await sql`
      SELECT g.id FROM games g
      WHERE g.status='em_andamento'
      ORDER BY g.game_date DESC,g.game_time DESC NULLS LAST
      LIMIT 1`)[0]?.id || null
  }
  return (await sql`
    SELECT g.id FROM games g
    JOIN game_participants gp ON gp.game_id=g.id AND gp.operator_id=${user.id}
    JOIN game_mission_members mm ON mm.game_id=g.id AND mm.operator_id=${user.id}
    WHERE g.status='em_andamento'
      AND gp.response IN ('going','attended')
      AND mm.team_code IN ('A','B')
    ORDER BY g.game_date DESC,g.game_time DESC NULLS LAST
    LIMIT 1`)[0]?.id || null
}

async function stateFor(gameId, user) {
  const game = await gameRow(gameId)
  if (!game) return { error: 'Jogo não encontrado.', status: 404 }
  if (['finalizado', 'cancelado'].includes(String(game.status || ''))) {
    if (user.role !== 'commander') return { error: 'Esta operação não está mais ativa.', status: 409 }
  }
  let member = null
  if (user.role !== 'commander') {
    member = await memberRow(gameId, user)
    if (!member) return { error: 'Você precisa estar escalado no Time A ou B desta operação.', status: 403 }
  }

  if (game.status !== 'em_andamento') {
    await sql`DELETE FROM game_live_locations WHERE game_id=${gameId}`
  } else {
    await sql`DELETE FROM game_live_locations WHERE game_id=${gameId} AND updated_at < now() - interval '10 minutes'`
  }

  const [locations, objectives, sightings, roster] = await Promise.all([
    sql`
      SELECT l.operator_id,l.latitude,l.longitude,l.accuracy_m,l.heading,l.speed_mps,l.updated_at,
        o.nickname,o.name,o.rank,o.photo_url,mm.team_code
      FROM game_live_locations l
      JOIN operators o ON o.id=l.operator_id AND o.active=true
      JOIN game_mission_members mm ON mm.game_id=l.game_id AND mm.operator_id=l.operator_id
      JOIN game_participants gp ON gp.game_id=mm.game_id AND gp.operator_id=mm.operator_id
      WHERE l.game_id=${gameId} AND l.updated_at > now() - interval '3 minutes'
        AND mm.team_code IN ('A','B') AND gp.response IN ('going','attended')
      ORDER BY mm.team_code,o.nickname`,
    sql`
      SELECT obj.id,obj.title,obj.description,obj.team_code,obj.points,obj.qr_token,
        obj.latitude,obj.longitude,obj.radius_m,obj.active,obj.created_at,
        COALESCE((SELECT json_agg(json_build_object(
          'team_code',c.team_code,'completed_at',c.completed_at,
          'completed_by',COALESCE(op.nickname,op.name,'Operador')
        ) ORDER BY c.team_code) FROM game_mission_objective_completions c
          LEFT JOIN operators op ON op.id=c.completed_by WHERE c.objective_id=obj.id),'[]'::json) AS completions
      FROM game_mission_objectives obj
      WHERE obj.game_id=${gameId} AND obj.active=true
      ORDER BY obj.created_at ASC`,
    game.status === 'em_andamento' ? sql`
      SELECT s.id,s.latitude,s.longitude,s.enemy_count,s.note,s.team_code,s.created_at,s.expires_at,
        COALESCE(o.nickname,o.name,'Operador') AS reported_by
      FROM game_live_sightings s JOIN operators o ON o.id=s.operator_id
      WHERE s.game_id=${gameId} AND s.expires_at>now()
        AND (${user.role === 'commander'} OR s.team_code=${member?.team_code || 'A'})
      ORDER BY s.created_at DESC LIMIT 40` : Promise.resolve([]),
    sql`
      SELECT o.id,o.nickname,o.name,o.rank,o.photo_url,mm.team_code
      FROM game_mission_members mm JOIN operators o ON o.id=mm.operator_id
      JOIN game_participants gp ON gp.game_id=mm.game_id AND gp.operator_id=mm.operator_id
      WHERE mm.game_id=${gameId} AND mm.team_code IN ('A','B')
        AND gp.response IN ('going','attended') AND o.active=true
      ORDER BY mm.team_code,o.nickname`
  ])

  const completions = objectives.flatMap(obj => {
    const rows = Array.isArray(obj.completions) ? obj.completions : []
    return rows.map(row => ({ objective_id: obj.id, ...row }))
  })
  const scoreA = completions.filter(x => x.team_code === 'A').reduce((sum, x) => {
    const obj = objectives.find(o => String(o.id) === String(x.objective_id))
    return sum + Number(obj?.points || 0)
  }, 0)
  const scoreB = completions.filter(x => x.team_code === 'B').reduce((sum, x) => {
    const obj = objectives.find(o => String(o.id) === String(x.objective_id))
    return sum + Number(obj?.points || 0)
  }, 0)

  return {
    game,
    status: game.status,
    active: game.status === 'em_andamento',
    team_code: member?.team_code || null,
    team_name: member?.team_code === 'A' ? (game.team_a_name || 'Time Alpha') : member?.team_code === 'B' ? (game.team_b_name || 'Time Bravo') : null,
    locations,
    objectives,
    sightings,
    roster,
    score: { A: scoreA, B: scoreB },
    can_manage: user.role === 'commander'
  }
}

export default async function handler(req, res) {
  try {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204
      return res.end()
    }
    await ensureSchema()
    const user = await requireOperator(req, res)
    if (!user) return
    const url = new URL(req.url, 'http://localhost')
    const action = url.searchParams.get('action') || 'state'

    if (action === 'active' && req.method === 'GET') {
      const gameId = await activeGameFor(user)
      if (!gameId) return json(res, 200, { active: false })
      const state = await stateFor(gameId, user)
      if (state.error) return json(res, state.status, { error: state.error })
      return json(res, 200, state)
    }

    if (action === 'state' && req.method === 'GET') {
      const gameId = url.searchParams.get('game_id') || await activeGameFor(user)
      if (!gameId) return json(res, 200, { active: false })
      const state = await stateFor(gameId, user)
      if (state.error) return json(res, state.status, { error: state.error })
      return json(res, 200, state)
    }

    if (action === 'location' && req.method === 'POST') {
      const b = await body(req), gameId = clean(b.game_id, 64)
      if (!gameId) return json(res, 400, { error: 'Jogo não informado.' })
      const game = await gameRow(gameId)
      if (!game) return json(res, 404, { error: 'Jogo não encontrado.' })
      if (game.status !== 'em_andamento') return json(res, 409, { error: 'O compartilhamento só fica disponível durante uma operação ativa.' })
      const member = await memberRow(gameId, user)
      if (!member) return json(res, 403, { error: 'Você não está escalado nos Times A/B desta operação.' })
      if (b.enabled === false) {
        await sql`DELETE FROM game_live_locations WHERE game_id=${gameId} AND operator_id=${user.id}`
        return json(res, 200, { ok: true, sharing: false })
      }
      if (!validPoint(b.latitude, b.longitude)) return json(res, 400, { error: 'Localização inválida.' })
      await sql`
        INSERT INTO game_live_locations(game_id,operator_id,latitude,longitude,accuracy_m,heading,speed_mps,updated_at)
        VALUES(${gameId},${user.id},${Number(b.latitude)},${Number(b.longitude)},
          ${clamp(b.accuracy,0,5000,null)},${clamp(b.heading,0,360,null)},${clamp(b.speed,0,100,null)},now())
        ON CONFLICT(game_id,operator_id) DO UPDATE SET
          latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,accuracy_m=EXCLUDED.accuracy_m,
          heading=EXCLUDED.heading,speed_mps=EXCLUDED.speed_mps,updated_at=now()`
      return json(res, 200, { ok: true, sharing: true })
    }

    if (action === 'create-objective' && req.method === 'POST') {
      const commander = await requireCommander(req, res)
      if (!commander) return
      const b = await body(req), gameId = clean(b.game_id, 64), title = clean(b.title, 100)
      if (!gameId || !title) return json(res, 400, { error: 'Informe o jogo e o nome do objetivo.' })
      const game = await gameRow(gameId)
      if (!game) return json(res, 404, { error: 'Jogo não encontrado.' })
      if (['finalizado','cancelado'].includes(game.status)) return json(res, 409, { error: 'Não é possível adicionar objetivos a uma operação encerrada.' })
      const team = ['A','B','BOTH'].includes(b.team_code) ? b.team_code : 'BOTH'
      const points = Math.round(clamp(b.points,0,1000,10))
      const hasLat = b.latitude !== '' && b.latitude != null
      const hasLng = b.longitude !== '' && b.longitude != null
      if (hasLat !== hasLng || (hasLat && !validPoint(b.latitude,b.longitude))) {
        return json(res, 400, { error: 'Informe latitude e longitude válidas juntas, ou deixe ambas vazias.' })
      }
      const token = crypto.randomBytes(18).toString('base64url')
      const row = (await sql`
        INSERT INTO game_mission_objectives(game_id,title,description,team_code,points,qr_token,latitude,longitude,radius_m,created_by)
        VALUES(${gameId},${title},${clean(b.description,500)||null},${team},${points},${token},
          ${hasLat?Number(b.latitude):null},${hasLng?Number(b.longitude):null},
          ${Math.round(clamp(b.radius_m,10,1000,40))},${commander.id})
        RETURNING id,title,description,team_code,points,qr_token,latitude,longitude,radius_m,active,created_at`)
      return json(res, 201, { ok: true, objective: row[0] })
    }

    if (action === 'delete-objective' && req.method === 'POST') {
      const commander = await requireCommander(req, res)
      if (!commander) return
      const b = await body(req), gameId = clean(b.game_id,64), id = clean(b.objective_id,64)
      if (!gameId || !id) return json(res, 400, { error: 'Objetivo não informado.' })
      const done = (await sql`SELECT id FROM game_mission_objective_completions WHERE objective_id=${id} LIMIT 1`)[0]
      if (done) {
        await sql`UPDATE game_mission_objectives SET active=false WHERE id=${id} AND game_id=${gameId}`
        return json(res, 200, { ok: true, archived: true })
      }
      await sql`DELETE FROM game_mission_objectives WHERE id=${id} AND game_id=${gameId}`
      return json(res, 200, { ok: true })
    }

    if (action === 'complete-objective' && req.method === 'POST') {
      const b = await body(req), gameId = clean(b.game_id,64), token = clean(b.qr_token,120)
      if (!gameId || !token) return json(res, 400, { error: 'QR Code ou jogo não informado.' })
      const game = await gameRow(gameId)
      if (!game) return json(res, 404, { error: 'Jogo não encontrado.' })
      if (game.status !== 'em_andamento') return json(res, 409, { error: 'A operação não está em andamento.' })
      const member = await memberRow(gameId,user)
      if (!member) return json(res, 403, { error: 'Você não está escalado nos Times A/B desta operação.' })
      const obj = (await sql`
        SELECT * FROM game_mission_objectives
        WHERE game_id=${gameId} AND qr_token=${token} AND active=true LIMIT 1`)[0]
      if (!obj) return json(res, 404, { error: 'QR Code inválido ou objetivo desativado.' })
      if (obj.team_code !== 'BOTH' && obj.team_code !== member.team_code) {
        return json(res, 403, { error: 'Este objetivo pertence ao outro time.' })
      }
      if (obj.latitude != null && obj.longitude != null) {
        if (!validPoint(b.latitude,b.longitude)) return json(res, 400, { error: 'Ative o GPS para validar este ponto.' })
        const accuracy = clamp(b.accuracy,0,5000,9999)
        if (accuracy > 100) return json(res, 409, { error: 'A precisão do GPS está baixa. Aguarde melhorar e tente novamente.' })
        const distance = distanceMeters(Number(obj.latitude),Number(obj.longitude),Number(b.latitude),Number(b.longitude))
        if (distance > Number(obj.radius_m || 40)) {
          return json(res, 403, { error: `Você está a ${Math.round(distance)} m do objetivo. Aproxime-se do ponto de QR Code.` })
        }
      }
      const inserted = await sql`
        INSERT INTO game_mission_objective_completions(objective_id,game_id,team_code,completed_by)
        VALUES(${obj.id},${gameId},${member.team_code},${user.id})
        ON CONFLICT(objective_id,team_code) DO NOTHING
        RETURNING id`
      if (!inserted.length) {
        return json(res, 200, { ok: true, already: true, message: 'Este time já concluiu o objetivo.' })
      }
      return json(res, 200, { ok: true, points: Number(obj.points)||0, message: 'Objetivo concluído! Pontos adicionados ao time.' })
    }

    if (action === 'sighting' && req.method === 'POST') {
      const b = await body(req), gameId = clean(b.game_id,64)
      if (!gameId || !validPoint(b.latitude,b.longitude)) return json(res, 400, { error: 'Localização do avistamento inválida.' })
      const game = await gameRow(gameId)
      if (!game) return json(res, 404, { error: 'Jogo não encontrado.' })
      if (game.status !== 'em_andamento') return json(res, 409, { error: 'A operação não está em andamento.' })
      const member = await memberRow(gameId,user)
      if (!member) return json(res, 403, { error: 'Você não está escalado nos Times A/B desta operação.' })
      const count = Math.round(clamp(b.enemy_count,1,50,1))
      const note = clean(b.note,200)||null
      const row = (await sql`
        INSERT INTO game_live_sightings(game_id,operator_id,team_code,latitude,longitude,enemy_count,note)
        VALUES(${gameId},${user.id},${member.team_code},${Number(b.latitude)},${Number(b.longitude)},${count},${note})
        RETURNING id,created_at,expires_at`)[0]
      return json(res, 201, { ok: true, sighting: row, visible_to: member.team_code })
    }

    if (action === 'control' && req.method === 'POST') {
      const commander = await requireCommander(req, res)
      if (!commander) return
      const b = await body(req), gameId = clean(b.game_id,64), command = clean(b.command,20)
      if (!gameId) return json(res, 400, { error: 'Jogo não informado.' })
      const game = await gameRow(gameId)
      if (!game) return json(res, 404, { error: 'Jogo não encontrado.' })
      if (command === 'start' || command === 'resume') {
        if (['finalizado','cancelado'].includes(game.status)) return json(res, 409, { error: 'Esta operação já foi encerrada.' })
        const counts = await sql`
          SELECT count(*) FILTER (WHERE team_code='A')::int AS a,
                 count(*) FILTER (WHERE team_code='B')::int AS b
          FROM game_mission_members WHERE game_id=${gameId} AND team_code IN ('A','B')`
        if (!Number(counts[0]?.a||0) || !Number(counts[0]?.b||0)) {
          return json(res, 409, { error: 'Antes de iniciar, sorteie ou distribua operadores nos Times A e B.' })
        }
        await sql`UPDATE games SET status='em_andamento' WHERE id=${gameId}`
        return json(res, 200, { ok: true, status: 'em_andamento' })
      }
      if (command === 'pause') {
        if (game.status !== 'em_andamento') return json(res, 409, { error: 'A operação não está em andamento.' })
        await sql`UPDATE games SET status='preparacao' WHERE id=${gameId}`
        await sql`DELETE FROM game_live_locations WHERE game_id=${gameId}`
        return json(res, 200, { ok: true, status: 'preparacao' })
      }
      return json(res, 400, { error: 'Comando de operação inválido.' })
    }

    return json(res, 404, { error: 'Ação da operação ao vivo não encontrada.' })
  } catch (error) {
    console.error('mission-live', error)
    return json(res, 500, { error: error?.message || 'Erro na operação ao vivo.' })
  }
}
