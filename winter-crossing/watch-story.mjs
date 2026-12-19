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
 {id:12,voice:'standard',title:'The names in the hem',goal:'Defeat the patrol guarding the fallen colors.',reward:'Mara’s standard',effect:'Recover 5 extra stamina per second.',lore:'Mara carried the royal colors. The Hornbachs led the charge each winter. She made sure the recruits who marched behind them were remembered too.'},
 {id:13,voice:'shield',title:'Last off the line',goal:'Defeat the Iron Sacristan in the Ossuary.',reward:'Steibach guard clasp',effect:'Blocking costs 20% less stamina.',lore:'House Steibach holds the line while the wounded fall back. The Sacristan built its shell from the shields of those who stayed.'},
 {id:14,voice:'vessel',title:'The sisters’ vow',goal:'Clear the desecrated Reliquary.',reward:'Silver chalice',effect:'The Watch reliquary can hold two charges.',lore:'The Church trains monster slayers in divine magic. Tomas learned to bind a second blessing in a silver cup before he joined the watch.'},
 {id:15,voice:'clapper',title:'A stolen prayer',goal:'Silence the Hag’s cantor in the Bell Loft.',reward:'Consecrated bell tongue',effect:'Perfect guards restore 12 extra focus.',lore:'The cantor learned the watch prayer and used it to lure stragglers into the fog. Its bell still carries the answering note that rallied Rotia’s knights.'}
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
 return '<div class="ordersheet"><div><h2>Main mission · '+steps.filter(s=>s[0]).length+' of 5</h2><h3>'+(end?'The shore answered':'Warn the Kingdom')+'</h3><p>'+(end?'The Queen turned her father’s Fuller to face the ambush. The watch held long enough for Rotia to form a second line.':'The Hag’s portals leap miles across the frozen sea. Her army will emerge behind Rotia’s Fullers. Light both relays to reach Crownwatch. The High Fire will warn the second continent.')+'</p><strong>'+rooms[zone].biome+' / '+rooms[zone].name+'</strong></div><ul>'+steps.map(row).join('')+'</ul></div>'
}
export function sideOrders(run,rooms){
 return '<h2>Kingdom side missions</h2><div class="watchQuests">'+quests.map(q=>{
  const done=run.cleared.includes(q.id);
  return '<article><div class="trophy" style="background-position:'+q.id%5*25+'% '+Math.floor(q.id/5)*25+'%"></div><h2>'+(done?'✓ ':'')+rooms[q.id].name+'</h2><h3>'+q.title+'</h3><p>'+q.goal+'</p><b>'+q.reward+(done?' · Active':'')+'</b><div>'+q.effect+'</div><details><summary>Kingdom lore</summary><p>'+q.lore+'</p></details></article>'
 }).join('')+'</div>'
}
