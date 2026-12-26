import {createLinkedCoop,createInvite,roomFromLink} from './invites.mjs?v=22';
export {createInvite,roomFromLink};
export const makeKey=()=>crypto.randomUUID().replaceAll('-','');
export function link(role,key,events){
 return createLinkedCoop(role,key,events)
}
const fields='x y v vy dir ground phase stride plant swing wind end cut guard charge charged dash hurt land dive slam gesture hp airStrike finish connected step chainHeavy'.split(' ');
const enemies='type x y dir t hp max phase moving elite title dead wind done wave broken block stun flash turn coven rage morph base dodge optional'.split(' ');
export const packMob=e=>enemies.map(k=>typeof e[k]==='number'?Math.round(e[k]*1000)/1000:e[k]??0);
export const unpackMob=row=>Object.fromEntries(enemies.map((k,i)=>[k,row[i]]));
export const packHero=(p,look)=>({look,blend:[p.entryStride||0,p.linkFrom||0,p.linkOut||0],pose:fields.map(k=>p[k]??0)});
export function unpackHero(msg){
 const {look,pose}=msg;
 if(!look||!Array.isArray(pose)||pose.length!==fields.length||pose.some(v=>!Number.isFinite(v)&&typeof v!=='boolean'))return;
 if(!['form','frame','size','armor','weapon'].every((k,i)=>Number.isInteger(look[k])&&look[k]>=0&&look[k]<[4,3,3,3,5][i]))return;
 if(typeof look.name!=='string'||look.name.length>20||!look.colors||!['Hair','Eyes','Skin','Scarf','Armor','Trim','Coat'].every(k=>/^[a-f0-9]{6}$/i.test(look.colors[k])))return;
 const p=Object.fromEntries(fields.map((k,i)=>[k,pose[i]]));
 if(!Number.isInteger(p.cut)||p.cut<0||p.cut>8||!Number.isInteger(p.gesture)||p.gesture<0||p.gesture>5)return;
 const b=msg.blend;
 if(Array.isArray(b)&&b.length===3&&b.every(Number.isFinite)&&b[0]>=0&&b[0]<=1&&Number.isInteger(b[1])&&b[1]>=0&&b[1]<=9){
  p.entryStride=b[0];p.linkFrom=b[1];p.linkOut=+(b[2]===1)
 }
 return {look,p}
}
