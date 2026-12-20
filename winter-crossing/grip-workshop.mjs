import {adjustments,drawSoldier,poseName} from './eclipse-soldier.mjs?v=25';
import {wardrobe,forms} from './eclipse-style.mjs?v=25';
import {fresh,suits} from './muster.mjs?v=25';
import {arms,timing} from './eclipse-arms.mjs?v=25';
const $=s=>document.querySelector(s),c=$('canvas').getContext('2d'),art={},apply=wardrobe(art);
await Promise.all(Object.entries({cuirasses:'eclipse/cuirasses',mantles:'eclipse/mantles',visages:'eclipse/visages',base:'arbalist-rig/arbalist-east',limbs:'wardrobe-limbs',grips:'eclipse/inventory',gloves:'eclipse/gloves'}).map(async([k,file])=>{
 const im=art[k]=new Image();im.src='./assets/'+file+'.webp';await im.decode()
}));
const storage='wc-grip-workshop';
Object.assign(adjustments,JSON.parse(localStorage.getItem(storage)||'{}'));
let playing=false,facing=1;
function menu(label,list){
 const el=document.createElement('select');el.setAttribute('aria-label',label);
 for(const name of list)el.add(new Option(name));$('#tools').append(el);el.onchange=refresh;
 return el
}
const head=menu('Head',forms),armor=menu('Armor',suits),weapon=menu('Weapon',arms.map(w=>w[0])),pose=menu('Pose',['Idle','Run','Jump','Dash','Guard','Hurt','Charge','Cut 0','Cut 1','Finisher','Cut 3','Dive','Art I','Cut 6','Cut 7','Cut 8','Art II','Art III','Art IV','Art V']);
function button(label,fn){const el=document.createElement('button');el.textContent=label;el.onclick=fn;$('#tools').append(el)}
button('Play / pause',()=>playing=!playing);button('Mirror',()=>facing=-facing);
const state=t=>{
 const i=pose.selectedIndex,cut=i>=16?5:i-7;
 const p={ground:i!==2&&cut!==4,v:0,vy:0,phase:t*8,stride:+(i===1),guard:i===4,dash:i===3?.1:0,hurt:i===5?.2:0,charge:i===6?.4:0,dive:cut===4};
 if(i>=7){Object.assign(p,timing(cut,weapon.selectedIndex),{cut,gesture:i>=16?i-14:1});if(cut===5){p.wind=.17;p.end=.43}p.swing=Math.max(.001,t*p.end)}
 return p
};
const key=()=>[armor.selectedIndex,weapon.selectedIndex,poseName(state(.5))].join('/');
function persist(){localStorage.setItem(storage,JSON.stringify(adjustments))}
function refresh(){
 const l=fresh();l.form=head.selectedIndex;l.armor=armor.selectedIndex;apply(l);
 const id=key();$('#controls').replaceChildren();
 for(const [k,label] of Object.entries({x:'Set X',y:'Set Y',rotation:'Weapon °',nearX:'Near X',nearY:'Near Y',nearAngle:'Near °',farX:'Far X',farY:'Far Y',farAngle:'Far °'})){
  if(k.startsWith('far')&&![1,4].includes(weapon.selectedIndex))continue;
  const row=document.createElement('label'),el=document.createElement('input'),out=document.createElement('output');
  el.type='range';el.max=label.includes('°')?180:32;el.min=-el.max;el.step=.5;out.value=el.value=adjustments[id]?.[k]||0;
  el.oninput=()=>{out.value=el.value;(adjustments[id]??={})[k]=+el.value;persist()};
  row.append(label,el,out);$('#controls').append(row)
 }
}
$('#reset').onclick=()=>{delete adjustments[key()];persist();refresh()};
$('#save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(adjustments,null,2)],{type:'application/json'}));a.download='winter-crossing-grips.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
$('#time').oninput=()=>playing=false;
function render(now){
 if(playing)$('#time').value=now%1800/18;
 const t=+$('#time').value/100;$('#pct').value=Math.round(t*100)+'%';c.clearRect(0,0,1100,840);c.save();c.translate(474,681);c.scale(2.77*facing,2.77);drawSoldier(c,art,state(t),weapon.selectedIndex,t);c.restore();requestAnimationFrame(render)
}
refresh();render(0)