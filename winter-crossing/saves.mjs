import {training} from './schools.mjs';
import {readWatch} from './watch.mjs?v=2';
import {readPatrol} from './patrols.mjs';
import {readRelay} from './orders.mjs?v=5';
import {gradeCost,powerNames,readInventory,readStats,startingKits} from './progression.mjs?v=12';
import {learnRanks} from './field-magic.mjs?v=10';

const key = 'ih-winter-crossing.campaigns.v2';
const oldKey = 'ih-winter-crossing.v1';
export const armorDefaults = Object.freeze({cloak:'glacier',plate:'steel',trim:'brass'});
export const portraits=['neutral','feminine','masculine'];
export const armorChoices = Object.freeze({
  cloak:[
    {id:'glacier',label:'Glacier teal',color:'#329a9d',hue:178},
    {id:'oxblood',label:'Oxblood',color:'#ac4955',hue:350},
    {id:'standard',label:'Rotian blue',color:'#555f9a',hue:231},
    {id:'gold',label:'Burnished gold',color:'#c99754',hue:36},
    {id:'pine',label:'Winter pine',color:'#358260',hue:150},
    {id:'iris',label:'Dusk violet',color:'#9165b1',hue:274},
    {id:'ash',label:'Ash wool',color:'#979596',hue:225,saturation:.12}
  ],
  plate:[
    {id:'steel',label:'Polished steel',color:'#bac4ce'},
    {id:'black',label:'Blackened steel',color:'#4e5c69',hue:212,saturation:.45,shade:.27},
    {id:'wine',label:'Garnet',color:'#995c69',hue:348,saturation:.92,shade:.28},
    {id:'bronze',label:'Antique bronze',color:'#ac8754',hue:35,saturation:.93,shade:.17},
    {id:'blue',label:'Blue tempered',color:'#648cac',hue:206,saturation:.73,shade:.16}
  ],
  trim:[
    {id:'brass',label:'Aged brass',color:'#c59f62'},
    {id:'silver',label:'Silver edges',color:'#c6d5d9',hue:190,saturation:.20},
    {id:'azure',label:'Ice silver',color:'#83cce3',hue:193,saturation:.51},
    {id:'iron',label:'Dark iron',color:'#696a7c',hue:231,saturation:.22,shade:.43},
    {id:'red',label:'Copper edges',color:'#a96955',hue:16,saturation:.89}
  ]
});
export function cleanName(value) {
  return Array.from(typeof value==='string' ? value.normalize('NFC').trim().replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g,'') : '').slice(0,28).join('').trim();
}
export function readArmor(value) {
  return Object.fromEntries(Object.entries(armorChoices).map(([part,choices])=>
    [part,choices.some(choice=>choice.id===value?.[part]) ? value[part] : armorDefaults[part]]));
}
function number(value,min,max) {
  return Math.min(max,Math.max(min,Number.isFinite(value)?Math.floor(value):min));
}
import {readRun,isDrift} from './floes.mjs?v=2';
export function readCheckpoint(value){
  if(['inlet','outlet','start','watchfire','beacon','hornbach','quay','stair'].includes(value?.checkpoint))return value.checkpoint;
  return value?.fire===true?'watchfire':'start';
}
function validate(data) {
  if (!data || typeof data.id!=='string' || !/^[a-zA-Z0-9-]{1,64}$/.test(data.id)) return null;
  const kit=Object.hasOwn(startingKits,data.kit)?data.kit:'scout';
  const rank=number(data.rank,1,50);
  const previous=data.economy!==1;
  const owned=readInventory(data.inventory,kit);
  if(previous){
    if(data.heavyUnlocked===true||data.scavenged===true||kit==='watch')owned.weapons.push('heavy');
    if(Object.hasOwn(powerNames,data.spell))owned.powers.push(data.spell);
  }
  const inventory=readInventory(owned,kit);
  // Remove the former automatic gifts when importing pre-training saves.
  if(!Array.isArray(data.lessons))inventory.powers=inventory.powers.filter(id=>!['rush','fan','rupture','mercy','dawn'].includes(id));
  // Refund old universal lessons. Preserve separately recovered field arts.
  if(!data.schools){
    inventory.powers=inventory.powers.filter(id=>!(data.lessons?.includes?.(id)&&!training[kit].includes(id))&&!(kit==='arbalist'&&id==='shadow'));
  }
  const lessons=[...new Set(Array.isArray(data.lessons)?data.lessons:[])].filter(id=>training[kit].includes(id)&&inventory.powers.includes(id)).slice(0,rank-1);
  const oldPoints=previous?(Number.isFinite(data.points)?number(data.points,0,100):(rank-1)*gradeCost):0;
  return {
    id:data.id,name:cleanName(data.name)||'Rotian Survivor',
    face:/^[0-5]{3}$/.test(data.face)?String(data.face):'000',armor:readArmor(data.armor),portrait:portraits.includes(data.portrait)?data.portrait:'neutral',
    schools:1,economy:1,rank,lessons,renown:Math.min(9999,number(data.renown,0,9999)+oldPoints),
    kit,stats:readStats(data.stats??startingKits[kit].stats),inventory,
    weapon:inventory.weapons.includes(data.weapon)?data.weapon:startingKits[kit].weapon,
    gear:inventory.armor.includes(data.gear)?data.gear:startingKits[kit].gear,
    spell:data.spell===''||inventory.powers.includes(data.spell)?data.spell:startingKits[kit].spell,
    powerRanks:learnRanks(data.powerRanks,inventory.powers),
    slots:Array.from({length:6},(_,i)=>inventory.powers.includes(data.slots?.[i])?data.slots[i]:null),
    powerTier:number(data.powerTier,0,5),
    watch:readWatch(data.watch),run:readRun(data.run),zone:data.zone==='floes'?'floes':data.zone==='dial'&&data.relay===3?'dial':data.zone==='beacon'?'beacon':'watchfire',cacheClaims:Array.isArray(data.cacheClaims)?[...new Set(data.cacheClaims)].filter(id=>isDrift(id)||['beacon-tail','beacon-tent'].includes(id)):[],
    patrol:readPatrol(data.patrol),western:data.western===true,southern:data.southern===true,hexers:data.hexers===true||readRelay(data.relay)>1,
    checkpoint:readCheckpoint(data),relay:readRelay(data.relay),
    relic:data.relic===true,scavenged:data.scavenged===true,fire:data.fire===true,updatedAt:number(data.updatedAt,0,Number.MAX_SAFE_INTEGER)
  };
}
function read(storage,entry) {
  try { return JSON.parse(storage.getItem(entry)); }
  catch { return null; }
}
export function createSaveBook(storage) {
  const older=read(storage,oldKey);
  const legacy=older?.version===1&&older.fire?validate({
    ...older,id:'last-watchfire-v1',
    armor:{cloak:['glacier','oxblood','gold','standard'][older.paint]}
  }):null;
  const entries=new Map();
  if(legacy) entries.set(legacy.id,legacy);
  function refresh(){
    const disk=read(storage,key);
    if(disk?.version!==2||!Array.isArray(disk.entries))return;
    for(const data of disk.entries){
      const slot=validate(data);
      if(slot&&slot.updatedAt>=(entries.get(slot.id)?.updatedAt??0)) entries.set(slot.id,slot);
    }
  }
  const ordered=()=>[...entries.values()].reverse().sort((a,b)=>b.updatedAt-a.updatedAt);
  const all=()=>{refresh();return ordered();};
  const save=data=>{
    const next=validate({...data,updatedAt:Date.now()});
    if(!next) return false;
    refresh();
    const pending=[next,...ordered().filter(slot=>slot.id!==next.id)];
    try{
      storage.setItem(key,JSON.stringify({version:2,entries:pending}));
      entries.delete(next.id);entries.set(next.id,next);
      return true;
    }catch{return false;}
  };
  return {all,save};
}

