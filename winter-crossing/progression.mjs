import {techniques} from './arts.mjs?v=3';
export const statNames=['Strength','Precision','Intelligence','Vitality','Speed'];
export const grades=['F','E','D','C','B','A'];
export const gradeCost=7;
const costs=[7,14,28,56,112];
const rewards=[1,3,6,12,24,48];
export const upgradeCost=grade=>costs[grade]??Infinity;
export const killRenown=grade=>rewards[grades.indexOf(grade)]??1;
export const startingKits={
  scout:{name:'Draegath scout',weapon:'sword',spell:'shadow',gear:'scoutLeather',stats:{Strength:1,Precision:1,Intelligence:0,Vitality:0,Speed:2},training:'Vitality'},
  watch:{name:'Steibach watchguard',weapon:'heavy',spell:'ward',gear:'watchPlate',stats:{Strength:2,Precision:0,Intelligence:0,Vitality:2,Speed:0},training:'Speed'},
  orb:{name:'Hornbach orb keeper',weapon:'sword',spell:'orb',gear:'scoutLeather',stats:{Strength:0,Precision:2,Intelligence:1,Vitality:0,Speed:1},training:'Intelligence'},
  mage:{name:'Valcori war acolyte',weapon:'staff',spell:'lance',gear:'valcoriCloth',stats:{Strength:0,Precision:1,Intelligence:2,Vitality:0,Speed:1},training:'Vitality'},
  arbalist:{name:'Draegath arbalist',weapon:'crossbow',spell:'quarrel',gear:'scoutLeather',stats:{Strength:0,Precision:2,Intelligence:1,Vitality:0,Speed:1},training:'Precision'},
  soldier:{name:'Rotian line soldier',weapon:'sword',spell:'rally',gear:'scoutLeather',stats:{Strength:1,Precision:1,Intelligence:0,Vitality:1,Speed:1},training:'Intelligence'}
};
export const weapons={
  crossbow:{name:'Draegath field crossbow',damage:12,reach:345,cost:14,windup:.30,end:.72,ranged:true},
  sword:{name:'Rotian service blade',damage:22,reach:92,cost:22,windup:.27,end:.66},
  heavy:{name:'Steibach watch blade',damage:32,reach:109,cost:34,windup:.43,end:.92},
  staff:{name:'Valcori ash staff',damage:17,reach:106,cost:18,windup:.31,end:.71},
  dirk:{name:'Rimecut bandit dirk',damage:18,reach:73,cost:15,windup:.20,end:.50}
};
export const protection={
  scoutLeather:{name:'Draegath light leathers',type:'Light',stat:'Speed',base:92},
  watchPlate:{name:'Steibach plate harness',type:'Heavy',stat:'Vitality',base:100},
  valcoriCloth:{name:'Valcori field vestments',type:'Cloth',stat:'Character grade',base:83},
  banditLeather:{name:'Rimecut bandit leathers',type:'Light',stat:'Speed',base:100}
};
export const powerNames={...Object.fromEntries(Object.entries(techniques).map(([id,a])=>[id,a[1]])),quarrel:'Draegath Heartseeker',shadow:'Shadow-woven Veil',ward:'Ranthor’s Ward',orb:'Black Orb',lance:'Elara’s Radiant Lance',rally:'Rotian Rally'};
export const statDescriptions={
  Strength:'Adds 5 melee damage per grade.',
  Precision:'Adds 3 crossbow damage per grade, reduces detection, and widens melee strikes.',
  Intelligence:'Extends powers and increases magical damage. Every two grades adds 1 focus.',
  Vitality:'Adds 8 stamina and lowers guard cost. Heavy armor gains 15 health per grade.',
  Speed:'Makes travel and dodging faster, lowers dodge cost, and extends dodge protection. Light armor gains 15 health per grade.'
};
export function readStats(raw={}){
  return Object.fromEntries(statNames.map(name=>[name,Number.isFinite(raw?.[name])?Math.max(0,Math.min(5,Math.floor(raw[name]))):0]));
}
export function characterGradeIndex(stats){
  return Math.floor(statNames.reduce((total,name)=>total+stats[name],0)/5);
}
export function characterGrade(stats){return grades[characterGradeIndex(stats)];}
export function fieldValues(stats,gear='scoutLeather'){
  const armor=protection[gear]??protection.scoutLeather;
  const healthGrade=armor.type==='Cloth'?characterGradeIndex(stats):stats[armor.stat];
  return {
    melee:stats.Strength*5,ranged:stats.Precision*3,sight:1-stats.Precision*.075,arc:.54-stats.Precision*.045,
    focus:3+Math.floor(stats.Intelligence/2),duration:1+stats.Intelligence*.15,spellDamage:18+stats.Intelligence*6,
    health:armor.base+healthGrade*15,stamina:100+stats.Vitality*8,pace:1+stats.Speed*.06,
    dodgeCost:25-stats.Speed*3,dodgeWindow:.22+stats.Speed*.017,guardDiscount:stats.Vitality*3
  };
}
export function kitInventory(kit){
  const base=startingKits[kit]??startingKits.scout;
  return {weapons:[base.weapon],armor:[base.gear],powers:base.spell?[base.spell]:[]};
}
export function readInventory(raw,kit){
  const base=kitInventory(kit);
  for(const [key,lookup] of Object.entries({weapons,armor:protection,powers:powerNames})){
    if(Array.isArray(raw?.[key]))base[key]=[...new Set([...base[key],...raw[key].filter(id=>Object.hasOwn(lookup,id))])];
  }
  return base;
}
export function itemName(id){return weapons[id]?.name??protection[id]?.name??powerNames[id]??'';}
