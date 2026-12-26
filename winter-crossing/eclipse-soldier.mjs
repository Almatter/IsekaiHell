import {skin,deform} from './eclipse-mesh.mjs?v=8';
// Eclipse side rig. Coordinates in world pixels, origin between planted feet.
// Each grip is a point on the bare inventory art, measured in a 300px cell.
// The second point is optional and expressed in levelled weapon space.
const fittings=[
 [54,237,.733,.42,0,0],
 [387,207,.735,.49,-24,0],
 [670,221,.725,.285,0,0],
 [152,447,.79,.48,0,0],
 [385,490,.39,.385,32,-6]
];
export const adjustments={
  "0/1/run": {
    "farHand": 2,
    "farMirror": 1,
    "farX": 2,
    "farLayer": "underWeapon"
  },
  "1/1/run": {
    "farMirror": 1,
    "farLayer": "underWeapon"
  },
  "1/3/run": {
    "farHand": 2,
    "farMirror": 1,
    "farArmLayer": "back",
    "farLayer": "back"
  },
  "2/1/run": {
    "farHand": 2,
    "farMirror": 1,
    "farLayer": "underWeapon"
  },
  "2/3/run": {
    "farHand": 2,
    "farMirror": 1,
    "farLayer": "back",
    "farArmLayer": "back"
  },
  "2/1/charge": {
    "farLayer": "underWeapon",
    "farHand": 2,
    "farMirror": 1
  },
  "1/1/charge": {
    "farLayer": "underWeapon",
    "farMirror": 1,
    "farArmLayer": "back"
  },
  "0/1/charge": {
    "farLayer": "underWeapon",
    "farMirror": 1
  },
  "0/1/cut0": {
    "farLayer": "underWeapon",
    "farMirror": 1
  },
  "1/1/cut0": {
    "farLayer": "underWeapon",
    "farMirror": 1
  },
  "2/1/cut0": {
    "farLayer": "underWeapon",
    "farMirror": 1
  },
  "2/4/run": {
    "farLayer": "underWeapon",
    "farMirror": 1,
    "nearAngle": -40,
    "nearY": -6
  },
  "1/4/run": {
    "farHand": 3,
    "farX": -3.5,
    "farY": 8,
    "nearAngle": -43.5,
    "nearX": 0.5,
    "nearY": -5,
    "farLayer": "underWeapon"
  },
  "0/4/run": {
    "farHand": 3,
    "farLayer": "underWeapon",
    "farY": 9.5,
    "farX": -7.5,
    "nearAngle": -60,
    "nearX": 0,
    "nearY": -4
  },
  "2/0/run": {
    "farLayer": "back",
    "farArmLayer": "back",
    "farHand": 2,
    "farMirror": 1
  },
  "1/0/run": {
    "farMirror": 1,
    "farHand": 2,
    "farLayer": "back",
    "farArmLayer": "back"
  },
  "0/0/run": {
    "farArmLayer": "back",
    "farMirror": 1,
    "farHand": 2,
    "farLayer": "back"
  },
  "2/2/run": {
    "farMirror": 1,
    "farHand": 2,
    "farLayer": "back",
    "farArmLayer": "back",
    "nearX": 4.5
  },
  "1/2/run": {
    "nearX": 4.5,
    "farMirror": 1,
    "farHand": 2,
    "farLayer": "back",
    "farArmLayer": "back"
  },
  "0/2/run": {
    "farArmLayer": "back",
    "farMirror": 1,
    "farHand": 2,
    "farLayer": "back",
    "nearX": 4.5
  }
};
function weapons(im){
 return fittings.map(([x,y,r,s,dx,dy],id)=>{
  const out=document.createElement('canvas');out.width=1170;out.height=310;
  const c=out.getContext('2d'),u=id%3*300,v=Math.floor(id/3)*300;
  c.translate(410,155);c.rotate(r);c.scale(2,2);
  c.drawImage(im,u*4/3,v*4/3,400,400,u-x,v-y,300,300);
  if(id===1){
   // Lengthen only the blade beyond the quillons. Leave the hilt and both sockets intact.
   c.resetTransform();
   const blade=document.createElement('canvas');blade.width=out.width-510;blade.height=310;
   blade.getContext('2d').drawImage(out,-510,0);
   c.clearRect(510,0,blade.width,310);
   c.drawImage(blade,510,0,blade.width*1.48,310)
  }
  return {out,s:s/2,dx,dy}
 })
}
function gloves(art){
 const colors=art.body.colors;
 return [0,1,2].map(n=>{
  const out=document.createElement('canvas');out.width=out.height=196;
  const g=out.getContext('2d');
  g.drawImage(art.gloves,n*724,0,724,724,0,0,196,196);
  const data=g.getImageData(0,0,196,196),px=data.data;
  for(let i=0;i<px.length;i+=4){
   const r=px[i],b=px[i+2],v=Math.max(r,b);
   px[i+3]=Math.max(0,(px[i+3]-204)*5.5);
   const trim=r>b*1.34,base=trim?colors[6]:v>88?colors[5]:colors[4];
   for(let j=0;j<3;j++)px[i+j]=base[j]*v/(trim?174:v>88?214:100)+v*.24
  }
  g.putImageData(data,0,0);return out
 })
}
// Preserve the workshop's grip choices as the same weapon changes pose.
// Explicit per-pose edits always override the shared contact points.
for(let armor=0;armor<3;armor++){
 for(const weapon of [1,4]){
  const prefix=armor+'/'+weapon+'/';
  const grip=adjustments[prefix+'run'];
  for(const pose of ['idle','guard','jump','dash','hurt','charge','cut0','cut1','cut2','cut4','cut6','cut7','art1','art2','art3','art4','art5']){
   if(!adjustments[prefix+pose])adjustments[prefix+pose]={...grip}
  }
 }
}
export function poseName(p){
 return p.swing?p.cut===5?'art'+p.gesture:'cut'+p.cut:p.guard?'guard':p.dash?'dash':p.hurt?'hurt':p.charge?'charge':!p.ground?'jump':p.stride>.02?'run':'idle'
}
const mix=(a,b,t)=>a+(b-a)*t, sat=x=>Math.max(0,Math.min(1,x));
function tween(a,b,t){return a.map((v,i)=>mix(v,b[i],t))}
// Periodic cubic interpolation keeps velocity continuous through toe-off.
// The planted boot travels 30 units per phase, matching world displacement.
function key(keys,phase){
 const i=Math.floor(phase),t=phase-i;
 const a=keys[(i+7)%8],b=keys[i%8],c=keys[(i+1)%8],d=keys[(i+2)%8];
 const v=b.map((x,j)=>x+.5*t*(c[j]-a[j]+t*(2*a[j]-5*x+4*c[j]-d[j]+t*(3*(x-c[j])+d[j]-a[j]))));
 if(i%8<2){v[0]=b[0]-30*t;v[1]=0;v[2]=0}
 else v[1]=Math.min(0,v[1]);
 return v
}
const gaits=[
 [[34,0,0],[4,0,0],[-26,0,0],[-51,-11,.61],[-58,-33,1.19],[-36,-35,1.08],[1,-19,.45],[31,-10,-.04]],
 [[32,0,0],[2,0,0],[-28,0,0],[-48,-9,.49],[-55,-26,1.02],[-35,-29,.91],[0,-17,.41],[30,-9,-.04]],
 [[34,0,0],[4,0,0],[-26,0,0],[-52,-12,.58],[-59,-32,1.13],[-34,-33,1.04],[1,-19,.47],[32,-10,-.05]]
];
// Grip X/Y relative to the shoulder, blade pitch. Each combination has a
// windup, contact and follow-through keyed to the gameplay impact event.
const arcs={
 0:[[43,-22,-1.69],[54,18,.05],[30,46,.64]],
 1:[[23,39,.54],[53,23,.15],[36,-19,-1.16]],
 8:[[13,35,.76],[55,3,-.3],[30,-13,-1.28]],
 6:[[5,28,-.14],[62,9,-.05],[45,11,-.11]],
 7:[[44,-18,-1.68],[42,34,.36],[12,49,.9]],
 2:[[9,44,.61],[46,4,-.54],[21,-28,-1.81]],
 3:[[45,-21,-1.88],[54,18,.18],[24,46,.59]],
 4:[[24,-17,-1.68],[42,33,.55],[25,49,1.04]],
 5:[[21,30,-.9],[56,4,-.24],[43,16,-.54]]
};
// Heavy cuts lead with the hips and let the blade fall past the grip.
// The dirk keeps its point close to the attack line between changes of hand.
const greatCuts={
 0:[[38,-32,-2.16],[63,12,.035],[37,39,.66]],
 7:[[15,36,.51],[67,7,-.12],[51,-6,-.71]],
 2:[[31,43,.56],[60,-2,-.59],[39,-33,-1.94]]
};
const knifeCuts={
 0:[[1,30,.18],[64,14,-.08],[50,13,-.15]],
 1:[[21,44,.82],[57,11,-.4],[21,-15,-1.5]],
 6:[[-9,19,-.28],[64,1,-.19],[37,13,.17]],
 7:[[32,-17,-1.31],[54,25,.42],[16,45,1.08]],
 8:[[11,38,.74],[52,11,-.29],[29,-8,-1.04]],
 3:[[16,9,-.35],[58,34,.24],[37,41,.51]],
 2:[[7,49,.86],[46,-6,-.71],[9,-23,-1.92]]
};
const cutPose=(id,cut)=>(id===1?greatCuts[cut]:id===2?knifeCuts[cut]:null)||arcs[cut];
// Each weapon has five release poses. The first index chooses the anticipation
// and follow-through arc, the remaining coordinates are the grip at release.
const releases=[
 [[0,51,14,-.12],[7,45,27,.28],[2,43,-14,-.91],[1,51,6,-.45],[3,36,-23,-1.33]],
 [[7,36,40,.71],[1,24,26,-.38],[3,56,11,.19],[6,49,15,-.16],[2,32,-24,-1.27]],
 [[6,59,11,.02],[1,20,28,-.83],[0,43,1,-.31],[7,26,45,.94],[2,54,-6,-.43]],
 [[1,53,17,-.22],[6,45,9,-.69],[2,31,-18,-1.54],[0,36,27,-.34],[3,46,-9,-1.12]],
 [[6,26,11,0],[0,32,19,.08],[2,21,4,-.48],[7,16,23,-.06],[3,20,-1,-.83]]
];
function gesture(id,n){
 const [i,x,y,r]=releases[id][n-1];
 const [wind,,end]=arcs[i];
 return id===4?[[12,20,-.28],[x,y,r],[10,7,r-.24]]:[wind,[x,y,r],end]
}
// Lean, hip drop, advance and split at contact. Plate braces and
// absorbs weight, while leathers drive farther off the rear foot.
const steps=[[.39,13,16,25],[.24,7,8,18],[.12,-2,10,15],[.54,23,24,35],
 [.43,8,14,24],[.18,7,13,15],[.56,20,27,36],[.46,25,14,33],[.25,1,19,18]];
