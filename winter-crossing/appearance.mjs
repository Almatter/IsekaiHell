import {armorChoices,readArmor} from './saves.mjs?v=11';

function color(hue,spread,value) {
  const lane=hue/60;
  const mid=spread*(1-Math.abs(lane%2-1));
  const channels=[[spread,mid,0],[mid,spread,0],[0,spread,mid],[0,mid,spread],[mid,0,spread],[spread,0,mid]][Math.floor(lane)];
  return channels.map(channel=>Math.max(0,Math.min(255,value-spread+channel)));
}
export function recolor(image,armor,{heroRows=false,material}={}) {
  const look=readArmor(armor);
  const styles=Object.fromEntries(Object.entries(look).map(([part,id])=>[part,armorChoices[part].find(choice=>choice.id===id)]));
  if (look.cloak==='glacier'&&look.plate==='steel'&&look.trim==='brass') return image;
  const layer=document.createElement('canvas');
  layer.width=image.width;
  layer.height=image.height;
  const painter=layer.getContext('2d',{willReadFrequently:true});
  painter.drawImage(image,0,0);
  const pixels=painter.getImageData(0,0,layer.width,heroRows?Math.floor(layer.height*.75):layer.height);
  const data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],max=Math.max(r,g,b),spread=max-Math.min(r,g,b);
    if(!data[i+3] || max<33) continue;
    const hue=spread<1?0:((max===r?(g-b)/spread:max===g?(b-r)/spread+2:(r-g)/spread+4)*60+360)%360;
    let picked;
    const leather=material==='Light'&&hue>=10&&hue<34&&max<152&&spread>11;
    const cloth=material==='Cloth'&&spread<32&&max>42&&max<185;
    if(spread>=12&&hue>=143&&hue<=214) {
      if(look.cloak!=='glacier') picked=styles.cloak;
    } else if(hue>=34&&hue<=63&&spread>=25&&r<230) {
      if(look.trim!=='brass') picked=styles.trim;
    } else if(leather||cloth||(max>=84&&spread<=Math.max(20,max*.16))) {
      if(material==='Portrait'&&i<image.width*image.height*.32*4)continue;
      if(look.plate!=='steel') picked=styles.plate;
    }
    if(!picked) continue;
    const value=max*(1-(picked.shade??0));
    const saturation=picked.saturation===undefined?spread:Math.max(spread,value*.44)*picked.saturation;
    const [red,green,blue]=color(picked.hue,saturation,value);
    data[i]=red;data[i+1]=green;data[i+2]=blue;
  }
  painter.putImageData(pixels,0,0);
  return layer;
}
