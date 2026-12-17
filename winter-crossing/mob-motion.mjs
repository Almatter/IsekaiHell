// Gameplay and the motion desk share these clocks and this renderer.
const bomb={contact:.42,end:.94,recover:.35,fuse:.94};
const hex={prepare:.38,contact:.85,follow:1.10,end:1.48,reach:380};
const cut={prepare:.28,contact:.49,follow:.63,end:.89,reach:76,recover:.34};
const pounce={prepare:.39,contact:.63,follow:.79,end:1.05,reach:86,recover:.22};
export const enemyTiming={cinder:bomb,hexer:hex,bandit:cut,horde:pounce};
const unit=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{const u=unit(t);return u*u*(3-2*u)};
const tracks=new WeakMap();
const baseline=[233,234,233,234,234,231,234,231,226,223,226,223,229,229,229,226];
const hips=[129,126,129,132,129,130,130,130,129,140,123,128,128,126,129,128];
let layer;
function drawKey(g,images,type,key,opacity){
  const vertical=key>=16,i=key%16;
  const art=Array.isArray(images)?images[vertical?1:0]:images;
  const h=type==='cinder'?109:type==='hexer'?144:type==='horde'?(vertical?138:i>=12?166:148):136;
  const ground=type==='cinder'?baseline[i]:228;
  const pivot=type==='bandit'&&!vertical?hips[i]:128;
  const w=h/256;
  g.globalAlpha=opacity;
  g.drawImage(art,i%4*256,Math.floor(i/4)*256,256,256,-pivot*w,-ground*w,h,h);
}
function paint(g,images,type,v,now){
  const t=smooth((now-v.start)/v.duration);
  // A fast strike needs a sharp silhouette. Crossfading across the entire
  // reach draws two heads and a second arm through the contact frame.
  if(v.cut){
    drawKey(g,images,type,v.key,g.globalAlpha);return;
  }
  if(t>=1||v.previous===v.key){
    drawKey(g,images,type,v.key,g.globalAlpha);return;
  }
  const l=layer??=Object.assign(document.createElement('canvas'),{width:384,height:336}).getContext('2d');
  l.setTransform(2,0,0,2,192,310);l.clearRect(-96,-155,192,168);
  l.globalCompositeOperation='lighter';
  drawKey(l,images,type,v.previous,1-t);
  drawKey(l,images,type,v.key,t);
  g.drawImage(l.canvas,-96,-155,192,168);
}
export function facing(dx,dy,last){
  const x=Math.abs(dx),y=Math.abs(dy);
  if(x+y<.01)return last??0;
  const lateral=last===1||last===3;
  return x>y*(last==null?1:lateral?.78:1.28)?dx>0?1:3:dy>0?0:2;
}
export function drawMob(g,images,e,x,y,now){
  const type=e.type,a=enemyTiming[type],imp=type==='cinder',witch=type==='hexer',caster=imp||witch;
  const wolf=type==='horde',dead=e.hp<=0,t=e.swing,attacking=t>=0&&!dead;
  let v=tracks.get(e);
  const reset=!v||v.type!==type||now<v.time||now-v.time>.3;
  if(reset){
    v={type,time:now,d:facing(e.dx,e.dy),phase:0,pace:0,tilt:0,lift:0,shift:0,previous:0,key:0,start:now-1,duration:.04};
    tracks.set(e,v);
  }
  const dt=Math.min(.055,now-v.time);v.time=now;
  const speed=dead||attacking||e.hurt>0?0:Math.hypot(e.vx,e.vy);
  if(!dead&&(!attacking||t<a.contact*.42))v.d=facing(e.dx,e.dy,v.d);
  const d=v.d,vertical=d===0||d===2,flip=!caster&&!vertical&&d===1;
  const follow=1-Math.exp(-27*dt);
  v.pace+=(unit((speed-5)/48)-v.pace)*(reset?1:follow);
  // A planted step is the unit of travel, not a fraction of a network update.
  const hz=imp?.75+speed/115:wolf?.67+speed/117:.58+speed/122;
  v.phase=(v.phase+dt*Math.min(2.48,hz)*v.pace)%1;
  const phase=v.phase,beat=phase*Math.PI*2,passing=Math.sin(beat);
  const verticalRow=d===2?20:16;
  const idle=caster?d:vertical?verticalRow:8;
  let key=idle,tilt=0,lift=0,shift=0,duration=.052;
  const dir=vertical?0:caster?e.dx:-1;
  const breath=Math.sin(now*3.1+(e.index||0)*1.4);
  const fall=smooth(1-e.dead/.31);
  if(dead){
    if(caster){tilt=fall*1.43;shift=-fall*20;}
    else key=fall<.2?9:fall<.68?10:11;
    duration=.064;
  }else if(e.hurt>0){
    // Collapse and death are never valid live reactions.
    const recoil=smooth(e.hurt/.32);
    if(!caster&&!vertical&&e.hurt>.1)key=9;
    tilt=-dir*.22*recoil;lift=3*recoil;duration=.034;
  }else if(attacking){
    const prepare=a.contact*(caster?.35:.44),fire=a.contact-.047;
    const strain=smooth(t/prepare),strike=smooth((t-a.contact+.145)/.15);
    const recovery=smooth((t-a.contact-.105)/(a.end-a.contact-.105));
    const weight=strain*(1-recovery);
    if(caster){
      if(t>=fire&&recovery<.7)key=12+d;
      else if(t>=prepare*.46&&t<fire)key=8+d;
    }else{
      const row=vertical?verticalRow+8:4;
      if(t>=fire&&t<a.follow)key=row+2;
      else if(t>=a.follow&&recovery<.86)key=row+3;
      else if(t>=prepare*.55&&t<fire){
        // The side bandit's old second drawing contains a detached blade.
        key=row+Number((vertical||wolf)&&t>fire-.105);
      }
    }
    tilt=dir*(strike*.185-.078)*weight;
    shift=dir*(strike*13-5)*weight;
    lift=wolf?15*Math.sin(Math.PI*unit((t-a.prepare)/(a.contact-a.prepare))):0;
    lift-=3*(1-strike)*weight;
    duration=key===(caster?12+d:(vertical?verticalRow+8:4)+2)?.046:.055;
  }else{
    const stride=Math.floor(phase*4)%4;
    const run=e.alert&&speed>110;
    if(v.pace>.29){
      if(imp)key=d+(stride%2===0?4:0);
      else if(witch)key=d+4;
      else key=(vertical?verticalRow:run?12:0)+stride;
    }
    tilt=dir*((run?.063:.021)*v.pace+.018*breath)+passing*v.pace*(vertical?.034:.017);
    lift=passing*passing*v.pace*(run?4:2);
    shift=vertical?passing*2.1*v.pace:0;
    duration=.041;
  }
  if(witch&&!dead)lift+=9+4*Math.sin(now*4.5)+v.pace*2;
  if(reset)v.key=v.previous=key;
  if(key!==v.key){
    v.cut=attacking&&!caster&&(t>=a.contact-.05||v.key%4===2);
    if(now-v.start>v.duration*.5)v.previous=v.key;
    v.key=key;v.start=now;v.duration=duration;
    if(attacking&&t>a.contact-.047&&t<=a.contact+.055)v.start=Math.min(now,now-t+a.contact-.047);
  }
  const k=reset?1:1-Math.exp(-(attacking?52:33)*dt);
  v.lift+=(lift-v.lift)*k;v.shift+=(shift-v.shift)*k;v.tilt+=(tilt-v.tilt)*k;
  g.save();g.translate(x,y);if(flip)g.scale(-1,1);
  g.translate(v.shift,-v.lift);g.rotate(v.tilt);
  if(dead)g.globalAlpha*=e.drop?.9:.62;
  if(type==='bandit'&&!vertical&&v.pace>.35&&!attacking&&!dead&&e.hurt<=0)runner(g,images[0],v,e);
  else paint(g,images,type,v,now);
  g.restore();
}

