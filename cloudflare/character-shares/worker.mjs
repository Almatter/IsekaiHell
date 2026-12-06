const SITE_ORIGIN = 'https://almatter.github.io';
const MAX_PACKED_BYTES = 512 * 1024;
const EDIT_KEY = /^Bearer ([A-Za-z0-9_-]{43})$/;
const SECONDS_PER_HOUR = 3600;

function respond(body, status, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': SITE_ORIGIN,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers
    }
  });
}

async function editKeyHash(request) {
  const match = EDIT_KEY.exec(request.headers.get('Authorization') || '');
  if (!match) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(match[1]));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readSnapshot(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_PACKED_BYTES) return null;
  const reader = request.body.getReader();
  const snapshot = new Uint8Array(MAX_PACKED_BYTES);
  let length = 0;
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      if (length + value.length > snapshot.length) {
        await reader.cancel();
        return null;
      }
      snapshot.set(value, length);
      length += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  if (length < 2 || (snapshot[0] !== 0 && snapshot[0] !== 1)) return null;
  return snapshot.buffer.slice(0, length);
}

async function trackAccess(db, id, lastAccessed, now) {
  const hourStart = now - now % SECONDS_PER_HOUR;
  if (lastAccessed !== null && lastAccessed >= hourStart) return;
  await db.prepare(`
    UPDATE character_shares SET last_accessed_at = ?
    WHERE id = ? AND (last_accessed_at IS NULL OR last_accessed_at < ?)
  `).bind(now, id, hourStart).run();
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    const route = /^\/characters\/([A-Za-z0-9_-]{22})$/.exec(new URL(request.url).pathname);
    if (!route) return respond('Character not found.', 404);
    if (origin && origin !== SITE_ORIGIN) return respond('Origin not allowed.', 403);
    if (request.method === 'OPTIONS') return respond(null, 204, {
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400'
    });
    const [, id] = route;
    try {
      if (request.method === 'GET') {
        const authorized = request.headers.has('Authorization');
        const hash = authorized ? await editKeyHash(request) : null;
        if (authorized && !hash) return respond('Invalid edit link.', 403);
        const query = authorized
          ? env.SHARES.prepare('SELECT snapshot, last_accessed_at FROM character_shares WHERE id = ? AND edit_key_hash = ?').bind(id, hash)
          : env.SHARES.prepare('SELECT snapshot, last_accessed_at FROM character_shares WHERE id = ?').bind(id);
        const row = await query.first();
        if (!row) return respond(authorized ? 'Invalid edit link.' : 'Character not found.', authorized ? 403 : 404);
        const now = Math.floor(Date.now() / 1000);
        ctx.waitUntil(trackAccess(env.SHARES, id, row.last_accessed_at, now).catch(error => {
          console.error('Could not record character-sheet access.', error);
        }));
        return respond(new Uint8Array(row.snapshot), 200, {'Content-Type': 'application/octet-stream'});
      }
      if (request.method !== 'PUT' && request.method !== 'DELETE') return respond('Method not allowed.', 405);
      const hash = await editKeyHash(request);
      if (!hash) return respond('An edit key is required.', 403);
      const {success} = await env.PUBLISH_LIMIT.limit({key: request.headers.get('CF-Connecting-IP') || 'unknown'});
      if (!success) return respond('Too many requests. Try again in a minute.', 429);
      if (request.method === 'DELETE') {
        const [, , deleted] = await env.SHARES.batch([
          env.SHARES.prepare(`
            INSERT OR IGNORE INTO deleted_share_ids (id)
            SELECT id FROM character_shares WHERE id = ? AND edit_key_hash = ?
          `).bind(id, hash),
          env.SHARES.prepare('DELETE FROM character_shares WHERE id = ? AND edit_key_hash = ?').bind(id, hash),
          env.SHARES.prepare('SELECT id FROM deleted_share_ids WHERE id = ?').bind(id)
        ]);
        return deleted.results.length ? respond(null, 204) : respond('Invalid edit link.', 403);
      }
      const snapshot = await readSnapshot(request);
      if (!snapshot) return respond('Unsupported character data or sheet is too large.', 400);
      const result = await env.SHARES.prepare(`
        INSERT INTO character_shares (id, edit_key_hash, snapshot)
        SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM deleted_share_ids WHERE id = ?)
        ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot
        WHERE character_shares.edit_key_hash = excluded.edit_key_hash
      `).bind(id, hash, snapshot, id).run();
      if (result.meta.changes === 1) return respond(null, 204);
      const deleted = await env.SHARES.prepare('SELECT id FROM deleted_share_ids WHERE id = ?').bind(id).first();
      return deleted ? respond('This published sheet was deleted.', 410) : respond('Invalid edit link.', 403);
    } catch {
      return respond('Character sharing is temporarily unavailable. Try again later.', 503);
    }
  }
};
