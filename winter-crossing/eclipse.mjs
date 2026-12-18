import {createSoundscape} from './audio.mjs';
import {killRenown,upgradeCost,grades,statNames} from './progression.mjs';
const $=s=>document.querySelector(s),canvas=$('canvas'),c=canvas.getContext('2d',{alpha:false}),sound=createSoundscape();
const art={},key='ih.eclipse.1',max=Math.max,min=Math.min,abs=Math.abs,clamp=(v,a,b)=>max(a,min(b,v));
let n=0;
await Promise.all('vista ice ruins stride strike witch whale fiend flame pass march'.split(' ').map(async k=>{
 const im=art[k]=new Image();im.src='./assets/eclipse/'+k+'.webp';await im.decode();$('#load').textContent='Preparing the crossing  ·  '+ ++n+' / 11';
})).catch(e=>{$('#load').textContent='The crossing could not load. Check your connection and refresh.';throw e});
let save={};try{save=JSON.parse(localStorage.getItem(key))||{}}catch{}
let low=!!save.low,show=!!save.show,mute=!!save.mute;
function persist(){try{localStorage.setItem(key,JSON.stringify({...save,low,show,mute}))}catch{}}
let W,S;
const Y=545;
function resize(){
 W=720*innerWidth/innerHeight;S=min(low?.85:1.7,innerHeight*(low?1:devicePixelRatio)/720);
 canvas.width=Math.round(W*S);canvas.height=Math.round(720*S);c.imageSmoothingEnabled=true;
}
addEventListener('resize',resize);resize();
const zones=[
 ['The last watch','Break the harpoon line',[['fiend',680],['fiend',1030]]],
 ['The wrecks','Silence the lantern bearer',[['fiend',540],['witch',1120],['fiend',865]]],
 ['Choir of bones','Survive the encirclement',[['witch',1180],['fiend',690],['fiend',910],['fiend',1290]]],
 ['The drowned fleet','Slay the Executioner',[['whale',1000]]]
];
let p,mobs,shots,fx,drops,zone,left,right,cam,mode,shake,freeze,age=0,chain,fade,notice,noticeTime,queued,wait,wave,clock=0,fps=0,hitCount,atShrine;
const held=new Set(),press=new Set();
const scene=$('main'),menu=$('#menu'),touch=$('#touch');
function clear(){if(p)p.charge=0;held.clear();press.clear();queued=0;document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))}
const hp=()=>110+12*p.stats[3]+6*p.stats[4],cost=i=>upgradeCost(p.stats[i]);
function spawn(type,x){
 const life={fiend:94,witch:123,whale:820}[type];
 mobs.push({type,x,left:x,hp:life,max:life,y:0,vy:0,v:0,dir:-1,phase:0,t:0,cd:.5,stun:0,dead:0,flash:0,turn:0});
}
function init(resume=false){
 const checkpoint=resume?save.run:null;
 zone=wave=0;left=0;right=1470;cam=0;
 p={x:260,y:0,v:0,vy:0,dir:1,stats:[1,1,0,1,1],xp:0,st:100,focus:50,heal:1,charge:0,cd:0,inv:0,hurt:0,step:0,delay:0,guard:false,slash:0,dash:0,swing:0,phase:0,...checkpoint};
 p.hp=hp();clock=hitCount=chain=fade=shake=freeze=noticeTime=wait=0;shots=[];drops=[];fx=[];mobs=[];atShrine=false;
 zones[0][2].forEach(([k,x])=>spawn(k,x));clear();
}
function music(){sound.state(mode==='title'?'title':mode!=='play'?'rest':zone===3?'boss':mobs.some(e=>e.hp>0)?'battle':'crossing');sound.volume(mute?0:.48,mute?0:.67)}
const btn=(id,label,g=false)=>'<button data-id="'+id+'" class="'+(g?'gold':'')+'">'+label+'</button>';
function panel(id){
 mode=id;clear();menu.hidden=touch.hidden=id!=='play';scene.hidden=id==='play';music();
 if(id==='play')return;
 const opts=btn('low',low?'Low detail':'High detail')+btn('show','FPS '+(show?'on':'off'))+btn('mute',mute?'Unmute':'Mute');
 const help='<p>A / D move · W or ↑ jump · Shift dash through attacks<br>Left click or J strikes · Hold for a heavy cut<br>Right click or G guards · Q casts · H heals</p><p>Chain three strikes to launch a foe. Jump and strike to follow. Land hits to refill focus and your reliquary. Guard just before impact to counter.</p>';
 const back=btn('play','Return to ice',true);
 let head='ECLIPSE',tag='Winter Crossing   ◆   Kingdom',body='';
 if(id==='title')body='<h2>The drowned fleet</h2><p>The Hag has chained the drowned to her march. Cut through the fleet and bring down the Executioner before the ice reaches the second continent.</p>'+btn('start','Begin crossing',true)+(save.run?btn('resume','Shrine save'):'')+btn('help','Controls')+'<br>'+opts;
 if(id==='help'||id==='pause'){head=id==='help'?'Controls':'Halt';body=help+opts+'<br>'+(id==='help'?btn('title','Back'):back+btn('stats','Training · '+p.xp)+btn('title','Leave stage'))}
 if(id==='stats'){
 head='Training';tag=p.xp+' renown   ◆   Rotian soldier';
 body='<p>Rotian service blade · Light armor · Cobalt arc</p>'+statNames.map((s,i)=>'<div>'+btn('stat'+i,s+' '+grades[p.stats[i]]+'  ＋ '+(cost(i)===Infinity?'Max':cost(i)))+[' Blade power',' Critical hits',' Arc power',' HP & guard',' HP & dodge'][i]+'</div>').join('')+'<p>Collect gold seals on the ice for renown. Unspent renown is lost on death.</p>'+back;
 }
 if(id==='dead'){head='Fallen';tag='The last watch';body='<p>Your unspent renown was lost on the ice. Training endures.</p>'+btn('retry','Rise at shrine',true)+btn('title','Title')}
 if(id==='won'){head='Daybreak';tag='The chains are broken';body='<p>When the anchor sank, the fleet went with it. For one more night, the second continent held.</p><h2>'+Math.floor(clock/60)+'m '+Math.floor(clock%60)+'s · '+hitCount+' hits · '+p.xp+' renown</h2><p>Your training and renown are saved at the far shrine.</p>'+btn('resume','Cross again',true)+btn('title','Title')}
 scene.innerHTML='<section><small>'+tag+'</small><h1>'+head+'</h1>'+body+'</section>';scene.scrollTop=0;
}
function checkpoint(){save.run={stats:[...p.stats],xp:p.xp};persist()}
scene.onclick=e=>{
 const a=e.target.dataset.id;if(!a)return;sound.start();
 if(['low','show','mute'].includes(a)){if(a==='low'){low=!low;resize()}if(a==='show')show=!show;if(a==='mute')mute=!mute;persist();panel(mode);return}
 if(a.startsWith('stat')&&a!=='stats'){let i=+a.slice(-1);if(p.xp>=cost(i)){p.xp-=cost(i);let h=hp();p.stats[i]++;p.hp+=hp()-h;sound.play('save');if(zone===0&&p.x<340)checkpoint()}panel('stats');return}
 if(['start','resume','retry'].includes(a)){init(a!=='start');checkpoint();panel('play');say('Break the harpoon line');return}
 if(a==='title')init();panel(a);
};
menu.onclick=()=>panel('pause');
function down(k){if(mode!=='play'||held.has(k))return;held.add(k);press.add(k);if(k==='j')p.charge=0}
function up(k){if(k==='j'&&held.has(k)){queued=.28;p.heavy=p.charge>=.4;p.charge=0}held.delete(k)}
const map={arrowleft:'a',arrowright:'d',arrowup:'w',' ':'w',k:'g'};
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(e.repeat)return;
 if(k==='escape'){if(['play','pause','stats'].includes(mode))panel(mode==='play'?'pause':'play');return}
 if(mode==='play'){if(k==='i')panel('stats');else down(map[k]||k)}
 else if(k==='enter'&&mode==='title'&&document.activeElement.tagName!=='BUTTON')$('[data-id=start]').click();
});
addEventListener('keyup',e=>up(map[e.key.toLowerCase()]||e.key.toLowerCase()));
addEventListener('contextmenu',e=>e.preventDefault());
for(const el of [canvas,...document.querySelectorAll('[data-k]')]){
 const keys=new Map();
 el.onpointerdown=e=>{if(el===canvas&&e.pointerType==='touch')return;const k=el.dataset.k||(e.button===2?'g':e.button===1?'q':'j');keys.set(e.pointerId,k);el.setPointerCapture(e.pointerId);down(k);el.classList.add('down')};
 el.onlostpointercapture=e=>{up(keys.get(e.pointerId));keys.delete(e.pointerId);el.classList.remove('down')};
}
addEventListener('blur',()=>{if(mode==='play')panel('pause')});
function say(s){notice=s;noticeTime=2}
function burst(id,x,y,size,d=1,life=.25){fx.push({id,x,y,size,d,t:life,life})}
function impact(x,y,power){burst(2,x,y,power?200:115);shake=max(shake,power?10:4);freeze=power?.075:.04;sound.play('hit',0,power)}
function wound(e,dmg,dir,lift=0,strong=false){
 if(e.hp<=0)return;
 const boss=e.type==='whale',crit=Math.random()<p.stats[1]*.07;
 e.hp=max(0,e.hp-Math.round(dmg*(crit?1.55:1)));e.flash=.1;
 if(!boss){e.v=dir*(strong?450:190);e.stun=lift?.54:strong?.46:.23;e.vy=max(lift,e.vy);e.t=0}
 chain++;hitCount++;fade=1.65;
 impact(e.x-dir*(boss?88:20),Y-e.y-(boss?131:87),strong||crit);
 if(!e.hp){
  const value=killRenown(boss?'C':e.type==='witch'?'E':'F');
  drops.push({x:e.x,value});sound.play('shatter');if(!mobs.some(a=>a.hp>0)){shots=[];music();wait=.95}
 }
}
function hurt(e,x,damage){
 if(p.inv>0||p.hp<=0)return;
 const guard=p.guard&&(x-p.x)*p.dir>=-5;
 const drain=max(8,damage*1.25-3*p.stats[3]);
 if(guard&&(p.parry>0||p.st>=drain)){
  sound.play('block');burst(2,p.x+p.dir*42,Y-p.y-96,130);
  if(p.parry>0){if(e.hp>0&&abs(e.x-p.x)<300)wound(e,28,p.dir,0,true);p.focus=min(100,p.focus+20);say('Counter')}else p.st-=drain;
  p.inv=.2;return;
 }
 p.hp=max(0,p.hp-damage);p.guard=false;p.hurt=.28;p.inv=.7;p.swing=p.dash=0;p.v=Math.sign(p.x-x)*330;
 impact(p.x,Y-p.y-94,true);sound.play('hurt');
 if(!p.hp){p.xp=0;checkpoint();panel('dead')}
}
function enemy(e,dt){
 const boss=e.type==='whale',mage=e.type==='witch',dist=abs(p.x-e.x);
 e.flash-=dt;e.stun-=dt;e.cd-=dt;
 e.x=clamp(e.x+e.v*dt,left+52,right-50);e.v*=Math.exp(-6*dt);e.vy-=1550*dt;e.y=max(0,e.y+e.vy*dt);if(!e.y)e.vy=0;
 if(!e.hp){e.dead+=dt;return}
 if(e.stun>0)return;
 e.moving=false;
 if(!e.t){
  e.dir=p.x<e.x?-1:1;
  const range=boss?300:mage?660:164;
  if(dist>range||mage&&dist<290){
   e.moving=true;
   const speed=boss?127:mage?105:183;
   e.x=clamp(e.x+e.dir*dt*speed*(mage&&dist<290?-1:1),left+45,right-45);
   e.phase+=dt*speed/55;
  }
  if(e.cd<=0&&(dist<=range||boss&&dist<650)){
   e.t=.001;e.turn++;e.wave=boss&&e.turn%3===2;e.wind=boss?(e.hp<410?.66:.91):mage?.64:.46;
   e.aim=p.x;e.done=false;if(boss)sound.play('alert');
  }
 }else{
  e.t+=dt;
  if(e.t>=e.wind&&!e.done){
   e.done=true;
   if(mage){shots.push({x:e.x+e.dir*80,y:104,d:e.dir,v:390,e});sound.play('spell')}
   else{
    const range=boss?(e.wave?395:308):215;
    e.v=e.dir*(boss?390:310);
    sound.play(boss?'blast':'strike');
    if(boss&&!e.wave){
     shake=13;burst(2,e.x+e.dir*200,Y-20,290);
     shots.push({x:e.x+e.dir*190,y:24,d:e.dir,v:e.wave?530:350,e,wave:true});
     if(e.hp<410)shots.push({x:e.x-e.dir*90,y:24,d:-e.dir,v:390,e,wave:true});
    }
    if(boss&&e.wave)burst(2,e.x+e.dir*230,Y-159,170);
    if(dist<range&&(p.x-e.x)*e.dir>-35&&p.y<(boss?(e.wave?118:155):117))hurt(e,e.x,boss?31:16);
   }
  }
  if(e.t>e.wind+(boss?.73:.33)){e.t=0;e.cd=boss?.51:mage?1.44:.69}
 }
}
function swing(dt){
 if(!p.swing)return;
 p.swing+=dt;
 if(!p.connected&&p.swing>=p.wind){
  p.connected=true;
  const heavy=p.cut===3,launch=p.cut===2,air=p.cut===4;
  const reach=heavy?260:launch?183:217;
  sound.play('sword',p.cut,heavy||launch);
  burst(launch?0:1,p.x+p.dir*103,Y-p.y-(launch?125:86),launch?274:heavy?351:270,p.dir,.21);
  if(launch&&p.y<5)p.vy=535;
  for(const e of mobs){
   const d=(e.x-p.x)*p.dir;
   if(!e.hp||d< -44||d>reach+(e.type==='whale'?91:0)||abs(e.y-p.y)>(e.type==='whale'?330:150))continue;
   wound(e,(heavy?57:launch?34:air?36:22)+p.stats[0]*4,p.dir,launch?710:0,launch||heavy);
   p.focus=min(100,p.focus+11);p.heal=min(1,p.heal+.10);
  }
 }
 if(p.swing>p.end){p.swing=0;p.delay=.45}
}
function tick(dt){
 if(freeze>0){freeze-=dt;return}
 clock+=dt;noticeTime-=dt;fade-=dt;if(fade<0)chain=0;
 for(const k of ['delay','cd','hurt','inv','dash','parry'])p[k]=max(0,(p[k]||0)-dt);
 if(!p.delay&&!p.swing)p.step=0;
 if(p.charge&&!held.has('j'))p.charge=0;
 const dir=Number(held.has('d'))-Number(held.has('a'));
 if(!p.hurt&&!p.swing&&!p.dash&&dir)p.dir=dir;
 if(held.has('j'))p.charge+=dt;
 const free=!p.hurt&&!p.dash&&!p.swing;
 p.guard=free&&held.has('g')&&p.st>0;
 if(p.guard&&press.has('g'))p.parry=.15;
 if(free){
  const dc=max(10,25-3*p.stats[4]);
  if(press.has('shift')&&p.st>=dc&&!p.cd){p.dash=.2;p.inv=.25;p.cd=.42;p.st-=dc;p.guard=false;sound.play('dodge')}
  else if(!p.guard){
   if(press.has('w')&&!p.y){p.vy=763;sound.play('dodge')}
   if(press.has('h')&&p.heal>=.999&&p.hp<hp()){p.heal=0;p.hp=min(hp(),p.hp+44);sound.play('save');burst(2,p.x,Y-p.y-87,225)}
   if(press.has('q')&&p.focus>=32){p.focus-=32;shots.push({x:p.x+50*p.dir,y:p.y+87,d:p.dir,v:740,magic:true,hit:new Set()});sound.play('spell');p.swing=.01;p.cut=5;p.end=.34;p.wind=.1;p.connected=true}
   else if(queued>0&&p.st>=(p.heavy?28:11)){
    p.cut=p.heavy?3:p.y>8?4:p.step;p.step=(p.cut+1)%3;
    p.st-=p.heavy?28:11;p.swing=.001;p.wind=[.095,.13,.16,.21,.105][p.cut];p.end=p.wind+(p.heavy?.32:.17);p.connected=false;queued=0;
   }
  }
 }
 press.clear();queued-=dt;swing(dt);
 if(!p.swing&&!p.dash&&!p.guard)p.st=min(100,p.st+dt*31);
 const speed=395+15*p.stats[4];
 if(!p.hurt)p.v=p.dash?p.dir*1050:p.swing?(p.swing<p.wind+.04?230*p.dir:0):dir*speed*(p.guard?.32:1);
 p.x=clamp(p.x+p.v*dt,left+46,right-46);p.phase+=abs(p.v)*dt/30;
 p.vy-=1775*dt;p.y=max(0,p.y+p.vy*dt);if(!p.y)p.vy=0;
 for(const e of mobs){
  if(e.hp&&!e.t&&e.type!=='whale')for(const a of mobs){
   if(a===e||!a.hp)continue;
   const gap=e.x-a.x;
   if(abs(gap)<114)e.x=clamp(e.x+Math.sign(gap||1)*(114-abs(gap))*dt*9,left+30,right-30);
  }
  enemy(e,dt);if(mode!=='play')return}
 shots=shots.filter(a=>{
  a.x+=a.v*a.d*dt;
  if(a.magic){
   for(const e of mobs)if(e.hp&&abs(e.x-a.x)<(e.type==='whale'?128:57)&&!a.hit.has(e)&&abs(e.y+81-a.y)<(e.type==='whale'?290:138)){a.hit.add(e);wound(e,37+p.stats[2]*9,a.d,0,true)}
  }else if(abs(p.x-a.x)<39&&a.y>=p.y&&a.y<=p.y+170){hurt(a.e,a.x-a.d*45,a.wave?19:14);return false}
  return a.x>left-100&&a.x<right+100;
 });
 drops=drops.filter(d=>{
  if(abs(d.x-p.x)<160||wait>0)d.x+=(p.x-d.x)*min(1,dt*10);
  if(abs(p.x-d.x)>32)return true;
  p.xp+=d.value;sound.play('save');if(p.xp>=7&&!p.trained){p.trained=true;say('Training available   ·   Pause to spend renown')}return false;
 });
 if(wait>0){wait-=dt;if(wait<=0){
  if(zone<3&&wave<zone){
   wave++;mobs=[];spawn('fiend',left+80);spawn(zone===2?'witch':'fiend',right-90);
   if(zone===2)spawn('fiend',p.x<left+725?right-295:left+290);
   say('Reinforcements   ·   Watch both flanks');music();return;
  }
  if(zone===3){checkpoint();panel('won');return}say('Passage clear    ⟶')}}
 if(wait<=0&&!mobs.some(e=>e.hp>0)&&p.x>right-155){
  zone++;wave=0;left=right-240;right=left+1470;mobs=[];shots=[];
  zones[zone][2].forEach(([k,x])=>spawn(k,x+left));music();say(zones[zone][1]);
 }
 const target=max(0,p.x-W*.44);
 cam+=(target-cam)*(1-Math.exp(-dt*7));
}
// Source rectangles in half-resolution atlas coordinates. Last fields anchor the hips and soles.
const poses=[[3,2,190,195,103,194],[207,44,197,149,325,186],[441,49,258,143,546,184],[691,42,194,151,763,187],
 [3,220,190,211,106,423],[199,296,241,141,275,415],[449,196,177,232,545,418],[684,214,186,215,782,416]];
