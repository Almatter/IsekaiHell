// The row order matches hag-court.webp. Times are in attack-clock seconds.
const court=[
  ['Ironhorn','Crushing fist',309,186,.73,1.33,.32,105,132],
  ['Rimefang','Ice pounce',274,174,.69,1.26,.27,178,196],
  ['Thornmist','Venom bloom',451,202,.81,1.46,.52,347,150],
  ['Powder Baron','Chain blast',295,164,.61,1.14,.58,340,134],
  ['Bellwether','Death knell',337,193,.95,1.62,.54,350,119],
  ['Winter’s Masque','False stars',366,210,.86,1.51,.49,350,177]
].map(([name,tell,h,height,contact,end,recover,range,speed],row)=>({
  name,tell,row,height,scale:height/h,contact,end,recover,range,speed,
  prepare:row===1?.42:.54,follow:contact+.17,reach:row===0?96:91,
  float:row===2||row>=4
}));
export function lord(e,night){
  if(e.id==='western-0')return court[0];
  if(e.id==='bellwether-0')return court[4];
  if(e.id==='keeper-0'&&night===30)return court[5];
  if(e.id==='keeper-0'||e.id?.startsWith('warden-'))return court[e.type==='horde'?1:e.type==='hexer'?2:3];
}

// Use locked aim throughout the cast. Each effect travels via the host's normal messages.
export function invoke(e,b,fire,fuse){
  const x=e.aimX,y=e.aimY,side=e.turn%2?1:-1,late=e.hp<e.maxHP*.5;
  const spot=(along,across,delay,kind='fire')=>fuse(x+along*e.dx-across*e.dy,y+along*e.dy+across*e.dx,delay,kind==='fire'?e:null,false,kind);
  const fan=angles=>angles.forEach(offset=>{
    const a=Math.atan2(e.dy,e.dx)+offset;
    fire({...e,dx:Math.cos(a),dy:Math.sin(a)},'hex');
  });
  switch(b.row){
    case 0:
      if(late&&side<0)spot(0,0,1.15,'echo');
      break;
    case 1:
      if(side<0||late)for(const s of [-1,1])spot(-54,124*s,.93,'ice');
      break;
    case 2:
      spot(0,0,1,'venom');
      if(late)spot(0,side*158,1.6,'venom');
      fan(side>0?[-.4,.4]:[0]);
      break;
    case 3:
      for(const i of [-1,0,1])spot(side>0?0:i*129,side>0?i*129:0,1.21+i*.27);
      if(late)spot(0,0,2.05);
      break;
    case 4:
      spot(0,0,.87,'echo');
      for(const s of [-1,1])spot(0,s*150,1.48,'echo');
      if(late)fan([-.57,0,.57]);
      break;
    case 5:
      fan(side>0?[-.62,0,.62]:[-.36,.36]);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+side*Math.PI/4;
        spot(155*Math.cos(a),155*Math.sin(a),1+i*.24,i%2?'echo':'venom');
      }
      if(late)spot(0,0,1.96,'ice');
  }
}

const unit=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=unit(t);return t*t*(3-2*t);};
const motion=new WeakMap();
// Hip anchors in the four source cells. The release poses have very wide
// silhouettes. Centre the pelvis instead of centring the reaching hand.
const pivots=[
  [236,255,271,298],[247,250,263,305],[238,251,272,311],
  [258,248,288,304],[238,251,270,310],[226,251,264,309]
];
let blendLayer;
function drawPose(ctx,atlas,b,i,j,weight){
  const pivot=pivots[b.row],sy=b.row*480;
  if(weight<=.002||weight>=.998||i===j){
    const frame=weight>.5?j:i;
    ctx.drawImage(atlas,512*frame,sy,512,480,-pivot[frame],-470,512,480);
    return;
  }
  // Blend premultiplied pixels before placing on the ice. Source-over
  // fading both sprites in world space makes their shared outline blink.
  const layer=blendLayer??=Object.assign(document.createElement('canvas'),{width:608,height:480}).getContext('2d');
  layer.clearRect(0,0,608,480);
  layer.globalCompositeOperation='lighter';
  layer.globalAlpha=1-weight;
  layer.drawImage(atlas,i*512,sy,512,480,320-pivot[i],0,512,480);
  layer.globalAlpha=weight;
  layer.drawImage(atlas,j*512,sy,512,480,320-pivot[j],0,512,480);
  ctx.drawImage(layer.canvas,-320,-470);
}

