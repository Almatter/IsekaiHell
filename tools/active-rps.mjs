export const sources = {
  active: '1409308667379187764',
  moderator: '924104911602479174',
  grades: '911276028020813875'
};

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
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname;
  const parts = path.split('/').filter(Boolean);
  const number = value => /^\d+$/.test(value || '') ? value : '';
  if (['discord.com', 'discordapp.com'].includes(host)) {
    if (parts[0] !== 'channels' || parts[1] !== rpGuild || !number(parts[2]) || Object.values(sources).includes(parts[2])) return null;
    return {key: 'discord:' + parts[2], url: 'https://discord.com/channels/' + rpGuild + '/' + parts[2], platform: 'Discord', channel: parts[2]};
  }
  if (!Object.hasOwn(hosts, host)) return null;
  let id;
  let post;
  let slug;
  if (host === 'roleplayerguild.com') {
    id = /^\/topics\/(\d+)(?:[-/]|$)/.exec(path)?.[1];
    post = /^\/posts\/(\d+)(?:\/|$)/.exec(path)?.[1] || /^#post-(\d+)$/.exec(url.hash)?.[1];
    slug = id ? parts[1]?.replace(/^\d+-/, '') : '';
  } else if (host === 'iwakuroleplay.com' || host === 'rpnation.com') {
    const match = /^\/threads\/(?:([^/]+)\.)?(\d+)(?:\/|$)/.exec(path);
    slug = match?.[1];
    id = match?.[2];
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
  return {key: topicKey || 'roleplayerguild-post:' + post, postKey: post ? 'roleplayerguild-post:' + post : null, url: url.href, platform: hosts[host], slug};
}

function messageLinks(message) {
  const content = message.content || '';
  const labels = new Map([...content.matchAll(/\[([^\]\n]+)\]\(<?(https:\/\/[^\s<>)]*)>?\)/gi)].map(m => [m[2], m[1]]));
  const urls = [...new Set([
    ...(content.match(/https:\/\/[^\s<>()\[\]]+/gi) || []),
    ...(message.embeds || []).map(embed => embed.url).filter(Boolean)
  ])];
  return urls.map(raw => {
    const rp = rpLink(raw);
    if (!rp) return null;
    const embed = (message.embeds || []).find(item => rpLink(item.url || '')?.key === rp.key);
    const title = clean(labels.get(raw), 150);
    return {...rp, title: /^https?:/i.test(title) ? '' : title, embed, timestamp: message.timestamp};
  }).filter(Boolean);
}

export function buildActiveRps({active, completed, channelNames = {}, postTopics = {}, previews = {}, now = new Date().toISOString()}) {
  const listed = active.flatMap(messageLinks);
  const completions = completed.flatMap(messageLinks);
  const postAliases = new Map(Object.entries(postTopics));
  for (const link of [...listed, ...completions]) {
    if (link.postKey && link.key !== link.postKey) postAliases.set(link.postKey, link.key);
  }
  const canonical = key => postAliases.get(key) || key;
  const complete = new Set(completions.map(link => canonical(link.key)));
  const cards = new Map();
  for (const link of listed) {
    const key = canonical(link.key);
    if (complete.has(key)) continue;
    const channelName = clean(channelNames[link.channel], 150);
    if (/\((?:finished|complete|completed)\)\s*$/i.test(channelName)) continue;
    const previous = cards.get(key);
    const embedTitle = link.channel || link.platform === 'Google Docs' ? '' : clean(link.embed?.title, 150);
    const title = link.title || channelName || embedTitle || previous?.title ||
      clean(link.slug?.replace(/-/g, ' '), 150) || link.platform + ' RP';
    const isPublicForum = !link.channel && link.platform !== 'Google Docs';
    const summary = clean(previews[key]?.summary, 360) || (isPublicForum && clean(link.embed?.description, 360));
    const image = isPublicForum && (link.embed?.image?.url || link.embed?.thumbnail?.url);
    cards.set(key, {
      title, url: link.url, platform: link.platform, addedAt: link.timestamp,
      ...(summary || previous?.summary ? {summary: summary || previous.summary} : {}),
      ...(typeof image === 'string' && image.startsWith('https://') ? {image} : previous?.image ? {image: previous.image} : {})
    });
  }
  return {
    updatedAt: now,
    items: [...cards.values()].sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
    unresolvedCompletionPosts: [...complete].filter(key => key.startsWith('roleplayerguild-post:')).length
  };
}
