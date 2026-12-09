import {createHash} from 'node:crypto';

export const sources = {
  active: '1409308667379187764',
  moderator: '924104911602479174',
  grades: '911276028020813875',
  recruit: '1277804873429159967'
};

const manuallyCompleted = [
  'iwakuroleplay.com:211143',
  'iwakuroleplay.com:211205',
  'roleplayerguild.com:196755',
  'roleplayerguild.com:196841',
  'roleplayerguild.com:196996',
  'iwakuroleplay.com:212072',
  'discord:1519840754720182302',
  'roleplayerguild.com:200888',
  'roleplayerguild.com:200497',
  'discord:1538506750666473543'
];
const confirmedTitles = {'rpol.net:79781:14': '[Ryke - Ryken/Territory] Ryken Roads'};
const fingerprint = key => createHash('sha256').update(key).digest('hex');

export function discordStartedAt(link) {
  if (!link?.channel || !/^\d{17,20}$/.test(link.channel)) return null;
  const milliseconds = Number((BigInt(link.channel) >> 22n) + 1420070400000n);
  return new Date(milliseconds).toISOString();
}

const rpGuild = '520761417889218561';
const hosts = {
  'roleplayerguild.com': 'Roleplayer Guild',
  'iwakuroleplay.com': 'IwakuRoleplay',
  'isekaihell.freeforums.net': 'Isekai Hell Forums',
  'rpol.net': 'RPoL',
  'gaiaonline.com': 'Gaia Online',
  'rpnation.com': 'RPNation',
  'docs.google.com': 'Google Docs'
};

function clean(value, length) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, length) : '';
}

export function rpLink(raw) {
  let url;
  try { url = new URL(raw.replace(/[.,;!?]+$/, '')); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
  url.protocol = 'https:';
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname;
  const parts = path.split('/').filter(Boolean);
  const number = value => /^\d+$/.test(value || '') ? value : '';
  if (['discord.com', 'discordapp.com', 'canary.discord.com', 'ptb.discord.com'].includes(host)) {
    if (parts[0] !== 'channels' || parts[1] !== rpGuild || !number(parts[2]) || Object.values(sources).includes(parts[2])) return null;
    return {key: 'discord:' + parts[2], url: 'https://discord.com/channels/' + rpGuild + '/' + parts[2], platform: 'Discord', channel: parts[2]};
  }
  if (!Object.hasOwn(hosts, host)) return null;
  let id;
  let post;
  let slug;
  const postAnchor = /^#post[-_]?(\d+)$/i.exec(url.hash)?.[1];
  if (host === 'roleplayerguild.com') {
    id = /^\/topics\/(\d+)(?:[-/]|$)/.exec(path)?.[1];
    post = /^\/posts\/(\d+)(?:\/|$)/.exec(path)?.[1] || (id && postAnchor);
    slug = id ? parts[1]?.replace(/^\d+-/, '') : '';
  } else if (host === 'iwakuroleplay.com' || host === 'rpnation.com') {
    const match = /^\/threads\/(?:([^/]+)\.)?(\d+)(?:\/|$)/.exec(path);
    slug = match?.[1];
    id = match?.[2];
    post = /^\/posts\/(\d+)(?:\/|$)/.exec(path)?.[1]
      || (path.replace(/\/$/, '') === '/goto/post' && number(url.searchParams.get('id')))
      || (id && (postAnchor || /\/post-(\d+)(?:\/|$)/.exec(path)?.[1]));
  } else if (host === 'isekaihell.freeforums.net') {
    id = /^\/thread\/(\d+)(?:\/|$)/.exec(path)?.[1];
    slug = parts[2];
  } else if (host === 'rpol.net') {
    const game = number(url.searchParams.get('gi'));
    const thread = number(url.searchParams.get('ti'));
    id = game && (thread ? game + ':' + thread : game);
  } else if (host === 'gaiaonline.com') {
    id = /\/t\.(\d+)(?:_|\/|$)/.exec(path)?.[1];
    slug = parts[2];
  } else if (host === 'docs.google.com') {
    id = /^\/document\/d\/([\w-]+)(?:\/|$)/.exec(path)?.[1];
  }
  if (!id && !post) return null;
  const topicKey = id ? host + ':' + id : null;
  const postKey = post ? (host === 'roleplayerguild.com' ? 'roleplayerguild' : host) + '-post:' + post : null;
  return {key: topicKey || postKey, postKey, url: url.href, platform: hosts[host], slug};
}

export function messageLinks(message) {
  const content = message.content || '';
  const labels = new Map([...content.matchAll(/\[([^\]\n]+)\]\(<?(https?:\/\/[^\s<>)]*)>?\)/gi)].map(m => [m[2], m[1]]));
  const urls = [...new Set([
    ...(content.match(/https?:\/\/[^\s<>()\[\]]+/gi) || []),
    ...(message.embeds || []).map(embed => embed.url).filter(Boolean)
  ])];
  return urls.map(raw => {
    const rp = rpLink(raw);
    if (!rp) return null;
    const embed = (message.embeds || []).find(item => rpLink(item.url || '')?.key === rp.key);
    const title = clean(labels.get(raw), 150);
    return {...rp, title: /^https?:/i.test(title) ? '' : title, embed, timestamp: message.timestamp, postedBy: clean(message.author?.username, 80)};
  }).filter(Boolean);
}

