import {sockets,stripBlades} from './eclipse-arms.mjs?v=5';
// Attachment coordinates are authored in half-resolution sprite-sheet space.
// Jaw root x/y, pitch, upper edge of the collar under the original hair.
const anchors={
 strike:[[104,36,5,68,47],[369,84,19,320,71],[571,86,17,525,78],[803,77,24,764,62],
 [102,286,-18,58,305],[327,341,21,292,326],[540,284,-26,501,299],[799,304,6,754,305]],
 pass:[[120,77,8,77,78],[353,80,15,301,74],[554,80,9,513,77],[786,97,21,733,83],
 [194,335,20,139,321],[290,286,-48,255,313],[585,278,18,545,261],[791,291,9,750,291]],
 stride:[[164,62,13],[387,62,14],[606,55,13],[829,49,14],[164,276,14],[387,278,14],[606,277,14],[829,270,14]],
 flight:[[166,107,9],[382,80,15],[586,45,15],[811,45,13],[142,262,14],[384,324,12],[560,288,10],[790,304,30]]
};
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
 ['Verdant',1,1,4,4,2,3,3],['Twilight',3,4,5,1,5,2,5],['Sun guard',4,2,3,3,6,7,2]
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
function face(im,index,side,colors){
 const out=canvas(443,443),ctx=out.getContext('2d');
 ctx.drawImage(im,Math.round(index*443.5),side?444:0,443,443,0,0,443,443);
 const data=ctx.getImageData(0,0,443,443),px=data.data;
 const [hair,eyes,skin]=colors;
 for(let i=0;i<px.length;i+=4){
  if(px[i+3]<4)continue;
  const r=px[i],g=px[i+1],b=px[i+2],y=Math.floor(i/1772);
  if(b>r+6&&b>=g-8)tint(px,i,hair,(g*.66+b*.34)/174);
  else if(r>g*1.7&&r>b*1.55&&y>194&&y<268&&g<86)tint(px,i,eyes,r/200);
  else if(r>g+9&&g>b+9)tint(px,i,skin,(r*.55+g*.45)/225);
 }
 ctx.putImageData(data,0,0);return out
}
// Remove isolated antialias flecks left outside the new head and grip.
function clean(image){
 const {data,width:w}=image,seen=new Uint8Array(data.length/4),queue=new Uint32Array(seen.length);
 for(let start=0;start<seen.length;start++){
  if(seen[start]||data[start*4+3]<22)continue;
  queue[0]=start;seen[start]=1;let len=1;
  for(let i=0;i<len;i++){
   const p=queue[i];
   for(let dy=-w;dy<=w;dy+=w)for(let j=p+dy-1;j<=p+dy+1;j++){
    if(!seen[j]&&data[j*4+3]>=22){seen[j]=1;queue[len++]=j}
   }
  }
  if(len<130)for(let j=0;j<len;j++)data[queue[j]*4+3]=0;
 }
}
// Near shoulder and sword belt, in pose space. Fit the cuirass along the
// spine and articulate the skirt separately so it follows the trailing leg.
const fittings={
 strike:[[88,47,107,81],[330,79,308,116],[548,89,515,119],[776,81,751,118],
 [104,296,115,337],[301,345,261,368],[531,296,552,337],[781,311,772,353]],
 pass:[[101,87,99,127],[316,81,304,119],[535,89,511,122],[759,98,734,130],
 [159,332,122,348],[295,297,333,328],[551,273,519,300],[762,298,733,337]],
 stride:[],flight:[[138,108,110,132],[352,81,320,111],[561,53,535,87],[785,53,756,82],
 [115,269,87,300],[356,330,321,353],[541,298,510,329],[770,306,749,341]]
};
fittings.stride=anchors.stride.map(([x,y])=>[x-26,y+3,x-56,y+39]);
function tailor(art,look,colors){
 if(!look.armor)return;
 const heavy=look.armor===1;
 function piece(sheet,x,y,w,h){
  const out=canvas(w,h),ctx=out.getContext('2d');
  ctx.drawImage(art[sheet],x,y,w,h,0,0,w,h);
  const im=ctx.getImageData(0,0,w,h),px=im.data;
  for(let i=0;i<px.length;i+=4){
   const r=px[i],g=px[i+1],b=px[i+2];
   if(!px[i+3]||Math.max(r,g,b)<40)continue;
   if(r>b+22&&g>b+8)tint(px,i,colors[6],r/215);
   else if(g>r+11&&b>r+10)tint(px,i,colors[3],b/100);
   else if(heavy&&g>98&&b-r<76)tint(px,i,colors[5],g/211);
   else if(b>r+6)tint(px,i,colors[4],b/(heavy?145:120));
  }
  ctx.putImageData(im,0,0);return out
 }
 return {
  coat:piece('coat',...(heavy?[493,845,249,394]:[508,429,232,382])),
  skirt:piece('waist',...(heavy?[483,863,259,362]:[481,403,243,405]))
 }
}
function dress(ctx,key,n,look,kit,source){
 if(!kit)return;
 const [x,y,h,k]=fittings[key][n],plate=look.armor===1;
 ctx.save();ctx.scale(2,2);ctx.translate(x,y);
 ctx.rotate(Math.atan2(x-h,k-y));
 const l=Math.hypot(h-x,k-y);
 ctx.save();ctx.translate(0,l-3);
 ctx.rotate(key==='stride'||key==='flight'?.54:n===0&&key==='strike'?.09:.36);
 ctx.drawImage(kit.skirt,plate?-21:-24,0,plate?36:41,plate?39:73);
 ctx.restore();
 ctx.drawImage(kit.coat,plate?-15:-12,-15,plate?41:36,l+20);
 ctx.restore();
 // Recover the foreground glove over the new armor.
 const [gx,gy,tx,ty]=sockets[key][n];
 ctx.save();ctx.scale(2,2);ctx.translate(gx,gy);ctx.rotate(Math.atan2(ty-gy,tx-gx));
 const path=new Path2D();path.ellipse(-2,0,10,8,0,0,2*Math.PI);

 ctx.clip();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(source,0,0);ctx.restore()
}
export function wardrobe(art){
 const sources={};
 for(const [k,points] of Object.entries(anchors)){
  const im=art[k],out=canvas(im.width,im.height),ctx=out.getContext('2d');
  ctx.drawImage(im,0,0);const image=ctx.getImageData(0,0,out.width,out.height),px=image.data;
  const channels=new Uint8Array(px.length/4),light=new Float32Array(channels.length);
  for(let n=0;n<points.length;n++){
   const [x,y,deg,left=x-49,top=y-2]=points[n];
   // Preserve collar, scarf, weapons and shoulder beneath the replacement head.
   for(let j=Math.max(0,y*2-76);j<(Math.max(y,top)+3)*2;j++)for(let u=left*2;u<(x+19)*2;u++){
    const i=4*(j*out.width+u),a=u/2-x,b=j/2-y;
    if(px[i+2]>px[i]+28)continue;
    if(k==='strike'&&n===0){
     // Keep the curved top edge of the pauldron intact below the hair.
     const edge=a< -24?10:a< -19?6:3;
     if(b<edge&&(!a||a< -9||b<1))px[i+3]=0;
     continue
    }
    if(a< -15&&b>(top-y)*(-a-15)/Math.max(1,x-left-15)-4)continue;
    if(a< -22&&b< -3&&px[i]<44)continue;
    if(b<0||a< -12&&b<top-y)px[i+3]=0;
   }
  }
  for(let n=0,i=0;i<px.length;n++,i+=4){
   if(px[i+3]<5)continue;
   const r=px[i],g=px[i+1],b=px[i+2],v=Math.max(r,g,b);
   if(b>r+23&&b>g+11){channels[n]=3;light[n]=v/190}
   else if(r>100&&r>b+20&&g>b+8){
    const plate=r>163&&r-b<86&&g>137;
    channels[n]=plate?5:6;light[n]=r/(plate?230:206)
   }else if(v>17&&v<104&&b>=r-10){channels[n]=4;light[n]=(v-13)/56}
  }
  clean(image);

  stripBlades(px,out.width,sockets[k]);clean(image);
  sources[k]={out,ctx,disarmed:px.slice(),channels,light,image};
 }
 let last='',front;
 return look=>{
  const key=JSON.stringify([look.form,look.armor,look.colors]);
  if(key===last)return front;
  last=key;
  const colors=Object.keys(dyes).map(k=>rgb(look.colors[k]));
  front=face(art.faces,look.form,false,colors);
  const kit=tailor(art,look,colors);
  const head=face(art.faces,look.form,true,colors);
  for(const [k,{out,ctx,disarmed,channels,light,image}] of Object.entries(sources)){
   const px=image.data;px.set(disarmed);
   for(let j=0;j<channels.length;j++)if(channels[j])tint(px,j*4,colors[channels[j]],light[j]);
   ctx.putImageData(image,0,0);
   if(kit){
    const source=canvas(out.width,out.height);
    source.getContext('2d').putImageData(image,0,0);
    anchors[k].forEach((_,n)=>dress(ctx,k,n,look,kit,source));
   }
   for(const [x,y,angle] of anchors[k]){
    ctx.save();ctx.translate(x*2,y*2);ctx.rotate(angle*Math.PI/180);
    const m=look.form===2?63:66;
    ctx.drawImage(head,-m*.63,-m*.81,m,m);ctx.restore();
   }
   art[k]=out;
  }
  return front;
 }
}
