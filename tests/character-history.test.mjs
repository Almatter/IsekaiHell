import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import worker from '../cloudflare/character-shares/worker.mjs';
import {applyRewards, gradeUrl, parseRewards} from '../cloudflare/character-shares/grades.mjs';
import {sheetChanges} from '../cloudflare/character-shares/history.mjs';

const id = 'A'.repeat(22);
const key = 'B'.repeat(43);
const other = 'C'.repeat(22);
const message = '1580412518445359164';
const secondMessage = '1580412518445359165';
const rp = 'https://www.roleplayerguild.com/topics/200888-ih-meeting-in-inazawa-village/ic';
const sheetLink = id => `https://almatter.github.io/IsekaiHell/create.html?sheet=1#share=${id}`;
const example = `Sheet: <${sheetLink(id)}>
Earned Points: +7
Asset: Inazawa Safehouse
Title: Defender of Inazawa
Item: 1 × Iron Talisman`;

test('reward blocks match the published sheet even when a grade lists several characters', () => {
  const post = `Grading complete\nSheet: ${sheetLink(other)}\nEarned Points: +80\n${example}\nOther reward: Manual check`;
  const {rewards, warnings} = parseRewards(post, id);
  assert.deepEqual(rewards.map(reward => reward.quantity || reward.name), [7, 'Inazawa Safehouse', 'Defender of Inazawa', 1]);
  assert.equal(warnings.length, 1);
  assert.throws(() => parseRewards(example, other), /does not include/);
  assert.throws(() => parseRewards(example + '\n' + example, id), /more than one/);
});

test('a labeled RP can apply to an entire grade or just one character', () => {
  const post = `RP: [Meeting in Inazawa](${rp})\n${example}\nSheet: ${sheetLink(other)}\nRP: <https://www.iwakuroleplay.com/threads/the-wardens-toys.212072/>\nEarned Points: +3`;
  assert.equal(parseRewards(post, id).rp.title, 'Meeting in Inazawa');
  assert.equal(parseRewards(post, other).rp.key, 'iwakuroleplay.com:212072');
  assert.equal(parseRewards(`Grading ${rp}\n${example}`, id).rp.key, 'roleplayerguild.com:200888');
  const ambiguous = parseRewards(`Grading ${rp} and https://rpol.net/display.cgi?gi=79781&ti=14\n${example}`, id);
  assert.equal(ambiguous.rp, null);
  assert.match(ambiguous.warnings[0], /multiple RPs/);
});

test('history leaves free text out and ignores local UI settings', () => {
  const before = {identity: {backstory: 'First version'}, ui: {sound: false}, stats: {Speed: 'F'}};
  const after = {identity: {backstory: 'Second version'}, ui: {sound: true}, stats: {Speed: 'E'}};
  assert.deepEqual(sheetChanges(before, after), [['Backstory'], ['Speed', 'F', 'E']]);
});

test('item rewards append to editable text and legacy item lists migrate without false history', () => {
  const legacy = {rewardItems: [{name: 'Iron Talisman', quantity: 1}]};
  assert.deepEqual(sheetChanges(legacy, {itemsText: '1 × Iron Talisman'}), []);
  const original = {itemsText: '2 lanterns\r\nViolet ring [B]\n'};
  const {rewards, warnings} = parseRewards(`Sheet: ${sheetLink(id)}\nItem: Silver charm\nItem: 2x Moonstone [C]`, id);
  assert.deepEqual(warnings, []);
  const updated = applyRewards(original, rewards, message);
  assert.equal(updated.itemsText, '2 lanterns\nViolet ring [B]\nSilver charm\n2 × Moonstone [C]');
  assert.deepEqual(sheetChanges(original, updated), [['Item', '', 'Silver charm'], ['Item', '', '2 × Moonstone [C]']]);
  assert.deepEqual(sheetChanges(updated, {itemsText: 'Violet ring [B]\nSilver charm\n2 × Moonstone [C]'}), [['Item', '2 lanterns', '']]);
});

