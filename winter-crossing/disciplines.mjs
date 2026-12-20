// Each row is unlocked in weapon-skill order. A stat at A supports skill B.
export const disciplines=[
 [['Cobalt Arc','wave','Pierces the front line'],['Crosswind','fan','Splits into a fan'],['High Tide','rise','Launches foes'],['Crown','mirror','Cuts both ways'],['Daybreak','sun','Scorches the field']],
 [['Hullbreaker','quake','Breaks guards'],['Keelhaul','pull','Drags enemies inward'],['Bell Toll','stun','Stuns on impact'],['Red Anchor','mark','Exposes foes to follow-up hits'],['Last Judgment','fall','Rains blows from above']],
 [['Rime Fang','mark','Exposes foes to follow-up hits'],['Undertow','pull','Draws targets into reach'],['Vesper','siphon','Steals stamina'],['Ghost Step','mirror','Cuts both ways'],['Night Choir','fan','Scatters knives']],
 [['Torch','fan','Scatters embers'],['Frostbind','stun','Freezes targets'],['Skyfire','fall','Calls down lances'],['Solar Well','pull','Draws enemies inward'],['Eclipse','sun','Scorches the field']],
 [['Rime Lance','wave','Pierces the front line'],['Barbed Shot','mark','Exposes foes to follow-up hits'],['Pinion','rise','Launches targets'],['Broadside','mirror','Fires both ways'],['Starfall','fall','Rains bolts from above']]
];
export const charms=[
 ['Watch reliquary','Use H to restore 44 HP. Recharge with 10 melee hits or 14 ranged hits.'],
 ['Blood tithe','Recover 14 HP per kill. Elites and bosses restore 24 HP.'],
 ['Mercy seal','Recover 15 HP on a perfect guard or dodge.']
];

export const mana=stats=>100+stats[2]*16;
export const spell=(weapon,index,rank,kit)=>{
 const [name,type,note]=disciplines[weapon][index];
 const radius=({wave:760,fan:600,mirror:500,mark:530,siphon:390,fall:580,sun:720}[type]||330)+rank*90;
 const cost=Math.ceil((19+index*6+rank*6)*(kit===3?.8:1));
 return {name,type,note,radius,cost,rank,targets:3+rank,duration:1+rank*.4}
};
export function equipState(run){
 const {weapon,armor}=run.look;
 run.weapons??=[weapon];run.armors??=[armor];run.charms??=[];
 run.charm??=-1;run.discipline??=disciplines.map(()=>({skill:-1,levels:[],use:[],selected:0}));
 for(const s of run.discipline){
  s.slots=[];
  s.use.forEach((r,i)=>{if(r>0&&s.slots[r]==null)s.slots[r]=i;else s.use[i]=0})
 }
}
