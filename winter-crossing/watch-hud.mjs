// The facets share the cut corners and metal inlay of the command menus.
export function vitals(c,name,rows,reserve){
 c.save();c.textAlign='left';c.textBaseline='alphabetic';c.direction='ltr';
 const plate=(x,y,w,h,cut,fill,edge)=>{
  c.beginPath();c.moveTo(x+cut,y);c.lineTo(x+w,y);c.lineTo(x+w-cut,y+h);c.lineTo(x,y+h);c.lineTo(x,y+cut);c.closePath();
  c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.stroke()}
 };
 c.lineWidth=1.2;
 plate(17,6,293,27,10,'#081627ed','#bc995b');
 c.fillStyle='#ffe3a4';c.font='bold 17px Georgia';c.fillText(name,48,25,233);
 c.translate(32,19);c.rotate(Math.PI/4);c.strokeStyle='#efbf73';c.strokeRect(-7,-7,14,14);c.fillStyle='#73e3ff';c.fillRect(-4,-4,8,8);c.rotate(-Math.PI/4);c.translate(-32,-19);
 rows.forEach(([label,value,total],i)=>{
  const y=36+i*24,w=286-18*i;
  const [dark,base,rim]=[['#6b1026','#ce2649','#ff9390'],['#055445','#0c997b','#8bffbf'],['#163678','#197edb','#82eaff']][i];
  plate(17,y,w,21,9,'#061122f7','#7599ac');
  const g=c.createLinearGradient(0,y,0,y+21);
  g.addColorStop(0,rim);g.addColorStop(.24,base);g.addColorStop(1,dark);
  c.save();c.beginPath();c.rect(54,y,(w-43)*Math.max(0,Math.min(1,value/total)),21);c.clip();
  plate(54,y+3,w-41,15,7,g);
  c.fillStyle='#ffffff52';c.fillRect(59,y+4,w-57,1);
  c.restore();
  plate(19,y+1,41,19,9,'#0c2235',rim);
  c.font='bold 14px system-ui';c.fillStyle=rim;c.fillText(label,24,y+15);
  if(i===1){c.fillStyle='#fff0c9';c.fillRect(54+(w-43)*reserve/100,y+2,2,6)}
  c.save();c.fillStyle='white';c.textAlign='right';c.shadowColor='#000';c.shadowBlur=4;
  c.font='bold 14px system-ui';c.fillText(Math.floor(value)+' / '+total,w-3,y+16);c.restore()
 });
 c.restore()
}

export function watchBell(c,width,t,from,to,sound){
 const count=from-to,beat=.67,elapsed=t.time,step=Math.min(count,Math.floor(elapsed/beat));
 const tail=elapsed-count*beat;
 if(tail>1.6)return false;
 if(step!==t.last){sound('marchBeat',step,step===count);t.last=step}
 const punch=Math.exp(-7*(elapsed-step*beat));
 c.save();c.translate(width/2,98);c.globalAlpha=Math.min(1,(1.6-tail)/.74);
 const w=Math.min(348,width*.29);
 const shade=c.createLinearGradient(-w,0,w,0);
 for(const [f,col] of [[0,'#16000700'],[.28,'#20040bed'],[.5,'#0d050bfa'],[.72,'#20040bed'],[1,'#16000700']])shade.addColorStop(f,col);
 c.fillStyle=shade;c.fillRect(-w,-58,w*2,116);
 for(const sign of [-1,1]){
  c.save();c.scale(sign,1);c.fillStyle='#ed8e60';
  for(const y of [-49,49]){
   c.beginPath();c.moveTo(0,y-1);c.lineTo(w*.94,y);c.lineTo(0,y+1);c.fill()
  }
  for(let i=0;i<3;i++){
   c.save();c.translate(w*(.64+i*.065),0);c.rotate(Math.PI/4);c.globalAlpha*=1-i*.26;c.fillRect(-5,-5,10,10);c.restore()
  }
  c.restore()
 }
 c.textAlign='center';c.textBaseline='middle';
 c.scale(1+punch*.13,1+punch*.13);c.font='900 62px Georgia';
 const text='HORDE  '+(from-step);
 c.shadowBlur=15+14*punch;c.shadowColor='#ff2100';c.lineWidth=4;c.strokeStyle='#270006';c.strokeText(text,0,2,w*1.13);
 const fire=c.createLinearGradient(0,-29,0,31);
 fire.addColorStop(0,'#fff9d9');fire.addColorStop(.48,'#ffbc84');fire.addColorStop(1,'#e73127');
 c.fillStyle=fire;c.fillText(text,0,2,w*1.13);c.restore();return true
}
