import fs from 'node:fs';
import {buildActiveRps, rpLink} from './active-rps.mjs';

const [inputFile] = process.argv.slice(2);
if (!inputFile) throw new Error('Provide an input JSON file containing the Discord messages and recruitment data.');
const input = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
if (!Array.isArray(input.active) || !Array.isArray(input.completed) || !input.recruitment) throw new Error('Incomplete RP refresh input.');

const manifestPath = new URL('../data/active-rps.json', import.meta.url);
const statePath = new URL('./active-rps-completions.json', import.meta.url);
const current = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const completedHashes = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : [];
const previousPreviews = Object.fromEntries(current.items.flatMap(item => {
  const key = rpLink(item.url)?.key;
  return key && (item.summary || item.startedAt) ? [[key, {summary: item.summary, startedAt: item.startedAt}]] : [];
}));
const previews = {...previousPreviews};
for (const [key, details] of Object.entries(input.previews || {})) previews[key] = {...previews[key], ...details};
const report = buildActiveRps({...input, completedHashes, previews});
fs.writeFileSync(statePath, JSON.stringify(report.completedHashes, null, 2) + '\n');
fs.writeFileSync(manifestPath, JSON.stringify({updatedAt: report.updatedAt, items: report.items}, null, 2) + '\n');
console.log(JSON.stringify({
  cards: report.items.length, tagged: report.items.filter(item => item.tags?.length).length,
  unmatchedPosts: report.unresolvedCompletionPosts
}));