function storage() {
  const sqlite = new DatabaseSync(':memory:');
  const sql = name => readFileSync(new URL('../cloudflare/character-shares/' + name, import.meta.url), 'utf8');
  sqlite.exec('PRAGMA foreign_keys = ON');
  sqlite.exec(sql('schema.sql'));
  for (const migration of ['0001_track_sheet_access','0002_deleted_share_ids','0003_character_registry','0004_character_history','0005_character_rp_history']) {
    sqlite.exec(sql('migrations/' + migration + '.sql'));
  }
  return {
    prepare(query) {
      const prepare = (...args) => {
        const statement = sqlite.prepare(query);
        statement.setAllowBareNamedParameters(true);
        const positional = [...query.matchAll(/\?(\d+)/g)];
        const bound = positional.length ? [Object.fromEntries(args.map((arg, index) => ['?' + (index + 1), arg]))] : args;
        return {
          first: async () => statement.get(...bound) || null,
          all: async () => ({results: statement.columns().length ? statement.all(...bound) : (statement.run(...bound), [])}),
          run: async () => statement.run(...bound)
        };
      };
      return {bind: prepare, all: () => prepare().all()};
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.all());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
}

test('registry counts all listed characters while filtering by roleplayer', async () => {
  const db = storage();
  for (let i=0;i<26;i++) {
    const id = 'A'.repeat(20) + String(i).padStart(2,'0');
    await db.prepare('INSERT INTO character_shares (id, edit_key_hash, snapshot, registry_profile) VALUES (?, ?, ?, ?)')
      .bind(id,'hash',new Uint8Array([0]),i===25?null:JSON.stringify({name:'Character '+i,roleplayer:i===1?'Nova':'Somebody'})).run();
  }
  const get = async query => (await worker.fetch(new Request('https://test.invalid/registry'+query),{SHARES:db})).json();
  const first = await get('');
  assert.equal(first.total,25);
  assert.equal(first.characters.length,24);
  assert.equal(first.nextOffset,24);
  const filtered = await get('?roleplayer=nov');
  assert.equal(filtered.total,25);
  assert.deepEqual(filtered.characters.map(row=>row.roleplayer),['Nova']);
  assert.deepEqual(await get('?roleplayer=no-match'),{characters:[],nextOffset:null,total:25});
});

test('preview, publish, duplicate prevention and public history work against SQLite', async t => {
  const env = {SHARES: storage(), DISCORD_BOT_TOKEN: 'fixture', PUBLISH_LIMIT: {limit: async () => ({success: true})}};
  const jobs = [];
  const ctx = {waitUntil: job => jobs.push(job)};
  const withRp = `RP: [Meeting in Inazawa](${rp})\n${example}`;
  let content = withRp;
  t.mock.method(globalThis, 'fetch', async url => {
    assert.match(String(url), /discord\.com\/api\/v10\/channels\/911276028020813875\/messages/);
    const id = String(url).split('/').at(-1);
    const text = id === secondMessage ? `RP: [Meeting in Inazawa](${rp}?page=3#post-123)\nSheet: ${sheetLink('A'.repeat(22))}` : content;
    return Response.json({id, channel_id: '911276028020813875', timestamp: '2026-12-09T18:00:00Z', content:text});
  });
  const req = (segment, method = 'GET', body, edit = true, revision) => worker.fetch(new Request(
    `https://test.invalid/characters/${id}${segment}`,
    {method, body, headers: {...(edit ? {Authorization: 'Bearer ' + key} : {}), ...(revision == null ? {} : {'X-IH-Revision': revision})}}
  ), env, ctx);
  const data = globalThis.IH_CHARACTER_DATA;
  const character = {schema: 8, identity: {name: 'Nova',player:'Player Nova'}, stats: {Speed: 'F'}, earnedPoints: 0, itemsText: 'Travel journal'};
  assert.equal((await req('', 'PUT', await data.pack({...character,identity:{name:'Nova',player:'  '}}))).status,422);
  const initial = await req('', 'PUT', await data.pack(character));
  assert.equal(initial.status, 204, await initial.text());
  const gradeBody = {url: gradeUrl(message)};
  assert.equal((await req('/grades/preview', 'POST', JSON.stringify(gradeBody), false)).status, 403);
  const preview = await req('/grades/preview', 'POST', JSON.stringify(gradeBody));
  assert.equal(preview.status, 200);
  const {confirmation, changes} = await preview.json();
  assert.equal(changes.length, 4);
  content = withRp.replace('+7', '+8');
  const confirmBody = JSON.stringify({...gradeBody, confirmation});
  assert.equal((await req('/grades/claim', 'POST', confirmBody)).status, 409);
  content = withRp;
  const claimed = await req('/grades/claim', 'POST', confirmBody);
  assert.equal(claimed.status, 200);
  const {character: updated, revision} = await claimed.json();
  assert.equal(updated.earnedPoints, 7);
  assert.equal(updated.itemsText, 'Travel journal\n1 × Iron Talisman');
  assert.equal(updated.assets[0].cost, 0);
  assert.equal((await req('/grades/claim', 'POST', confirmBody)).status, 409);
  assert.equal((await req('', 'PUT', await data.pack(character), true, initial.headers.get('X-IH-Revision'))).status, 409);
  const history = await req('/history', 'GET', undefined, false);
  const log = await history.json();
  assert.equal(log.entries.length, 1);
  assert.deepEqual(log.entries[0].changes, changes);
  assert.equal(log.entries[0].grade.url, gradeUrl(message));
  assert.equal(log.entries[0].rp.url, rp);
  assert.equal((await req('', 'PUT', await data.pack(updated), true, revision)).status, 204);
  assert.equal((await (await req('/history')).json()).entries.length, 1);
  const second = {url:gradeUrl(secondMessage),revision};
  const secondPreview = await (await req('/grades/preview','POST',JSON.stringify(second))).json();
  assert.equal(secondPreview.rp.key,'roleplayerguild.com:200888');
  const secondClaim = await req('/grades/claim','POST',JSON.stringify({...second,confirmation:secondPreview.confirmation}));
  assert.equal(secondClaim.status,200,await secondClaim.text());
  const roleplays = await (await req('/roleplays','GET',undefined,false)).json();
  assert.deepEqual(roleplays.entries.map(entry=>[entry.title,entry.gradeCount,entry.gradeUrl]), [['Meeting in Inazawa',2,gradeUrl(secondMessage)]]);
  await Promise.all(jobs);
  assert.equal((await req('', 'DELETE')).status, 204);
  assert.equal((await req('/history', 'GET', undefined, false)).status, 404);
});
