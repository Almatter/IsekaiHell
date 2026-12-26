// Dialogue is drawn exclusively from the recorded script in watch-lines.
// These field notes belong to the map and never enter the speech queue.
export const moments={
 opening:['opening','winter','fall','alone'],
 cup:['cup','tomas','farewell'],
 chart:['chart','flank','vow'],
 smith:['smith','oren','hand','hammer'],
 ending:['ending','rollcall']
};
export const speakers={
 opening:[4,'Years later'],winter:[4,'Years later'],fall:[4,'Years later'],alone:[4,'Years later'],
 ending:[4,'Years later'],rollcall:[4,'Years later'],
 tomas:[6,'Tomas · Remembered'],oren:[7,'Oren · Blacksmith'],hammer:[7,'Oren · Blacksmith']
};
export const quests=[
 {id:12,voice:'standard',title:'The names in the hem',goal:'Defeat the patrol guarding Mara’s flag.',reward:'Mara’s standard',effect:'Recover 5 extra stamina per second.',lore:'Mara stitched every recruit’s name into the hem of the flag. When the officers wrote home, they only named the knights.'},
 {id:13,voice:'shield',title:'Last off the line',goal:'Defeat the armored guard in the Ossuary.',reward:'Steibach guard clasp',effect:'Blocking costs 20% less stamina.',lore:'The guard wears shields taken from the soldiers who stayed behind to cover the retreat. One still bears your father’s crest.'},
 {id:14,voice:'vessel',title:'The sisters’ vow',goal:'Defeat the monsters in the Reliquary.',reward:'Silver chalice',effect:'The Watch reliquary can hold two charges.',lore:'Tomas spent his first pay on medicine for the company. The sisters taught him how to store a second healing charge in this cup.'},
 {id:15,voice:'clapper',title:'A stolen prayer',goal:'Defeat the patrol in the Bell Loft.',reward:'Consecrated bell tongue',effect:'Perfect guards restore 12 extra focus.',lore:'The monsters learned our evening prayer. Men who followed the singing vanished in the fog. The watch started answering with a bell instead.'}
];
export function watchOrders(run,zone,rooms,beacons){
 const guard=run.coven?'Vesra, the Coven Sister':'the Drowned Executioner';
 const steps=[
 [run.chart,'Recover the captain’s map','Broken Causeway'],
 ...beacons.slice(0,2).map(i=>[run.litFire.includes(i),'Light the '+rooms[i].biome+' relay',rooms[i].name]),
 [run.cleared.includes(11),'Defeat '+guard,'Crownwatch'],
 [run.litFire.includes(11),'Light the High Fire','Crownwatch']
 ];
 const current=steps.findIndex(([done])=>!done),end=run.litFire.includes(11);
 const row=([done,label,place],i)=>'<li class="'+(done?'met':current===i?'now':'later')+'"><span>'+(done?'✓':current===i?'◆':'◇')+'</span><div>'+label+'<small>'+place+'</small></div></li>';
 return '<div class="ordersheet"><div><h2>Main mission · '+steps.filter(s=>s[0]).length+' of 5</h2><h3>'+(end?'The shore answered':'Warn the Kingdom')+'</h3><p>'+(end?'The Queen turned her army in time. The soldiers on the shore held the line.':'The Hag’s portals leap miles across the frozen sea. Her monsters will emerge behind the Kingdom’s army. Light both relays to reach Crownwatch. The High Fire will warn the second continent.')+'</p><strong>'+rooms[zone].biome+' / '+rooms[zone].name+'</strong></div><ul>'+steps.map(row).join('')+'</ul></div>'
}
export function sideOrders(run,rooms){
 return '<h2>Kingdom side missions</h2><div class="watchQuests">'+quests.map(q=>{
  const done=run.cleared.includes(q.id);
  return '<article><div class="trophy" style="background-position:'+q.id%5*25+'% '+Math.floor(q.id/5)*25+'%"></div><h2>'+(done?'✓ ':'')+rooms[q.id].name+'</h2><h3>'+q.title+'</h3><p>'+q.goal+'</p><b>'+q.reward+(done?' · Active':'')+'</b><div>'+q.effect+'</div><details><summary>Kingdom lore</summary><p>'+q.lore+'</p></details></article>'
 }).join('')+'</div>'
}