poses.push([13,32,191,176,108,200],[234,30,175,177,335,199],[447,31,211,178,530,199],[658,52,228,151,748,197],
 [2,278,222,137,150,408],[233,254,189,162,331,408],[445,237,177,141,546,367],[657,255,219,166,773,415]);
const runX=[272,273,270,267,270,274,268,265],soles=[384,388,393,390,383,386,391,390];
function cell(name,i,x,y,w,h,d=1,pivot=.5,base=1,rot=0){
 const im=art[name],cols=['stride','fiend'].includes(name)?4:2,sw=im.width/cols,sh=im.height/2;
 c.save();c.translate(x,y);c.scale(d,1);c.rotate(rot);
 c.drawImage(im,Math.round(i%cols*sw)+2,Math.floor(i/cols)*sh+2,sw-4,sh-4,-w*pivot,-h*base,w,h);c.restore();
}
function shadow(x,w,y=0){c.fillStyle='#10163261';c.beginPath();c.ellipse(x,Y+2,w/(1+y/240),6,0,0,7);c.fill()}
function hero(x,y){
 const t=p.swing,hit=t>=p.wind;
 let i=p.guard?7:p.charge>.28?4:0;
 if(p.hurt)i=13;
 else if(p.dash)i=12;
 else if(t){
  const q=t/p.wind,r=(t-p.wind)/(p.end-p.wind);
  i=!hit?(q<.52?[9,4,5,4,14,8]:[1,10,1,10,10,9])[p.cut]:
    (r<.44?[2,11,6,5,11,15]:r<.8?[11,3,6,5,3,15]:[3,5,14,3,5,8])[p.cut];
 }else if(p.y)i=p.vy>0?14:3;
 else if(p.v&&!p.guard&&p.charge<.28)i=-1;
 else if(p.delay&&!p.guard)i=8;
 if(i<0){
  const j=Math.floor(p.phase)%8;
  cell('stride',j,x,y-(j%4===3?4:0),242,242,p.dir,runX[j]/443,soles[j]/443);
 }else{
  const [a,b,w,h,u,v]=poses[i],s=[1,1.06,1.09,1.03,1.02,1.01,1,1.03,1.12,1.12,1.1,1.13,1.08,1.13,1.05,1.12][i];
  c.save();c.translate(x,y);c.scale(p.dir*s,s);
  c.rotate(p.dash?.015:t?(hit?.035:-.045):0);
  c.drawImage(i>=8?art.pass:art.strike,a*2,b*2,w*2,h*2,a-u,b-v,w,h);c.restore();
 }
}
function mob(e){
 const x=e.x-cam,b=e.type==='whale',m=e.type==='witch',t=e.t,hit=t>=e.wind;
 if(e.hp&&(x<5||x>W-5)){
  text(x<5?'◀':'▶',clamp(x,24,W-24),Y-100,23,e.t?'#ff653b':'#fff1bb','center');
 }
 if(e.dead>1.1||x< -500||x>W+500)return;
 const y=Y-e.y-(m?24+Math.sin(age*3)*9:0),d=-e.dir;
 c.save();c.globalAlpha=clamp((1.1-e.dead)*2,0,1);shadow(x,b?130:52,e.y);
 if(e.flash>0&&!low)c.filter='brightness(1.9)';
 if(b){
  const j=!e.hp?3:t?hit?2:1:0;
  const phase=t/e.wind;
  if(e.hp&&((!t&&e.moving)||(t&&((phase>.86&&phase<1)||(e.wave&&hit))))){
   const frame=t?(hit?3:2):Math.floor(e.phase)%2;
   const [sx,sy,w,h,anchor,base]=[[0,0,592,585,230,568],[603,0,648,585,308,564],[0,639,588,608,373,1210],[588,639,666,608,410,1213]][frame];
   c.save();c.translate(x,y);c.scale(d*.8,.8);c.drawImage(art.march,sx,sy,w,h,-anchor,sy-base,w,h);c.restore();
  }else cell('whale',j,x,y,486,486,d,[.6,.56,.63,.61][j],[.95,.955,.91,.935][j],t&&!hit?.09*t/e.wind:Math.sin(age*2)*.017);
 }else if(m){
  cell('witch',!e.hp||e.stun>0?3:t?hit?2:1:0,x,y+min(70,e.dead*120),228,228,d,hit?.65:.5,.94);
 }else{
  let j=!e.hp?7:e.stun>0?6:t?hit?5:4:Math.floor(e.phase)%4;
  cell('fiend',j,x,y,254,254,d,j===5?.67:.59,[.81,.82,.81,.82,.82,.78,.71,.78][j],e.stun>0?-.13:0);
 }
 c.restore();
 if(e.hp&&t&&!hit){
  const q=t/e.wind;
  if(!m){c.fillStyle='rgba(185,22,36,'+(.22+q*.51)+')';c.fillRect(x,Y+3,e.dir*(b?350:215),5);c.fillStyle='#ffdf93';c.fillRect(x,Y+3,e.dir*q*(b?350:215),2)}
  if(q>.68)cell('flame',2,x+e.dir*(b?145:42),y-(b?330:m?135:104),72,72,1,.5,.5);
 }
 if(!b&&e.hp&&e.hp<e.max){c.fillStyle='#141424';c.fillRect(x-32,y-184,64,5);c.fillStyle='#ec7158';c.fillRect(x-31,y-183,62*e.hp/e.max,3)}
}
const objects=[[0,440],[445,426],[884,330],[1215,559]];
function prop(i,x,h,opacity=1){
 const [a,w]=objects[i],width=w*h/800;
 if(x+width<0||x-width>W)return;
 c.globalAlpha=opacity;c.drawImage(art.ruins,a,0,w,780,x-width/2,Y-h+2,width,h);c.globalAlpha=1;
}
function text(s,x,y,size=18,color='#fff2d4',align='left'){
 c.font='bold '+size+'px Georgia';c.textAlign=align;c.fillStyle=color;c.shadowColor='#050a18';c.shadowBlur=4;c.fillText(s,x,y);c.shadowBlur=0;
}
function bar(x,y,w,r,color,h=11){
 c.save();c.translate(x,y);c.transform(1,0,-.52,1,0,0);c.fillStyle='#e7bc73';c.fillRect(-2,-2,w+4,h+4);
 c.fillStyle='#111527';c.fillRect(-1,-1,w+2,h+2);c.fillStyle=color;c.fillRect(1,1,(w-2)*clamp(r,0,1),h-2);c.restore();
}
function render(){
 c.setTransform(S,0,0,S,0,0);
 const jolt=low?0:shake;c.translate(jolt*(Math.random()-.5),jolt*(Math.random()-.5));
 const vw=max(W*1.15,1190);
 c.drawImage(art.vista,-8-(vw-W)*min(1,cam/4300),-14,vw+16,Y+25);
 for(let j=0;j<6;j++){prop(3,660+j*1050-cam*.74,278,.68);prop(1,1220+j*1050-cam*.74,445,.57)}
 prop(2,89-cam,345);
 for(let j=0;j<6;j++)prop(0,1320+j*1230-cam,490,.89);
 const tile=2110,off=cam%tile;
 for(let i=-1;i*tile<W+tile;i++){c.save();c.translate(Math.round(i*tile-off),Y-14);
 if((i+Math.floor(cam/tile))%2){c.translate(tile,0);c.scale(-1,1)}
 c.drawImage(art.ice,0,0,tile+1,405);c.restore()}
 const mist=c.createLinearGradient(0,235,0,Y);
 mist.addColorStop(0,'#ffffff00');mist.addColorStop(1,'#eff5ff88');c.fillStyle=mist;c.fillRect(0,235,W,Y-235);
 if(mode==='title'||mode==='help'){
  const tx=W*.78;
  shadow(tx,120);cell('whale',0,tx,Y,476,476,1,.6,.95);
  hero(W*.52,Y);return;
 }
 for(const e of mobs)mob(e);
 for(const d of drops)cell('flame',2,d.x-cam,Y-35+Math.sin(age*6)*5,64,64,1,.5,.5,age);
 const x=p.x-cam,y=Y-p.y;
 shadow(x,59,p.y);
 if(p.dash&&!low){for(let i=3;i;i--){c.globalAlpha=.42/i;hero(x-i*p.dir*44,y)}c.globalAlpha=1}
 hero(x,y);
 if(p.charge>.35)cell('flame',0,x+p.dir*14,y-142,106,145,p.dir,.5,.5,age*4);
 for(const a of shots)cell('flame',a.magic?0:a.wave?2:3,a.x-cam,Y-a.y,a.wave?144:165,a.magic?194:92,a.magic?a.d:-a.d,.5,.5);
 for(const f of fx){let q=1-f.t/f.life;c.globalAlpha=min(1,2-2*q);cell('flame',f.id,f.x-cam,f.y,f.size*(.81+q*.4),f.size*(.86+q*.21),f.d,.5,.5,(q-.4)*.36)}c.globalAlpha=1;
 if(!low){c.fillStyle='#ffffffb0';for(let i=1;i<138;i++){
 const a=i%5+1,b=(W+40)*((i*.618+age*.047*a)%1),z=735*((i*.417+age*.048*a)%1);
 c.fillRect(W-b,z,a,1.6)}}
 c.setTransform(S,0,0,S,0,0);
 if(mode==='title'||mode==='help')return;
 bar(49,39,255,p.hp/hp(),'#df324b',16);bar(38,61,218,p.st/100,'#f8b741');bar(30,79,181,p.focus/100,'#3fcafa');
 text('✧  '+(p.heal>=.999?'1':'0')+'    /    '+p.xp+' RENOWN',28,117,16);
 if(show)text(fps+' FPS',28,142);
 if(p.heal<.999)bar(25,125,55,p.heal,'#ffe299',5);

 const boss=mobs.find(e=>e.type==='whale');
 if(boss&&boss.t&&boss.t<boss.wind)text(boss.wave?'SWEEP   ·   JUMP':'ANCHOR   ·   EVADE',W/2,110,17,'#ffe5ac','center');
 if(boss){bar(W/2-175,67,350,boss.hp/boss.max,'#b52439');text('THE DROWNED EXECUTIONER',W/2,53,18,'#fff2da','center')}
 else text('0'+(zone+1)+'    /    '+zones[zone][0].toUpperCase(),W/2,58,19,'#fff2da','center');
 if(chain>1)text(chain+'   HITS',W-60,150,29,'#ffdc86','right');
 if(noticeTime>0)text(notice,W/2,185,24,'white','center');
 if(wait<=0&&mobs.every(e=>!e.hp))text('→',W-64,385,55,'#fff0bb','center');
}
init();panel('title');
let last=performance.now(),frames=0,mark=last;
function frame(t){
 const dt=min(.06,(t-last)/1000);last=t;age+=dt;
 frames++;if(t-mark>=600){fps=Math.round(1000*frames/(t-mark));frames=0;mark=t}
 if(mode==='play'&&innerWidth>innerHeight){
  for(let remaining=dt;remaining>0&&mode==='play';remaining-=1/90)tick(min(remaining,1/90));
  shake=max(0,shake-dt*55);fx=fx.filter(f=>(f.t-=dt)>0);
 }
 render();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