// Rigid cutout joints sampled from the bandit atlas. Feet plant in world space
// for the support half of the stride. The mantle stays attached above the hips.
let banditParts;
function parts(art){
  if(banditParts)return banditParts;
  const cut=points=>{
    const c=Object.assign(document.createElement('canvas'),{width:256,height:256});
    const g=c.getContext('2d');g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.closePath();g.clip();g.drawImage(art,0,0);return c;
  };
  banditParts=[
    cut([[0,0],[255,0],[255,169],[195,169],[176,158],[163,179],[153,163],[135,156],[111,155],[99,152],[0,152]]),
    cut([[103,138],[136,146],[130,163],[112,194],[88,188],[92,176]]),
    cut([[85,182],[116,186],[101,214],[76,214]]),
    cut([[83,207],[102,210],[95,233],[58,230],[58,208]])
  ];
  return banditParts;
}
function runner(g,art,v,e){
  const [coat,thigh,boot,foot]=parts(art);
  const run=unit((Math.hypot(e.vx,e.vy)-75)/86);
  const phase=v.phase,stroke=Math.cos(phase*Math.PI*4);
  const cy=151+run*2-stroke*1.4,base=126;
  const stance=.57-.17*run;
  function leg(far){
    const t=(phase+(far?.5:0))%1;
    const u=unit((t-stance)/(1-stance));
    const air=Math.sin(Math.PI*u);
    const span=29+run*14;
    const reach=t<stance?(2*t/stance-1):Math.cos(u*Math.PI);
    const x=base+span*reach, y=213-air*(15+run*23);
    const dx=x-base,dy=y-cy,d=Math.hypot(dx,dy);
    const r=Math.min(77,d),a=(44*44-34*34+r*r)/(2*r);
    const bend=Math.sqrt(Math.max(0,44*44-a*a));
    const kx=base+(a*dx-bend*dy)/d,ky=cy+(a*dy+bend*dx)/d;
    g.save();g.translate(base,cy);
    g.rotate(Math.atan2(ky-cy,kx-base)-Math.atan2(40,-18));
    g.drawImage(thigh,-120,-145);g.restore();
    g.save();g.translate(kx,ky);
    g.rotate(Math.atan2(y-ky,x-kx)-Math.atan2(31,-14));
    g.drawImage(boot,-102,-186);g.restore();
    g.save();g.translate(x,y);g.rotate(-.19-air*(.23+.55*run));g.drawImage(foot,-88,-213);g.restore();
  }
  g.save();g.translate(0,1);g.scale(136/256,136/256);g.translate(-128,-228);
  leg(true);leg(false);
  g.save();g.translate(base,cy);
  g.rotate(-run*.105+.038*Math.sin(phase*Math.PI*2));
  g.drawImage(coat,-base,-149);g.restore();g.restore();
}
