import {hue,stamp} from './fleet-effects.mjs?v=18';
import {arms,defaults,power,combo,timing} from './eclipse-arms.mjs?v=25';
import {forms,profiles,dyes,palette,presets} from './eclipse-style.mjs?v=25';
import {grades,statNames} from './progression.mjs';
import {spell} from './disciplines.mjs?v=25';

export const schools=[
 ['Rotian line soldier',[1,1,0,1,1],2,0,'Light','Riposte · Tap guard after a strike connects to cancel recovery and parry.'],
 ['Steibach watchguard',[2,0,0,2,0],0,9,'Plate','Shoulder rush · Hold guard and dash on the ground to stagger enemies in your path.'],
 ['Draegath scout',[0,1,1,0,2],4,1,'Light','Wind step · Dash once in midair before landing.'],
 ['Valcori spellblade',[0,1,2,1,0],2,5,'Cloth','Sky step · Jump again in midair for 24 focus. Repeat while you have focus.'],
 ['Hornbach outrider',[1,2,0,0,1],1,3,'Light','Withdrawal · Hold down and dash to leap backward while facing your target.'],
 ['Kingdom oathblade',[2,0,0,0,2],0,0,'Light','Reversal · A perfect guard primes your next strike for an instant heavy blow.']
];
export const suits=['Light','Plate','Cloth'],sizes=[1,.88,1.12];
export const perks=[
 'Vault · Hold guard and jump on the ground to pole-vault over a patrol.',
 'Breaching leap · Hold guard and jump to bound forward. Release jump to drop onto a ledge.',
 'Ambush · Press Strike while dashing through a foe to turn back and stun them.',
 'Binding circle · Hold guard and tap Art to root nearby enemies for 36 focus.',
 'Tripwire · Hold guard and tap Strike to lay a snare. Costs 20 focus.',
 'Skyward cut · Hold guard and jump to launch yourself and nearby enemies.'
];
export const technique=look=>look.perk===1?perks[look.kit]:schools[look.kit][5];
export const fresh=()=>({name:'',lastStand:false,perk:0,weapon:0,armor:0,size:0,form:0,frame:0,kit:0,point:2,colors:palette(0)});
export function vitality(stats,kit,id){
 const armor=suits[id]??schools[kit][4];
 return armor==='Plate'?126+stats[3]*14:armor==='Cloth'?96+stats.reduce((a,b)=>a+b,0)*2:108+stats[4]*14;
}
export function training(look){
 const stats=[...schools[look.kit][1]];stats[look.point]++;return stats
}
export function muster(scene,apply,look,existing,currentStats){
 const draft=structuredClone(look);
 scene.classList.add('muster');
 scene.innerHTML=`<div id="forge">
 <div class="stage"><div><small>${existing?'Character info &nbsp; / &nbsp; Equipment':'Winter Crossing &nbsp; / &nbsp; Kingdom'}</small><h1>${existing?'COLORS':'THE MUSTER'}</h1></div>
 <canvas id="model" width="820" height="800"></canvas><div id="views" class="tools"></div></div>
 <div class="paper"><div class="identity"><canvas id="face" width="443" height="443"></canvas>
 <label><small>Soldier’s name${existing?'':' · Wins post publicly'}</small><input type="text" maxlength="20" autocomplete="off" spellcheck="false" id="soldier"><span class="badges" id="badges"></span></label></div>
 <div class="tabs"></div><div class="scroll"></div>
 <div class="bottom"><button data-id="cancel">Cancel</button><button data-do="reset">Reset</button><button class="gold" data-id="deploy">${existing?'Apply colors':'Begin crossing  ›'}</button></div></div></div>`;
 const el=k=>scene.querySelector(k),name=el('#soldier'),scroll=el('.scroll');
 let chosen=existing,tab=existing?1:2,pose=0,dir=1,dirty=true;
 name.value=existing?draft.name:'';name.readOnly=existing;name.required=!existing;name.placeholder='Enter a name';
 const named=()=>/[^\s\p{Cf}]/u.test(name.value);
 const ready=()=>{el('[data-id=deploy]').disabled=!chosen||!named()};
 name.oninput=ready;
 const button=(k,j,s,on)=>'<button data-do="'+k+'" data-v="'+j+'" aria-pressed="'+on+'">'+s+'</button>';
 const row=(k,list,on)=>list.map((s,i)=>button(k,i,s,on===i)).join('');
 const choices=()=>'<div class="orders">'+schools.map(([label,,,_,armor],i)=>button('kit',i,label+'<span>'+arms[defaults[i]][0]+' · '+armor+'</span>',chosen&&draft.kit===i)).join('')+'</div>';
 const swatches=keys=>keys.map(k=>'<div class="swatches"><span>'+k+'</span>'+dyes[k].map(h=>'<button aria-label="'+k+' #'+h+'" style="--dye:#'+h+'" data-do="dye" data-v="'+k+'" data-hex="'+h+'" aria-pressed="'+(draft.colors[k]===h)+'"></button>').join('')+'<input aria-label="Custom '+k+'" type=color data-key="'+k+'" value="#'+draft.colors[k]+'"></div>').join('');
 const aura=()=>'<h2>Weapon & art color</h2><div class="row">'+button('linkAura',0,'Match scarf',!draft.aura)+'</div><div class="swatches"><span>Glow</span>'+['275cff','933aff','16ec66','00d8ff','ff225f','ff721c','ffcf38','ffffff'].map(h=>'<button aria-label="Glow #'+h+'" style="--dye:#'+h+'" data-do="aura" data-hex="'+h+'" aria-pressed="'+(draft.aura===h)+'"></button>').join('')+'<input aria-label="Custom glow" type="color" data-key="aura" value="#'+hue(draft)+'"></div>';
 function update(){
  const kit=schools[draft.kit],stats=existing?currentStats:training(draft),art=spell(draft.weapon,0,0,draft.kit);
  el('#badges').textContent=kit[0]+'   /   '+suits[draft.armor]+' armor   /   '+arms[draft.weapon][0];
  el('.tabs').innerHTML=existing?'':button('tab',2,'Class',tab===2)+button('tab',0,'Looks',tab===0)+button('tab',1,'Colors',tab===1)+'<button data-id="settings">Settings</button>';
  ready();
  if(!chosen)el('#badges').textContent='Choose a class to begin the crossing';
  el('#views').innerHTML=row('pose',['Stand','Run','Jump','Strike'],pose)+button('turn',0,'↔',dir<0);
  if(tab===0)scroll.innerHTML=button('cover',0,'Title knight',false)+'<h2>Face & hair</h2><div class="row">'+row('form',forms,draft.form)+'</div><h2>Frame</h2><div class="row">'+row('frame',profiles,draft.frame)+'</div><h2>Height</h2><div class="row">'+row('size',['Standard','Short','Tall'],draft.size)+'</div>'+swatches(['Hair','Eyes','Skin']);
  if(existing)scroll.innerHTML='<h2>Equipment colors</h2><div class="row">'+row('preset',presets.map(a=>a[0]),-1)+'</div>'+swatches(['Scarf','Coat','Armor','Trim'])+aura();
  else if(tab===1)scroll.innerHTML='<h2>Full palettes</h2><div class="row">'+row('preset',presets.map(a=>a[0]),-1)+'</div><h2>Uniform</h2>'+swatches(['Scarf','Coat','Armor','Trim'])+aura()+'<h2>Features</h2>'+swatches(['Hair','Eyes','Skin']);

  if(tab===2&&!existing)scroll.innerHTML='<h2>Choose your class</h2>'+choices()+'<h2>Choose one technique</h2><div class="techniques">'+[kit[5],perks[draft.kit]].map((v,i)=>{
   const [title,description]=v.split(' · '),on=(draft.perk||0)===i;
   return '<article class="'+(on?'selected':'')+'">'+button('perk',i,(on?'✓ ':'')+title,on)+'<p>'+description+'</p></article>'
  }).join('')+'</div><h2>Final battle</h2>'+button('stakes',0,'Standard',!draft.lastStand)+button('stakes',1,'Last Stand',!!draft.lastStand)+'<p>'+(draft.lastStand?'Your death during the Crownwatch fight ends the run. In co-op only the host’s death ends it.':'Retry from shelter if you fall. Both modes allow a perfect score.')+'</p><h2>First trainable art · '+art.name+'</h2><p>'+art.note+' Costs '+art.cost+' focus. Train at a shelter with '+statNames[arms[draft.weapon][2]]+' E or higher.</p><h2>Choose one free grade</h2><div class="grades">'+row('point',statNames.map((s,i)=>s+'<b>'+grades[stats[i]]+'</b>'),draft.point)+'</div><p class="data">'+vitality(stats,draft.kit,draft.armor)+' HP · '+(100+stats[2]*16+(draft.armor===2?30:0))+' focus &nbsp; · &nbsp; '+power(draft.weapon,stats)+' base damage &nbsp; · &nbsp; '+stats[1]*7+'% critical<br>'+(32+9*stats[2]+4*stats[arms[draft.weapon][2]])+' base art power &nbsp; · &nbsp; '+(25-3*stats[4])+' dash cost</p><p>Plate gains 14 HP per Vitality point. Light gains 14 per Speed point. Cloth gains 2 per point in any stat and grants 30 extra focus.</p>';
 }
 const original=scene.onclick;
 scene.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.id){
   if(b.dataset.id==='deploy'&&(!chosen||!named())){name.focus();name.placeholder='Choose a name';return}
   draft.name=name.value.trim();original(e);return
  }
  const k=b.dataset.do,i=+b.dataset.v;
  if(existing&&(!['reset','turn','pose','dye','preset','aura','linkAura'].includes(k)||k==='dye'&&!['Scarf','Coat','Armor','Trim'].includes(b.dataset.v)))return;
  if(k==='kit'||k==='cover')chosen=true;
  if(k==='cover')Object.assign(draft,{kit:5,perk:0,point:0,form:0,frame:0,size:0,armor:0,weapon:1,colors:palette(0)});
  if(k==='stakes')draft.lastStand=!!i;
  if(k==='perk')draft.perk=i;
  if(k==='pose')pose=i;
  if(k==='turn')dir=-dir;
  if(k==='tab'){tab=i;scroll.scrollTop=0}
  if(k==='reset'){chosen=existing;Object.assign(draft,structuredClone(look));name.value=existing?look.name:''}
  if(k==='kit'){draft.perk=0;draft.kit=i;draft.armor=suits.indexOf(schools[i][4]);draft.weapon=defaults[i];draft.point=schools[i][2]}
  if(['size','frame','point','form'].includes(k))draft[k]=i;
  if(k==='preset')for(const key of Object.keys(draft.colors))if(!existing||['Scarf','Coat','Armor','Trim'].includes(key))draft.colors[key]=palette(i)[key];
  if(k==='aura')draft.aura=b.dataset.hex;
  if(k==='linkAura')delete draft.aura;
  if(k==='dye')draft.colors[b.dataset.v]=b.dataset.hex;
  const top=scroll.scrollTop;update();if(k==='perk'||k==='stakes')scroll.scrollTop=top;dirty=true;
 };
 scroll.oninput=e=>{
  const k=e.target.dataset.key;if(k==='aura'){draft.aura=e.target.value.slice(1);el('[data-do=linkAura]').setAttribute('aria-pressed','false');for(const b of e.target.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.hex===draft.aura);return}if(!k||existing&&!['Scarf','Coat','Armor','Trim'].includes(k))return;
  draft.colors[k]=e.target.value.slice(1);dirty=true;if(k==='Scarf'&&!draft.aura)el('[data-key=aura]').value=e.target.value;
  for(const b of e.target.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.hex===draft.colors[k])
 };
 update();
 const ctx=el('#model').getContext('2d');
 return {draft,close(){scene.onclick=original;scene.classList.remove('muster')},draw(t,paint){
  if(dirty){const c=el('#face').getContext('2d');c.clearRect(0,0,443,443);c.drawImage(apply(draft),0,0);dirty=false}
  const a={dir,phase:t*13.3,ground:true,v:0,swing:0,wind:.11,charge:0};
  if(pose===1)a.v=410;
  if(pose===2){const u=t%1.4;if(u<.88){a.ground=false;a.vy=795-1800*u}else if(u<.98)a.land=.1}
  if(pose===3){
   const moves=combo[draft.weapon].map(cut=>({cut,...timing(cut,draft.weapon)}));
   let u=t%(moves.reduce((sum,m)=>sum+m.end,0)+.53);
   for(const move of moves){
    if(u<move.end){Object.assign(a,move,{swing:u});break}
    u-=move.end;
   }
  }
  ctx.clearRect(0,0,820,800);ctx.save();const z=pose===0?2.69:pose===3?1.75:2.09;
  ctx.translate(410-(pose===3?dir*139:pose===1?0:dir*45),719-(pose===2&&!a.ground?133*(1-(a.vy/795)**2):0));ctx.scale(z,z);paint(ctx,a,draft.frame,draft.weapon,draft.size);ctx.restore();
  if(tab===1||pose===3)stamp(ctx,draft.weapon*5,hue(draft),dir===1?643:177,438,205,205,dir);
 }};
}
