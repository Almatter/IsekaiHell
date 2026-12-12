import {MAX_PROFILE_BYTES, profileFromSnapshot, registryPage, registryProfile, roleplayerName} from './registry.mjs';
import {applyRewards, fetchGrade, gradeMessageId, gradeUrl} from './grades.mjs';
import {currentSheet, historyPage, rpHistoryPage, saveUpdate, sheetChanges} from './history.mjs';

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

async function readBody(request, maxRequest) {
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
  return snapshot.subarray(0, length);
}

async function readSnapshot(request) {
  const snapshot = await readBody(request, MAX_PACKED_BYTES + MAX_PROFILE_BYTES + 5);
  if (!snapshot) return null;
  const length = snapshot.length;
  let offset = 0;
  let profile;
  if (snapshot[0] === 2) {
    if (length < 7) return null;
    const profileLength = new DataView(snapshot.buffer).getUint32(1);
    offset = 5 + profileLength;
    if (profileLength > MAX_PROFILE_BYTES || offset > length - 2) return null;
    try {
      const raw = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(snapshot.subarray(5, offset)));
      profile = registryProfile(raw?.mode === 'keep' ? raw.profile : raw);
    } catch { return null; }
  }
  const packedLength = length - offset;
  if (packedLength < 2 || packedLength > MAX_PACKED_BYTES || (snapshot[offset] !== 0 && snapshot[offset] !== 1)) return null;
  const bytes = snapshot.buffer.slice(offset, length);
  try {
    if (!profile) profile = await profileFromSnapshot(bytes);
    else if (profile.pointsEarned === null || profile.weight === null) {
      const derived = await profileFromSnapshot(bytes);
      profile.pointsEarned ??= derived.pointsEarned;
      profile.weight ??= derived.weight;
    }
    return {snapshot: bytes, profile: JSON.stringify(profile)};
  }
  catch { return null; }
}

async function trackAccess(db, id, lastAccessed, now) {
  const hourStart = now - now % SECONDS_PER_HOUR;
  if (lastAccessed !== null && lastAccessed >= hourStart) return;
  await db.prepare(`
    UPDATE character_shares SET last_accessed_at = ?
    WHERE id = ? AND (last_accessed_at IS NULL OR last_accessed_at < ?)
  `).bind(now, id, hourStart).run();
}

const json = (data, status = 200) => respond(JSON.stringify(data), status, {'Content-Type': 'application/json'});
const unpack = bytes => globalThis.IH_CHARACTER_DATA.unpack(new Uint8Array(bytes));

function unchanged(prior, upload) {
  if (!prior || prior.registry_profile !== upload.profile) return false;
  const previous = new Uint8Array(prior.snapshot);
  const incoming = new Uint8Array(upload.snapshot);
  return previous.length === incoming.length && previous.every((byte, index) => byte === incoming[index]);
}

