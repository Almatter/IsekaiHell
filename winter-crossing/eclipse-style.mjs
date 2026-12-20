export const dyes={
 Hair:['f4edde','faaf62','ca5245','8a5179','424675','292536','a1dade','538d79'],
 Eyes:['4bbcf4','55cf87','f6ae40','f14358','b78afb','7396b2','935539','dfedfa'],
 Skin:['ffdcca','ffbc90','e3a478','c6855b','ae6e52','935036','74422f','532f28'],
 Scarf:['3155dd','8a53c3','bf2341','de8933','1d9486','8acde2','eee9e0','333640'],
 Coat:['292535','234579','20575c','6f253e','805433','493571','979792','e6e2d9'],
 Armor:['f5debc','8ab8ce','b9bad2','d78b55','b74c43','70628b','435361','eceff5'],
 Trim:['edc474','b7ddf2','ffa35a','68f3dc','e46772','d6a5f5','ffffff','64667a']
};
export const presets=[
 ['Eclipse',0,0,1,0,0,0,0],['Blood oath',5,3,2,2,0,6,0],['Rime',6,7,0,6,1,7,1],
 ['Verdant',1,1,4,4,2,3,3],['Twilight',3,4,5,1,5,2,5],['Sun guard',4,2,3,3,6,7,2],['Nightfall',5,2,1,2,0,6,0],['Ash knight',0,3,2,2,0,2,1]
];
export const palette=i=>Object.fromEntries(Object.keys(dyes).map((k,j)=>[k,dyes[k][presets[i][j+1]]]));
export const forms=['Windswept','Bob','Veteran','High knot'];
export const profiles=['Balanced','Lean','Broad'];
export const widths=[1,.93,1.1];
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
function tint(px,i,col,v){
 for(let j=0;j<3;j++)px[i+j]=v<1?col[j]*v:col[j]+(255-col[j])*Math.min(1,v-1);
}
function face(im,index,side,colors,locks){
 const out=canvas(443,443),ctx=out.getContext('2d');
 ctx.drawImage(im,Math.round(index*443.5),side?444:0,443,443,0,0,443,443);
 const data=ctx.getImageData(0,0,443,443),px=data.data;
 const [hair,eyes,skin]=colors;
 const tips=locks?.getContext('2d').createImageData(443,443);
 for(let i=0;i<px.length;i+=4){
  if(px[i+3]<4)continue;
  const r=px[i],g=px[i+1],b=px[i+2],y=Math.floor(i/1772);
  if(b>r+6&&b>=g-8){
   tint(px,i,hair,(g*.66+b*.34)/174);
   if(tips){
    const x=i/4%443;
    // Only the trailing locks move. Preserve the temple, ear and jaw.
    const weight=Math.min(1,Math.max(0,(235-x)/78));
    if(weight){
     tips.data.set(px.subarray(i,i+4),i);tips.data[i+3]*=Math.min(1,weight*2);
     px[i+3]*=Math.min(1,(1-weight)*2)
    }
   }
  }
  else if(r>g*1.7&&r>b*1.55&&y>187&&y<277&&g<138)tint(px,i,eyes,r/200);
  else if(r>g+9&&g>b+5)tint(px,i,skin,(r*.55+g*.45)/225);
 }
 if(tips)locks.getContext("2d").putImageData(tips,0,0);
 ctx.putImageData(data,0,0);return out
}

