// Each row is a choice between two techniques. Keys without a profile use
// bespoke handling in game.mjs. A technique retains its scaling when looted.
const melee=(radius,power,opts={})=>({shape:'cut',radius,power,visual:'sword',...opts});
const pulse=(radius,power,opts={})=>({shape:'pulse',radius,power,visual:'rime',...opts});
const arrows=(count,power,spread,opts={})=>({shape:'arrows',count,power,spread,visual:'fan',...opts});
const spell=(count,power,spread,opts={})=>({shape:'spell',count,power,spread,visual:'judgment',...opts});
const aid=(opts)=>({shape:'aid',visual:'mercy',...opts});
export const schools={
 scout:{origin:'shadow',source:'bandit',name:'Draegath outriders',rows:[
  [['rush'],['vanish','Whiteout','Slip out of sight and recover 20 stamina.',aid({hide:3,stamina:20,visual:'shadow'})]],
  [['razor','Skating Edge','Dash through a short arc and strike with Speed.',melee(125,1.65,{dash:135,swift:true,visual:'dirk'})],['mist','Mist Cut','Scatter blades in a circle and disappear.',melee(108,1.2,{hide:2,swift:true,visual:'rime'})]],
  [['blindside','Blindside','Slash a wide arc. Hits from concealment deal double damage.',melee(160,1.95,{ambush:true,swift:true})],['fox','Fox Tracks','Heal 24, break poison and hide for four seconds.',aid({heal:24,purge:true,hide:4,visual:'shadow'})]],
  [['needle','Ice Needles','Throw seven blades and vanish behind the volley.',arrows(7,1.25,1.28,{hide:3})],['gale','Gale Step','Rush past the line, cut all around and refill stamina.',melee(189,2.25,{dash:178,stamina:160,swift:true,visual:'rush'})]],
  [['blackout','Long Night','Strike every enemy nearby from cover, then hide again.',melee(272,3.2,{hide:5,ambush:true,swift:true,visual:'well'})],['escape','Last Footprints','Dash clear, purge poison, restore 52 health and disappear.',aid({dash:200,hide:7,purge:true,heal:52,visual:'shadow'})]]
 ]},
 watch:{origin:'ward',source:'horde',name:'Steibach iron guard',rows:[
  [['brace'],['ram','Gate Ram','Shoulder through a short line. Vitality strengthens the impact.',melee(110,1.25,{dash:68,tough:true,stagger:true,visual:'heavy'})]],
  [['anvil','Anvil Stroke','Stagger nearby enemies and raise a short ward.',melee(118,1.35,{ward:3,stagger:true,visual:'heavy'})],['rampart','Rampart','Raise a strong ward and clear venom.',aid({ward:12,purge:true})]],
  [['rupture'],['iron','Iron Vow','Restore 25 health and stamina, then ward the next blow.',aid({ward:7,heal:25,stamina:25})]],
  [['sundering'],['bastion','Living Bastion','Throw back nearby attackers with Vitality and ward yourself.',melee(183,2.15,{tough:true,ward:8,stagger:true,visual:'rupture'})]],
  [['keep','Last Keep','Restore 65 health, refill stamina and raise a ward.',aid({heal:65,ward:15,stamina:160})],['breaker','Winterbreaker','Split a broad circle of ice with a Vitality strike.',melee(270,3.9,{tough:true,stagger:true,visual:'rupture'})]]
 ]},
 orb:{origin:'orb',source:'hexer',name:'Hornbach augurs',rows:[
  [['glimpse','Second Sight','Reveal hidden approaches and recover 22 stamina.',aid({reveal:18,stamina:22,visual:'orb'})],['ebb','Ebb','Pull targets toward a point ahead.',pulse(119,1,{ahead:112,pull:true,visual:'well'})]],
  [['eclipse','Eclipse','Hide while revealing nearby enemies.',aid({hide:4,reveal:16,visual:'shadow'})],['sink','Drowning Bell','Gather enemies around you, then ward the next hit.',pulse(145,1.1,{pull:true,ward:4,visual:'well'})]],
  [['star'],['umbra','Umbra','Strike a distant circle and reveal surviving enemies.',pulse(145,1.9,{ahead:214,reveal:14,visual:'well'})]],
  [['orbit','Seven Lanterns','Launch seven radiant shots in a ring and gain a ward.',spell(7,1.75,Math.PI*2,{ward:5})],['undertow','Undertow','Draw a wide formation together and restore 30 stamina.',pulse(209,2.15,{ahead:140,pull:true,stamina:30,visual:'well'})]],
  [['nightfall','Nightfall','Collapse a distant vortex and reveal the next wave.',pulse(284,3.65,{ahead:160,pull:true,reveal:24,visual:'well'})],['pole','Pole Star','Strike nearby foes, restore 40 health and hide.',pulse(238,2.65,{heal:40,hide:4,visual:'dawn'})]]
 ]},
 mage:{origin:'lance',source:'cinder',name:'Valcori liturgy',rows:[
  [['spark','Spark','Ignite a small area ahead of you.',pulse(99,1.36,{ahead:136,visual:'fire'})],['cleanse','Clear Water','Remove venom and restore 18 health.',aid({heal:18,purge:true})]],
  [['fork','Forked Light','Fire two lances in a narrow spread.',spell(2,1.18,.14)],['censer','Censer','Burst in a circle and raise a brief ward.',pulse(126,1.35,{ward:3,visual:'fire'})]],
  [['pyre','Funeral Pyre','Detonate a distant cluster with a staggering blast.',pulse(148,2.22,{ahead:236,stagger:true,visual:'fire'})],['hymn','Marching Hymn','Heal 30 and hasten stamina recovery for ten seconds.',aid({heal:30,rally:10})]],
  [['mercy'],['choir','Burning Choir','Release six lances in a wide fan.',spell(6,1.65,1.1)]],
  [['dawn'],['absolution','Absolution','Smite a circle, purge poison and restore 46 health.',pulse(236,2.9,{purge:true,heal:46,visual:'dawn'})]]
 ]},
 arbalist:{origin:'quarrel',source:'bandit',name:'Draegath marksmen',rows:[
  [['twin','Twin Fangs','Shoot two closely spaced bolts.',arrows(2,1,.13)],['flare','Signal Flare','Fire a bolt and reveal distant patrols.',arrows(1,1.75,0,{reveal:17})]],
  [['fan'],['snap','Snap Shot','Fire a heavy bolt, then recover 36 stamina.',arrows(1,2.45,0,{stamina:36})]],
  [['screen','Smoke Screen','Fire four bolts and break sight.',arrows(4,1.2,.78,{hide:3})],['hunt','Hunting Horn','Three close shots reveal enemies and quicken recovery.',arrows(3,1.18,.23,{reveal:16,rally:7})]],
  [['barrage','Barrage','Loose nine bolts across a broad front.',arrows(9,1.65,1.7)],['pin','Pin the Wing','Fire a tight group of bolts while protected by a ward.',arrows(3,1.8,.18,{ward:6})]],
  [['tempest'],['winterrain','Winter Rain','Fire eleven bolts in a tight cone, then vanish.',arrows(11,1.85,1.12,{hide:4})]]
 ]},
 soldier:{origin:'rally',source:'horde',name:'Rotian infantry',rows:[
  [['advance','Advance','Step into a forward cut and regain 16 stamina.',melee(108,1.25,{dash:65,stamina:16,arc:.15})],['bandage','Field Dressing','Heal 15 and quicken stamina recovery.',aid({heal:15,rally:6})]],
  [['spiral'],['line','Hold the Line','Ward yourself and accelerate stamina recovery.',aid({ward:6,rally:8})]],
  [['sabre','Sabre Charge','Close distance with a powerful, staggering cut.',melee(140,2.1,{dash:120,stagger:true,arc:0,visual:'heavy'})],['medic','Field Surgeon','Purge venom, restore 32 health and refill stamina.',aid({purge:true,heal:32,stamina:160})]],
  [['banner','Raise the Banner','Sweep the line and quicken recovery for twelve seconds.',melee(191,2.5,{rally:12,visual:'rime'})],['march','Forced March','Charge forward under a ward with full stamina.',melee(147,2.25,{dash:165,stamina:160,ward:6,visual:'rush'})]],
  [['oath','Company Oath','Strike a circle, restore 38 health and rally.',melee(236,3.1,{heal:38,rally:14,visual:'dawn'})],['lastline','The Last Line','Deliver a staggering frontal cleave and raise a ward.',melee(281,4.1,{arc:.02,stagger:true,ward:8,visual:'heavy'})]]
 ]}
};
export const schoolsByArt={},profiles={},training={},catalog={};
for(const [kit,school] of Object.entries(schools)){
  schoolsByArt[school.origin]=kit;
  training[kit]=[];
  for(const [i,row] of school.rows.entries())for(const [id,name,desc,profile] of row){
    schoolsByArt[id]=kit;
    training[kit].push(id);
    if(profile){catalog[id]=[i+1,name,desc];profiles[id]=profile;}
  }
}
export const farmPools={horde:[],bandit:[],hexer:[],cinder:[],boss:[]};
for(const school of Object.values(schools)){
  const pool=farmPools[school.source];
  pool.push(school.origin);
  school.rows.forEach((row,tier)=>{
    for(const [id] of row)(tier<3?pool:farmPools.boss).push(id);
  });
}
