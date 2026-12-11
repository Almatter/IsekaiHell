export const sources = {
  active: '1409308667379187764',
  moderator: '924104911602479174',
  grades: '911276028020813875',
  recruit: '1277804873429159967'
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

