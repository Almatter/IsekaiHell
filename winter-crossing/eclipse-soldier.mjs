import {skin,deform} from './eclipse-mesh.mjs?v=8';
// Eclipse side rig. Coordinates in world pixels, origin between planted feet.
// The two wrist sockets and weapon share one transform, including recoil.
const grips=[
 [95,50,0,0,.267, [35,0,240,0,240,23,520,23,520,58,236,58,236,87,35,87]],
 [205,131,-112,0,.263,[2,87,254,87,254,61,312,61,312,85,779,85,779,160,310,160,310,181,252,181,252,165,2,165]],
 [98,208,0,0,.34,[39,168,204,168,204,182,267,182,267,233,39,233]],
 [337,263,0,0,.248,[8,234,275,234,275,223,405,223,405,237,595,237,595,205,770,205,770,287,596,287,596,269,400,269,400,294,285,294,285,273,8,273]],
 [218,361,152,-10,.218,[76,299,326,299,326,303,526,274,592,274,592,299,700,299,700,389,76,389]]
];
function weapons(im){
 return grips.map(([x,y,dx,dy,s,poly])=>{
  const xs=poly.filter((_,i)=>!(i%2)),ys=poly.filter((_,i)=>i%2);
  const l=Math.min(...xs),t=Math.min(...ys),w=Math.max(...xs)-l,h=Math.max(...ys)-t;
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const c=out.getContext('2d');c.imageSmoothingQuality='high';c.translate(-l,-t);c.beginPath();
  for(let i=0;i<poly.length;i+=2)c.lineTo(poly[i],poly[i+1]);
  c.clip();c.drawImage(im,0,0,780,390);
  return {out,x:x-l,y:y-t,dx:dx*s,dy:dy*s,s}
 })
}
const mix=(a,b,t)=>a+(b-a)*t, sat=x=>Math.max(0,Math.min(1,x));
function tween(a,b,t){return a.map((v,i)=>mix(v,b[i],t))}
function key(keys,phase){
 const i=Math.floor(phase);
 return tween(keys[i%keys.length],keys[(i+1)%keys.length],phase-i)
}
// Ground contacts and recovery arcs authored per boot weight. X, sole Y, pitch.
const gaits=[
 [[33,0,-.09],[7,0,0],[-20,0,.07],[-43,-9,.48],[-49,-32,1.04],[-24,-43,1.15],[7,-30,.63],[31,-16,.18]],
 [[29,0,-.08],[6,0,0],[-17,0,.05],[-35,-6,.29],[-40,-23,.86],[-21,-32,.95],[6,-24,.51],[26,-13,.17]],
 [[32,0,-.1],[7,0,0],[-19,0,.1],[-41,-9,.38],[-48,-35,.93],[-18,-45,1.05],[9,-34,.58],[30,-18,.13]]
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
 0:[[21,-30,-2.12],[55,14,.08],[25,49,.88]],
 7:[[45,2,-1.14],[60,21,.19],[12,45,1.01]],
 2:[[25,52,.88],[54,10,-.45],[12,-32,-2.04]]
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
const ready=[[10,55,.55],[37,27,-.88],[15,50,.28],[31,40,-1.32],[13,34,.18]];
function joint(x,y,u,v,len,bend){
 const dx=u-x,dy=v-y,d=Math.max(.01,Math.hypot(dx,dy));
 const h=Math.sqrt(Math.max(0,len*len-d*d*.25))*bend/d;
 return [(x+u)*.5-dy*h,(y+v)*.5+dx*h]
}
function segment(c,im,x,y,u,v,w,top,bottom){
 c.save();c.translate(x,y);c.rotate(Math.atan2(x-u,v-y));
 c.drawImage(im,-w/2,-top,w,Math.hypot(u-x,v-y)+top+bottom);c.restore()
}
function pose(c,art,p,id,t){
 const {armor:a,form,locks,costume,parts:[sleeve,bracer,boot,tail,thigh],head}=art.body;
 art.handsets??=weapons(art.grips);
 const grip=art.handsets[id],two=!!grip.dx,gun=id===4;
 const feminine=form===1||form===3,veteran=form===2;
 const motion=p.swing>0,air=!p.ground,run=!air&&!p.dash&&!p.hurt?(p.stride??Math.min(1,Math.abs(p.v)/240))*(motion?1-sat(p.swing/p.wind*2):1):0;
 const phase=((p.phase||0)%8+8)%8,breath=Math.sin(t*3),swing=Math.cos(phase*Math.PI/4);
 const q=motion?sat(p.swing/p.wind):0,r=motion?sat((p.swing-p.wind)/(p.end-p.wind)):0;
 const ease=v=>v*v*(3-2*v);
 const heavyLoad=id===1||p.charged,settle=ease(sat((r-.16)/.84));
 const load=Math.sin(Math.PI*ease(q)),drive=ease(sat((q-.23)/.77))*(1-settle);
 const recoil=motion&&id>=3&&p.cut!==5?Math.sin(Math.PI*sat(r*2.1)):0;
 const weight=[1,.82,.93][a],stride=[.55,.44,.49][a]+(veteran?.04:0);
 const [pitch,drop,advance,reach]=steps[p.cut]||steps[0];
 const push=drive*(id>=3?.56:id===2?.79:id===1?1.13:1)*weight;
 let lean=.052+run*stride+push*pitch-load*(heavyLoad?.19:.105)-recoil*.13;
 let hipY=-94+breath*.46+run*(13+2.2*Math.sin(phase*Math.PI/2))+(a===1?3:0);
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
 if(feminine)hipX+=run*2.1*swing-1.5;
 if(air&&!motion){lean+=sat((p.vy+440)/1200)*.17;hipY+=6}
 lean+=run*.038*Math.cos(phase*Math.PI/2);
 const neckX=hipX+Math.sin(lean)*57,neckY=hipY-Math.cos(lean)*57;
 // Sleeve sockets measured on the three mantles at atlas width 880.
 const [cx,cy]=[[170,49],[475,49],[791,50]][a];
 const socketX=costume.fitted?-11.5:(cx*costume.scale-([0,288,580][a]*costume.scale+costume.axis))*64/costume.belt;
 const socketY=costume.fitted?-40.5:cy*costume.scale*67/(costume.belt+6)-63;
 const shear=(run*swing*.051+drive*.078)*(a===1?.55:1);
 const localX=socketX-shear*socketY;
 const sx=hipX+Math.cos(lean)*localX-Math.sin(lean)*socketY;
 const sy=hipY+Math.sin(lean)*localX+Math.cos(lean)*socketY;
 function mantleTransform(){
  c.translate(hipX,hipY);c.rotate(lean);c.transform(1,0,-shear,1,0,0)
 }
 function leg(far){
  const dir=far?1:-1;
  let [x,y,rot]=tween([dir*spread,0,0],key(gaits[a],phase+(far?4:0)),run);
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
  const top=hipX+dir*(feminine?3:6);
  const ax=x+Math.sin(rot)*10,ay=y-10;
  if(feminine&&run)rot+=.08*run;
  const [kx,ky]=joint(top,hipY,ax,ay,44,-1);
  c.save();
  if(far)c.globalAlpha*=.94;
  segment(c,thigh,top,hipY,kx,ky,24,7,10);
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
  const carry=[[-25,40,2.81],[41,26,-.56],[-23,42,2.62],[35,35,-1.01],[16,28,.05]][id];
  hold=tween(hold,carry,run);
  hold[0]+=run*(two?2:6)*swing;hold[1]+=run*4*Math.cos(phase*Math.PI/4);
  hold[2]+=run*.055*swing;
  if((id===0||id===2)&&run<1)hold[1]-=45*Math.sin(Math.PI*run);
 }
 if(air)hold=tween(hold,[[26,36,.38],[42,18,-.57],[13,39,.21],[29,29,-.84],[17,21,.12]][id],sat((p.vy+770)/1200));
 if(p.guard)hold=gun?[11,22,-.13]:[33,26,-1.48];
 const brace=gun?[10,12,0]:p.chainHeavy&&p.step?cutPose(id,p.cut)[2]:[45,-21,-1.88];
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
  const pull=heavyLoad?.46:id===2?.29:.38;
  const followTime=heavyLoad?.43:.35;
  const finish=sat(r/followTime);
  hold=q<pull?tween(hold,up,ease(q/pull)):q<1?tween(up,contact,((q-pull)/(1-pull))**1.65):
   r<followTime?tween(contact,end,1-(1-finish)**2):tween(end,hold,ease((r-followTime)/(1-followTime)));
 }
 if(p.charged&&motion&&q<1)hold=tween(id>=3?brace:cutPose(id,p.cut)[0],hold,q);
 if(p.dive)hold=gun?[23,22,1.29]:[29,31,1.45];
 const [dx,dy]=hold;
 // Keep the edge above the deck throughout the recovery, even on deep lunges.
 const length=[111,150,54,104,99][id];
 const limit=sat((-sy-dy-3)/length);
 let angle=hold[2];
 if(!air&&!(run>0&&run<1)&&Math.sin(angle)>limit)angle=angle>Math.PI/2?Math.PI-Math.asin(limit):Math.asin(limit);
 const cos=Math.cos(angle),sin=Math.sin(angle);
 // The greatsword's painted origin is the guard-side hand. Bring that
 // socket forward so the near wrist can reach the pommel without crossing.
 const heavy=id===1;
 const hx=sx+dx+(heavy?cos*11:0),hy=sy+dy+(heavy?sin*11:0);
 if(!c)return [hx+(id===3?79:97),hy-(id===3?2:11)];
 const wrists=[];
 function arm(far){
  const x=sx+(far?13:0),y=sy+(far?1:0);
  const second=heavy?!far:far;
  let u=second?hx+grip.dx*cos-grip.dy*sin:hx,v=second?hy+grip.dx*sin+grip.dy*cos:hy;
  if(far&&!two){u=x+12+run*((feminine?34:41)*swing-8)-drive*43;v=y+48-run*(12+19*swing*swing+10*swing)+drive*2}
  const [ex,ey]=joint(x,y,u,v,31,1);
  const fore=Math.atan2(ex-u,v-ey);
  const cuffX=(ex-u)*cos+(ey-v)*sin,cuffY=(ey-v)*cos-(ex-u)*sin;
  wrists[second?1:0]={side:cuffY<0?-1:1,turn:Math.atan2(cuffX,Math.abs(cuffY)),skew:Math.max(-.57,Math.min(.57,cuffX/33))};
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
  if(far&&!two){
   c.save();c.translate(u,v);c.rotate(fore);
   c.drawImage(art.limbs,[416,412,416][a],[239,911,571][a],106,82,-7,-3,14,12);
   c.restore()
  }
 }
 c.save();c.translate(neckX-6,neckY+4);c.rotate(.53+run*.48+.071*Math.sin(t*6)+drive*.36);
 const scarf=art.body.scarf??=skin(tail,-42,-4,51,90,2,5);
 const wind=t*5.5,flutter=.095+run*.13;
 deform(c,scarf,flutter*Math.sin(wind),flutter*1.2*Math.sin(wind-1.55));
 c.restore();
 const {out,axis,belt,scale}=costume;
 const k=64/belt,tailHeight=(out.height-belt)*k*[.91,.9,.85][a];
 const sway=run*(.39+weight*.062*swing)+drive*.19+.02*Math.sin(t*3.6)+.04;
 if(!costume.mesh){
  const panel=document.createElement('canvas');
  panel.width=out.width;panel.height=out.height-belt+5;
  panel.getContext('2d').drawImage(out,0,5-belt);
  costume.mesh=skin(panel,-axis*k,-3,out.width*k,tailHeight+3,5,4)
 }
 const flex=(a===1?.62:1)*(.048+run*.096);
 const mid=flex*Math.sin(t*4.4)+drive*.065,tip=flex*Math.sin(t*4.4-1.42)-load*.1;
 // The trailing panels pass behind the legs. The outer hip flap stays
 // in front and follows the near thigh as it lifts.
 c.save();c.translate(hipX,hipY);c.rotate(sway);
 deform(c,costume.mesh,mid,tip,0,2);
 c.restore();
 leg(true);arm(true);leg(false);
 c.save();c.translate(hipX,hipY);c.rotate(sway);
 deform(c,costume.mesh,mid,tip,2,5);
 c.restore();
 c.save();mantleTransform();
 c.drawImage(out,0,0,out.width,belt+6,-axis*k,-63,out.width*k,67);c.restore();
 c.save();c.translate(neckX,neckY);c.rotate(lean*.34-.04+run*.021*swing);
 const size=[43,43,42,45][form],left=[-24,-23,-23,-25][form],top=[-33,-32,-32,-34][form];
 const hair=art.body.hair??=skin(locks,left,top,size,size,4,2,'left');
 deform(c,hair,run*.019+.014*Math.sin(t*6),(.022+.024*run)*Math.sin(t*6-1.26),0,2);
 c.drawImage(head,left,top,size,size);c.restore();
 // Paint the near collar lip over the lower neck.
 c.save();mantleTransform();
 c.beginPath();c.moveTo(-20,-62);c.quadraticCurveTo(-6,-51,17,-56);
 c.lineTo(17,-46);c.lineTo(-20,-46);c.closePath();c.clip();
 c.drawImage(out,0,0,out.width,belt+6,-axis*k,-63,out.width*k,67);
 c.restore();
 arm(false);
 c.save();c.translate(hx,hy);
 c.rotate(angle);c.scale(grip.s,grip.s*[1.4,1.12,1.28,1,1][id]);
 const im=grip.out;
 if(gun)c.drawImage(im,-grip.x,-grip.y);
 else{
  // Split around the grip, not the blade. Shear each cuff toward its
  // forearm while keeping the knuckles pinned to the rigid shaft.
  const offset=[-8,-10,-9,-9][id];
  const pieces=heavy?[[grip.x-112,1],[grip.x,0]]:[[grip.x,0]];
  let cursor=0;
  const rigid=(l,r)=>c.drawImage(im,l,0,r-l,im.height,l-grip.x,-grip.y,r-l,im.height);
  for(const [center,index] of pieces){
   const {side,skew,turn}=wrists[index],l=center-29,r=center+29;
   rigid(cursor,l);cursor=r;
   c.save();c.translate(center-grip.x,offset);c.scale(1,side);
   if(heavy){
    // Pivot the closed palm around the shaft and stretch the heel towards the
    // elbow. Preserve a straight shaft underneath the rotated glove.
    c.save();c.scale(1,side);
    c.drawImage(im,grip.x-64,grip.y+offset-9,25,18,-30,-9,60,18);c.restore();
    c.rotate(-turn*(.55+.35*run));
    c.transform(1,0,Math.sin(turn)*.12,1-.13*Math.abs(Math.sin(turn)),0,0);
    c.beginPath();c.roundRect(-25,-24,50,64,14);c.clip();
    c.drawImage(im,l,0,58,im.height,-29,-grip.y-offset,58,im.height);
   }else{
    c.transform(1,0,skew*.6,1,0,0);
    c.drawImage(im,l,0,r-l,im.height,-29,-grip.y-offset,r-l,im.height);
   }
   c.restore();
   if(heavy&&index===0){
    // The guard-side fingers wrap behind the hilt.
    c.drawImage(im,grip.x-65,grip.y+offset-6,26,12,-27,offset-6,54,12)
   }
  }
  rigid(cursor,im.width)
 }
 c.restore()
}

export const drawSoldier=pose;
export const muzzleAtContact=(art,p,id)=>pose(null,art,{...p,swing:p.wind},id,0);
