// Field presentation runs off the combat clock. No simulation state or network authority here.
const unit=n=>Math.min(1,Math.max(0,n));
const mix=(a,b,x)=>a+(b-a)*x;
let driftX=0,driftY=0,last=0,cut=null,portrait=null,portraitKey='',hits=0,until=0;
const notes=[],echoes=[];
let nextEcho=0,light=null,lightKey='';
export function afterimage(g,sprite,x,y,now,travel){
  for(let i=echoes.length-1;i>=0;i--){
    const e=echoes[i],age=(now-e.time)/.18;
    if(age>=1)continue;
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=.39*(1-age);
    g.drawImage(e.layer,e.x-192,e.y-206,384,228);g.restore();
  }
  if(travel&&now>=nextEcho){
    const e=echoes.length<3?{layer:Object.assign(document.createElement('canvas'),{width:384,height:228})}:echoes.shift();
    const ink=e.layer.getContext('2d');
    ink.globalCompositeOperation='copy';ink.drawImage(sprite,0,0,384,228);
    ink.globalCompositeOperation='source-atop';ink.fillStyle='#18bdff8c';ink.fillRect(0,0,384,228);
    echoes.push(Object.assign(e,{x,y,time:now}));nextEcho=now+.055;
  }
}
export function atmosphere(g,v,theme){
  const {width:w,height:h,scale}=v,key=[w,h,scale,theme].join('/');
  g.save();g.setTransform(scale,0,0,scale,0,0);
  if(lightKey!==key){
    light=g.createRadialGradient(w*.49,h*.48,Math.min(w,h)*.23,w*.5,h*.5,Math.hypot(w,h)*.52);
    light.addColorStop(0,'#071d3900');light.addColorStop(.64,'#05173313');
    light.addColorStop(1,theme==='hunt'?'#17083299':theme==='raid'?'#120d2388':'#02152e80');
    lightKey=key;
  }
  g.fillStyle=light;g.fillRect(0,0,w,h);g.restore();
}
export function resetField(){
  echoes.length=nextEcho=0;last=until=driftX=driftY=hits=notes.length=0;cut=null;
}
export function frameField(c,p,w,h,world,now,still,cinematic){
  const dt=Math.min(.08,now-last);last=now;
  const moving=!still&&!cinematic;
  const k=1-Math.exp(-Math.max(0,dt)*7);
  const lead=p.action?56:p.sprint?76:32;
  driftX=moving?mix(driftX,p.dx*lead+p.vx*.083,k):0;
  driftY=moving?mix(driftY,p.dy*lead+p.vy*.065,k):0;
  if(!cinematic)c.zoom=Math.max(w/world.width,h/world.height,Math.min(Math.max(w/1160,h/815,.56),w/630));
  c.w=w/c.zoom;c.h=h/c.zoom;
  c.x=Math.max(0,Math.min(world.width-c.w,p.x+driftX-c.w*.5));
  c.y=Math.max(0,Math.min(world.height-c.h,p.y+driftY-c.h*.55));
}
export function announceArt(p,wardrobe,name,grade,now){
  if(!wardrobe||!name)return;
  const key=JSON.stringify([p.gear,p.portrait,p.face,p.armor]);
  if(key!==portraitKey){
    portrait??=Object.assign(document.createElement('canvas'),{width:820,height:897});
    wardrobe.preview(portrait,{armor:p.armor,portrait:p.portrait,face:p.face},{gear:p.gear},true);
    portraitKey=key;
  }
  cut={name,grade,start:now};
}
export function contact(e,amount,kind,now,local=false){
  if(kind==='hurt')until=0;
  if(local){hits=now<until?hits+1:1;until=now+1.45;}
  if(notes.length>=16)notes.shift();
  notes.push({x:e.viewX??e.x,y:e.viewY??e.y,n:amount,kind,start:now,side:notes.length%2?1:-1});
}
export function paintContact(g,now,still){
  g.save();g.textAlign='center';g.lineJoin='round';g.lineWidth=4;g.strokeStyle='#10132a';
  for(let i=notes.length-1;i>=0;i--){
    const m=notes[i],t=(now-m.start)/.68;
    if(t>=1){notes.splice(i,1);continue;}
    const x=m.x+m.side*(still?26:19+30*t),y=m.y-111-(still?0:45*(1-(1-t)**3));
    g.globalAlpha=unit((1-t)*3);
    g.fillStyle=m.kind==='hurt'?'#ff9c96':m.kind==='counter'?'#87ffff':m.kind==='break'?'#ffd069':'#fff6dd';
    g.font='italic 900 '+(m.kind?27:22)+'px Georgia';
    const str=m.n?String(m.n):'◆';
    g.strokeText(str,x,y);g.fillText(str,x,y);
    if(m.kind&&m.kind!=='hurt'){
      g.font='bold 12px system-ui';
      const tag=m.kind.toUpperCase();
      g.strokeText(tag,x,y-24);g.fillText(tag,x,y-24);
    }
  }
  g.restore();
}
function plaque(g,w,h){
  g.beginPath();g.moveTo(0,h);g.lineTo(12,0);g.lineTo(w,0);g.lineTo(w-12,h);g.closePath();
}
export function bossBar(g,b,e,x,y,now,opening,zoom){
  const wind=e.swing>=0&&e.swing<b.contact;
  const ratio=unit(e.hp/Math.max(1,e.maxHP||e.seenHP||e.hp));
  g.save();g.translate(x,y);g.scale(Math.max(.88,Math.min(1.35,1/zoom)),Math.max(.88,Math.min(1.35,1/zoom)));
  g.translate(-108,-31);
  const edge=opening?'#81fff6':wind?'#ffad74':'#e8c984';
  plaque(g,216,36);g.fillStyle='#060e20eb';g.fill();g.strokeStyle=edge;g.stroke();
  g.fillStyle=edge;g.font='bold 13px Georgia';g.textAlign='center';
  g.fillText(e.openUntil>now?'✦  ART LINK  ✦':opening?'✦  COUNTER  ✦':wind?b.tell.toUpperCase():b.name.toUpperCase(),108,16,175);
  g.fillStyle='#412036';g.fillRect(15,22,186,6);
  const hp=g.createLinearGradient(0,22,0,28);hp.addColorStop(0,'#ffd5a0');hp.addColorStop(.4,'#ff705f');hp.addColorStop(1,'#c22753');
  g.fillStyle=hp;g.fillRect(15,22,186*ratio,6);
  g.fillStyle='#071123';for(let i=1;i<5;i++)g.fillRect(15+186*i/5,22,2,6);
  if(wind){g.fillStyle=edge;g.fillRect(15,31,186*unit(e.swing/b.contact),2);}
  g.restore();
}
export function overlay(g,view,now,still){
  const {width:w,height:h,scale}=view;
  g.save();g.setTransform(scale,0,0,scale,0,0);
  if(hits>=2&&now<until){
    const x=w-22,y=Math.max(90,h*.30);
    g.textAlign='right';g.lineWidth=4;g.strokeStyle='#0c1425';
    g.font='italic bold 28px Georgia';g.fillStyle=hits>=5?'#ffda86':'#d6fbff';
    const label=hits+' hits';
    g.strokeText(label,x,y);g.fillText(label,x,y);
    g.fillRect(x-74,y+7,74*unit((until-now)/1.45),2);
  }
  if(cut){
    const t=(now-cut.start)/1.08;
    if(t>=1)cut=null;
    else{
      const k=Math.min(1,w/630,h/530);
      g.globalAlpha=unit(t*10)*unit((1-t)*4);
      g.translate(still?10:10-140*(1-unit(t*7))**3,h*(w<h?.66:.76));
      g.scale(k,k);
      plaque(g,355,73);g.fillStyle='#07142beb';g.fill();g.strokeStyle='#ffe3a9';g.lineWidth=2;g.stroke();g.clip();
      const wash=g.createLinearGradient(0,0,185,0);wash.addColorStop(0,'#60cbe6');wash.addColorStop(1,'#2c419800');
      g.fillStyle=wash;g.fillRect(0,0,185,73);
      g.drawImage(portrait,0,0,820,680,still?-23:-29+12*t,-14,160,134);
      g.textAlign='left';g.font='bold 12px system-ui';g.fillStyle='#94edff';g.fillText('◆   GRADE  '+cut.grade+'   /   ART',126,26);
      g.font='italic bold 21px Georgia';g.fillStyle='#fff0cd';g.fillText(cut.name,125,53,203);
    }
  }
  g.restore();
}
