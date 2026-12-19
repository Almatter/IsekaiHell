// The host owns the itinerary, choices and witnesses. The book lives outside the save slot.
export const tales=[
 ['pit','The lamp pit','Two tenders are trapped under the signal house.','Lift the hatch','Clear the withdrawal path to shepherd them out.','Follow the knocks','Hunt the mimic in the drain and recover the signal slate.','Lamp Passage','Mimic Drain'],
 ['ice','A face under the ice','An old soldier is lashed to a submerged survey rope.','Thaw the ice','Defeat his jailer and return his badge to the watch.','Follow the line','Fight up the survey shaft for evidence of an earlier invasion.','Buried Arsenal','Survey Shaft'],
 ['rivet','The last rivet','One working rivet remains in the abandoned smithy.','Repair the lift','Clear a path for the apprentices trapped below.','Open the sluice','Recover the missing apprentices’ register from the foundry.','Bellows Lift','Flooded Forge'],
 ['verse','The unfinished verse','A human voice answers the singing under the ruined church.','Finish the hymn','Scatter the guard to free the choristers.','Follow the echo','Silence the mimic and take its recording of the captain.','Choir Stair','False Chapel'],
 ['courier','The wrong answer','The messenger is crossing the ridge. Cut him off or follow him to his handler.','Intercept the courier','Kill him within 20 seconds to save the scouts and face Vesra. If he escapes, the Executioner advances.','Allow delivery','Expose the adept and take the mirror as proof. Face the Executioner.'],
 ['flag','The last stitch','Mara hid a retreat signal in the hem of the watch standard.','Raise the colors','Draw the iron column away from the wounded. Vesra advances.','Reverse the colors','Divert the coven. The watch may call it desertion. Face the Executioner.'],
 ['gate','The breathing gate','The gate crews can close one road before the ice breaks.','Jam the iron teeth','Save the road crew from the iron column. Vesra slips through.','Break the lens','Trap the coven at the cost of the crossing. Face the Executioner.'],
 ['echo','Two voices','An accused soldier can imitate the captain. The echo will betray him.','Send a warning','Keep the road crew alive. Vesra takes the summit.','Repeat the order','Trap the coven. Recover the stolen voice to clear his name. Face the Executioner.'],
 ['chainfall','A hundred feet of chain','The warden has the keys to the gallery. The wounded are still inside.','Raise the gallery','Save the engineers. They brace two high ledges at Crownwatch.','Drop the weight','Crush anyone still aboard. Kill the warden first to free the prisoners. Open the furnace trench.'],
 ['funeral','The cracked bell','There is one peal left in the bell. Who should hear it?','Call the watch','Call the watch to safety. A bell at the summit can stun the guard.','Sound the funeral','Wake the fallen. Fight their escort for a chance to bring down the lens.'],
 ['dispatch','Orders in the Queen’s hand','The gunners wait for a signal. A false order bears your seal.','Break the seal','Warn the gunners. They open a raised approach above the poison.','Send the forgery','The enemy follows you to the tower. Clear your name with evidence.'],
 ['oil','One measure of oil','The outer lamps could guide the stragglers through the night.','Light the outer lamps','Lead them home. The fire also draws a hunting pack.','Burn a firebreak','Cut off the retreat. Turn the furnace vents against the commander.']
];
export const awards=[
 ['A Narrow Road','Win without killing optional enemies, including party and hazard kills.'],
 ['The Least of Us','Win from a fresh start without buying training, arts or forge upgrades.'],
 ['Before the Ink Dried','Defeat the courier before delivery.'],
 ['Let Them Speak','Allow the handoff and defeat the mirror adept.'],
 ['Three Knocks','Save both tenders by clearing either passage under the lamp pit.'],
 ['No Names Missing','Kill the warden, then lower the gallery.'],
 ['The Last Hand','Stay at the lever until the wounded escape.'],
 ['One Breath','Finish from the beginning without an ordinary death.'],
 ['Second Lantern','Help defeat the commander as a guest and witness the warning.'],
 ['Keeper of the Watch','Send the warning with a Kingdom-wide reputation.'],
 ['Shattered Sun','Bring down the tower lens in the final phase.'],
 ['Witness of the Ice','Carry proof to the shore to overturn a charge.']
];
export const reach=n=>n>=60?2:n>=20?1:0;
export const fame=['Shore villages','Regimental rolls','Kingdom proclamation'];
export const band=['local','rolls','kingdom'];
export function itinerary(seed,road,rooms,beacons,legacy=false){
 let x=seed^0x36ea1521;
 const pick=n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*n)};
 const events=[];
 for(let i=0;i<3;i++){
  const tier=i+1;
  const options=road.filter(z=>rooms[z].tier===tier&&![4,5,7,11,...beacons].includes(z));
  const candidates=options.filter(z=>road.indexOf(z)>road.indexOf(events.at(-1)?.zone)+1);
  const pool=candidates.length?candidates:options;
  const zone=pool[pick(pool.length)];
  events.push({zone,id:i*4+pick(4),choice:null})
 }
 return {events,legacy,optional:0,kills:0,awards:[],falls:0,earned:0,spent:0,lost:0,upgrades:0,party:false}
}
export function verdict(h,fate){
 const [path,war,arena]=h.events;
 const saved=h.sideDone&&(path.choice===0||path.id===0);
 const cost=arena.choice===1&&(arena.id===11||arena.id===8&&!h.freed);
 const accusation=war.choice===1||h.missedCourier||arena.id===10&&arena.choice===1;
 const evidence=h.sideDone&&path.choice===1||h.adept;
 const account=cost?'cost':accusation?evidence?'proof':'blame':saved||war.choice===0||arena.choice===0||h.freed?'rescued':'known';
 const rank=reach(h.carried||0);
 const names={
  rescued:['Friend of the Watch','Hero of the Crossing','Champion of the Kingdom'],
  cost:['The Quiet Knife','The Iron Order','Butcher of the Crossing'],
  blame:['The Missing Lamp','The Disgraced Watch','Coward of Crownwatch'],
  proof:['The True Witness','The Vindicated','Voice of the Fallen'],
  known:['The Lamp Keeper','Keeper of the High Fire','Light of the Kingdom'],
  martyr:['A Grave by the Shore','Martyr of the Watch','Saint of the Winter March']
 };
 return {rank,account,fate,title:names[fate==='home'||cost||account==='blame'?account:'martyr'][rank]}
}
export const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const elapsed=t=>Math.floor(t/60)+'m '+String(Math.floor(t%60)).padStart(2,'0')+'s';