export async function resolvePostTopic(link, request = fetch) {
  if (!link?.postKey || link.key !== link.postKey) return null;
  let url = new URL(link.url);
  const host = url.hostname.replace(/^www\./, '');
  const signal = AbortSignal.timeout(5000);
  try {
    for (let hop = 0; hop < 5; hop++) {
      const response = await request(url, {redirect: 'manual', signal});
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (![301, 302, 303, 307, 308].includes(response.status) || !location) return null;
      url = new URL(location, url);
      if (url.protocol !== 'https:' || url.username || url.password || url.port ||
          url.hostname.replace(/^www\./, '') !== host) return null;
      const thread = rpLink(url.href);
      if (thread && thread.key !== thread.postKey) return thread.key;
    }
  } catch {
    // Keep this post pending when a forum is unavailable.
  }
  return null;
}

function titleKey(title) {
  return clean(title, 150).toLowerCase().replace(/\[\s*(?:ic|ooc)\s*\]|\(\s*(?:ic|ooc)\s*\)/g, '')
    .normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function withRecruitmentTags(cards, recruitment, canonical) {
  if (!recruitment) return cards;
  const {threads, messages, tagNames} = recruitment;
  const tagsByRp = new Map();
  const cardsByTitle = new Map();
  for (const [key, card] of cards) {
    const title = titleKey(card.title);
    cardsByTitle.set(title, cardsByTitle.has(title) ? null : key);
  }
  const starters = new Map(messages.map(message => [message.channel_id, message]));
  for (const thread of threads) {
    const tags = (thread.applied_tags || []).map(id => tagNames[id]).filter(Boolean);
    if (!tags.length) continue;
    const key = 'discord:' + thread.id;
    const matches = new Set([key]);
    const starter = starters.get(thread.id);
    if (starter) for (const link of messageLinks(starter)) matches.add(canonical(link.key));
    const matchingTitle = cardsByTitle.get(titleKey(thread.name));
    if (matchingTitle) matches.add(matchingTitle);
    for (const match of matches) {
      if (!cards.has(match)) continue;
      tagsByRp.set(match, new Set([...(tagsByRp.get(match) || []), ...tags]));
    }
  }
  return new Map([...cards].map(([key, card]) => [key, tagsByRp.has(key) ? {...card, tags: [...tagsByRp.get(key)]} : card]));
}

export function buildActiveRps({active, completed, completedHashes = [], channelNames = {}, postTopics = {}, previews = {}, recruitment, now = new Date().toISOString()}) {
  const listed = active.flatMap(messageLinks);
  const completions = completed.flatMap(messageLinks);
  const postAliases = new Map(Object.entries(postTopics));
  for (const link of [...listed, ...completions]) {
    if (link.postKey && link.key !== link.postKey) postAliases.set(link.postKey, link.key);
  }
  const canonical = key => postAliases.get(key) || key;
  const complete = new Set([...manuallyCompleted, ...completions.map(link => canonical(link.key))]);
  const hashes = new Set([...completedHashes, ...[...complete].map(fingerprint)]);
  // A post can be identified after its submission has aged out of the Discord refresh window.
  for (const [postKey, topicKey] of postAliases) {
    if (hashes.has(fingerprint(postKey))) hashes.add(fingerprint(topicKey));
  }
  const cards = new Map();
  for (const link of listed) {
    const key = canonical(link.key);
    if (hashes.has(fingerprint(key))) continue;
    const channelName = clean(channelNames[link.channel], 150);
    if (/\((?:finished|complete|completed)\)\s*$/i.test(channelName)) continue;
    const previous = cards.get(key);
    const embedTitle = link.channel || link.platform === 'Google Docs' ? '' : clean(link.embed?.title, 150);
    const title = clean(previews[key]?.title, 150) || confirmedTitles[key] || link.title || channelName || embedTitle || previous?.title ||
      clean(link.slug?.replace(/-/g, ' '), 150) || link.platform + ' RP';
    const isPublicForum = !link.channel && link.platform !== 'Google Docs';
    const summary = clean(previews[key]?.summary, 360) || (isPublicForum && clean(link.embed?.description, 360));
    const image = isPublicForum && (link.embed?.image?.url || link.embed?.thumbnail?.url);
    const newest = !previous || Date.parse(link.timestamp) >= Date.parse(previous.addedAt);
    const startedAt = previews[key]?.startedAt || discordStartedAt(link);
    const firstListedAt = !previous || Date.parse(link.timestamp) < Date.parse(previous.firstListedAt) ? link.timestamp : previous.firstListedAt;
    const postedBy = newest ? link.postedBy : previous.postedBy;
    cards.set(key, {
      title, url: newest ? link.url : previous.url, platform: link.platform, addedAt: newest ? link.timestamp : previous.addedAt,
      firstListedAt, ...(startedAt ? {startedAt} : {}),
      ...(postedBy ? {postedBy} : {}),
      ...(summary || previous?.summary ? {summary: summary || previous.summary} : {}),
      ...(typeof image === 'string' && image.startsWith('https://') ? {image} : previous?.image ? {image: previous.image} : {})
    });
  }
  const tagged = withRecruitmentTags(cards, recruitment, canonical);
  return {
    updatedAt: now,
    items: [...tagged.values()].sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt)),
    completedHashes: [...hashes].sort()
  };
}
