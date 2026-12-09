import assert from 'node:assert/strict';
import test from 'node:test';
import {buildActiveRps, resolvePostTopic, rpLink} from '../tools/active-rps.mjs';

const guild = '520761417889218561';
const thread = 'https://www.roleplayerguild.com/topics/201469-castle/ic';
const post = 'https://www.roleplayerguild.com/posts/5690311';
const message = content => ({content, timestamp: '2026-12-08T12:00:00Z'});

test('a completion matches the RP thread across pages, posts and URL variants', () => {
  const listings = [
    thread,
    'https://www.iwakuroleplay.com/threads/completed.211143/',
    'https://www.iwakuroleplay.com/threads/forest.214001/',
    'https://discord.com/channels/' + guild + '/1519840754720182399',
    'https://rpol.net/display.cgi?gi=79781&ti=14',
    'https://rpol.net/display.cgi?gi=79781&ti=15'
  ];
  const completed = [
    'http://roleplayerguild.com/topics/201469-new-slug/ooc?page=3#post-5690311',
    'https://iwakuroleplay.com/threads/forest.214001/page-2#post-1234',
    'https://ptb.discord.com/channels/' + guild + '/1519840754720182399/1519840754720182333',
    'https://rpol.net/display.cgi?ti=14&gi=79781&date=123#post3'
  ];
  const result = buildActiveRps({active: listings.map(message), completed: completed.map(message)});
  assert.deepEqual(result.items.map(item => item.url), [listings.at(-1)]);
});

test('a post link resolved in a later refresh still marks its thread complete', () => {
  const earlier = buildActiveRps({active: [], completed: [message(post)]});
  const result = buildActiveRps({
    active: [message(thread)], completed: [], completedHashes: earlier.completedHashes,
    postTopics: {[rpLink(post).key]: rpLink(thread).key}
  });
  assert.equal(result.items.length, 0);
});

test('the redirect resolver accepts a parent thread on the same forum only', async () => {
  assert.equal(await resolvePostTopic(rpLink(post), async (_url, options) => {
    assert.equal(options.redirect, 'manual');
    return new Response(null, {status: 302, headers: {location: '/topics/201469-castle/ic?page=2#post-5690311'}});
  }), rpLink(thread).key);
  assert.equal(await resolvePostTopic(rpLink(post), async () => new Response(null, {
    status: 302, headers: {location: 'https://www.iwakuroleplay.com/threads/forest.214001/'}
  })), null);
});
