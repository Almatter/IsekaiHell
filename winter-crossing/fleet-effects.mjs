// Art order matches disciplines.mjs. Each cell stores light intensity, not hue.
const cache=new Map(),tones=new Map();
let atlas;
export const validArt=n=>Number.isInteger(n)&&n>=0&&n<25;
export const validHue=h=>typeof h==='string'&&/^[a-f0-9]{6}$/i.test(h);
export const hue=look=>validHue(look?.aura)?look.aura:look.colors.Scarf;
export function light(h){
 if(!validHue(h))h='3155dd';
 if(!tones.has(h)){
  const rgb=h.match(/../g).map(x=>parseInt(x,16)),min=Math.min(...rgb),max=Math.max(...rgb);
  const core=rgb.map(v=>max-min<18?190+v*.25:26+219*(v-min)/(max-min));
  if(tones.size>=64)tones.delete(tones.keys().next().value);
  tones.set(h,{core,css:'rgb('+core.map(Math.round).join(',')+')'})
 }
 return tones.get(h)
}
export function setAtlas(img){atlas=img}
export function tile(i,h){
 if(!validArt(i)||!validHue(h))return;
 const key=i+':'+h;
 let el=cache.get(key);
 if(el)return el;
 el=document.createElement('canvas');el.width=el.height=250;
 const ctx=el.getContext('2d');
 ctx.drawImage(atlas,i%5*250,Math.floor(i/5)*250,250,250,0,0,250,250);
 const px=ctx.getImageData(0,0,250,250),b=px.data,core=light(h).core;
 const table=new Uint8ClampedArray(1024);
 for(let n=0;n<256;n++){
  const intensity=Math.min(1,n/139),white=Math.max(0,(n-164)/99)**2;
  for(let j=0;j<3;j++){
   const v=core[j]*intensity;
   table[n*4+j]=v+(255-v)*white
  }
  table[n*4+3]=(n-7)*3.6
 }
 const lut=new Uint32Array(table.buffer),out=new Uint32Array(b.buffer);
 for(let n=0;n<out.length;n++)out[n]=lut[b[n*4]];
 ctx.putImageData(px,0,0);
 if(cache.size>=48)cache.delete(cache.keys().next().value);
 cache.set(key,el);return el
}
export function stamp(c,i,h,x,y,w,height=w,d=1,angle=0){
 const im=tile(i,h);if(!im)return;
 c.save();c.translate(x,y);c.scale(d,1);c.rotate(angle);
 c.drawImage(im,-w/2,-height/2,w,height);c.restore()
}
export function missile(c,a,x,y,age,low){
 const i=a.art;
 if(!validArt(i)||!validHue(a.hue))return;
 const size=([168,93,0,155,0,0,0,0,0,0,0,0,126,176,118,124,0,0,0,0,204,0,0,205,0][i]||105)*(1+.07*(a.rank||0));
 const angle=i===1?age*11:a.angle||0;
 const width=i===0?size*.8:size;
 const height=i===12?size*(.76+.23*Math.sin(age*26)):size;
 if(!low){
  c.save();c.globalAlpha=.23;
  stamp(c,i,a.hue,x-a.d*26,y-26*Math.sin(a.angle||0),width*.92,height*.92,a.d,angle-.04);
  c.restore()
 }
 stamp(c,i,a.hue,x,y,width,height,a.d,angle)
}
export function flash(c,x,y,q,size,h,low){
 const color=light(h).css;
 c.save();c.translate(x,y);c.globalAlpha*=1-q;
 c.rotate(-.35+q*.28);
 const n=low?6:12;
 for(let j=0;j<n;j++){
  c.rotate(Math.PI*2/n);
  const r=size*(.18+q*.54)*(j%2?.52:1),w=size*(1-q)*.038;
  c.fillStyle=color;c.beginPath();c.moveTo(r*q,0);c.lineTo(r*.54,-w);c.lineTo(r,0);c.lineTo(r*.54,w);c.fill();
  c.fillStyle='white';c.fillRect(r*.58,0,r*.19,1.5)
 }
 c.restore()
}
export function manifestation(c,f,q,cam,low){
 const i=f.art,x=f.x-cam,y=f.y,d=f.d,h=f.hue,s=f.size;
 const pop=1-(1-q)**4,stretch=.63+.37*pop;
 c.save();c.globalAlpha*=Math.min(1,3*(1-q));
 const draw=(xx,yy,w,hh,angle=0)=>stamp(c,i,h,xx,yy,w,hh,d,angle);
 if(f.pre){
  c.globalAlpha=Math.sin(q*Math.PI*.65);
  draw(x,y-380*(1-q),s*.55,s*(1.1+.55*q),i===24?-.17:0)
 }else if(f.returning){
  draw(x+f.dx*pop,y+f.dy*pop-65*Math.sin(q*Math.PI),s*(1-.6*q),s*(1-.5*q),-.25);
 }else if(i===2||i===5||i===16||i===22){
  const height=s*(i===2?1.3:i===5?.78:1)*stretch;
  draw(x,y-height*.45,s*(i===22?1.34:i===5?1.2:1)*stretch,height);
 }else if(i===6){
  draw(x+f.dx*(1-pop)*.5,y,Math.max(115,Math.abs(f.dx)*(1-pop)+105),122,-.08)
 }else if(i===7){
  draw(x,y-42,s,s,Math.sin(q*22)*.23*(1-q));
  c.globalAlpha*=.58*(1-q);c.strokeStyle=light(h).css;c.lineWidth=5;
  c.beginPath();c.ellipse(x,y+49,s*pop,.16*s*pop,0,0,Math.PI*2);c.stroke()
 }else if(i===8||i===10||i===21){
  draw(x,y,s*stretch,s*stretch,i===8?-.3*(1-pop):i===10?-.24:0)
 }else if(i===11||i===18){
  const r=s*(1-.53*q*q);draw(x,y,r,r,i===11?-q*5:q*2.5)
 }else if(i===4||i===19){
  const r=s*(.6+.48*pop);draw(x,y-54,r,r,i===19?q*.88:0)
 }else if(i===9||i===17||i===24){
  draw(x,y-s*.6,s*.8,s*1.4,i===24?-.17:0)
 }else draw(x,y,s*stretch,s*stretch);
 if(!low&&q<.39&&!f.pre&&!f.returning)flash(c,x,y,q/.39,Math.min(s*.68,130),h,true);
 c.restore()
}
