import {widths,distress} from './eclipse-style.mjs?v=25';
const color=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
function sheet(w,h){
 const out=document.createElement('canvas');out.width=w;out.height=h;return out
}
function uniform(image,look){
 const id=look.armor,out=sheet(720,486),ctx=out.getContext('2d');
 ctx.drawImage(image,[0,725,1452][id],150,720,486,0,0,720,486);
 const data=ctx.getImageData(0,0,720,486),px=data.data;
 const [blue,coat,plate,trim]=['Scarf','Coat','Armor','Trim'].map(k=>color(look.colors[k]));
 for(let i=0;i<px.length;i+=4){
  const r=px[i],g=px[i+1],b=px[i+2],v=Math.max(r,g,b);
  if(!px[i+3]||v<16)continue;
  let dye,light;
  if(b>r*1.42&&b>g*1.24){dye=blue;light=b/182}
  else if(r>b+14&&g>b+5&&g>=.55*r){dye=trim;light=r/225}
  else if(r>g*1.34&&r>b*1.1){dye=coat;light=r/106}
  else {dye=plate;light=v/(id===0?184:206)}
  for(let n=0;n<3;n++)px[i+n]=light<1?light*dye[n]:dye[n]+(255-dye[n])*(light-1)
 }
 ctx.putImageData(data,0,0);
 return distress(out,look.wear||1,'uniform')
}
export function dialogueArt(art){
 let cache,key;
 return (speaker,look)=>{
  if(speaker===4)return null;
  if(speaker===6||speaker===7){
   const out=sheet(1024,724);
   out.getContext('2d').drawImage(art.comrades,speaker===6?0:1090,0,1080,724,0,0,1024,724);
   return out
  }
  const tag=JSON.stringify([look.form,look.armor,look.frame,look.colors,look.wear]);
  if(key===tag)return cache;
  const out=sheet(770,786),ctx=out.getContext('2d'),gear=uniform(art.collars,look);
  const breadth=widths[look.frame]*(look.form%2?.94:1);
  const left=385-360*breadth;
  ctx.drawImage(gear,left,300,720*breadth,486);
  // Use the exact dyed frontal head from the equipped hero. Tuck the chin
  // into the front fold while keeping the rear collar behind the hair.
  // Align each chin with the scarf seam, independent of hair volume.
  const offset=[-33,-31,-7,-34][look.form];
  ctx.drawImage(art.body.front,385-233+offset,3,466,466);
  ctx.save();ctx.translate(left,300);ctx.scale(breadth,1);
  ctx.beginPath();ctx.moveTo(220,81);ctx.lineTo(363,153);ctx.lineTo(503,83);
  ctx.lineTo(521,222);ctx.lineTo(196,222);ctx.closePath();ctx.clip();
  ctx.drawImage(gear,0,0);ctx.restore();
  key=tag;cache=out;return out
 }
}