const ready=[[10,55,.55],[37,27,-.88],[15,50,.28],[31,40,-1.32],[20,36,.18]];
function joint(x,y,u,v,len,bend){
 const dx=u-x,dy=v-y,d=Math.max(.01,Math.hypot(dx,dy));
 const h=Math.sqrt(Math.max(0,len*len-d*d*.25))*bend/d;
 return [(x+u)*.5-dy*h,(y+v)*.5+dx*h]
}
function segment(c,im,x,y,u,v,w,top,bottom){
 c.save();c.translate(x,y);c.rotate(Math.atan2(x-u,v-y));
 c.drawImage(im,-w/2,-top,w,Math.hypot(u-x,v-y)+top+bottom);c.restore()
}
const neutral={};
function alignment(base,p){
 if(!base?.frames)return base||neutral;
 const t=p.swing?p.swing/p.end*100:p.stride?(p.phase%8)*12.5:0;
 const times=Object.keys(base.frames).map(Number).sort((a,b)=>a-b);
 const out={...base};
 for(const field of new Set(times.flatMap(k=>Object.keys(base.frames[k])))){
  const keys=times.filter(k=>field in base.frames[k]);
  // Draw order is discrete. Hold each marker until the next change.
  if(field.endsWith('Layer')){
   const previous=keys.filter(k=>k<=t+1e-6).at(-1);
   out[field]=base.frames[previous]?.[field]||base[field]||0;
   continue
  }
  const read=k=>base.frames[k]?.[field]??base[field]??0;
  const l=keys.filter(k=>k<=t).at(-1)??0,r=keys.find(k=>k>=t)??100;
  out[field]=l===r?read(l):mix(read(l),read(r),(t-l)/(r-l))
 }
 return out
}
function pose(c,art,p,id,t){
 // Hold the outgoing pose until the next input tick starts the buffered cut.
 if(!p.swing&&p.linkOut&&p.end)p={...p,swing:p.end};
 const {armor:a,form,locks,costume,parts:[sleeve,bracer,boot,tail,thigh],head}=art.body;
 art.handsets??=weapons(art.grips);
 const name=poseName(p);
 const tune=alignment(adjustments[[a,id,name].join('/')],p);
 const offset=k=>tune[k]||0;
 const grip=art.handsets[id],two=!!grip.dx,gun=id===4;
 const feminine=form===1||form===3,veteran=form===2;
 const motion=p.swing>0,air=!p.ground;
 const phase=((p.phase||0)%8+8)%8,breath=Math.sin(t*3),swing=Math.cos(phase*Math.PI/4);
 const q=motion?sat(p.swing/p.wind):0,r=motion?sat((p.swing-p.wind)/(p.end-p.wind)):0;
 const ease=v=>v*v*(3-2*v);
 const heavyLoad=id===1||p.charged;
 const connect=motion&&p.linkOut?ease(sat((r-.36)/.64)):0;
 const entry=motion&&p.linkFrom?1-ease(sat(q/.57)):0;
 const run=air||p.dash||p.hurt?0:motion?
  (p.entryStride||0)*(1-ease(sat(q/.8)))+(p.stride||0)*ease(sat((r-.5)/.5)):
  p.stride??sat(Math.abs(p.v||0)/240);
 const settle=ease(sat((r-(heavyLoad?.28:.17))/(heavyLoad?.72:.83)));
 const load=Math.sin(Math.PI*ease(q)),drive=ease(sat((q-.23)/.77))*(1-settle);
 const recoil=motion&&id>=3&&p.cut!==5?Math.sin(Math.PI*sat(r*2.1)):0;
 const rotation=phase*Math.PI/4;
 const twist=run*Math.cos(rotation-.39);
 const weight=[1,.82,.93][a],stride=[.49,.405,.46][a]+(veteran?.04:0);
 const [pitch,drop,advance,reach]=steps[p.cut]||steps[0];
 const push=drive*(id>=3?.56:id===2?.79:id===1?1.13:1)*weight;
 let lean=.052+run*stride+push*pitch-load*(heavyLoad?.19:.105)-recoil*.13;
 let hipY=-94+breath*.46+run*(8+2.8*Math.sin(rotation*2))+(a===1?3:0);
 hipY+=drop*push+load*(p.cut===2?21:heavyLoad?14:8)+recoil*3;
 let hipX=push*advance-load*(heavyLoad?12:6)-recoil*6,spread=[17,23,15][a]+(feminine?-4:veteran?4:0)+(two?4:0)+push*reach;
 if(motion&&p.cut===2)lean+=.28*load;
 if(p.slam){hipY+=p.slam*85;lean+=p.slam*1.5}
 if(p.hurt){lean=-.26;hipY=-76}
 else if(p.dash){lean=.72;hipY=-61;spread=47}
 else if(p.guard||p.charge>.28){hipY+=12;spread+=10;lean+=.1}
 else if(p.land)hipY+=p.land*165;
 if(air){hipY=-87;lean+=.15}
 if(p.dive){lean=.48;hipY=-88}
 hipX+=(feminine?2.5:1.45)*twist-(feminine?1.5:0);
 if(!air&&motion){
  const through=Math.sin(Math.PI*sat(r/.72));
  const transfer=connect+entry;
  lean+=.13*transfer+through*(p.cut===2?-.11:id===1?.104:.045);
  hipY+=7*transfer+through*(p.cut===2?-4:3);
  hipX+=5*transfer;spread+=11*transfer
 }
 if(air&&!motion){lean+=sat((p.vy+440)/1200)*.17;hipY+=6}
 lean+=run*.039*Math.cos(rotation*2-.74);
 hipX+=offset("bodyX");hipY+=offset("bodyY");lean+=offset("bodyAngle")*Math.PI/180;
 const neckX=hipX+Math.sin(lean)*57,neckY=hipY-Math.cos(lean)*57;
 // Sleeve sockets measured on the three mantles at atlas width 880.
 const [cx,cy]=[[170,49],[475,49],[791,50]][a];
 const socketX=costume.fitted?-11.5:(cx*costume.scale-([0,288,580][a]*costume.scale+costume.axis))*64/costume.belt;
 const socketY=costume.fitted?-40.5:cy*costume.scale*67/(costume.belt+6)-63;
 const shear=(twist*(two?.056:.106)+drive*.12-load*.085)*(a===1?.7:1);
 const localX=socketX-shear*socketY;
 const sx=hipX+Math.cos(lean)*localX-Math.sin(lean)*socketY;
 const sy=hipY+Math.sin(lean)*localX+Math.cos(lean)*socketY;
 function mantleTransform(){
  c.translate(hipX,hipY);c.rotate(lean);c.transform(1,0,-shear,1,0,0)
 }
 function leg(far){
  const dir=far?1:-1;
  let [x,y,rot]=tween([dir*spread,0,0],key(gaits[a],phase+(far?4:0)),run);
  if(p.guard&&run){
   const beat=rotation+(far?Math.PI:0);
   x=dir*spread+run*27*Math.cos(beat);
   y=-run*18*Math.max(0,-Math.sin(beat));rot=0
  }
  if(motion&&!air&&!p.dive&&p.cut!==5){
   // Lead boot clears the ice before impact. Rear boot trails the actual
   // displacement (shortened against a shield) and catches up on recovery.
   const weightShift=ease(sat((q-.08)/.78)),trail=ease(sat((r-.08)/.82));
   const off=Math.sin(Math.PI*(far?weightShift:trail));
   const distance=Math.min(39,Math.max(0,p.plant||0));
   x+=far?5*off:-distance*(1-trail)*(1-.65*drive);
   y-=off*(far?11:8);rot+=far?-.21*off:.32*off
  }
  if(air){
   const rise=sat((p.vy+620)/1400);
   [x,y,rot]=far?[20+rise*11,-20-26*rise,.28]:[-33-rise*14,-25+rise*17,.91]
  }
  const limb=far?'far':'near';
  const top=hipX+dir*(feminine?3:6)+offset(limb+'HipX'),root=hipY+offset(limb+'HipY');
  x+=offset(limb+'AnkleX');y+=offset(limb+'AnkleY');
  rot+=offset(limb+'FootAngle')*Math.PI/180;
  const ax=x+Math.sin(rot)*10,ay=y-10;
  if(feminine&&run&&y<0)rot+=.05*run;
  let [kx,ky]=joint(top,root,ax,ay,44-run*1.2,-1);
  // Fold the recovery leg back under the coat instead of lifting it ahead.
  kx-=run*sat(-y/24)*6;
  kx+=offset(limb+'KneeX');ky+=offset(limb+'KneeY');
  c.save();
  if(far)c.globalAlpha*=.94;
  segment(c,thigh,top,root,kx,ky,24,7,10);
  c.save();c.translate(ax,ay);
  const h=Math.hypot(ax-kx,ay-ky)+8;
  c.rotate(Math.atan2(kx-ax,ay-ky));
  const w=a===1?35:32;
  c.drawImage(boot,0,0,boot.width,boot.height*.74,-w*.32,-h,w,h+3);
  c.restore();
  c.save();c.translate(ax,ay);c.rotate(rot);
  c.drawImage(boot,0,boot.height*.66,boot.width,boot.height*.34,-w*.32,-7,w,17);c.restore();c.restore()
 }
 let hold=ready[id].slice();
 if(run){
  const carry=[[-25,37,2.85],[43,30,-.41],[-21,37,2.72],[37,35,-.85],[22,37,.14]][id];
  hold=tween(hold,carry,run);
  hold[0]+=run*(two?2:8)*Math.cos(rotation-.64);
  hold[1]+=run*(two?1.5:4)*Math.sin(rotation-.48);
  hold[2]+=run*(two?.037:.115)*Math.sin(rotation-.8);
  if((id===0||id===2)&&run<1)hold[1]-=45*Math.sin(Math.PI*run);
 }
 if(air)hold=tween(hold,[[26,36,.38],[42,18,-.57],[13,39,.21],[29,29,-.84],[17,21,.12]][id],sat((p.vy+770)/1200));
 if(p.guard)hold=[[35,18,-1.34],[43,21,-1.32],[39,16,-1.14],[45,28,-1.26],[16,20,-.16]][id];
 const brace=gun?[15,14,0]:!motion&&p.chainHeavy&&p.step?cutPose(id,p.cut)[2]:id===1?[42,-29,-2.13]:[45,-21,-1.88];
 if(p.charge>0&&!motion)hold=tween(hold,brace,sat(p.charge/.32));
 if(p.dash)hold=two?ready[id]:[-40,26,2.78];
 if(p.hurt)hold=two?ready[id]:[-12,51,1.03];
 if(motion){
  const [wind,hit,follow]=p.cut===5&&p.gesture?gesture(id,p.gesture):cutPose(id,p.cut);
  const shoot=id>=3&&p.cut!==5;
  const lift=[0,11,-8,0,4,0,-5,7][p.cut];
  const up=shoot?(gun?[7,20+lift,-.19]:[35,21,-1.44]):wind;
  const contact=shoot?(gun?[27,13+lift,0]:[57,14+lift,0]):hit;
  const end=shoot?(gun?[7,9+lift,-.23]:[40,15+lift,-.54]):follow;
  const pull=heavyLoad?.42:id===2?.29:.36;
  const followTime=heavyLoad?.42:.33;
  const finish=sat(r/followTime);
  // A buffered strike carries the last guard position into the next wind-up.
  const carry=cut=>shoot?(gun?[10,15,-.14]:[39,18,-.85]):cutPose(id,cut)[2];
  const start=p.linkFrom?carry(p.linkFrom-1):p.charged?brace:hold;
  if(q<pull)hold=tween(start,up,ease(q/pull));
  else if(q<1){
   const f=(q-pull)/(1-pull);
   hold=tween(up,contact,f**(heavyLoad?1.62:1.36));
   if(!shoot){
    hold[0]+=(id===1?6:3)*Math.sin(Math.PI*f);
    hold[2]-=Math.sign(contact[2]-up[2])*(heavyLoad?.19:.08)*Math.sin(Math.PI*f)
   }
  }else if(r<followTime)hold=tween(contact,end,1-(1-finish)**2);
  else hold=tween(end,p.linkOut?carry(p.cut):hold,ease((r-followTime)/(1-followTime)))
 }
 if(p.dive)hold=gun?[23,22,1.29]:[29,31,1.45];
 const [dx,dy]=hold;
 // Keep the edge above the deck throughout the recovery, even on deep lunges.
 const length=[126,173,69,104,99][id];
 const limit=sat((-sy-dy-3)/length);
 let angle=hold[2]+(tune.rotation||0)*Math.PI/180;
 if(!air&&!(run>0&&run<1)&&Math.sin(angle)>limit)angle=angle>Math.PI/2?Math.PI-Math.asin(limit):Math.asin(limit);
 const cos=Math.cos(angle),sin=Math.sin(angle);
 // The greatsword's painted origin is the guard-side hand. Bring that
 // socket forward so the near wrist can reach the pommel without crossing.
 const heavy=id===1;
 const hx=sx+dx+(heavy?cos*11:0)+(tune.x||0),hy=sy+dy+(heavy?sin*11:0)+(tune.y||0);
 if(!c&&id<3)return [hx,-hy,hx+cos*length,-hy-sin*length];
 if(!c){
  const reach=gun?92:88,height=gun?-16:0;
  return [hx+cos*reach-sin*height,hy+sin*reach+cos*height]
 }
 const hands=art.body.hands??=gloves(art);
 const wrists=[];
 function arm(far){
  const side=far?'far':'near';
  const x=sx+(far?13:0)+offset(side+'ShoulderX'),y=sy+(far?1:0)+offset(side+'ShoulderY');
  const second=heavy?!far:far;
  const slot=far?'far':'near',along=(second?grip.dx:0)+(tune[slot+'X']||0),across=(second?grip.dy:0)+(tune[slot+'Y']||0);
  let u=hx+along*cos-across*sin,v=hy+along*sin+across*cos;
  if(far&&!two){
   const pump=Math.cos(rotation-.3);
   u=x+12+along+run*((feminine?36:40)*pump-9)-drive*46+load*15;
   v=y+48+across-run*(11+16*pump*pump+12*pump)-drive*13-load*12
  }
  let [ex,ey]=joint(x,y,u,v,31,1);
  ex+=offset(side+'ElbowX');ey+=offset(side+'ElbowY');
  const fore=Math.atan2(ex-u,v-ey);
  const twist=(tune[slot+'Angle']||0)*Math.PI/180;
  const tilt=.26*Math.sin(2*(angle-fore));
  const glove={u,v,rotation:fore+Math.PI+tilt+twist,tilt,far,slot};
  wrists[second?1:0]=glove;
  // Solve both wrists before any layer can draw its glove.
  return ()=>{
   // Soften the inside of the elbow. The sleeve bends into the bracer
   // while the outside of the pauldron remains fixed to the shoulder.
   const upper=Math.atan2(x-ex,ey-y);
   const bend=Math.atan2(Math.sin(fore-upper),Math.cos(fore-upper));
   const width=(a===1?33:26)+(veteran?2:feminine?-2:0);
   const upperMesh=art.body.upper??=skin(sleeve,-width/2,-12,width,51,2,4);
   c.save();c.translate(x,y);
   if(!far){
    // Keep the cap seated even when a short upper arm folds across the chest.
    c.save();c.rotate(lean);c.beginPath();c.ellipse(0,0,a===2?10:9,11,0,0,7);c.clip();
    c.drawImage(sleeve,-15,-17,30,58);c.restore()
   }
   c.rotate(upper);
   c.scale(1,Math.max(.78,(Math.hypot(ex-x,ey-y)+18)/51));
   deform(c,upperMesh,.012*bend,.19*bend);c.restore();
   segment(c,bracer,ex,ey,u,v,a===1?18:15,7,3);
  }
 }
 function hand({u,v,rotation,tilt,far},index){
  const side=far?'far':'near';
  const selection=offset(side+'Hand');
  if(selection)index=selection-1;
  const size=(a===1?21:19)*(1+offset(side+'Scale')/100);
  c.save();c.translate(u,v);c.rotate(rotation);
  c.transform((far?-1:1)*(offset(side+'Mirror')?-1:1),0,Math.tan(tilt),1,0,0);
  c.drawImage(hands[index],-size*(index===2?.41:.49),-size*.36,size,size*1.11);
  c.restore();
 }
 c.save();c.translate(neckX-6,neckY+4);c.rotate(.53+run*.48+.071*Math.sin(t*6)+drive*.36);
 const scarf=art.body.scarf??=skin(tail,-42,-4,51,90,2,5);
 const wind=t*5.5,flutter=.075+run*.105+drive*.07;
 deform(c,scarf,flutter*Math.sin(wind),flutter*1.2*Math.sin(wind-1.55));
 c.restore();
 const {out,axis,belt,scale}=costume;
 const k=64/belt,tailHeight=(out.height-belt)*k*[.91,.9,.85][a];
 const sway=run*(.42+weight*.073*Math.cos(rotation-.9))+drive*.24+.02*Math.sin(t*3.6)+.04;
 if(!costume.mesh){
  const panel=document.createElement('canvas');
  panel.width=out.width;panel.height=out.height-belt+5;
  panel.getContext('2d').drawImage(out,0,5-belt);
  costume.mesh=skin(panel,-axis*k,-3,out.width*k,tailHeight+3,5,4)
 }
 const flex=(a===1?.62:1)*(.048+run*.096);
 const mid=flex*Math.sin(t*4.4)+drive*.09,tip=flex*Math.sin(t*4.4-1.42)-load*.095+run*.045*Math.cos(rotation-1.35);
 // The trailing panels pass behind the legs. The outer hip flap stays
 // in front and follows the near thigh as it lifts.
 c.save();c.translate(hipX,hipY);c.rotate(sway);
 deform(c,costume.mesh,mid,tip,0,2);
 c.restore();
 function flap(){
  c.save();c.translate(hipX,hipY);c.rotate(sway);
  deform(c,costume.mesh,mid,tip,2,5);
  c.restore();
 }
 function torso(){
  c.save();mantleTransform();
  c.drawImage(out,0,0,out.width,belt+6,-axis*k,-63,out.width*k,67);c.restore();
 }
 function face(){
  c.save();c.translate(neckX+offset("headX"),neckY+offset("headY"));c.rotate(offset("headAngle")*Math.PI/180+lean*.34-.04+run*.021*swing);
  const size=[43,43,42,45][form],left=[-24,-23,-23,-25][form],top=[-33,-32,-32,-34][form];
  const hair=art.body.hair??=skin(locks,left,top,size,size,4,2,'left');
  deform(c,hair,run*.019+.014*Math.sin(t*6),(.022+.024*run)*Math.sin(t*6-1.26),0,2);
  c.drawImage(head,left,top,size,size);c.restore();
 }
 function collar(){
  // Paint the near collar lip over the lower neck.
  c.save();mantleTransform();
  c.beginPath();c.moveTo(-20,-62);c.quadraticCurveTo(-6,-51,17,-56);
  c.lineTo(17,-46);c.lineTo(-20,-46);c.closePath();c.clip();
  c.drawImage(out,0,0,out.width,belt+6,-axis*k,-63,out.width*k,67);
  c.restore();
 }
 function weapon(){
  c.save();c.translate(hx,hy);
  c.rotate(angle);c.scale(grip.s,grip.s);
  c.drawImage(grip.out,-410,-155);c.restore();
 }
 const farArm=arm(true),nearArm=arm(false);
 function farHand(){hand(wrists[heavy?0:1],two?1:0)}
 function nearHand(){hand(wrists[heavy?1:0],gun?2:0)}
 if(tune===neutral||!Object.keys(tune).some(key=>key.endsWith('Layer')&&tune[key])){
  leg(true);farArm();if(!two)farHand();leg(false);flap();torso();face();collar();
  nearArm();weapon();if(two)farHand();nearHand();return
 }
 // Keep the collar above the neck by default. Relative layers follow the
 // weapon even when the weapon itself moves behind the torso.
 const planes={back:0,underCoat:45,overCoat:55,underBody:58,overBody:65,front:120};
 const blade=planes[tune.weaponLayer]??100;
 planes.underWeapon=blade-1;planes.overWeapon=blade+1;
 const layers=[
  ['farLeg',10,()=>leg(true)],['farArm',20,farArm],['far',two?110:30,farHand],
  ['nearLeg',40,()=>leg(false)],['flap',50,flap],['body',60,torso],
  ['head',70,face],['collar',80,collar],['nearArm',90,nearArm],
  ['weapon',blade,weapon],['near',115,nearHand]
 ];
 const z=([name,order])=>planes[tune[name+'Layer']]??order;
 layers.sort((a,b)=>z(a)-z(b));
 for(const layer of layers)layer[2]()
}

export const drawSoldier=pose;
export const bladeLine=(art,p,id,at,age)=>pose(null,art,{...p,swing:at},id,age);
export const muzzleAtContact=(art,p,id)=>pose(null,art,{...p,swing:p.wind},id,0);
