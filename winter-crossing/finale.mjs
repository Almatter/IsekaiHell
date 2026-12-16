export const herald='bellwether-0';
export const heraldGuard='bellguard-';
export const isFinalist=e=>e.id===herald||e.id.startsWith(heraldGuard);
export function summon(all,size,guards=false){
  const count=guards?Math.min(12,Math.max(1,size)):1;
  for(let i=0;i<count;i++){
    const id=guards?heraldGuard+i:herald;
    if(all.has(id))continue;
    const x=guards?270+78*(i%6):735,y=guards?485+70*Math.floor(i/6):259;
    const hp=guards?66:325+145*(size-1);
    all.set(id,{id,type:guards?'horde':'hexer',grade:guards?'F':'E',index:i,
      route:[[x,y],[466,280]],x,y,viewX:x,viewY:y,dx:-1,dy:0,hp,maxHP:hp,defense:guards?0:.1,
      alert:true,swing:-1,recover:1.1,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,
      recoilX:0,recoilY:0,active:true});
  }
}
export function lastStand(all){
  const boss=all.get(herald);
  if(!boss)return '';
  if(boss.hp>0)return 'Bellwether · '+Math.ceil(boss.hp)+' HP';
  for(const e of all.values())if(isFinalist(e)&&e.hp>0)return 'Break the last escort';
  return '';
}
import {words} from './chronicle.mjs';
export function epilogue(w){
  const ending=Number(w.southern)+2*Number(w.cacheClaims.filter(id=>id.startsWith('beacon-')).length===2);
  return [
    ['Three white flashes',words.signal],
    ['Hornbach · Dawn',words.dawn],
    [w.name+' · Last of the watch',words['muster'+Number(w.relic)]],
    ['Winter Crossing · The End',words['end'+ending]]
  ];
}
