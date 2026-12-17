import * as wardrobe from './wardrobe.mjs?v=10';
import {drawMob,enemyTiming} from './mob-motion.mjs';
import {drawLord,lord} from './court.mjs?v=2';
import {startingKits} from './progression.mjs?v=12';
import {readArmor} from './saves.mjs?v=20';
import {beat} from './arts.mjs?v=3';
import {castTiming} from './combat.mjs?v=8';
import {loadImage} from './terrain.mjs?v=9';
const $=id=>document.getElementById(id);
const gear={...startingKits,dirk:{...startingKits.scout,weapon:'dirk',name:'Rimecut dirk'}};
const monsters={horde:'Stalker',bandit:'Bandit',hexer:'Hexer',cinder:'Cinderkin'};
const court=['western-0','warden-horde-96-0','warden-hexer-96-0','warden-cinder-96-0','bellwether-0','keeper-0'].map((id,i)=>({id,type:['horde','horde','hexer','cinder','hexer','hexer'][i]}));
for(const [k,v] of Object.entries(gear))$('kit').add(new Option(v.name,k));
for(const [k,v] of Object.entries(monsters))$('foe').add(new Option(v,k));
court.forEach((e,i)=>$('foe').add(new Option(lord(e,30).name,String(i))));
const image=n=>loadImage('./assets/'+n+'.webp');
const [side,axis,man,front,hexer,cinder,atlas]=await Promise.all(['horde-stalker','horde-stalker-vertical','winter-bandit','winter-bandit-vertical','hag-caster','cinderkin','hag-court'].map(image).concat(wardrobe.load()));
const sheets={horde:[side,axis],bandit:[man,front],hexer,cinder};
const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d');
const frame=make(900,400),old=Array.from({length:3},()=>make(900,400)),screen=$('stage').getContext('2d');
screen.scale(1.5,1.5);
let elapsedFrames=0,running=true,cursor=-1,hero,enemy,boss,identity,steps,period,mode,d,clock=0,last=0;
function reset(){
  mode=$('mode').value;d=$('face').selectedIndex;
  hero={...gear[$('kit').value],armor:readArmor(),portrait:'neutral',face:'000',rank:1,hp:100};
  const id=$('foe').value;
  enemy={...(court[id]??{type:id,id:id+'-0'}),hp:100,index:0,dead:0};
  boss=lord(enemy,30);identity={};
  steps=[];let start=.18;
  for(let j=0;j<beat(hero.weapon).length;j++){
    const b=beat(hero.weapon,j);steps.push({...b,start});start+=b.final?b.end:b.link;
  }
  period=mode==='Attack'?Math.ceil(60*(Math.max(start,(boss??enemyTiming[enemy.type]).end+.18)+.23)):120;
  $('timeline').max=period-1;
  for(const o of old)o.clearRect(0,0,900,400);
  elapsedFrames=0;cursor=-1;clock=0;
}
function pose(i,quiet=false){
  const time=(elapsedFrames+i)/60,t=i/60,[dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]][d];
  const speed=({Run:402,Walk:179,Guard:102,Crouch:94})[mode]||0;
  const pace=mode==='Run'?(boss?.speed??166):speed?71:0;
  const a=boss??enemyTiming[enemy.type];
  const b=mode==='Attack'&&steps.find(s=>t>=s.start&&t<s.start+(s.final?s.end:s.link));
  hero.action=b?{kind:'attack',step:b.step,beat:b,t:t-b.start,heading:d}:mode==='Cast'&&t<castTiming.end?{kind:'cast',t,heading:d}:mode==='Dodge'&&t<.295?{kind:'dodge',t,heading:d}:null;
  hero.sprint=mode==='Run';hero.guard=mode==='Guard';hero.crouch=mode==='Crouch';hero.hurt=mode==='Hit'?Math.max(0,.36-t):0;
  Object.assign(enemy,{dx:-dx,dy:-dy,vx:-dx*pace,vy:-dy*pace,alert:hero.sprint,hurt:hero.hurt,swing:['Attack','Cast'].includes(mode)&&t>=.18&&t<.18+a.end?t-.18:-1});
  frame.clearRect(0,0,900,400);
  frame.save();frame.translate(-speed*time*dx,-speed*time*dy);
  wardrobe.draw(frame,hero,220+speed*time*dx,306+speed*time*dy,d,1,time,identity);
  frame.restore();
  if(boss)drawLord(frame,atlas,boss,enemy,675,306,time,null);
  else drawMob(frame,sheets[enemy.type],enemy,675,306,time);
  if(quiet)return;
  screen.clearRect(0,0,900,400);
  for(const [x,v,name,hit] of [[0,speed,hero.name,b&&Math.abs(t-b.start-b.windup)<.035],[450,-pace,boss?.name??monsters[enemy.type],Math.abs(enemy.swing-a.contact)<.035]]){
    screen.save();screen.translate(x,0);screen.beginPath();screen.rect(0,0,450,400);screen.clip();
    screen.fillStyle='#badff329';
    for(let j=-50;j<510;j+=42)screen.fillRect(j-(time*v*dx)%42,44,1,262);
    for(let j=0;j<7;j++)screen.fillRect(0,306-j*42,450,1);
    screen.fillStyle='#e4f6ff';screen.textAlign='center';screen.font='18px Georgia';screen.fillText(name,225,30);
    screen.fillStyle=hit?'#ffcb76':'#b7eaf599';screen.fillRect(0,306,450,hit?4:1);
    screen.fillStyle='#0a2036';screen.fillRect(0,330,450,70);screen.fillStyle=hit?'#ffd28c':'#e5f3ff';screen.font='bold 14px system-ui';
    screen.fillText(hit?'CONTACT':x&&enemy.swing>=0?enemy.swing<a.contact?'WINDUP':'RECOVERY':!x&&b?b.name.toUpperCase():mode.toUpperCase(),225,368);screen.restore();
  }
  const prior=old[i%3];
  if($('ghost').checked&&i>=3){screen.globalAlpha=.29;screen.drawImage(prior.canvas,0,0);screen.globalAlpha=1;}
  prior.clearRect(0,0,900,400);prior.drawImage(frame.canvas,0,0);
  screen.drawImage(frame.canvas,0,0);screen.fillStyle='#b1d6ec55';screen.fillRect(450,0,1,400);
  $('timeline').value=i;$('readout').textContent='Frame '+(i+1)+' / '+period;
}
function replay(n,loops){
  const time=clock;
  reset();clock=time;
  for(let j=0;j<loops;j++){
    for(let i=0;i<period;i++)pose(i,true);
    elapsedFrames+=period;
  }
  while(cursor<n)pose(++cursor,cursor<n-3);
}
function seek(n){
  n=(Math.floor(n)+period)%period;
  if(n<=cursor){replay(n,Math.min(12,elapsedFrames/period));return;}
  while(cursor<n)pose(++cursor);
}
function pause(value){running=!value;$('play').textContent=running?'Pause':'Play';}
function step(n){pause(true);seek(cursor+n);}
$('timeline').oninput=e=>{pause(true);seek(+e.target.value)};
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);$('play').onclick=()=>pause(running);
document.onkeydown=e=>{if(e.target.matches('select,input'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}};
for(const id of ['kit','foe','face','mode'])$(id).onchange=()=>{reset();seek(0)};
$('ghost').onchange=()=>seek(cursor);
function loop(time){
  if(running){
    clock+=Math.min(.08,(time-last)/1000)*60*Number($('rate').value);
    const n=Math.floor(clock);clock-=n;
    if(n){
      if(cursor+n>=period){
        const carry=cursor+n-period;
        while(cursor+1<period)pose(++cursor);
        elapsedFrames+=period;cursor=-1;seek(carry);
      }
      else seek(cursor+n);
    }
  }
  last=time;requestAnimationFrame(loop);
}
const fields=['kit','foe','face','mode','rate'];
function openLink(){
  const q=new URLSearchParams(location.hash.slice(1));
  for(const id of fields)if(Array.from($(id).options).some(o=>o.value===q.get(id)))$(id).value=q.get(id);
  $('ghost').checked=q.get('onion')==='1';
  reset();
  if(q.has('frame')){
    pause(true);
    replay(Math.min(period-1,Math.max(0,Number(q.get('frame'))|0)),Math.max(0,Math.min(12,Number(q.get('loop'))|0)));
  }else seek(0);
}
$('copy').onclick=async()=>{
  pause(true);
  if(elapsedFrames/period>12)replay(cursor,12);
  const q=new URLSearchParams(fields.map(id=>[id,$(id).value]));
  q.set('frame',cursor);q.set('loop',elapsedFrames/period);q.set('onion',Number($('ghost').checked));
  history.replaceState(null,'','#'+q);
  try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Link copied'}
  catch{$('copy').textContent='Copy address bar'}
  setTimeout(()=>$('copy').textContent='Copy frame link',2200);
};
window.addEventListener('hashchange',openLink);
openLink();requestAnimationFrame(loop);
