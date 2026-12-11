import {gradeUrl} from './grades.mjs';

const identityFields = {name: 'Name', raceTitle: 'Race', gender: 'Gender', height: 'Height', weight: 'Weight'};
const personalFields = {player: 'Player', backstory: 'Backstory', currentLife: 'Current life', features: 'Appearance', imageUrl: 'Portrait'};
const collections = {
  skills: 'Skill', techniques: 'Technique', affinities: 'Affinity', equipment: 'Equipment',
  assets: 'Asset', abilities: 'Ability', titles: 'Title', criminalTitles: 'Criminal title',
  classes: 'Class', customRows: 'Custom entry', switchLinks: 'Switch equipment'
};

function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
  }
  return value;
}

const equal = (left, right) => JSON.stringify(ordered(left)) === JSON.stringify(ordered(right));
const display = value => typeof value === 'string' ? value.slice(0, 150) : typeof value === 'number' ? value : '';

function rowLabel(row) {
  return [row.quantity ? `${row.quantity} ×` : '', display(row.name || row.core), display(row.grade), row.detail ? `[${display(row.detail)}]` : '']
    .filter(Boolean).join(' ') || 'Entry';
}

function rowMap(rows) {
  return new Map((Array.isArray(rows) ? rows : []).map((row, index) => [row?.id || index, row || {}]));
}

function itemLineCounts(sheet) {
  const counts = new Map();
  for (const text of globalThis.IH_CHARACTER_DATA.itemListText(sheet).split('\n')) {
    const line = text.trim();
    if (line) counts.set(line, (counts.get(line) || 0) + 1);
  }
  return counts;
}

export function sheetChanges(before, after) {
  if (!before) return [];
  const changes = [];
  const value = (label, oldValue, newValue) => {
    if (oldValue !== newValue) changes.push([label, oldValue, newValue]);
  };
  value('Earned Points', Number(before.earnedPoints || 0), Number(after.earnedPoints || 0));
  for (const [key, label] of Object.entries(identityFields)) {
    value(label, display(before.identity?.[key]), display(after.identity?.[key]));
  }
  for (const [key, label] of Object.entries(personalFields)) {
    if ((before.identity?.[key] || '') !== (after.identity?.[key] || '')) changes.push([label]);
  }
  const languages = sheet => Array.isArray(sheet.identity?.languages) ? sheet.identity.languages.join(', ') : '';
  value('Languages', display(languages(before)), display(languages(after)));
  for (const stat of new Set([...Object.keys(before.stats || {}), ...Object.keys(after.stats || {})])) {
    value(display(stat), display(before.stats?.[stat] || 'F'), display(after.stats?.[stat] || 'F'));
  }
  for (const [key, label] of Object.entries(collections)) {
    const oldRows = rowMap(before[key]);
    const newRows = rowMap(after[key]);
    for (const [id, row] of oldRows) {
      if (!newRows.has(id)) changes.push([label, rowLabel(row), '']);
    }
    for (const [id, row] of newRows) {
      const old = oldRows.get(id);
      if (!old) changes.push([label, '', rowLabel(row)]);
      else if (!equal(old, row)) {
        const oldLabel = rowLabel(old);
        const newLabel = rowLabel(row);
        changes.push(oldLabel === newLabel ? [label, newLabel] : [label, oldLabel, newLabel]);
      }
    }
  }
  const oldItems = itemLineCounts(before);
  const newItems = itemLineCounts(after);
  for (const line of new Set([...oldItems.keys(), ...newItems.keys()])) {
    const difference = (newItems.get(line) || 0) - (oldItems.get(line) || 0);
    if (!difference) continue;
    const summary = Math.abs(difference) === 1 ? display(line) : `${display(line)} (${Math.abs(difference)} entries)`;
    changes.push(difference > 0 ? ['Item', '', summary] : ['Item', summary, '']);
  }
  for (const [key, label] of Object.entries({origin: 'Origin', followers: 'Followers', skillGrants: 'Skill grants'})) {
    if (!equal(before[key] || {}, after[key] || {})) changes.push([label]);
  }
  return changes;
}