export function drawLord(ctx,atlas,b,e,x,y,now,hero){
  let v=motion.get(e);
  const dead=e.hp<=0;
  const reset=!v||now-v.time>.28||v.row!==b.row||now<v.time;
  const t=e.swing,stagger=unit(e.hurt/.36);
  const running=!dead&&t<0&&!stagger;
  const speed=running?Math.hypot(e.vx,e.vy):0;
  if(reset){
    v={row:b.row,time:now,dir:e.dx>0?1:-1,phase:0,pace:0,cover:0,
      pose:0,previous:0,start:now-.5,tilt:0,lift:0,advance:0,turn:0};
    motion.set(e,v);
  }
  const dt=Math.min(.06,now-v.time);
  v.time=now;
  if(!dead&&e.dx*v.dir<-.28){
    v.dir*=-1;v.turn=1;
  }
  v.turn=Math.max(0,v.turn-dt*8);
  const near=hero?unit((108-Math.abs(hero.x-x))/67)*ease((y-hero.y+7)/28)*ease((b.height+28-y+hero.y)/44):0;
  v.cover+=(near-v.cover)*(1-Math.exp(-16*dt));
  v.pace+=(unit((speed-9)/56)-v.pace)*(1-Math.exp(-22*dt));
  // Never drive a gait directly from interpolated network positions.
  // The planted step shortens on patrol and opens up in pursuit.
  v.phase=(v.phase+dt*v.pace*Math.PI*2*Math.min(2.25,.64+speed/135))%(Math.PI*2);
  const wave=Math.sin(v.phase),weight=Math.cos(v.phase*2);
  const breath=Math.sin(now*3+b.row*1.3),float=b.float?13+4*Math.sin(now*3.45+b.row):0;
  let pose=0,tilt=.018*breath,lift=float,advance=0,squash=0;
  let duration=.075;
  const fall=dead?ease(1-e.dead/.31):0;
  if(dead||stagger){
    pose=2;duration=.062;
    tilt=dead?-1.42*fall:-.16*stagger;
    advance=-14*stagger;
    lift*=1-fall;
    squash=.04*stagger;
    if(!dead&&stagger<.29)pose=0;
  }else if(t>=0){
    const p=t/b.contact;
    const lead=b.row===1?.135:b.float?.145:.112;
    const release=ease((t-b.contact+lead)/lead);
    const recovery=ease((t-b.contact-.09)/(b.end-b.contact-.09));
    const coil=ease(p/.38)*(1-recovery);
    const stretch=Math.sin(Math.PI*unit((t-b.contact)/.25));
    // Lead contact by one short transition so the extended pose is
    // already visible on the damage frame.
    if(t>=b.contact-lead*.68&&recovery<.57){
      pose=3;duration=lead*.57;
    }else if(recovery<.57){
      pose=2;duration=.095;
    }else duration=.11;
    tilt=coil*(.074+(.035*p)-release*.178)-stretch*.024;
    advance=coil*(release*(b.float?26:31)-12)+stretch*3;
    squash=(1-release)*coil*.046;
    if(b.row===1)lift+=36*Math.sin(Math.PI*unit((t-b.prepare)/(b.contact-b.prepare)));
    if(b.float)lift+=16*Math.sin(Math.PI*unit(t/b.end));
  }else{
    if(v.pace>.39&&(b.float||wave>-.22))pose=1;
    duration=b.float?.14:.067;
    lift+=v.pace*(1-weight)*(b.float?1:b.row===1?6:3.4);
    advance=v.pace*wave*3;
    tilt-=v.pace*(.044+.034*wave);
    squash=v.pace*.018*weight;
  }
  if(reset){
    v.pose=v.previous=pose;
  }else if(v.pose!==pose){
    if(now-v.start>=(v.duration??0)*.5)v.previous=v.pose;
    v.pose=pose;v.start=now;v.duration=duration;
    if(pose===3&&t>=0)v.start-=Math.max(0,t-b.contact+duration);
  }
  const mix=ease((now-v.start)/(v.duration||.08));
  const follow=reset||dead?1:1-Math.exp(-(t>=0?51:27)*dt);
  v.lift+=(lift-v.lift)*follow;
  v.tilt+=(tilt-v.tilt)*follow;
  v.advance+=(advance-v.advance)*follow;
  ctx.save();ctx.translate(x,y);
  if(!dead){
    ctx.fillStyle='rgba(10,14,45,.29)';ctx.beginPath();ctx.ellipse(0,0,48-v.lift*.28,11,0,0,Math.PI*2);ctx.fill();
  }
  ctx.scale(-v.dir,1);ctx.translate(-v.advance,-v.lift);
  ctx.rotate(v.tilt);
  const scale=b.scale*(dead?1-.22*fall:1);
  ctx.scale(scale*(1+.32*squash-.085*v.turn),scale*(1-squash));
  ctx.globalAlpha*=(1-.43*v.cover)*(1-.4*fall);
  drawPose(ctx,atlas,b,v.previous,v.pose,mix);
  ctx.restore();
}
