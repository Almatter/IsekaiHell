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
export function drawLord(ctx,atlas,b,e,x,y,now,hero){
  const t=e.swing,dir=e.dx>.05?1:e.dx<-.05?-1:e.facing??-1;
  e.facing=dir;
  const phase=e.walk*Math.PI*2,pace=unit(Math.hypot(e.vx,e.vy)/85);
  const dead=!e.hp,fall=dead?unit(1-e.dead/.31):0;
  const stagger=unit(e.hurt/.36);
  let tilt=0,column=0,next=0,blend=0,lift=0,advance=0;
  if(dead||stagger){
    column=2;tilt=dead?-1.47*fall:-.23*stagger;
  }else if(t>=0){
    const pull=unit(t/(b.contact*.42)),snap=unit((t-b.contact+.115)/.115);
    const settle=unit((t-b.contact-.14)/(b.end-b.contact-.14));
    if(pull<1){next=2;blend=pull;}
    else if(snap<1){column=2;next=3;blend=snap;}
    else {column=3;next=0;blend=settle;}
    const flex=pull*(1-settle);
    tilt=(snap*.18-.105)*flex;
    advance=(snap*29-12)*flex;
    if(b.row===1)lift=40*Math.sin(Math.PI*unit((t-b.prepare)/(b.contact-b.prepare)));
    if(b.float)lift=15*Math.sin(Math.PI*unit(t/b.end));
  }else{
    tilt=.025*Math.sin(now*3)+pace*.065*Math.sin(phase);
    lift=pace*Math.abs(Math.sin(phase))*(b.row===1?14:7);
    next=1;blend=pace*(b.float?.95:.5-.5*Math.cos(phase));
  }
  ctx.save();ctx.translate(x,y);
  if(!dead){
    ctx.fillStyle='rgba(10,14,45,.29)';ctx.beginPath();ctx.ellipse(0,0,48-lift*.28,11,0,0,Math.PI*2);ctx.fill();
    if(b.float)lift+=12+6*Math.sin(now*3.7);
  }
  ctx.scale(-dir,1);ctx.translate(-advance,-lift);
  ctx.rotate(tilt);
  const heightLimit=b.height+20;
  const scale=b.scale*(dead?1-.42*fall:1);
  ctx.scale(scale,scale);
  const paint=(i,alpha)=>{
    if(alpha<=0)return;
    const cover=hero&&hero.y<=y&&y-hero.y<heightLimit?unit((95-Math.abs(hero.x-x))/67):0;
    ctx.globalAlpha=alpha*(1-.42*cover);
    const pivot=i===3?[266,268,281,293,316,303][b.row]:256;
    ctx.drawImage(atlas,512*i,480*b.row,512,480,-pivot,-470,512,480);
  };
  // Short transitions keep the line work sharp on held keys.
  blend=unit((blend-.32)/.46);
  paint(column,dead?1-.42*fall:1-blend*blend);
  paint(next,blend);
  ctx.restore();
}