export async function currentSheet(db, id, hash) {
  return db.prepare('SELECT snapshot, revision, registry_profile FROM character_shares WHERE id = ? AND edit_key_hash = ?').bind(id, hash).first();
}

export async function historyPage(db, id, before) {
  if (!await db.prepare('SELECT id FROM character_shares WHERE id = ?').bind(id).first()) return null;
  const {results} = await db.prepare(`
    SELECT h.seq, h.saved_at, h.changes, g.message_id, g.graded_at, g.rp_url, g.rp_title
    FROM character_changes h LEFT JOIN character_grade_claims g ON g.change_seq = h.seq
    WHERE h.character_id = ? AND h.seq < ?
    ORDER BY h.seq DESC LIMIT 26
  `).bind(id, before).all();
  return {
    entries: results.slice(0, 25).map(row => ({
      savedAt: row.saved_at,
      changes: JSON.parse(row.changes),
      ...(row.message_id ? {grade: {url: gradeUrl(row.message_id), postedAt: row.graded_at}} : {}),
      ...(row.rp_url ? {rp: {url: row.rp_url, title: row.rp_title}} : {})
    })),
    nextBefore: results.length > 25 ? results[24].seq : null
  };
}

export async function rpHistoryPage(db, id, before) {
  if (!await db.prepare('SELECT id FROM character_shares WHERE id = ?').bind(id).first()) return null;
  const {results} = await db.prepare(`
    WITH roleplays AS (
      SELECT MAX(change_seq) AS seq, COUNT(*) AS grades
      FROM character_grade_claims
      WHERE character_id = ?1 AND rp_key IS NOT NULL
      GROUP BY rp_key
      HAVING MAX(change_seq) < ?2
      ORDER BY seq DESC LIMIT 26
    )
    SELECT r.seq, r.grades, g.rp_url, g.rp_title, g.message_id, g.graded_at
    FROM roleplays r JOIN character_grade_claims g ON g.change_seq = r.seq
    ORDER BY r.seq DESC
  `).bind(id, before).all();
  return {
    entries: results.slice(0, 25).map(row => ({
      url: row.rp_url, title: row.rp_title, gradeUrl: gradeUrl(row.message_id), postedAt: row.graded_at, gradeCount: row.grades
    })),
    nextBefore: results.length > 25 ? results[24].seq : null
  };
}

export async function saveUpdate(db, id, hash, prior, upload, changes, grade) {
  const revision = crypto.randomUUID();
  const statements = [db.prepare(`
    UPDATE character_shares SET snapshot = ?1, registry_profile = ?2, revision = ?3, updated_at = unixepoch()
    WHERE id = ?4 AND edit_key_hash = ?5 AND revision = ?6
      AND (?7 IS NULL OR NOT EXISTS (
        SELECT 1 FROM character_grade_claims WHERE character_id = ?4 AND message_id = ?7
      ))
    RETURNING registry_profile IS NOT NULL AS listed
  `).bind(upload.snapshot, upload.profile, revision, id, hash, prior.revision, grade?.id || null)];
  if (changes.length) {
    statements.push(db.prepare(`
      INSERT INTO character_changes (character_id, saved_at, changes)
      SELECT id, updated_at, ?1 FROM character_shares WHERE id = ?2 AND revision = ?3
    `).bind(JSON.stringify(changes), id, revision));
  }
  if (grade) {
    statements.push(db.prepare(`
      INSERT INTO character_grade_claims (character_id, message_id, change_seq, graded_at, rp_key, rp_url, rp_title)
      SELECT h.character_id, ?1, h.seq, ?2, ?5, ?6, ?7
      FROM character_changes h JOIN character_shares s ON s.id = h.character_id
      WHERE h.character_id = ?3 AND s.revision = ?4 ORDER BY h.seq DESC LIMIT 1
    `).bind(grade.id, grade.gradedAt, id, revision, grade.rp?.key || null, grade.rp?.url || null, grade.rp?.title || null));
  }
  const [saved] = await db.batch(statements);
  return saved.results.length ? {...saved.results[0], revision} : null;
}
