// All positions are measured in the same half-size atlas space as the action keys.
// Grip, tip and distance for which the original blade overlaps the coat.
export const sockets={
 strike:[[91,103,185,177,33],[304,94,211,120],[602,95,695,96],[802,131,878,190],
 [119,248,11,229],[332,390,436,419],[561,251,606,195],[823,331,822,223]],
 pass:[[125,116,188,47],[289,111,253,36],[586,91,653,39],[807,135,882,164],
 [100,335,5,357],[285,339,341,398,61],[518,302,450,358,28],[727,329,659,384]],
 stride:[[109,109,7,156,69],[331,109,231,159,67],[552,105,456,161,68],[774,96,676,154,63],
 [109,325,8,376,68],[330,330,231,379,68],[552,325,455,383,68],[775,317,677,374,64]],
 flight:[[100,139,14,191,60],[323,116,231,172,48],[539,93,463,152,34],[760,84,687,139,35],
 [90,302,20,355,36],[320,357,232,400,50],[588,296,664,299],[805,345,872,411]]
};
export const arms=[
 ['Rotian service blade','sword',0,22,11,1,217,'Balanced five-cut chain with a rising finisher.'],
 ['Steibach greatsword','heavy',0,39,18,1.42,260,'Long, deliberate swings. Charged blows stagger armored foes.'],
 ['Rimecut dirk','dirk',1,15,7,.70,145,'Short, fast cuts. Get inside a harpoon’s reach.'],
 ['Valcori staff','staff',2,17,13,1.14,710,'Send a spark through the ranks. Charge to pierce.'],
 ['Draegath crossbow','crossbow',1,14,10,1.03,920,'Rapid bolts. Charge to shoot through the front line.']
];
export const combo=[0,1,6,7,2];
export function timing(cut,id){
 const tempo=arms[id][5],wind=[.085,.115,.165,.21,.105,0,.075,.13][cut]*tempo;
 return {wind,end:wind+[.143,.157,.24,.32,.185,0,.12,.155][cut]*tempo}
}
export const defaults=[0,1,2,3,4];
export const power=(i,stats)=>arms[i][3]+4*stats[arms[i][2]];
export function stripBlades(px,width,keys){
 for(const [x,y,u,v,overlap=0] of keys){
  const length=Math.hypot(u-x,v-y),dx=(u-x)/length,dy=(v-y)/length;
  for(let j=Math.max(0,Math.min(y,v)-16)*2;j<Math.min(px.length/(4*width),(Math.max(y,v)+16)*2);j++)
   for(let k=Math.max(0,Math.min(x,u)-16)*2;k<Math.min(width,(Math.max(x,u)+16)*2);k++){
    const along=(k/2-x)*dx+(j/2-y)*dy,off=(j/2-y)*dx-(k/2-x)*dy;
    if(along< -5&&along> -25&&Math.abs(off)<5&&x===91&&y===103){
     const p=(j*width+k)*4;
     if(px[p]>px[p+2]+10||along< -14)px[p+3]=0;
    }
    if(along<5||along>length+2||Math.abs(off)>(along<21?13:8.2))continue;
    const i=(j*width+k)*4;
    if(!px[i+3]||px[i+2]>px[i]+20)continue;
    if(along<overlap){px[i]=33;px[i+1]=30;px[i+2]=39}
    else px[i+3]=0;
   }
 }
}
export function drawArm(c,art,id,key,index,baseX,baseY,scale=1){

 const [x,y,u,v]=sockets[key][index];
 let angle=Math.atan2(v-y,u-x);
 const forward=key==='strike'&&index===2||key==='flight'&&index===6;
 c.save();c.translate((x-baseX)*scale,(y-baseY)*scale);
 if(id===4){
  const pitch=forward?0:key==='pass'&&index===0?.14:key==='pass'&&index===3?.04:key==='stride'||key==='pass'&&index===4?.22:key==='strike'&&index===7?-.63:.44;
  c.rotate(pitch);c.drawImage(art.bow,3,259,122,47,-35,-28,111,43)
 }else{
  if(id&&key==='strike'&&index===0)angle=.38;
  if(id===3&&key==='strike'&&index===0)angle=-1.13;
  if(id===3&&key==='stride')angle=2.84;
  if(id===3&&(forward||key==='pass'&&index===3))angle=-.03;
  if(id===3){
   c.rotate(angle+Math.PI/2);c.drawImage(art.props,725,5,186,713,-17,-111,34,148);
  }else{
   const heavy=id===1;
   if(heavy&&Math.sin(angle)>0){
    const limit=Math.max(.06,Math.min(1,((baseY-y)*scale-3)/143));
    if(Math.sin(angle)>limit)angle=Math.cos(angle)>0?Math.asin(limit):Math.PI-Math.asin(limit);
   }
   c.rotate(angle-Math.PI/2);
   if(!id)c.drawImage(art.props,27,14,211,695,-16,-19,32,131);
   else if(heavy)c.drawImage(art.props,285,13,215,697,-20,-29,40,174);
   else c.drawImage(art.props,530,201,173,458,-12,-16,25,74);
  }
 }
 c.restore();
 // Redraw the fingers above the handle at the original wrist, never over the guard.
 c.save();c.translate((x-baseX)*scale,(y-baseY)*scale);
 c.rotate(id===4?-.14:angle-Math.PI/2);
 c.drawImage(art.props,1902,340,260,216,-7,-6,14,12);
 c.restore()
}
