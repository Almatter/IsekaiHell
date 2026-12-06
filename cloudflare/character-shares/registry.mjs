import '../../data/meta.js';
import '../../js/builder-rules.js';
import '../../js/character-data.js';

export const MAX_PROFILE_BYTES = 64 * 1024;

const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const grade = value => /^[FEDCBAS]$/.test(value) ? value : '';

function genderKey(value) {
  const gender = text(value, 40).toLowerCase();
  if (/^(male|man|men|boy|boys)$/.test(gender)) return 'male';
  if (/^(female|woman|women|girl|girls)$/.test(gender)) return 'female';
  if (/^(nonbinary|non-binary|non binary|enby)$/.test(gender)) return 'nonbinary';
  return gender;
}

export function registryProfile(raw) {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object' || !text(raw.name, 120) || !Array.isArray(raw.skills)) {
    throw new Error('A named character is required for the registry.');
  }
  let image = '';
  try {
    const url = new URL(text(raw.image, 2048));
    if (url.protocol === 'https:' && !url.username && !url.password) image = url.href;
  } catch { /* Portraits are optional. */ }
  const heightCm = Number.isFinite(raw.heightCm) && raw.heightCm > 0 && raw.heightCm <= 100000 ? raw.heightCm : null;
  return {
    name: text(raw.name, 120), race: text(raw.race, 120), gender: text(raw.gender, 40), genderKey: genderKey(raw.gender),
    height: text(raw.height, 60), heightCm, image,
    grade: grade(raw.grade), standing: grade(raw.standing), power: grade(raw.power),
    skills: [...new Set(raw.skills.slice(0, 400).map(skill => text(skill, 120)).filter(Boolean))]
  };
}

export async function profileFromSnapshot(bytes) {
  const {unpack, heightInCm} = globalThis.IH_CHARACTER_DATA;
  const {statStep, standingThresholds, origins, sizes} = globalThis.IH_META;
  const {grades, educatedGrants} = globalThis.IH_RULES;
  const sheet = await unpack(new Uint8Array(bytes));
  if (!sheet?.identity || !sheet.stats) throw new Error('Invalid character sheet.');
  const {identity, origin = {}, stats} = sheet;
  const rows = value => Array.isArray(value) ? value.filter(row => row && typeof row === 'object') : [];
  const skills = rows(sheet.skills);
  const acquired = [...skills, ...educatedGrants({skills: skills.map(skill => ({...skill, educatedChoices: rows(skill.educatedChoices)}))})];
  const skillNames = [...acquired, ...rows(sheet.customRows).filter(row => row.section === 'Skill')].map(row => {
    const name = text(row.name, 120);
    const detail = text(row.detail, 120);
    return detail ? `${name} [${detail}]` : name;
  });
  const originSkill = origin.perk === 'Chosen Path' && origin.chosenPathSkill
    ? text(origin.chosenPathSkill, 120) : origins[origin.type || 'isekai']?.freeSkill;
  if (originSkill) skillNames.push(originSkill);
  const points = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  const size = sizes.find(item => item.id === origin.size);
  const earned = points(sheet.earnedPoints) + (size?.earned ? size.pointDelta : 0) + (Number(sheet.schema || 5) < 7 ? points(origin.scoopPoints) : 0);
  const statTotal = Object.values(stats).reduce((sum, value) => sum + (Object.hasOwn(statStep, value) ? statStep[value] : 0), 0);
  const power = Math.max(0, ...[...acquired, ...rows(sheet.techniques), ...rows(sheet.affinities)].map(row => grades.indexOf(row.grade)));
  return registryProfile({
    name: text(identity.name, 120) || 'Unnamed character', race: identity.raceTitle, gender: identity.gender,
    height: identity.height, heightCm: heightInCm(text(identity.height, 60)), image: identity.imageUrl,
    grade: grades[Math.min(6, Math.floor(Math.max(0, statTotal) / 5))],
    standing: standingThresholds.find(rank => earned >= rank.min).grade, power: grades[power], skills: skillNames
  });
}

const sorts = {
  recent: 'updated_at DESC, id',
  oldest: 'updated_at IS NULL, updated_at ASC, id',
  name: 'name COLLATE NOCASE ASC, id',
  tallest: 'height_cm IS NULL, height_cm DESC, id',
  shortest: 'height_cm IS NULL, height_cm ASC, id'
};

export async function registryPage(db, params) {
  const pageSize = 24;
  const offset = Number(params.get('offset') || 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return null;
  const filters = [];
  const args = [];
  for (const [key, column] of [['name', 'name'], ['race', 'race']]) {
    const value = text(params.get(key), 120);
    if (value) {
      filters.push(`instr(lower(${column}), lower(?)) > 0`);
      args.push(value);
    }
  }
  const gender = genderKey(params.get('gender'));
  if (gender) {
    filters.push("json_extract(profile, '$.genderKey') = ?");
    args.push(gender);
  }
  const skill = text(params.get('skill'), 120);
  if (skill) {
    filters.push('EXISTS (SELECT 1 FROM json_each(profile, \'$.skills\') WHERE instr(lower(value), lower(?)) > 0)');
    args.push(skill);
  }
  for (const [key, comparison] of [['taller', '>'], ['shorter', '<']]) {
    if (!params.has(key)) continue;
    const height = Number(params.get(key));
    if (!Number.isFinite(height) || height <= 0) return null;
    filters.push(`height_cm ${comparison} ?`);
    args.push(height);
  }
  const standing = grade(params.get('standing') || '');
  if (standing) {
    filters.push("json_extract(profile, '$.standing') = ?");
    args.push(standing);
  }
  const sort = params.get('sort');
  const order = Object.hasOwn(sorts, sort) ? sorts[sort] : sorts.recent;
  const {results} = await db.prepare(`
    WITH listings AS (
      SELECT id, updated_at, registry_profile AS profile,
        json_extract(registry_profile, '$.name') AS name,
        json_extract(registry_profile, '$.race') AS race,
        json_extract(registry_profile, '$.heightCm') AS height_cm
      FROM character_shares WHERE registry_profile IS NOT NULL
    )
    SELECT id, updated_at, profile FROM listings
    ${filters.length ? 'WHERE ' + filters.join(' AND ') : ''}
    ORDER BY ${order} LIMIT ? OFFSET ?
  `).bind(...args, pageSize + 1, offset).all();
  return {
    characters: results.slice(0, pageSize).map(row => ({id: row.id, updatedAt: row.updated_at, ...JSON.parse(row.profile)})),
    nextOffset: results.length > pageSize ? offset + pageSize : null
  };
}
