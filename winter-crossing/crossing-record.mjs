// The host owns the itinerary, choices and witnesses. The book lives outside the save slot.
export const tales=[
 ['pit','The lamp pit',"Two lamp tenders pound on a hatch as water rises around them. In a nearby drain, a witch mimics their knocks to lure patrols off the road.\nShe carries the orders that sent them here. Opening the hatch will flush her out to sea.","Open the hatch","Escort both tenders through Lamp Passage. The witch escapes.","Pursue the witch","Take the false orders in Witch’s Drain. The tenders drown.",'Lamp Passage','Witch’s Drain'],
 ['ice','A face under the ice',"Two scouts cling to a ledge beneath the ice. Across the shaft lies their satchel.\n“Their gates are on those maps!” one shouts. The ledge is splitting. Your rope can reach either side, but there’s only time for one climb.","Haul them up","Escort the scouts through the Buried Arsenal. Lose the maps.","Climb down","Recover the maps in the Survey Shaft. The scouts fall.",'Buried Arsenal','Survey Shaft'],
 ['rivet','The last rivet',"Two apprentices pound on a grate beneath a flooded forge. The coal lift is their only way out.\n“We copied your captain’s seal! We didn’t know they’d fake a retreat order. The ledger on our master’s desk names the buyer.”\nThe water is inches from the ledger. Your last rivet can fix the lift or the drain that empties into their pit.","Repair the lift","Escort both apprentices through Bellows Lift. The ink washes away.","Open the drain","Retrieve the ledger in the Flooded Forge. Both apprentices drown.",'Bellows Lift','Flooded Forge'],
 ['verse','The unfinished verse',"A witch clutching forged orders sings the first verse of Tomas’s marching song. In the dark, the chapel choir follows her toward a broken stair.\nYou know the reply. Sing it and she’ll hear you coming.","Sing the reply","Guide the choir up the Choir Stair. The witch escapes with the forged orders.","Stay silent","Seize the orders in the False Chapel. The choir falls.",'Choir Stair','False Chapel'],
 ['courier','The wrong answer',"A hound carries a retreat order to the scouts blocking the Executioner’s road. It bears your captain’s signature and today’s date. You saw her die last night.\nIf the scouts withdraw, the witch who sent it will come out to lead the advance.","Stop the hound","Kill it within 20 seconds to face Vesra. Fail and the Executioner gets through.","Use the scouts as bait","Face the Executioner. Kill the Mirror Adept here for proof and 6% less boss health."],
 ['flag','The last stitch',"Beside a field hospital, you find Mara’s signal flag. The witches across the ice are copying every order the watch sends.\nA retreat signal would send them back too, but our soldiers would leave the wounded in the Executioner’s path.","Rally the watch","Hold back the Executioner and save the wounded. Face Vesra.","Signal retreat","Drive off the witches. Abandon the wounded and face the Executioner."],
 ['gate','The breathing gate',"A demolition crew has mined the Executioner’s road to Crownwatch. On the other road, you spot Vesra and her witches.\nThere’s only enough powder for one blast. The crew can move it, but the fuse won’t reach cover from Vesra’s road.","Follow orders","Block the Executioner’s road from cover. Save the crew and face Vesra.","Block Vesra’s road","The crew dies setting off the blast. Face the Executioner."],
 ['echo','Two voices',"Your dead captain’s voice orders the watch to abandon the road to Crownwatch. Behind a broken wall, a witch waits to ambush them.\nWarn the soldiers and she’ll vanish. Let them march and she’ll step into range.","Warn the watch","The watch stops the Executioner. Face Vesra.","Let them march","Risk the patrol and face the Executioner. Kill the Mirror Adept here for proof and 6% less boss health."],
 ['chainfall','A hundred feet of chain',"Wounded engineers cling to a hanging walkway in the tower foundry. One pull on the winch could save them.\nDropping the walkway would smash open the furnace vents under the commander’s feet. The prison cells lie directly beneath it.","Raise the walkway","Rescue the engineers. They build three platforms for the boss fight.","Drop the walkway","Six fire vents threaten both sides. To spare the prisoners, choose Later and kill the Chain Warden first."],
 ['funeral','The cracked bell',"A patrol lost in the fog needs a bell to guide them home. Each time you move the cracked bell, the glass lens above the commander trembles.\nThe bell has one strike left. The low note calls the patrol home. Only the high note can crack the lens.","Sound the rally","The patrol returns and rigs a second bell that can stun the boss.","Crack the lens","Abandon the patrol. A guard and a fiend join the boss to protect the lens."],
 ['dispatch','Orders in the Queen’s hand',"A runner shows you orders bearing your seal. You never signed them. They send the tower gunners straight into an ambush.\nThe trails fork here. He has time to warn the gunners or plant false orders to draw the ambushers to Crownwatch.","Warn the gunners","The gunners build three platforms above six poison vents. Eruptions hit both sides.","Divert the ambush","A witch and a flier join the boss instead. Without proof, you’re blamed for the false orders."],
 ['oil','One measure of oil',"Hounds are closing on wounded soldiers lost in a dark trench below Crownwatch. You have one flask of oil to spare.\nIt could light their way out or feed the tower’s fire vents. The vents run the length of the trench.","Light the way","Save the wounded. Three hounds follow them into the boss fight.","Burn the trench","Six fire vents threaten both sides. The wounded die. Their families blame you even with proof."]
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
