import fs from 'node:fs';
import {buildActiveRps, messageLinks, resolvePostTopic, rpLink} from './active-rps.mjs';

const [inputFile] = process.argv.slice(2);
if (!inputFile) throw new Error('Provide an input JSON file containing the Discord messages and recruitment data.');
const input = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
if (!Array.isArray(input.active) || !Array.isArray(input.completed) || !input.recruitment) throw new Error('Incomplete RP refresh input.');

const manifestPath = new URL('../data/active-rps.json', import.meta.url);
const statePath = new URL('./active-rps-completions.json', import.meta.url);
const current = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const savedState = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
const completedHashes = Array.isArray(savedState) ? savedState : savedState.hashes || [];
const postTopics = {...savedState.postTopics, ...input.postTopics};
const completionPosts = {...savedState.completionPosts};
const pending = new Map();
for (const url of Object.values(completionPosts)) {
  const link = rpLink(url);
  if (link && link.postKey === link.key) pending.set(link.key, link);
}
for (const messages of [input.active, input.completed]) {
  for (const message of messages) {
    for (const link of messageLinks(message)) {
      if (!link.postKey) continue;
      if (link.key !== link.postKey) {
        postTopics[link.postKey] = link.key;
      } else {
        pending.set(link.key, link);
        if (messages === input.completed) completionPosts[link.key] = link.url;
      }
    }
  }
}
const unresolved = [...pending.values()].filter(link => !postTopics[link.key]);
for (let offset = 0; offset < unresolved.length; offset += 5) {
  await Promise.all(unresolved.slice(offset, offset + 5).map(async link => {
    const topic = await resolvePostTopic(link);
    if (topic) postTopics[link.key] = topic;
  }));
}
for (const key of Object.keys(completionPosts)) {
  if (postTopics[key]) delete completionPosts[key];
}
const previousPreviews = Object.fromEntries(current.items.flatMap(item => {
  const rawKey = rpLink(item.url)?.key;
  const key = postTopics[rawKey] || rawKey;
  return key && (item.summary || item.startedAt) ? [[key, {summary: item.summary, startedAt: item.startedAt}]] : [];
}));
const previews = {...previousPreviews};
for (const [key, details] of Object.entries(input.previews || {})) previews[key] = {...previews[key], ...details};
const report = buildActiveRps({...input, completedHashes, postTopics, previews});
fs.writeFileSync(statePath, JSON.stringify({hashes: report.completedHashes, postTopics, completionPosts}, null, 2) + '\n');
fs.writeFileSync(manifestPath, JSON.stringify({updatedAt: report.updatedAt, items: report.items}, null, 2) + '\n');
console.log(JSON.stringify({
  cards: report.items.length, tagged: report.items.filter(item => item.tags?.length).length,
  unmatchedPosts: Object.keys(completionPosts).length
}));