// Single-hero transfer. Never reuse the sender's slot ID or timestamp.
export const heroFileLimit=65536;
export function heroFile(entry,trial){
  const hero=validate(entry);
  if(!hero)throw Error('Choose an existing hero.');
  return JSON.stringify({format:'winter-crossing.hero',version:1,edition:trial?'wardrobe':'campaign',hero},null,2);
}
export function restoreHeroFile(text,trial,book){
  if(typeof text!=='string'||text.length>heroFileLimit)throw Error('This file is too large.');
  let file;
  try{file=JSON.parse(text);}catch{throw Error('Choose a Winter Crossing hero file.');}
  if(file?.format!=='winter-crossing.hero'||file.version!==1)throw Error('This hero file is not supported.');
  if(file.edition!==(trial?'wardrobe':'campaign'))throw Error('Wardrobe and campaign saves are separate. Open the matching game page.');
  const hero=file.hero;
  if(!hero||typeof hero.kit!=='string'||!Object.hasOwn(startingKits,hero.kit)||!cleanName(hero.name)||
     hero.economy!==1||!hero.stats||!hero.inventory||!['weapons','powers','armor'].every(k=>Array.isArray(hero.inventory[k])&&hero.inventory[k].every(v=>typeof v==='string'))||
     !['floes','watchfire','beacon','dial'].includes(hero.zone)||!['inlet','outlet','start','watchfire','beacon','hornbach','quay','stair'].includes(hero.checkpoint)||
     !Number.isInteger(hero.renown)||!Number.isInteger(hero.rank))throw Error('This hero file is incomplete.');
  const copy=validate({...hero,id:crypto.randomUUID()});
  if(!book.save(copy))throw Error('Could not store this hero. Check browser storage.');
  return copy;
}
