import '../../js/character-data.js';
import {rpLink, resolvePostTopic, sources} from '../../js/rp-links.mjs';

const guild = '520761417889218561';
const channel = sources.grades;
const messagePattern = /^[0-9]{17,20}$/;
const gradeBase = `https://discord.com/channels/${guild}/${channel}/`;

export function gradeMessageId(raw) {
  try {
    const url = new URL(raw);
    const id = url.pathname.split('/').at(-1);
    return url.origin === 'https://discord.com' && !url.username && !url.password &&
      messagePattern.test(id) && url.pathname === `/channels/${guild}/${channel}/${id}` ? id : null;
  } catch { return null; }
}

export const gradeUrl = id => gradeBase + id;

function rewardSheetId(raw) {
  try {
    const url = new URL(raw.trim().replace(/^<|>$/g, ''));
    if (url.origin !== 'https://almatter.github.io' || url.pathname !== '/IsekaiHell/create.html' ||
        url.username || url.password) return null;
    return /^#share=([A-Za-z0-9_-]{22})$/.exec(url.hash)?.[1] || null;
  } catch { return null; }
}

const rpLabel = /^RP\s*:\s*/i;
const rpUrls = /https?:\/\/[^\s<>()\[\]]+/gi;

function namedRp(text) {
  const markdown = /^\[([^\]\n]+)\]\(<?([^\s<>]+)>?\)$/.exec(text);
  const raw = (markdown?.[2] || text).replace(/^<|>$/g, '');
  if (raw.length > 1600 || /\s/.test(raw)) return null;
  const link = rpLink(raw);
  if (!link) return null;
  const title = (markdown?.[1] || link.slug?.replace(/-/g, ' ') || '').trim().slice(0, 150);
  return {key: link.key, url: link.url, title: title || link.platform + ' RP', postKey: link.postKey || null};
}

function findRp(preamble, block, warnings) {
  const labels = lines => lines.filter(line => rpLabel.test(line));
  const explicit = labels(block).length ? labels(block) : labels(preamble);
  const candidates = explicit.length
    ? explicit.map(line => namedRp(line.replace(rpLabel, '')))
    : [...preamble, ...block.filter(line => /^<?https?:\/\//i.test(line))].flatMap(line => (line.match(rpUrls) || []).map(namedRp));
  const links = [...new Map(candidates.filter(Boolean).map(link => [link.key, link])).values()];
  if (explicit.length && candidates.some(link => !link)) warnings.push('Use a supported roleplay thread URL on the RP line.');
  if (links.length > 1) warnings.push('This grade mentions multiple RPs. Add one RP line to identify the correct thread.');
  return links.length === 1 && (!explicit.length || candidates.every(Boolean)) ? links[0] : null;
}

export function parseRewards(content, sheetId) {
  const blocks = [];
  const preamble = [];
  let block;
  let sawSheet = false;
  for (const raw of String(content ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (/^Sheet\s*:/i.test(line)) {
      sawSheet = true;
      block = rewardSheetId(line.replace(/^Sheet\s*:/i, '')) === sheetId ? [] : null;
      if (block) blocks.push(block);
    } else if (block && (!line || /^\x60{3}/.test(line))) {
      if (block.length) block = null;
    } else if (block) {
      block.push(line);
    } else if (!sawSheet) {
      preamble.push(line);
    }
  }
  if (!blocks.length) throw new Error('This Grades post does not include this character’s public sheet link.');
  if (blocks.length !== 1) throw new Error('This Grades post has more than one reward block for this character.');
  const rewards = [];
  const warnings = [];
  const rp = findRp(preamble, blocks[0], warnings);
  let pointsSeen = false;
  for (const line of blocks[0]) {
    if (rpLabel.test(line) || /^<?https?:\/\//i.test(line)) continue;
    const [, label, value] = /^([^:]+):\s*(.+)$/.exec(line) || [];
    const type = label?.trim().toLowerCase();
    if (type === 'earned points' && /^\+?[1-9]\d{0,6}$/.test(value) && !pointsSeen) {
      rewards.push({type, quantity: Number(value)});
      pointsSeen = true;
    } else if (['asset', 'title'].includes(type) && value.trim().length <= 120) {
      rewards.push({type, name: value.trim()});
    } else if (type === 'item') {
      const item = value.trim();
      const counted = /^(\d+)\s*[×x]\s*(.*)$/i.exec(item);
      const name = counted ? counted[2].trim() : item;
      const quantity = counted ? Number(counted[1]) : null;
      if (name && name.length <= 120 && (quantity===null || quantity>0 && quantity<=999999)) {
        rewards.push({type, name, quantity});
      } else warnings.push('Item needs a name and a positive quantity if one is specified.');
    } else {
      warnings.push(type === 'earned points' ? 'Use one positive Earned Points line.' : 'A reward line uses an unsupported format.');
    }
  }
  if (!rewards.length && !rp && !warnings.length) throw new Error('The reward block is empty.');
  return {rewards, warnings, rp};
}

export function applyRewards(sheet, rewards, messageId) {
  const next = structuredClone(sheet);
  for (const [index, reward] of rewards.entries()) {
    const id = `award_${messageId}_${index}`;
    if (reward.type === 'earned points') {
      const total = Number(next.earnedPoints || 0) + reward.quantity;
      if (!Number.isSafeInteger(total) || total < 0) throw new Error('The resulting earned points total is out of range.');
      next.earnedPoints = total;
    } else if (reward.type === 'asset') {
      (next.assets ||= []).push({id, name: reward.name, grade: 'F', cost: 0, assetKind: 'Other', createsTitle: false, titleEquipped: false, notes: ''});
    } else if (reward.type === 'title') {
      (next.titles ||= []).push({id, name: reward.name, equipped: false, notes: ''});
    } else {
      const {itemListText,itemLine} = globalThis.IH_CHARACTER_DATA;
      const items = itemListText(next);
      next.itemsText = items + (items && !items.endsWith('\n') ? '\n' : '') + itemLine(reward);
      delete next.rewardItems;
    }
  }
  return next;
}

export async function fetchGrade(env, id, sheetId) {
  const token = env.DISCORD_BOT_TOKEN?.trim().replace(/^Bot\s+/i, '');
  if (!token) return {error: 'Discord grade lookup is not connected.', status: 503};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  let response;
  try {
    response = await fetch(`https://discord.com/api/v10/channels/${channel}/messages/${id}`, {
      headers: {Authorization: `Bot ${token}`},
      redirect: 'manual',
      signal: controller.signal
    });
  } catch {
    return {error: 'The Worker could not connect to Discord.', status: 503};
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    if (response.status === 404) return {error: 'That Grades post could not be found.', status: 404};
    if (response.status === 401 || response.status === 403) return {error: 'Discord denied the Worker access to this Grades post.', status: 503};
    return {error: 'Discord grade lookup is temporarily unavailable.', status: 503};
  }
  let message;
  try { message = await response.json(); }
  catch { return {error: 'Discord did not return a readable Grades message.', status: 503}; }
  if (message.id !== id || message.channel_id !== channel || !message.content || !Number.isFinite(Date.parse(message.timestamp))) {
    return {error: 'The bot could not read the Grades post.', status: 422};
  }
  try {
    const result = parseRewards(message.content, sheetId);
    if (result.rp?.postKey === result.rp?.key && result.rp) {
      result.rp.key = await resolvePostTopic(result.rp) || result.rp.key;
    }
    return {...result, gradedAt: Math.floor(Date.parse(message.timestamp) / 1000)};
  } catch (error) {
    return {error: error.message, status: 422};
  }
}
