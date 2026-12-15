// Run from the repository root with a downloaded World Lore edit page as argument.
const fs=require('node:fs'),s=fs.readFileSync(process.argv[2],'utf8'),tabs={}
for(const m of s.matchAll(/"nmr":\["ksm","(t\.[^"]+)"\],"nmc":\{"ty":"is","ibi":\d+,"s":("(?:\\.|[^"\\])*")/g))
 tabs[m[1]]=(tabs[m[1]]||'')+JSON.parse(m[2])
const sources={ryke:'t.9zrzf53q1fsp',caelia:'t.s0y0xcwundae',east:'t.w2mj363u7ovp',republic:'t.ra63rg74ap2v','fae-see':'t.ltweimsaib0j',west:'t.b0u05xss47hd',lake:'t.gfpt1b41r2aj',duchy:'t.j2jphralkndx',kingdom:'t.c3fi9xucixfi',sky:'t.xcpz9zyay0na',widersia:'t.hmll3kby5yev',history:'t.p59pukidj4q2'}
const out={}
for(const [id,tab] of Object.entries(sources)){
 if(!tabs[tab]||tabs[tab].length<900)throw Error('Missing tab '+id)
 out[id]={tab,lines:tabs[tab].replace(/[\x00-\x09\x0b-\x1f]/g,'\n').replace(/[\u200b\ufffc]/g,'').split('\n').map(l=>l.trim()).filter(l=>l&&!['*','-','Source','On World Map'].includes(l))}
}
fs.writeFileSync('World/library.js','const library='+JSON.stringify(out)+'\n')

