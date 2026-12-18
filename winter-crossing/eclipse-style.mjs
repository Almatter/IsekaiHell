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

// Equipment drawings end at the cuff. The glove always belongs to the grip.
const cuts=[
 [[517,10,223,375],[501,45,235,301],[96,8,160,316],[416,14,108,225],[948,9,204,311]],
 [[493,845,249,394],[483,863,259,362],[72,684,197,324],[412,690,116,221],[939,689,229,316]],
 [[508,429,232,382],[481,403,243,405],[88,348,175,314],[416,356,106,222],[952,350,191,308]]
];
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
  else if(armor===0&&kind>=2&&r>b+8)tint(px,i,colors[5],r/212);
  else if(v>32)tint(px,i,colors[4],v/(armor===0?143:148));
 }
 ctx.putImageData(im,0,0);return out
}
export function wardrobe(art){
 let last;
 return look=>{
  const key=JSON.stringify([look.form,look.colors,look.armor]);
  if(key!==last){
   const colors=Object.keys(dyes).map(k=>rgb(look.colors[k]));
   const armor=look.armor;
   art.body={armor,head:face(art.faces,look.form,true,colors),front:face(art.faces,look.form,false,colors),
    parts:[...cuts[armor],[387,131,85,122],[131,131,58,122]].map((rect,i)=>
      cut([art.coat,art.waist,art.limbs,art.limbs,art.limbs,art.base,art.base][i],rect,colors,armor,i))};
   last=key;
  }
  return art.body.front
 }
}