// Equipment drawings end at the cuff. The glove always belongs to the grip.
const cuts=[
 [[96,8,160,316],[416,14,108,225],[948,9,204,311]],
 [[72,684,197,324],[412,690,116,221],[939,689,229,316]],
 [[88,348,175,314],[416,356,106,222],[952,350,191,308]]
];
// Atlas measured at 880 px wide. Each set is one painted costume, divided
// at its own belt line for independent weight and cloth follow-through.
const costumes=[
 [0,276,190,123],[288,567,494,120],[580,880,817,112]
];
function mantle(sheet,armor,colors,fit){
 const [l,r,axis,belt]=costumes[armor],scale=sheet.width/880;
 const w=Math.round((r-l)*scale),h=sheet.height;
 const out=canvas(w,h),ctx=out.getContext('2d');
 ctx.drawImage(sheet,-Math.round(l*scale),0);
 if(fit){
  const center=[362,1066,1790][armor];
  ctx.clearRect(0,0,w,belt*scale);
  ctx.drawImage(fit,center-300,0,600,724,(axis-l-54)*scale,0,108*scale,belt*scale+6)
 }
 const im=ctx.getImageData(0,0,w,h),px=im.data;
 for(let i=0;i<px.length;i+=4){
  if(px[i+3]<4)continue;
  const x=l+(i/4%w)/scale,y=Math.floor(i/4/w)/scale;
  const red=px[i],green=px[i+1],blue=px[i+2],v=Math.max(red,green,blue);
  if(v<12)continue;
  if(y<29&&x>axis-42)tint(px,i,colors[3],v/83);
  else if(red>blue+11&&green>blue+4&&green>red*.59)tint(px,i,colors[6],red/182);
  else if(red>green*1.52&&red>blue*1.22)tint(px,i,colors[3],red/100);
  else if(y<belt&&v>61&&x>axis-20)tint(px,i,colors[5],v/(armor===1?214:168));
  else tint(px,i,colors[4],v/63);
 }
 ctx.putImageData(im,0,0);
 return {fitted:!!fit,out,axis:(axis-l)*scale,belt:belt*scale,scale}
}
function cut(sheet,[x,y,w,h],colors,armor,kind){
 const out=canvas(w,h),ctx=out.getContext('2d');
 ctx.drawImage(sheet,x,y,w,h,0,0,w,h);
 const im=ctx.getImageData(0,0,w,h),px=im.data;
 for(let i=0;i<px.length;i+=4){
  const r=px[i],g=px[i+1],b=px[i+2],v=Math.max(r,g,b);
  if(px[i+3]<10||v<26)continue;
  if(kind===5)tint(px,i,colors[3],v/108);
  else if(kind===6)continue;
  else if(g>r+9&&b>r+11)tint(px,i,colors[3],b/95);
  else if(r>b+19&&g>b+5&&g>r*.64)tint(px,i,colors[6],r/212);
  else if(armor===1&&g>80&&b-r<72)tint(px,i,colors[5],g/208);
  else if(armor===0&&kind>=2&&r>b+8)tint(px,i,colors[4],r/140);
  else if(v>32)tint(px,i,colors[4],v/(armor===0?143:148));
 }
 ctx.putImageData(im,0,0);return out
}
export function wardrobe(art){
 let last;
 return look=>{
  const key=JSON.stringify([look.form,look.colors,look.armor,look.wear]);
  if(key!==last){
   const colors=Object.keys(dyes).map(k=>rgb(look.colors[k]));
   const armor=look.armor;
   const locks=canvas(443,443);
   art.body={armor,colors,locks,form:look.form,costume:mantle(art.mantles,armor,colors,look.form%2?art.cuirasses:null),head:face(art.visages,look.form,true,colors,locks),front:face(art.visages,look.form,false,colors),
    parts:[...cuts[armor],[387,131,85,122],[131,131,58,122]].map((rect,i)=>
      cut(i<3?art.limbs:art.base,rect,colors,armor,i+2))};
   const wear=look.wear||1,b=art.body;
   distress(b.front,wear,'portrait');distress(b.head,wear,'profile');
   distress(b.costume.out,wear,'coat');
   b.parts.forEach((part,i)=>distress(part,wear,i===3?'cloth':'gear'));
   last=key;
  }
  return art.body.front
 }
}

// Bake wear into the dyed surfaces once. Stable marks follow each joint.
export function distress(out,level,kind){
 const c=out.getContext('2d'),w=out.width,h=out.height;
 const wear=Math.min(4,Math.max(1,level|0)),face=kind==='portrait'||kind==='profile';
 let seed=1715+w*13+h;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.save();c.scale(w/440,h/440);c.globalCompositeOperation='source-atop';
 function stain(x,y,r,color){
  const wash=c.createRadialGradient(x,y,0,x,y,r);
  wash.addColorStop(0,color);wash.addColorStop(1,'transparent');
  c.fillStyle=wash;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function scar(x,y,l,slope,col){
  c.save();c.translate(x,y);c.rotate(slope);c.fillStyle=col;
  c.beginPath();c.moveTo(-l*.42,0);c.lineTo(1,-l*.059);c.lineTo(l*.58,-1);c.lineTo(-l*.22,l*.045);c.fill();c.restore()
 }
 if(face){
  const x=kind==='profile'?305:169;
  const cheek=kind==='profile'?301:277;
  stain(cheek,289,43,'#613424b8');
  scar(cheek,292,57,-.94,'#722628ed');
  scar(cheek+6,300,39,-1,'#943632c9');
  if(wear>1){
   stain(x+16,274,50,'#54243177');
   scar(x+22,318,56,.74,'#602028dd')
  }
  stain(x,295,54,'#542e2380');stain(x+19,265,34,'#3f25384a');
  scar(x,297,51,-.68,'#612126d9');scar(x+8,302,31,-.7,'#7d3032cc');
  if(wear>=3){stain(274,293,48,'#44293369');scar(272,298,36,.8,'#602326b5')}
 }else {
  stain(204,421,218,'#221715b0');
  for(let i=0;i<wear;i++){
   const x=[86,378,155,269][i],y=[143,210,327,97][i];
   stain(x,y,78,'#331c13b8');
   scar(x,y+3,83,-.73,'#ecd69c9c');scar(x,y,86,-.73,'#1a1317eb');
   scar(x+19,y-2,58,-.82,'#301b17d9')
  }
 }
 for(let i=0;i<(face?4:13)+wear*(face?3:9);i++){
  const x=face&&i%2?(kind==='profile'?293:155)+rand()*64-32:rand()*440;
  const y=face&&i%2?285+rand()*48:rand()*440;
  const size=face?20:40+rand()*29;
  stain(x,y,size,'#5233224d');
  for(let n=0;n<24;n++){
   const a=x+(rand()-rand())*size,b=y+(rand()-rand())*size;
   scar(a,b,1+rand()**3*(face?9:21),-.75+rand()*.45,n%6?'#27190fc4':'#d2b69a8c')
  }
  if(!face&&i%3===0){scar(x,y+2,47,-.94,'#eee5ce85');scar(x,y,50,-.94,'#100f17ed')}
 }
 if(['coat','cloth'].includes(kind)){
  c.globalCompositeOperation='destination-out';
  for(let i=0;i<9+3*wear;i++)scar(rand()*440,433,40+rand()*52,-1.1,'black')
 }
 c.restore();return out
}
