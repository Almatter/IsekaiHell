export const statNames=['Strength','Precision','Intelligence','Vitality','Speed'];
export const grades=['F','E','D','C','B','A'];
export const gradeCost=7;
export const startingKits={
  scout:{name:'Draegath scout',weapon:'sword',spell:'shadow',stats:{Precision:1,Speed:1}},
  watch:{name:'Steibach watchguard',weapon:'heavy',spell:'ward',stats:{Strength:1,Vitality:1}},
  orb:{name:'Hornbach orb keeper',weapon:'sword',spell:'orb',stats:{Intelligence:1,Precision:1}}
};
export const weaponNames={sword:'Rotian service blade',heavy:'Steibach watch blade'};
export const powerNames={shadow:'Shadow-woven Veil',ward:'Ranthor’s Ward',orb:'Black Orb'};
export const statDescriptions={
  Strength:'Adds 5 melee damage per grade.',
  Precision:'Shrinks detection range and widens your strike angle.',
  Intelligence:'Extends powers by 15% per grade. Every two grades adds 1 focus.',
  Vitality:'Adds 15 health and 8 stamina per grade.',
  Speed:'Adds 6% travel and dodge speed per grade.'
};
export function readStats(raw={}){
  return Object.fromEntries(statNames.map(name=>[name,Number.isFinite(raw?.[name])?Math.max(0,Math.min(5,Math.floor(raw[name]))):0]));
}
export function characterGrade(stats){
  return grades[Math.floor(statNames.reduce((total,name)=>total+stats[name],0)/5)];
}
export function fieldValues(stats) {
  return {
    melee:stats.Strength*5,
    sight:1-stats.Precision*.075,
    arc:.54-stats.Precision*.045,
    focus:3+Math.floor(stats.Intelligence/2),
    duration:1+stats.Intelligence*.15,
    health:100+stats.Vitality*15,
    stamina:100+stats.Vitality*8,
    pace:1+stats.Speed*.06
  };
}
