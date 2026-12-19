// Coordinates are measured in world units above the ice. Each link is reversible.
const routes=[
 // name, scene, size, waves, ledges [center, height, span], inscription
 ['Last Watch','vista',1850,['ff'],[[739,112,311],[1000,228,310],[1390,125,305]],'Only my tracks led away from the line.'],
 ['Broken Causeway','vista',2180,['hf','fhf'],[[420,120,310],[840,237,300],[1290,112,340],[1670,235,295]],'The bells still rang. No one stood at the ropes.'],
 ['Cinder Hold','hold',2080,['fw','hs'],[[470,110,320],[925,220,320],[1340,112,340],[1710,222,275]],'The Hag had fitted lanterns to the dead. They guided the march.'],
 ['The Mainmast','hold',1940,['bfh','ws'],[[430,115,310],[830,229,320],[1210,112,330],[1600,236,320]],'I cut the wind knot from our signalman’s wrist.'],
 ['Keelbreak','grotto',2260,['bwh','ss'],[[525,125,310],[1090,276,340],[1530,120,330],[1970,272,360]],'We had marched across the roofs of sunken ships.'],
 ['Glass Trench','grotto',1970,['bbf','hwh'],[[420,120,280],[855,242,290],[1330,112,315],[1590,264,300]],'A second sun blinked under the ice.'],
 ['The Sounding','grotto',2200,['swh','bws'],[[550,125,280],[990,246,310],[1410,116,330],[1810,245,330]],'The runner’s seal still held one command. Cross.'],
 ['Choir Steps','abbey',2380,['sbf','wwh'],[[470,120,310],[935,255,320],[1500,130,310],[2070,258,355]],'The choir took a breath together. The sound came from below.'],
 ['Hall of Vows','abbey',2140,['swb','fhws'],[[420,110,300],[850,237,320],[1310,115,300],[1690,260,350]],'I struck the clapper free. For a heartbeat the dead stopped.'],
 ['Black Anchorage','hold',2250,['hhbw','ssw'],[[480,115,320],[940,230,280],[1450,116,365],[1810,255,340]],'The tracks of the Horde ran for miles between the ancient hulls.'],
 ['The Breakwater','vista',2120,['bfsh','wshb'],[[515,110,300],[1000,260,320],[1580,139,390]],'In the smoke I could just make out the crown of the last tower.'],
 ['Crownwatch','vista',1750,['X'],[],'One by one, the watchfires on the far shore answered.'],
 ['The Lost Standard','hold',1670,['hhf'],[[450,121,320],[840,237,310],[1270,120,345]],'I carried their names out in the lining of the flag.'],
 ['Ossuary','grotto',1720,['S'],[[480,115,325],[1030,254,300]],'The quartermaster had sealed himself inside his shield.'],
 ['Reliquary','abbey',1790,['bsw'],[[510,115,310],[940,235,290],[1410,138,325]],'Inside the silver casket lay a single unspoiled drop.'],
 ['The Bell Loft','abbey',1820,['W','bb'],[[500,125,320],[1010,238,335],[1460,117,310]],'The Hag’s cantor had stitched our prayers into her veil.']
];
export const rooms=routes.map(([name,scene,width,waves,ledges,line],i)=>({name,scene,width,waves,ledges,line,doors:[],id:i}));
// Extend the far side of each deck without moving existing branch landings.
const decks=[
 [244,114,226],[113,241,354,222,112],[105,219,326,205],[121,238,354,216,297],
 [130,256,387,226],[119,227,116,250,371],[128,264,133,267,380],[124,270,398,246,310],
 [114,243,130,270,406],[121,256,388,249,125],[133,268,137,277,394],[],
 [230,119,232],[117,249,377],[248,375,232],[241,112,237,361]
];
for(const r of rooms){
 if(r.id===11){r.width=2660;r.ledges.push([515,120,285],[2145,120,285]);continue}
 decks[r.id].forEach((h,i)=>{
  const x=r.ledges.at(-1)[0]+380+(r.id*23+i*37)%63;
  r.ledges.push([x,h,285+(r.id*41+i*19)%65]);
  if(!r.cache||r.cache[1]<h)r.cache=r.ledges.at(-1)
 });
 r.width=r.ledges.at(-1)[0]+395;
}
// Destinations above the deck are reached by alternating landings.
for(const r of rooms){
 const length=[2,5,3,1,2,4,3,1,3,6,5,1,2,1,2,1][r.id];
 for(let j=0;j<length;j++){
  const x=r.width+22;
  r.ledges.push([x,[125,259,390,251,119,247][j],320+j%2*32]);r.width=x+395
 }
 r.snow=[1,.43,.12,.25,0,0,0,.18,.04,.34,1.4,.88,.28,0,.06,.16][r.id];
 if([3,7,15].includes(r.id)){
  const base=r.ledges.at(-1)[0],count=r.id===3?8:r.id===7?11:6;
  r.ledges.splice(-2,1);
  r.climb=[];
  for(let n=1;n<=count;n++){
   const landing=[base-(n%2?392:0),125+n*143,310];
   r.ledges.push(landing);r.climb.push(landing)
  }
  r.cache=r.climb.at(r.id===15?-1:-3)
 }
}
rooms[0].waves=['fff'];
rooms[1].waves[0]='hfhf';
rooms[2].waves[0]='fwfh';
rooms[13].waves[0]='hS';
// Quiet stretches of ice beyond the last deck. The Mainmast side gate
// remains on its high landing, and a beacon marks each rest on the chart.
for(const id of [0,2,4,6,8,10,11,13,15]){
 const r=rooms[id];
 r.fire=r.width-55;
 r.width+=465;
}
function link(i,j,x,y=0,u=110,v=0,needs=''){
 rooms[i].doors.push({to:j,x,y,needs});
 rooms[j].doors.push({to:i,x:u,y:v,needs:''});
}
for(let i=0;i<11;i++){
 const r=rooms[i],high=i===3||i===4||i===7;
 link(i,i+1,...(high?r.ledges.at(-1).slice(0,2):[r.width-110,0]),110,0,i===3?'jump':i===7?'air':'');
}
link(1,12,840,237);link(4,13,1090,276);link(6,14,990,246);link(8,15,1690,260);
link(2,5,925,220,855,242,'5');link(5,9,1590,264,940,230,'9');
// Four contiguous regions. Distances follow the main passage, including
// the branch that leads away from it, rather than the save-file ID.
export const regions=['Whitewater Reach','Glass Below','Hollow Choir','Anchorfall'];
export const road=[0,1,2,16,3,4,5,17,6,7,8,18,9,10,19,11];
for(const [before,name,scene,snow,patrol,line] of [
 [2,'Burning Rigging','hold',.16,'hhfwffs','Fire ran along the ropes faster than our warning.'],
 [5,'Blue Descent','grotto',0,'bbshwwfh','The oldest wrecks lay three deep. Their lettering bore no resemblance to ours.'],
 [8,'Chapel of Salt','abbey',.02,'wsfbbshw','The choir had swallowed the names of the missing.'],
 [10,'Chainfields','vista',1.65,'shwbswhhs','The last anchor chain was warm to the touch.']
]){
 const id=rooms.length,to=before+1,ledges=[];
 for(let j=0;j<16;j++)ledges.push([510+j*402,[109,238,367,247,120,250,119,243][(j+(id%2)*4)%8],340]);
 rooms.push({id,name,scene,snow,line,width:7100,ledges,cache:ledges[10],waves:[patrol],doors:[]});
 rooms[before].doors=rooms[before].doors.filter(d=>d.to!==to);
 rooms[to].doors=rooms[to].doors.filter(d=>d.to!==before);
 link(before,id,rooms[before].width-110);link(id,to,6990)
}
for(const r of rooms){
 r.depth=road.includes(r.id)?road.indexOf(r.id):[2,6,9,11][r.id-12];
 r.tier=r.depth<5?0:r.depth<9?1:r.depth<12?2:3;
 r.biome=regions[r.tier];
 if(r.id!==11&&r.id<16){
  const extra=r.climb?3:4+(r.id%3);
  const offset=extra*405;
  // Preserve each authored ascent at the far end.
  for(const pt of r.ledges)if(pt[0]>2010)pt[0]+=offset;
  for(const d of r.doors)if(d.x>2010)d.x+=offset;
  for(let j=0;j<extra;j++)r.ledges.push([2220+j*405,[114,238,364,245,119,251][j],330]);
  r.width+=offset;if(r.fire)r.fire+=offset
 }
 if(r.fire){
  r.width+=475;r.fire+=475;
  for(const d of r.doors)if(d.y===0&&d.x>110)d.x+=475
 }
 r.patrol=r.waves.join('')+(r.id<11&&r.id>0?['fh','bh','ws','hs'][r.tier]:'')
}
export const names={f:'fiend',h:'hound',s:'shell',b:'bat',w:'witch',X:'whale'};
export const arts=[
 ['Cobalt Arc',32,'A piercing blade of light.'],['Rime Lance',24,'Fast projectile with heavy stagger.'],
 ['Wake',35,'Strike enemies on both sides.'],['Vesper',38,'Drain life on contact.'],
 ['Gale',40,'Launch nearby enemies.'],['Torch',42,'Scatter three bolts.'],
 ['Undertow',45,'Pull the horde close.'],['Crown',52,'Strike in both directions.'],
 ['Absolution',65,'Burn every enemy in sight.'],['Rupture',48,'Shatter shields at close range.'],
 ['Storm Choir',70,'Unleash a wave of spectral blades.'],['Eclipse',95,'Judgment across the battlefield.']
];
export const gear=[
 ['Rotian whetstone','blade',4],['Coral clasp','health',12],['Hornbach prism','magic',6],['Wind knot','speed',23],
 ['Mariner’s spur','blade',7],['Heart of ice','health',20],['Runner’s seal','speed',38],['Chancel crystal','magic',11],
 ['Broken clapper','blade',11],['Anchor chain','health',28],['Signal lens','magic',16],['Watch shard','blade',17],
 ['Watch flag','speed',45],['Ossuary shell','health',36],['Silver chalice','magic',14],['Bell tongue','blade',15],
 ['Harpoon tip','blade',6],['Salt pearl','health',17],['Ash feather','speed',29],['Cinder eye','magic',8]
];
export const missions=[
 [12,'Recover the lost standard'],[13,'Defeat the Iron Sacristan'],[14,'Restore a second healing charge'],[15,'Silence the Hag’s cantor']
];
