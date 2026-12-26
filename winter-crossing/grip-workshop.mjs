import {adjustments,drawSoldier,poseName} from './eclipse-soldier.mjs?v=40';
import {wardrobe,forms} from './eclipse-style.mjs?v=25';
import {fresh,suits} from './muster.mjs?v=26';
import {arms,timing} from './eclipse-arms.mjs?v=25';
const $=s=>document.querySelector(s),c=$('canvas').getContext('2d'),art={},apply=wardrobe(art);
await Promise.all(Object.entries({cuirasses:'eclipse/cuirasses',mantles:'eclipse/mantles',visages:'eclipse/visages',base:'arbalist-rig/arbalist-east',limbs:'wardrobe-limbs',grips:'eclipse/inventory',gloves:'eclipse/gloves'}).map(async([k,file])=>{
 const im=art[k]=new Image();im.src='./assets/'+file+'.webp';await im.decode()
}));
const storage='wc-grip-workshop';
// Keep draft deletions on reload, including resets of shipped adjustments.
const saved=localStorage.getItem(storage);
if(saved){
 const draft=JSON.parse(saved);
 if(localStorage.getItem(storage+'-full'))for(const k in adjustments)delete adjustments[k];
 Object.assign(adjustments,draft)
}
let playing=false,facing=1;
function menu(label,list){
 const el=document.createElement('select');el.setAttribute('aria-label',label);
 for(const name of list)el.add(new Option(name));$('#tools').append(el);el.onchange=refresh;
 return el
}
const head=menu('Head',forms),armor=menu('Armor',suits),weapon=menu('Weapon',arms.map(w=>w[0])),pose=menu('Pose',['Idle','Run','Jump','Dash','Guard','Hurt','Charge','Cut 0','Cut 1','Finisher','Cut 3','Dive','Art I','Cut 6','Cut 7','Cut 8','Art II','Art III','Art IV','Art V']);
function button(label,fn){const el=document.createElement('button');el.textContent=label;el.onclick=fn;$('#tools').append(el)}
button('Play / pause',()=>{playing=!playing;if(playing)scope.selectedIndex=0;refresh()});button('Mirror',()=>facing=-facing);
const state=t=>{
 const i=pose.selectedIndex,cut=i>=16?5:i-7;
 const p={ground:i!==2&&cut!==4,v:0,vy:0,phase:t*8,stride:+(i===1),guard:i===4,dash:i===3?.1:0,hurt:i===5?.2:0,charge:i===6?.4:0,dive:cut===4};
 if(i>=7){Object.assign(p,timing(cut,weapon.selectedIndex),{cut,gesture:i>=16?i-14:1});if(cut===5){p.wind=.17;p.end=.43}p.swing=Math.max(.001,t*p.end)}
 return p
};
const key=()=>[armor.selectedIndex,weapon.selectedIndex,poseName(state(.5))].join('/');
function persist(){localStorage.setItem(storage,JSON.stringify(adjustments));localStorage.setItem(storage+'-full','1')}
const part=$('#part'),scope=$('#scope'),time=$('#time');
const parts={weapon:'Weapon',near:'Near hand',far:'Far hand',nearArm:'Near arm',farArm:'Far arm',nearLeg:'Near leg',farLeg:'Far leg',body:'Torso',head:'Head'};
for(const [k,v] of Object.entries(parts))part.add(new Option(v,k));
part.onchange=scope.onchange=()=>{playing=false;refresh()};
function marks(){
 const marks=$('#marks');marks.replaceChildren();
 for(const t of Object.keys(adjustments[key()]?.frames||{})){
  const b=document.createElement('button');b.textContent=t+'%';
  b.onclick=()=>{playing=false;scope.selectedIndex=1;time.value=t;refresh()};marks.append(b)
 }
}
function refresh(){
 const l=fresh();l.form=head.selectedIndex;l.armor=armor.selectedIndex;apply(l);
 const id=key(),prefix=part.value,holder=$('#controls'),hand=['near','far'].includes(prefix);
 holder.replaceChildren();
 const multi=pose.selectedIndex===1||pose.selectedIndex>=7;
 if(!multi)scope.selectedIndex=0;
 scope.disabled=!multi;
 const single=scope.selectedIndex===1;
 const read=()=>single?adjustments[id]?.frames?.[time.value]:adjustments[id];
 function set(k,v){
  playing=false;
  const base=adjustments[id]??={};
  const row=single?((base.frames??={})[time.value]??={}):base;
  row[k]=v;persist();marks()
 }
 const layer=$('#layer'),field=prefix+'Layer';
 const fields=[[field,null]];
 const layers={back:'To back',underCoat:'Behind coat flap',overCoat:'In front of coat flap',underBody:'Behind torso',overBody:'In front of torso',underWeapon:'Behind weapon',overWeapon:'In front of weapon',front:'To front'};
 const base=adjustments[id]||{};
 const previous=Object.keys(base.frames||{}).map(Number).filter(t=>t<=+time.value&&field in base.frames[t]).sort((a,b)=>b-a)[0];
 const value=single?base.frames?.[previous]?.[field]:base[field];
 layer.replaceChildren(new Option(single?'Use whole pose ('+(layers[base[field]]||'automatic')+')':'Automatic',''));
 for(const [k,title] of Object.entries(layers)){
  if(prefix==='weapon'&&k.endsWith('Weapon')||prefix==='body'&&k.endsWith('Body'))continue;
  layer.add(new Option(title,k))
 }
 layer.value=value||'';
 layer.onchange=()=>set(field,layer.value);
 function pair(name,k){fields.push([k+'X',name+' X'],[k+'Y',name+' Y'])}
 if(hand){
  if(!single)for(const [k,title,options] of [['Hand','Glove',['Automatic','Knuckles','Wrapped fingers','Trigger grip']],['Mirror','Facing',['Original','Flip hand']]]){
   const field=prefix+k,label=document.createElement('label'),select=document.createElement('select');
   for(const option of options)select.add(new Option(option));select.selectedIndex=read()?.[field]||0;
   select.onchange=()=>set(field,select.selectedIndex);
   label.append(title,select);holder.append(label);fields.push([field,null])
  }
  pair('Wrist',prefix);fields.push([prefix+'Angle','Turn °'],[prefix+'Scale','Size %'])
 }else if(prefix.endsWith('Arm')){
  const side=prefix.slice(0,-3);pair('Shoulder',side+'Shoulder');pair('Elbow',side+'Elbow')
 }else if(prefix.endsWith('Leg')){
  const side=prefix.slice(0,-3);pair('Hip',side+'Hip');pair('Knee',side+'Knee');pair('Ankle',side+'Ankle');fields.push([side+'FootAngle','Foot °'])
 }else if(prefix==='weapon')fields.push(['x','Move X'],['y','Move Y'],['rotation','Turn °']);
 else {pair(parts[prefix],prefix);fields.push([prefix+'Angle','Tilt °'])}
 for(const [k,label] of fields){
  if(!label)continue;
  const row=document.createElement('label'),el=document.createElement('input'),out=document.createElement('output');
  el.type='range';el.max=label.includes('°')?180:label.includes('%')?50:32;el.min=-el.max;el.step=.5;
  out.value=el.value=read()?.[k]??adjustments[id]?.[k]??0;
  el.oninput=()=>{out.value=el.value;set(k,+el.value)};
  row.append(label,el,out);holder.append(row)
 }
 $('#help').textContent=(hand?'Choose a glove and flip its facing under Whole pose. ':'')+(single?'Scrub to a moment and adjust a slider to add a keyframe. Offsets blend. Layer changes hold until the next layer marker. Select Use whole pose to end a change.':'Changes affect this armor, weapon and pose on both facings. Near means closer to the camera.');
 $('#clearPart').onclick=()=>{
  const row=read();if(!row)return;
  for(const [field] of fields)delete row[field];
  if(single&&!Object.keys(row).length)delete adjustments[id].frames[time.value];
  persist();refresh()
 };
 marks()
}
$('#reset').onclick=()=>{delete adjustments[key()];persist();refresh()};
$('#save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(adjustments,null,2)],{type:'application/json'}));a.download='winter-crossing-grips.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
$('#time').oninput=()=>{playing=false;if(scope.selectedIndex)refresh()};
function render(now){
 if(playing)$('#time').value=now%1800/18;
 const t=+$('#time').value/100;$('#pct').value=Math.round(t*100)+'%';c.clearRect(0,0,1100,840);c.save();c.translate(facing===1?409:691,670);c.scale(2.35*facing,2.35);drawSoldier(c,art,state(t),weapon.selectedIndex,t);c.restore();requestAnimationFrame(render)
}
refresh();render(0)
