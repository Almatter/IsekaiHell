// The host owns the itinerary, choices and witnesses. The book lives outside the save slot.
export const tales=[
 ['pit','The lamp pit','Water is rising under the hatch. The witch is using the tenders’ cries to lure patrols into the drain. Open the hatch and the rush of water will seal the drain. Pursue her and the tenders will drown.','Save the tenders','Your orders are to bring them back. Clear Lamp Passage to escort both out. The witch escapes.','Flood the pit','Abandon the tenders. Clear Witch’s Drain for proof of the false signal. The watch will demand an explanation.','Lamp Passage','Witch’s Drain'],
 ['ice','A face under the ice','The dead watchman’s rope jerks three times. Someone below is alive. You can throw them the line or use it to lower yourself into the survey shaft before the ice closes.','Throw the line','Follow rescue orders. Clear the Buried Arsenal to get the survivors out. The survey maps will be lost.','Keep the rope','Leave them behind. Clear the Survey Shaft to recover the enemy’s gate routes as evidence.','Buried Arsenal','Survey Shaft'],
 ['rivet','The last rivet','The apprentices are trapped above the flood. Your last rivet fits either the lift or the sluice. Drain the forge and the lift loses its water pressure for good.','Mend the lift','Bring the apprentices home through Bellows Lift, as ordered. The register will wash away.','Drain the forge','Leave the apprentices stranded. Clear the Flooded Forge for the register that proves the orders were forged.','Bellows Lift','Flooded Forge'],
 ['verse','The unfinished verse','The trapped choir is waiting for the last verse. Sing it and they can find the stairs, but the witch will hear you. Stay silent to follow her echo before the chapel collapses.','Sing the verse','Keep your oath. Clear the Choir Stair and lead the singers out. The witch gets away.','Follow the echo','Leave the choir to its fate. Clear the False Chapel to seize the witch’s forged orders as evidence.','Choir Stair','False Chapel'],
 ['courier','The wrong answer','The hound carries a false retreat order. Kill it now or let it reach the scouts to draw its handler into the open.','Intercept the order','You have 20 seconds to save the scouts. Succeed and face Vesra at the tower. Fail and the Executioner gets through.','Use the scouts as bait','Disobey orders and face the Executioner. Kill the mirror adept here for proof or take the blame.'],
 ['flag','The last stitch','Mara’s flag can call the watch to cover the wounded. Fly it backwards and the coven will retreat, but so will your own scouts.','Rally the watch','Hold the line as ordered. The wounded escape the iron column, but Vesra reaches the tower.','Signal retreat','Send the coven back and face the Executioner. Without evidence, the watch will call you a deserter.'],
 ['gate','The breathing gate','The crew can collapse one road. They have orders to stop the iron column. Redirect the blast and they’ll be caught in its path.','Block the iron road','Get the crew out alive. Vesra takes the other road to the tower.','Bury the coven','Sacrifice the crew and face the Executioner. You’ll need evidence to defend that order.'],
 ['echo','Two voices','The crew is about to obey a dead captain. Warn them now and the witch will flee. Let them march into her trap and she’ll show herself.','Sound the alarm','Save the crew as ordered. Vesra slips away to the tower.','Let them march','Risk the crew and face the Executioner. Kill the adept here for proof or answer for the ambush.'],
 ['chainfall','A hundred feet of chain','The gallery chain can lift the wounded or smash the furnace seals. Drop it now and the prisoners die. The warden has the keys.','Raise the gallery','Save the wounded. The engineers will build three extra platforms at Crownwatch.','Drop the weight','Open furnace vents at the tower. To spare the prisoners, choose Later and kill the warden first.'],
 ['funeral','The cracked bell','The bell will break after one call. The watch needs a signal to find the way home. A funeral peal will crack the tower lens instead.','Call the watch','Guide the watch home. They’ll rig a bell at the tower that can stun the commander.','Crack the lens','Leave the watch behind. A guard and a fiend join the fight, but you can shatter the lens in the final phase.'],
 ['dispatch','Orders in the Queen’s hand','The forged order sends gunners into an ambush. Your only runner can warn them or carry the forgery to the enemy as bait.','Warn the gunners','They’ll build raised platforms over poison vents at the tower. The eruptions can hurt both sides.','Send the forgery','Draw a witch and a flier into the final battle. Without evidence, the watch will blame you for the lost gunners.'],
 ['oil','One measure of oil','The beacon is fueled. Your last flask can light the survivors’ path or ignite the trench they must cross.','Light the path','Bring them home. Three hounds follow their trail to Crownwatch.','Burn the trench','The survivors die. The trench will erupt under the commander and anyone standing nearby.']
];
export const awards=[
 ['A Narrow Road','Win without killing optional enemies, including party and hazard kills.'],
 ['The Least of Us','Win from a fresh start without buying training, arts or forge upgrades.'],
 ['Before the Ink Dried','Defeat the courier before delivery.'],
 ['Let Them Speak','Allow the handoff and defeat the mirror adept.'],
 ['Three Knocks','Save both tenders by opening the hatch and clearing Lamp Passage.'],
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
 const saved=h.sideDone&&path.choice===0;
 const cost=arena.choice===1&&(arena.id===11||arena.id===8&&!h.freed);
 const accusation=path.choice===1||war.choice===1||h.missedCourier||arena.id===10&&arena.choice===1;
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
 return {rank,account,fate,title:names[account][rank]}
}
export const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const elapsed=t=>Math.floor(t/60)+'m '+String(Math.floor(t%60)).padStart(2,'0')+'s';
