// The host owns the itinerary, choices and witnesses. The book lives outside the save slot.
export const tales=[
 ['pit','The lamp pit','Two lamp tenders are knocking from a flooded pit. A witch is copying their signal to lure our patrols into the drain. Opening the hatch will flood her escape route and wash away the forged orders.','Open the hatch','Lead both tenders out through Lamp Passage. The witch escapes.','Follow the witch','Recover the false orders in Witch’s Drain. The tenders will drown.','Lamp Passage','Witch’s Drain'],
 ['ice','A face under the ice','Scouts trapped beneath the ice are tugging on a dead watchman’s rope. It’s the only way down to the gate maps. The ice is closing fast.','Haul them up','Escort the scouts through the Buried Arsenal. The maps will be lost.','Climb down','Get the maps from the Survey Shaft. The scouts won’t make it out.','Buried Arsenal','Survey Shaft'],
 ['rivet','The last rivet','The forge is flooding. The apprentices need the lift. The register proving who forged their orders is underwater. Draining the forge cuts power to the lift.','Repair the lift','Get the apprentices out through Bellows Lift. The register washes away.','Repair the sluice','Recover the register in the Flooded Forge. Leave the apprentices behind.','Bellows Lift','Flooded Forge'],
 ['verse','The unfinished verse','Tomas taught the choir a marching song. Now a witch is using it to lead them into a trap. Answering will guide them out but warn her to burn the orders.','Sing the reply','Lead the choir up the Choir Stair. Lose the evidence.','Stay silent','Follow the song to the False Chapel and take the orders. The choir walks into the trap.','Choir Stair','False Chapel'],
 ['courier','The wrong answer','The hound carries a fake retreat order. If our scouts hold their post they can stop the Executioner. If they retreat, the witch who sent it will come out of hiding.','Stop the hound','Kill it in 20 seconds to face Vesra. Miss the deadline and face the Executioner under suspicion of desertion.','Use the scouts as bait','Face the Executioner. Kill the Mirror Adept here for evidence and 6% less boss health.'],
 ['flag','The last stitch','Mara’s flag can rally the watch against the Executioner. The witches can read the hidden retreat signal too. It would send them away, but our own troops would abandon the wounded.','Rally the watch','Protect the wounded. Fight Vesra at the beacon.','Signal retreat','Abandon the wounded to drive off the witches. Fight the Executioner.'],
 ['gate','The breathing gate','Both roads lead to the beacon. The crew has time to seal the Executioner’s road and get clear. Sealing Vesra’s road means setting off the blast by hand.','Follow orders','Save the crew. Fight Vesra at the beacon.','Seal Vesra’s road','Sacrifice the crew. Fight the Executioner.'],
 ['echo','Two voices','Our captain is dead. A witch is using her voice to lure the watch away from the Executioner’s road. She’ll reveal herself only if the soldiers follow.','Warn the watch','The watch stops the Executioner. Fight Vesra at the beacon.','Let them march','Risk the patrol and face the Executioner. Kill the Mirror Adept here for evidence and 6% less boss health.'],
 ['chainfall','A hundred feet of chain','Wounded engineers are stranded on the gallery above the tower furnaces. The chain can lift them to safety or drop the gallery onto the furnace seals.','Lift the gallery','Save the engineers. They build three platforms in the boss arena.','Drop the gallery','Six fire vents open under both sides. Prisoners die unless you choose Later and kill the Chain Warden first.'],
 ['funeral','The cracked bell','The lost watch knows the rally call. A harder strike could crack the tower lens above the enemy instead. The bell will break either way.','Call the watch','The watch returns and rigs a bell you can ring to stun the boss.','Crack the lens','Leave the watch behind. A guard and a fiend join the boss to defend the damaged lens.'],
 ['dispatch','Orders in the Queen’s hand','Someone copied your seal onto orders sending our gunners into an ambush. One runner can warn them or carry the forgery to the tower to lure the ambushers away from the road.','Warn the gunners','The gunners build three platforms above six poison vents. Eruptions hit both sides.','Draw them to the tower','Face a witch and a flier alongside the boss. No poison vents. Without proof, you take the blame for the ambush.'],
 ['oil','One measure of oil','The beacon has enough oil. The last flask can light the way for the wounded or set fire to the trench the enemy will cross behind them.','Light the way','The wounded escape. Three hounds follow them into the boss fight.','Burn the trench','The wounded die. Six fire vents can hit you and the boss. Their families will blame you even if you have proof.']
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