async function handleGrade(request, env, id, hash, action) {
  const body = await readBody(request, 1600);
  let input;
  try { input = body && JSON.parse(new TextDecoder().decode(body)); } catch { /* Report invalid input below. */ }
  const messageId = gradeMessageId(input?.url);
  if (!messageId) return respond('Use a message link from Isekai Hell’s #grades channel.', 400);
  const prior = await currentSheet(env.SHARES, id, hash);
  if (!prior) return respond('A valid private edit link is required.', 403);
  if (input.revision != null && input.revision !== prior.revision) return respond('The published sheet changed. Reopen its private edit link before applying a grade.', 409);
  const claimed = await env.SHARES.prepare('SELECT message_id FROM character_grade_claims WHERE character_id = ? AND message_id = ?').bind(id, messageId).first();
  if (claimed) return respond('This character has already claimed that grade.', 409);

  const before = await unpack(prior.snapshot);
  if (!roleplayerName(before.identity?.player)) return respond('Add a roleplayer name and publish the sheet before claiming a grade.', 422);
  const grade = await fetchGrade(env, messageId, id);
  if (grade.error) return respond(grade.error, grade.status);
  let after;
  try { after = applyRewards(before, grade.rewards, messageId); }
  catch (error) { return respond(error.message, 422); }
  const changes = sheetChanges(before, after);
  if (!changes.length && grade.rp) changes.push(['Roleplay', '', grade.rp.title]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([id, messageId, prior.revision, grade.rewards, grade.warnings, grade.rp])));
  const confirmation = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (action === 'preview') return json({url: gradeUrl(messageId), postedAt: grade.gradedAt, changes, warnings: grade.warnings, rp: grade.rp, confirmation});
  if (confirmation !== input.confirmation) return respond('The rewards or published sheet changed. Preview again before confirming.', 409);
  if (!changes.length) return respond('This grade has no supported rewards to apply.', 422);

  const packed = await globalThis.IH_CHARACTER_DATA.pack(after);
  if (packed.byteLength > MAX_PACKED_BYTES) return respond('The resulting character sheet is too large.', 422);
  const snapshot = packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength);
  const profile = await profileFromSnapshot(snapshot);
  const saved = await saveUpdate(env.SHARES, id, hash, prior, {snapshot, profile: JSON.stringify(profile)}, changes, {id: messageId, gradedAt: grade.gradedAt, rp: grade.rp});
  return saved ? json({character: after, listed: Boolean(saved.listed), revision: saved.revision}) : respond('The sheet changed or this grade was already claimed. Reload it and try again.', 409);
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
    const route = /^\/characters\/([A-Za-z0-9_-]{22})(?:\/(history|roleplays|grades\/(?:preview|claim)))?$/.exec(url.pathname);
    if (!route) return respond('Character not found.', 404);
    if (request.method === 'OPTIONS') return respond(null, 204, {
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-IH-Revision',
      'Access-Control-Max-Age': '86400'
    });
    const [, id, subroute] = route;
    try {
      if (subroute === 'history' || subroute === 'roleplays') {
        if (request.method !== 'GET') return respond('Method not allowed.', 405);
        const before = Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER);
        if (!Number.isSafeInteger(before) || before < 1) return respond('Invalid history page.', 400);
        const list = subroute === 'history' ? historyPage : rpHistoryPage;
        const page = await list(env.SHARES, id, before);
        return page ? json(page) : respond('Character not found.', 404);
      }
      if (subroute) {
        if (request.method !== 'POST') return respond('Method not allowed.', 405);
        const hash = await editKeyHash(request);
        if (!hash) return respond('A private edit link is required.', 403);
        const {success} = await env.PUBLISH_LIMIT.limit({key: request.headers.get('CF-Connecting-IP') || 'unknown'});
        if (!success) return respond('Too many requests. Try again in a minute.', 429);
        return await handleGrade(request, env, id, hash, subroute.split('/')[1]);
      }
      if (request.method === 'GET') {
        const authorized = request.headers.has('Authorization');
        const hash = authorized ? await editKeyHash(request) : null;
        if (authorized && !hash) return respond('Invalid edit link.', 403);
        const query = authorized
          ? env.SHARES.prepare('SELECT snapshot, revision, last_accessed_at, registry_profile IS NOT NULL AS listed FROM character_shares WHERE id = ? AND edit_key_hash = ?').bind(id, hash)
          : env.SHARES.prepare('SELECT snapshot, last_accessed_at FROM character_shares WHERE id = ?').bind(id);
        const row = await query.first();
        if (!row) return respond(authorized ? 'Invalid edit link.' : 'Character not found.', authorized ? 403 : 404);
        const now = Math.floor(Date.now() / 1000);
        ctx.waitUntil(trackAccess(env.SHARES, id, row.last_accessed_at, now).catch(error => {
          console.error('Could not record character-sheet access.', error);
        }));
        return respond(new Uint8Array(row.snapshot), 200, {
          'Content-Type': 'application/octet-stream',
          ...(authorized ? {'Access-Control-Expose-Headers': 'X-IH-Registry, X-IH-Revision', 'X-IH-Registry': row.listed ? 'listed' : 'unlisted', 'X-IH-Revision': row.revision || ''} : {})
        });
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
      const upload = await readSnapshot(request);
      if (!upload) return respond('Unsupported character data or sheet is too large.', 400);
      let incoming;
      try { incoming = await unpack(upload.snapshot); }
      catch { return respond('Unsupported character data.', 400); }
      const roleplayer = roleplayerName(incoming.identity?.player);
      if (!roleplayer) return respond('Enter a roleplayer name before publishing.', 422);
      upload.profile = JSON.stringify({...JSON.parse(upload.profile), roleplayer});
      const prior = await currentSheet(env.SHARES, id, hash);
      const expected = request.headers.get('X-IH-Revision');
      if (prior && expected !== null && expected !== prior.revision) return respond('The published sheet changed. Reload it before trying to update it again.', 409);
      if (prior && expected === null && await env.SHARES.prepare('SELECT 1 FROM character_grade_claims WHERE character_id = ? LIMIT 1').bind(id).first()) {
        return respond('Reopen the private edit link to update this graded character.', 409);
      }
      let result;
      if (unchanged(prior, upload)) {
        result = {listed: Boolean(prior.registry_profile), revision: prior.revision};
      } else if (prior) {
        result = await saveUpdate(env.SHARES, id, hash, prior, upload, sheetChanges(await unpack(prior.snapshot), incoming));
      } else {
        result = await env.SHARES.prepare(`
        INSERT INTO character_shares (id, edit_key_hash, snapshot, updated_at, registry_profile, revision)
        SELECT ?1, ?2, ?3, unixepoch(), ?4, ?5
        WHERE NOT EXISTS (SELECT 1 FROM deleted_share_ids WHERE id = ?1)
        ON CONFLICT(id) DO NOTHING
        RETURNING registry_profile IS NOT NULL AS listed, revision
        `).bind(id, hash, upload.snapshot, upload.profile, crypto.randomUUID()).first();
      }
      if (result) return respond(null, 204, {'Access-Control-Expose-Headers': 'X-IH-Registry, X-IH-Revision', 'X-IH-Registry': result.listed ? 'listed' : 'unlisted', 'X-IH-Revision': result.revision});
      if (prior) return respond('The published sheet changed. Reload it before trying to update it again.', 409);
      const deleted = await env.SHARES.prepare('SELECT id FROM deleted_share_ids WHERE id = ?').bind(id).first();
      return deleted ? respond('This published sheet was deleted.', 410) : respond('Invalid edit link.', 403);
    } catch {
      return respond('Character sharing is temporarily unavailable. Try again later.', 503);
    }
  }
};
