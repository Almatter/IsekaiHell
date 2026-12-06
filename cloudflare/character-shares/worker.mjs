import {MAX_PROFILE_BYTES, registryPage, registryProfile} from './registry.mjs';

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
  const maxRequest = MAX_PACKED_BYTES + MAX_PROFILE_BYTES + 5;
  if (!request.body || Number(request.headers.get('Content-Length')) > maxRequest) return null;
  const reader = request.body.getReader();
  const snapshot = new Uint8Array(maxRequest);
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
  let offset = 0;
  let profile;
  let listingMode = 0;
  if (snapshot[0] === 2) {
    if (length < 7) return null;
    const profileLength = new DataView(snapshot.buffer).getUint32(1);
    offset = 5 + profileLength;
    if (profileLength > MAX_PROFILE_BYTES || offset > length - 2) return null;
    try {
      const raw = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(snapshot.subarray(5, offset)));
      const keepListing = raw?.mode === 'keep';
      const metadata = registryProfile(keepListing ? raw.profile : raw);
      listingMode = keepListing ? 2 : 1;
      profile = metadata ? JSON.stringify(metadata) : null;
    } catch { return null; }
  }
  const packedLength = length - offset;
  if (packedLength < 2 || packedLength > MAX_PACKED_BYTES || (snapshot[offset] !== 0 && snapshot[offset] !== 1)) return null;
  return {snapshot: snapshot.buffer.slice(offset, length), profile, listingMode};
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
    if (origin && origin !== SITE_ORIGIN) return respond('Origin not allowed.', 403);
    const url = new URL(request.url);
    if (url.pathname === '/registry') {
      if (request.method !== 'GET') return respond('Method not allowed.', 405);
      try {
        const page = await registryPage(env.SHARES, url.searchParams);
        return page ? respond(JSON.stringify(page), 200, {'Content-Type': 'application/json'}) : respond('Invalid registry filters.', 400);
      } catch { return respond('The registry is temporarily unavailable.', 503); }
    }
    const route = /^\/characters\/([A-Za-z0-9_-]{22})$/.exec(url.pathname);
    if (!route) return respond('Character not found.', 404);
    if (request.method === 'OPTIONS') return respond(null, 204, {
      'Access-Control-Allow-Methods': 'GET, PUT, PATCH, DELETE, OPTIONS',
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
          ? env.SHARES.prepare('SELECT snapshot, last_accessed_at, registry_profile IS NOT NULL AS listed FROM character_shares WHERE id = ? AND edit_key_hash = ?').bind(id, hash)
          : env.SHARES.prepare('SELECT snapshot, last_accessed_at FROM character_shares WHERE id = ?').bind(id);
        const row = await query.first();
        if (!row) return respond(authorized ? 'Invalid edit link.' : 'Character not found.', authorized ? 403 : 404);
        const now = Math.floor(Date.now() / 1000);
        ctx.waitUntil(trackAccess(env.SHARES, id, row.last_accessed_at, now).catch(error => {
          console.error('Could not record character-sheet access.', error);
        }));
        return respond(new Uint8Array(row.snapshot), 200, {
          'Content-Type': 'application/octet-stream',
          ...(authorized ? {'Access-Control-Expose-Headers': 'X-IH-Registry', 'X-IH-Registry': row.listed ? 'listed' : 'unlisted'} : {})
        });
      }
      if (!['PUT', 'PATCH', 'DELETE'].includes(request.method)) return respond('Method not allowed.', 405);
      const hash = await editKeyHash(request);
      if (!hash) return respond('An edit key is required.', 403);
      const {success} = await env.PUBLISH_LIMIT.limit({key: request.headers.get('CF-Connecting-IP') || 'unknown'});
      if (!success) return respond('Too many requests. Try again in a minute.', 429);
      if (request.method === 'PATCH') {
        const row = await env.SHARES.prepare(`
          UPDATE character_shares SET registry_profile = NULL
          WHERE id = ? AND edit_key_hash = ? RETURNING id
        `).bind(id, hash).first();
        return row ? respond(null, 204) : respond('Invalid edit link.', 403);
      }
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
      const upload = await readSnapshot(request);
      if (!upload) return respond('Unsupported character data or sheet is too large.', 400);
      const result = await env.SHARES.prepare(`
        INSERT INTO character_shares (id, edit_key_hash, snapshot, updated_at, registry_profile)
        SELECT ?1, ?2, ?3, unixepoch(), CASE WHEN ?5 = 1 THEN ?4 END
        WHERE NOT EXISTS (SELECT 1 FROM deleted_share_ids WHERE id = ?1)
        ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot, updated_at = excluded.updated_at,
          registry_profile = CASE WHEN ?5 = 1 OR (?5 = 2 AND character_shares.registry_profile IS NOT NULL AND ?4 IS NOT NULL)
            THEN ?4 ELSE character_shares.registry_profile END
        WHERE character_shares.edit_key_hash = excluded.edit_key_hash
        RETURNING registry_profile IS NOT NULL AS listed
      `).bind(id, hash, upload.snapshot, upload.profile ?? null, upload.listingMode).first();
      if (result) return respond(null, 204, {'Access-Control-Expose-Headers': 'X-IH-Registry', 'X-IH-Registry': result.listed ? 'listed' : 'unlisted'});
      const deleted = await env.SHARES.prepare('SELECT id FROM deleted_share_ids WHERE id = ?').bind(id).first();
      return deleted ? respond('This published sheet was deleted.', 410) : respond('Invalid edit link.', 403);
    } catch {
      return respond('Character sharing is temporarily unavailable. Try again later.', 503);
    }
  }
};
