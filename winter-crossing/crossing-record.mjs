// The host owns the itinerary, choices and witnesses. The book lives outside the save slot.
export const tales=[
 ['pit','The lamp pit','Two lamp tenders are trapped below. A witch in the drain is copying their distress call.','Open the hatch','Clear Lamp Passage to bring both tenders home as witnesses.','Hunt the witch','Clear Witch’s Drain to save both tenders and recover the false signal as evidence.','Lamp Passage','Witch’s Drain'],
 ['ice','A face under the ice','A watchman lies frozen beneath your feet. His safety rope leads down a shaft.','Thaw the ice','Clear the Buried Arsenal and return his badge to the watch.','Follow the rope','Clear the Survey Shaft to recover proof that the Horde used these gates before.','Buried Arsenal','Survey Shaft'],
 ['rivet','The last rivet','The smith left one rivet. You can repair the lift or drain the foundry.','Fix the lift','Clear Bellows Lift to bring the trapped apprentices home.','Drain the foundry','Clear the Flooded Forge to recover the register. Its dates can prove the orders were forged.','Bellows Lift','Flooded Forge'],
 ['verse','The unfinished verse','Someone is singing beneath the church. A second voice answers a beat late.','Finish the hymn','Clear the Choir Stair to free the singers.','Trace the echo','Clear the False Chapel to recover proof that a witch gave the orders.','Choir Stair','False Chapel'],
 ['courier','The wrong answer','A hound carries orders signed by your dead captain. His handler is waiting on the ridge.','Stop the courier','Kill the hound in 20 seconds to save the scouts and face Vesra. If it escapes, the Executioner advances.','Let him through','Face the Executioner. Kill the mirror adept here to prove why you let the courier pass.'],
 ['flag','The last stitch','Mara sewed a retreat signal inside the flag. Flying it backward will fool the coven and our own scouts.','Rally the watch','Draw the iron column away from the wounded. Face Vesra.','Signal retreat','Divert the coven and face the Executioner. Without proof, the watch will call you a deserter.'],
 ['gate','The breathing gate','Two columns are coming through the gate. The crew can block only one.','Stop the iron column','Save the gate crew. Vesra reaches the tower.','Trap the coven','Break the lens and face the Executioner. You’ll need proof to justify abandoning the crossing.'],
 ['echo','Two voices','A soldier heard the dead captain give an order. Repeat it and the witch may answer.','Warn the crew','Get the crew out safely. Face Vesra.','Draw out the witch','Face the Executioner. Kill the adept here to clear your name.'],
 ['chainfall','A hundred feet of chain','The wounded are locked in the gallery. The warden carries the keys.','Raise the gallery','Save the engineers. They build two high platforms at Crownwatch.','Drop the weight','Open the furnace vents. Anyone still locked inside dies. Choose Later to kill the warden first.'],
 ['funeral','The cracked bell','The watch and the dead know different calls. This bell will ring just once more.','Call the watch','Guide the watch home. Strike the tower bell to stun the commander.','Ring for the dead','An armored guard and a fiend join the commander. You can break the tower lens in the final phase.'],
 ['dispatch','Orders in the Queen’s hand','Someone put your seal on a false order. You can warn the gunners or use it as bait.','Warn the gunners','Gain two platforms above poison vents. The eruptions can hurt either side.','Send the forgery','Draw a witch and a flier to the tower. You’ll need evidence to clear your name.'],
 ['oil','One measure of oil','The beacon has enough oil. The last flask could light the way home or set the trench ablaze.','Guide the survivors','Save the stragglers. Three hounds follow the light to Crownwatch.','Burn the trench','The stragglers die. Lure the commander into the eruptions and stay clear yourself.']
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
