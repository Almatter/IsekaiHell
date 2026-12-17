import {beat} from './arts.mjs?v=2';
import {loadArbalist,createRigVisual,sampleArbalist,savedMotion,braceLegs,paintScarf} from './arbalist-rig.mjs?v=12';
import {loadImage} from './terrain.mjs?v=9';
import {portraits,armorChoices,readArmor} from './saves.mjs?v=14';
import {protection,weapons} from './progression.mjs?v=9';
import {castTiming,crossbowBash} from './combat.mjs?v=8';

const art={}, masks={}, colors=new Map(), poses=new WeakMap();
const motion=savedMotion();
const small={};
function cut(name,rect,h){
  const c=layer(Math.round(h*rect[2]/rect[3]),h);
  c.imageSmoothingQuality='high';
  c.drawImage(art[name],...rect,0,0,c.canvas.width,h);
  return c.canvas;
}
let rig,rects;
const clamp=t=>Math.max(0,Math.min(1,t));
function smooth(t){t=clamp(t);return t*t*(3-2*t);}
function layer(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  return c.getContext('2d',{willReadFrequently:true});
}
export async function load(){
  const [skeleton,metadata]=await Promise.all([
    loadArbalist(),fetch('./assets/wardrobe.json?v=3').then(r=>r.json()),
    ...['head','coat','waist','props','limbs','broad','fitted','bust'].map(async k=>art[k]=await loadImage('./assets/wardrobe-'+k+'.webp')),
    ...['coat','waist','limbs','head','broad','fitted','bust'].map(async k=>masks[k]=await loadImage('./assets/'+k+'-mask.png?v=4'))
  ]);
  rig=skeleton;rects=metadata;
  // Split the tall staff and adjacent bow at the offset gutters of the atlas.
  const staff=layer(211,713);
  staff.drawImage(art.props,725,5,211,210,0,0,211,210);
  staff.drawImage(art.props,725,215,165,503,0,210,165,503);
  const bow=layer(435,506);
  bow.drawImage(art.props,960,152,391,89,44,0,391,89);
  bow.drawImage(art.props,916,241,435,417,0,89,435,417);
  art.items=rects.props.map((r,i)=>i===3?staff.canvas:i===4?bow.canvas:cut('props',r,r[3]));
  small.head=rects.head.map(r=>cut('head',r,86));
  small.items=art.items.map((src,i)=>{
    const h=[162,180,90,296,128,60,66,32][i];
    const c=layer(Math.round(h*src.width/src.height),h);
    c.imageSmoothingQuality='high';c.drawImage(src,0,0,c.canvas.width,h);
    return c.canvas;
  });
  document.querySelectorAll('.choice-group label').forEach((label,i)=>{
    if(label.querySelector('canvas'))return;
    const c=layer(180,154);
    c.drawImage(art.head,...rects.head[i*3],20,1,140,160);
    label.prepend(c.canvas);
  });
}
function pigment(hex){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const peak=Math.max(...rgb);
  return rgb.map(c=>c/peak);
}
function tone(part,id){
  const style=armorChoices[part].find(o=>o.id===id);
  if(style===armorChoices[part][0])return null;
  return {rgb:pigment(style.color),gain:part==='cloak'?1.32:1-(style.shade||0)};
}
function fabric(name,index,dyes,size){
  const [x,y,w,h]=rects[name][index];
  const factor=1;
  const W=Math.round(w*factor),H=Math.round(h*factor);
  const work=layer(W,H);
  work.imageSmoothingQuality='high';
  work.drawImage(art[name],x,y,w,h,0,0,W,H);
  if(dyes.some(Boolean)){
    const source=work.getImageData(0,0,W,H),px=source.data;
    work.clearRect(0,0,W,H);
    work.imageSmoothingEnabled=false;
    work.drawImage(masks[name],x,y,w,h,0,0,W,H);
    const ids=work.getImageData(0,0,W,H).data;
    for(let i=0;i<px.length;i+=4){
      const dye=dyes[Math.round(ids[i]/80)];
      if(!dye||!px[i+3])continue;
      if(dye.base){
        const light=Math.max(px[i],px[i+1],px[i+2])/dye.base;
        for(let j=0;j<3;j++)px[i+j]=dye.rgb[j]*Math.pow(light,.83)+Math.max(0,light-1)*53;
        continue;
      }
      const peak=Math.max(px[i],px[i+1],px[i+2]),light=clamp((peak-188)/67);
      for(let j=0;j<3;j++)px[i+j]=peak*dye.gain*(dye.rgb[j]*(1-light)+light);
    }
    work.putImageData(source,0,0);
  }
  if(h<=size)return work.canvas;
  const reduced=layer(Math.round(w*size/h),size);
  reduced.imageSmoothingQuality='high';reduced.drawImage(work.canvas,0,0,reduced.canvas.width,size);
  return reduced.canvas;
}
export const palettes=[
 ['Original','Raven','Copper','Silver','Honey','Plum'],
 ['Original','Porcelain','Peach','Olive','Umber','Ebony'],
 ['Original','Ice','Jade','Amber','Violet','Crimson']
];
const pigments=[
 [null,[43,38,55],[154,48,32],[192,195,213],[201,146,67],[100,56,139]],
 [null,[255,219,204],[245,174,135],[194,135,91],[143,86,60],[94,55,46]],
 [null,[59,178,245],[54,195,125],[252,174,41],[185,105,251],[222,41,62]]
];
export function swatch(group,index,portrait){
  if(index===0)return [['#382d54','#ad3928','#dbcfc6'],['#f6bc98','#f5b694','#d99a69'],['#6caad9','#96bd4f','#f4b13d']][group][portraits.indexOf(portrait)];
  return 'rgb('+pigments[group][index].join(',')+')';
}
// Preserve the embroidered tip and linework when dyeing the cloth.
function streamer(dye){
  const b=rig.bones[rig.ids.get('tail')],rect=b.rect;
  const canvas=document.createElement('canvas');
  canvas.width=rect[2];canvas.height=rect[3];
  const c=canvas.getContext('2d');
  c.drawImage(rig.atlas,...rect,0,0,canvas.width,canvas.height);
  if(dye){
    const image=c.getImageData(0,0,canvas.width,canvas.height),p=image.data;
    for(let i=0;i<p.length;i+=4){
      if(!p[i+3]||p[i]>p[i+2])continue;
      const light=Math.min(248,p[i+2]*1.65);
      for(let j=0;j<3;j++)p[i+j]=light*dye.rgb[j]+light*.08;
    }
    c.putImageData(image,0,0);
  }
  return {canvas,bone:{...b,rect:[0,0,canvas.width,canvas.height]}};
}
function outfit(who,view,large){
  const row=({Light:0,Cloth:1,Heavy:2})[protection[who.gear]?.type]??0;
  const {cloak,plate,trim}=who.armor;
  const build=Math.max(0,portraits.indexOf(who.portrait)),face=who.face||'000';
  const id=[row,view,cloak,plate,trim,large,build,face].join(':');
  if(colors.has(id)){
    const hit=colors.get(id);colors.delete(id);colors.set(id,hit);return hit;
  }
  const dye=readArmor(who.armor),tones=[null,...['cloak','plate','trim'].map(k=>tone(k,dye[k]))];
  const size=large?440:130;
  const hairBase=[61,148,200][build];
  const faceTones=[null,...pigments.map((p,i)=>p[face[i]]?{rgb:p[face[i]],base:[hairBase,build===2?215:247,162][i]}:null)];
  const result={row,build,tail:large?null:streamer(tones[1]),head:fabric('head',build*3+view,faceTones,large?440:86),
    coat:large?fabric('bust',row*3+build,tones,size):fabric(['coat','fitted','broad'][build],row*3+view,tones,size),
    waist:fabric('waist',row*3+view,tones,size),
    boot:fabric('limbs',row*5+2+view,tones,size),
    items:[...(large?art.items:small.items)]};
  result.items[5]=fabric('limbs',row*5,tones,size);
  result.items[6]=fabric('limbs',row*5+1,tones,size);
  colors.set(id,result);
  while(colors.size>22)colors.delete(colors.keys().next().value);
  return result;
}
// The stance and torso share the attack clock, including charging and stagger.
function weight(who,v){
  const a=who.action,blade=who.weapon,p=v.plant??={};
  const hit=smooth((who.hurt||0)/.36);
  let load=0,drive=0,land=0,kick=0;
  if(a?.kind==='attack'||a?.kind==='bash'||a?.kind==='cast'){
    const b=a.kind==='cast'?castTiming:a.kind==='bash'?crossbowBash:a.beat??beat(blade,a.step,who.rank);
    const recovery=(a.t-b.windup)/(b.end+(a.charged?.1:0)-b.windup);
    const shot=blade==='crossbow'&&a.kind==='attack';
    const power=(a.kind==='cast'?.76:blade==='heavy'?1.16:blade==='dirk'?.72:shot?.42:.93)*(a.charged||b.final?1.18:1);
    const rebound=Math.sin(Math.PI*clamp(recovery/.52));
    land=shot?0:rebound*power;
    kick=shot?rebound*(b.final?6:4):0;
    load=power*smooth(a.t/(b.windup*.7))*(1-smooth((recovery-.14)/.86));
    drive=a.holding?0:load*smooth((a.t/b.windup-.66)/.38);
  }
  const evade=a?.kind==='dodge'?Math.sin(Math.PI*clamp(a.t/.295)):0;
  // The same foot leads through the return cut. Reversing it on every
  // combo step used to make the legs cross twice in a fraction of a second.
  p.shift=drive*16-load*6+land*2-6*hit-kick+evade*4;
  p.turn=1;p.spread=load*7+drive*5+evade*6;p.sink=(v.pivot||0)*5+load*6-drive*2+land*4+hit*5;
  return p;
}
function legs(c,v,side,north,shape,p){
  const hip=side?v.world[1]+4:v.axis[17]+9;
  const plant=(sign,y)=>{
    const u=clamp((y-hip)/Math.max(1,223-hip)),lead=sign*p.turn;
    const dx=(side?p.shift:p.turn*p.sink*.7)*(1-u)+lead*p.spread*u*(side?1:.42);
    const dy=p.sink*(1-u)+(side?0:lead*(north?-1:1)*p.spread*u*.32);
    c.translate(dx,dy);
  };
  if(side){
    braceLegs(rig,v,p.shift,p.sink,p.spread);
    for(const which of ['far','near']){
      const idx=rig.ids.get(which+'Thigh'),boot=rig.ids.get(which+'Boot');
      for(const j of [idx,boot]){
        const b=rig.bones[j],p=j*3,w=v.world;
        c.save();c.translate(w[p],w[p+1]);c.rotate(w[p+2]);
        if(j===idx)c.drawImage(rig.atlas,...b.rect,b.x,b.y-3,b.w,b.h+6);
        else{
          const {width:W,height:H}=shape.boot;
          c.drawImage(shape.boot,0,0,W,H*.76,-10,-6,32,b.h*.76+4);
          const k=which==='near'?0:3;
          c.restore();c.save();c.translate(v.feet[k],v.feet[k+1]);c.rotate(v.feet[k+2]);
          c.drawImage(shape.boot,0,H*.65,W,H*.35,-10,-b.h*.06,32,b.h*.36);
        }
        c.restore();
      }
    }
  }else{
    const parts=rig.axial.views[north?'north':'south'].parts,a=v.axis;
    for(const i of [0,2,1,3]){
      const j=i*4,w=a[j+2],h=a[j+3];
      c.save();plant(i<2?1:-1,a[j+1]);c.translate(a[j]+w/2,a[j+1]);c.rotate(v.axisAngles[i]);
      if(i%2)c.drawImage(shape.boot,-9,-6,18,h+7);
      else c.drawImage(rig.axial.atlas,...parts.thigh,-w/2,-2,w,h+3);
      c.restore();
    }
  }
}
// Grip keys in shoulder space. The blade passes through the contact key at full
// speed. Use the same phase for the wrist, the supporting hand and the tip.
const cuts={
  sword:[
    [[3,-56,-3.64],[47,-27,-1.57],[34,1,-.57]],
    [[18,6,-.31],[48,-24,-1.59],[22,-53,-2.74]],
    [[-9,-19,-1.88],[51,-29,-1.57],[48,-28,-1.55]],
    [[-12,-54,-3.89],[48,-30,-1.65],[32,3,-.36]]],
  heavy:[
    [[7,-59,-3.65],[43,-30,-1.58],[34,-9,-.84]],
    [[24,-9,-.83],[43,-21,-1.5],[22,-52,-2.74]],
    [[4,-66,-3.38],[41,-33,-1.67],[36,-11,-.85]]],
  dirk:[
    [[-8,-30,-2.1],[50,-31,-1.65],[45,-25,-1.34]],
    [[15,6,-.15],[45,-21,-1.62],[23,-51,-2.69]],
    [[6,-46,-2.52],[49,-34,-1.64],[32,-3,-.6]],
    [[-6,-17,-1.04],[46,-18,-1.48],[41,-33,-1.97]],
    [[-17,-32,-1.89],[53,-33,-1.57],[49,-31,-1.52]]],
  staff:[
    [[2,-24,.53],[46,-24,1.5],[38,-20,1.8]],
    [[9,-5,2.42],[44,-23,1.62],[18,-47,.31]],
    [[4,-60,-.38],[43,-33,1.53],[34,-4,2.34]]],
  crossbow:[
    [[24,-44,1.56],[26,-43,1.57],[14,-46,1.39]],
    [[21,-38,1.66],[26,-40,1.57],[18,-43,1.46]],
    [[19,-45,1.61],[30,-45,1.57],[11,-51,1.29]]]
};
function attackGrip(weapon,step,t,wind,end,held,side,north,rest){
  const keys=cuts[weapon][step]??cuts[weapon][0];
  const bow=weapon==='crossbow',staff=weapon==='staff',heavy=weapon==='heavy';
  const sign=north?1:-1,reverse=step%2?-1:1;
  const thrust=weapon==='sword'&&step===2||weapon==='dirk'&&step%2===0;
  const duration=end-wind;
  const start=wind*(bow?.84:.73),stop=wind+duration*(bow?.22:heavy?.36:.30);
  const load=smooth(t/start);
  const phase=held?0:t<wind?.5*clamp((t-start)/(wind-start)):.5+.5*clamp((t-wind)/(stop-wind));
  const settle=held?0:smooth((t-stop)/(end-stop));
  const amount=load*(1-settle);
  const pose=rest.slice();
  for(let i=0;i<4;i++){
    let a=keys[0][i],b=keys[1][i],d=keys[2][i];
    if(i===3){a=b=d=1;}
    if(!side){
      if(bow){
        a=b=d=[sign*7,-37,north?0:-Math.PI,.58][i];
      }else{
        const reach=heavy?17:32;
        const axis=sign*reverse,up=north?-1:1;
        const base=(staff?Math.PI:0)+(north?-Math.PI:0);
        a=[thrust?sign*25:axis*reach,keys[0][1],base-up*axis*(thrust?.8:1.64),.91][i];
        b=[sign*(north?22:heavy?5:11),-28+up*15,base-up*sign*.28,north?.67:.54][i];
        d=[thrust?sign*7:-axis*reach,thrust?-27+up*18:keys[2][1],base+up*axis*(thrust?.13:1.39),thrust?.42:.92][i];
      }
    }
    // Two eased segments share a contact tangent. A reversal stops at the contact
    // key instead of overshooting the handle before the weapon recoils.
    const u=phase<.5?phase*2:phase*2-1;
    const tangent=(b-a)*(d-b)>0?2*(b-a)*(d-b)/(d-a):0;
    const target=phase<.5?a+(b-a)*smooth(u)+tangent*u*u*(u-1)
      :b+(d-b)*smooth(u)+tangent*u*(1-u)*(1-u);
    // Unwrap each end against its adjacent key to avoid a reverse spin during recovery.
    let ready=rest[i];
    if(i===2)ready+=Math.round(((settle?d:a)-ready)/(2*Math.PI))*2*Math.PI;
    pose[i]=ready+(target-ready)*amount;
  }
  return pose;
}
const tools={sword:[0,26,106,.13],heavy:[1,32,143,.195],dirk:[2,19,46,.21],staff:[3,34,162,.60],crossbow:[4,50,60,.61]};
function arm(c,items,sx,sy,hx,hy,pole,weapon,angle,depth=1,behind=false){
  const dx=hx-sx,dy=hy-sy,dist=Math.hypot(dx,dy)||1;
  const bend=Math.sqrt(Math.max(0,25*25-dist*dist/4));
  const ex=sx+dx*.5-pole*bend*dy/dist;
  // The hidden elbow tucks behind the ribs as the grip passes the chest.
  const ey=Math.max(behind?sy+Math.min(6,dy*.5+12):-Infinity,sy+dy*.5+pole*bend*dx/dist);
  function segment(i,x,y,u,v,w){
    const h=Math.hypot(u-x,v-y);
    c.save();c.translate(x,y);c.rotate(Math.atan2(x-u,v-y));
    c.drawImage(items[i],-w/2,-6,w,h+12);
    c.restore();
  }
  segment(5,sx,sy,ex,ey,16);segment(6,ex,ey,hx,hy,13);
  if(!weapon){
    c.drawImage(items[7],hx-5.5,hy-6,11,13);
    return;
  }
  const [i,w,h,grip]=tools[weapon];
  c.save();c.translate(hx,hy);c.rotate(angle);c.scale(1,depth);
  c.drawImage(items[i],-w*.5,-grip*h,w,h);
  c.restore();
  c.save();c.translate(hx,hy);c.rotate(Math.atan2(hy-ey,hx-ex)-1.57);
  c.drawImage(items[7],-6,-6,12,13);c.restore();
}
// Trace the rendered edge from the actual grip, including foreshortening.
function edge(c,v,weapon,t,wind,step,angle,x,y,depth,charged){
  const old=v.edge;
  v.edge={step,t,angle,x,y,depth,weapon};
  if(!old||old.weapon!==weapon||old.step!==step||t<wind*.73||t>wind+.105||t<=old.t||t-old.t>.08)return;
  const delta=Math.atan2(Math.sin(angle-old.angle),Math.cos(angle-old.angle));
  if(Math.abs(delta)<.034)return;
  const [, ,height,grip]=tools[weapon];
  const length=height*(weapon==='staff'?-grip:1-grip);
  const hot=charged||weapon==='heavy';
  const tint=hot?'#ffbb53':weapon==='staff'?'#db97ff':'#56eaff';
  const sweep=Math.min(.73,Math.abs(delta)*1.45);
  c.save();c.globalAlpha*=Math.min(1,sweep+.22);c.globalCompositeOperation='lighter';
  const path=(u,r)=>{
    const a=old.angle+delta*u,len=length*r*(old.depth+(depth-old.depth)*u);
    c.lineTo(old.x+(x-old.x)*u-len*Math.sin(a),old.y+(y-old.y)*u+len*Math.cos(a));
  };
  for(const [width,color] of [[.62,tint+'32'],[.24,tint+'58'],[.047,'#fffbd6cd']]){
    c.beginPath();
    for(let k=0;k<=12;k++)path(k/12,.99);
    for(let k=12;k>=0;k--)path(k/12,.99-width*k/12);
    c.closePath();c.fillStyle=color;c.fill();
  }
  c.restore();
}
function body(c,who,v,view,large,now){
  const side=view===1,north=view===2;
  const shape=outfit(who,view,large),row=shape.row;
  const action=who.action,kind=action?.kind,weapon=who.weapon||'sword';
  const great=weapon==="heavy"&&!large;
  const bow=!large&&weapon==='crossbow',staff=!large&&weapon==='staff';
  const timing=kind==='cast'?castTiming:kind==='bash'?crossbowBash:kind==='attack'?(action.beat??beat(weapon,action.step,who.rank)):weapons[weapon];
  const t=action?.t||0,wind=timing.windup,end=timing.end+(action?.charged?.1:0);
  const active=['attack','bash','cast'].includes(kind);
  const prep=active?smooth(t/(wind*.76)):0;
  const strike=active&&!action.holding?smooth((t-wind*.73)/(wind*.33)):0;
  const recovery=(t-wind)/(end-wind);
  const finish=active?smooth((recovery-.09)/.91):0;
  const lift=prep*(1-finish),push=strike*(1-finish),brace=v.guardWeight;
  const cycle=v.stridePhase*2*Math.PI;
  const walk=v.walkWeight*(1-.85*lift)*Math.cos(cycle-.25);
  const follow=v.walkWeight*(1-.8*lift)*Math.sin(cycle-.45);
  const run=v.runWeight*(1-lift);
  const ax=v.axis,w=v.world;
  const x=side?w[0]:ax[16]+ax[18]/2,y=side?w[1]+4:ax[17]+9;
  const roll=kind==='dodge'?Math.sin(t/.295*Math.PI):0;
  const sequence=kind==='attack'?action.step||0:0;
  const backhand=sequence%2===1?-1:1;
  const followThrough=active?Math.sin(Math.PI*clamp(recovery/.53)):0;
  const force=timing.final||action?.charged?1.16:1;
  const windTorso=active?(great?.24:staff?.19:bow?.07:.17)*force*(push*2-lift+followThrough*(bow?-1.4:.35))*(side?1:backhand):0;
  const tilt=windTorso*(side?1:north?-1:1)+(side?.044+w[5]*.77+.059*walk+.117*run:v.axisAngles[5]*.88)+(side?.17:.045)*roll-(who.hurt||0)*.55;
  const build=shape.build,width=[1,.93,1.16][build];
  const coatW=large?[67,67,75][build]:(side?[34,36,39]:[55,56,63])[row]*width,coatH=large?66:55;
  const skirtW=(side?[39,46,40]:[56,77,61])[row]*(build===2?1.12:1),skirtH=[43,69,49][row];
  c.save();c.translate(x,y);
  if(!large){
  c.save();c.rotate((side?v.skirt:v.axisAngles[4])*.37-windTorso*.38+follow*(row===1?.073:.034)+(side?run*.095:0));
  c.drawImage(shape.waist,-skirtW/2,-9,skirtW,skirtH);c.restore();
  c.rotate(tilt-(side?.095:.045)*(v.pivot||0));
  const breath=Math.sin(now*2.4)*.55;
  c.translate(0,breath);
  const trail=()=>{
    c.save();c.translate(side?-9:-5,-coatH+7);
    c.rotate((side?.18+.49*v.walkWeight+.15*run:north?-.22+.28*walk:.63)+.075*Math.sin(now*2.5)-tilt*.65);
    c.scale(1.42,1.56);
    paintScarf(c,shape.tail.canvas,shape.tail.bone,v.cloth);
    c.restore();
  };
  if(!north)trail();
  const sway=walk*(side?14+run*8:4)*(1-brace);
  const hand=side||north?1:-1;
  const ready=Math.min(1,brace+lift);
  const reach=side?(staff?27:14)+push*16+brace*10-sway*(staff||bow?.24:.88):29+push*4-brace*19;
  let hx=reach*hand,hy=side?9-(bow?19:0)-ready*25-push*5-run*8+follow*2:12-(bow?11:0)-ready*24+walk*4-run*6;
  const swing=side?(staff?.22:bow?2.02:-.88):(staff?hand*.14:bow?(north?.8:-.8):hand*-.69);
  let angle=swing;
  if(large&&staff)angle=0;
  if(bow)angle+=lift*(side?-.45:north?-.8:-2.34)+.035*follow*(1-lift);
  else if(staff)angle+=(side?1:hand)*(.64*push-.24*lift);
  else if(side)angle+=-2.6*lift+2.05*push-2.3*brace;
  else angle+=hand*(-2.25*lift+4.15*push-1.55*brace);
  if(great){
    hx=side?25+push*11:hand*(9-push*17);
    hy=-6-22*lift+9*push;
    angle=side?-1.19-2.6*lift+2.47*push+.05*follow-1.2*brace:hand*(1.27+1.65*lift-2.02*push+.86*brace);
  }else if(weapon==='sword'&&!active)angle-=hand*.16*(1-brace);
  // On the sprint keep light blades trailing clear of the knees. Paired
  // weapons stay tight to the body, with the head tracking the horizon.
  if(side&&!great&&!staff&&!bow){
    hx-=run*26+roll*9;
    hy-=run*9+walk*run*5;
    // Take the blade out to the side through the turn instead of dragging
    // the point down between the legs as running starts and stops.
    angle+=run*2.16+.11*follow+.12*roll;
  }else if(!side&&!great&&!staff&&!bow){
    hx+=hand*(run*4+follow*2);
    angle+=hand*(.1*follow-.18*run);
  }else if(side&&great){
    angle-=.33*run;
    hy-=5*run;
  }else if(side&&staff){
    angle+=.33*run+.09*follow;
  }
  let depth=bow&&!side?1-.6*lift:1;
  if(side&&!great&&!staff&&!bow&&!active)depth-=Math.sin(run*Math.PI)*.4;
  if(kind==='attack'){
    const idle=great?(side?-1.19:hand*1.27):weapon==='sword'?(side?-1.04:hand*-.85):swing;
    const rest=[side?(great?25:staff?27:14):hand*(great?9:29),great?-6:bow?(side?-10:1):side?9:12,idle,1];
    [hx,hy,angle,depth]=attackGrip(weapon,sequence,t,wind,end,action.holding,side,north,rest);
    angle-=tilt*lift;
  }
  if(kind==='cast'){
    // Present the focus with the palm or the end of the staff.
    const summon=lift-push;
    hx+=(side?1:hand)*(push*7-summon*11);
    hy-=summon*(staff?26:14)+push*10;
    if(staff)angle+=(side?1:hand)*(.66*push-.54*summon);
  }
  // Bridge early combo cancels from the visible grip, taking the shorter angular path.
  if(!large){
    const last=v.grip,link=active&&last?.weapon===weapon&&last.view===view;
    if(link&&(sequence!==last.sequence||kind!==last.kind||t<last.t-.025)&&now-last.now<.15){
      v.bridge=last;
      if(kind==='attack'){
        // Select one arc to the wind-up once, including a sprint or
        // interrupted return cut that starts across the ±π boundary.
        const key=attackGrip(weapon,sequence,wind,wind,end,true,side,north,[0,0,0,1]);
        v.bridge.ready=key;
      }
    }
    const duration=wind*(bow?.84:.73);
    if(!link||t>=duration)v.bridge=null;
    if(v.bridge){
      const prior=v.bridge,progress=smooth(t/duration);
      if(prior.ready){
        const [tx,ty,ta,td]=prior.ready;
        depth=prior.depth+(td-prior.depth)*progress;
        hx=prior.hx+(tx-prior.hx)*progress;hy=prior.hy+(ty-prior.hy)*progress;
        angle=prior.angle+Math.atan2(Math.sin(ta-prior.angle),Math.cos(ta-prior.angle))*progress-tilt*lift;
      }else{
        depth+=(prior.depth-depth)*(1-progress);
        hx+=(prior.hx-hx)*(1-progress);hy+=(prior.hy-hy)*(1-progress);
        angle+=Math.atan2(Math.sin(prior.angle-angle),Math.cos(prior.angle-angle))*(1-progress);
      }
    }
    v.grip={weapon,kind,view,sequence,now,hx,hy,angle,depth,t};
  }
  // Keep the long blade clear of the ice in low guards and between strikes.
  if(side&&great&&Math.cos(angle+tilt)>0){
    const height=222-(y+v.plant.sink+hy*Math.cos(tilt)+hx*Math.sin(tilt));
    const limit=Math.acos(Math.max(0,Math.min(1,height/116)));
    const current=Math.atan2(Math.sin(angle+tilt),Math.cos(angle+tilt));
    if(Math.abs(current)<limit)angle+=(current>0?limit:-limit)-current;
  }
  const shoulders=(side?6+backhand*(lift*4-push*9):19-4*lift)*width;
  const supportX=side?(bow?32:8+sway+lift*10-push*22+run*14):(-hand)*(bow?5:29);
  const items=shape.items;
  const supportY=side?(bow?-16+follow*2-run*8:9-run*27-follow*4-walk*run*9):bow?-6+walk*4-run*6:12-walk*(7+run*8)-run*10;
  const paired=great||bow||staff;
  if(paired&&!active){
    hx+=walk*(side?4:3)*(1-brace);
    hy+=(follow*3-run*walk*2)*(1-brace);
  }
  const spacing=(great?14:bow?16:21)*depth;
  const casting=kind==='cast';
  const secondX=supportX+(side?(casting?35*push:9*lift-17*push):hand*(casting?16*push:-7*push));
  const secondY=supportY-ready*20-(casting?push*22:lift*9-push*23);
  // Keep both wrists within a two-link reach. Translate the shared handle as one.
  for(let k=0;k<(paired?5:1);k++){
    const back=k%2===1;
    const dx=hx+(back?spacing*Math.sin(angle):0)-(back?-1:1)*hand*shoulders;
    const dy=hy+31-(back?spacing*Math.cos(angle):0);
    const r=Math.hypot(dx,dy);
    if(r>49){hx-=dx*(1-49/r);hy-=dy*(1-49/r);}
  }
  const freeReach=Math.min(1,48/(Math.hypot(secondX+hand*shoulders,secondY+31)||1));
  const offX=paired?hx+spacing*Math.sin(angle):(secondX+hand*shoulders)*freeReach-hand*shoulders;
  const offY=paired?hy-spacing*Math.cos(angle):(secondY+31)*freeReach-31;
  function support(){arm(c,items,-hand*shoulders,-31,offX,offY,side?1:-hand,null,0,1,side);}
  function primary(){
    if(kind==='attack'&&!bow)edge(c,v,weapon,t,wind,sequence,angle,hx,hy,depth,action.charged);
    else v.edge=null;
    arm(c,items,hand*shoulders,-31,hx,hy,hand,weapon,angle,depth);}
  const raised=!side&&!north&&(paired||brace>.12||active);
  if((!raised||!paired)&&!(casting&&!paired&&!north))support();
  if(north)primary();
  c.drawImage(shape.coat,-coatW/2,-coatH,coatW,coatH+2);
  if(north)trail();
  if(!north)primary();
  if(raised&&paired||casting&&!paired&&!north)support();
  if(side&&paired)c.drawImage(items[7],offX-5,offY-6,11,12);
  }else c.drawImage(shape.coat,-coatW/2,-coatH,coatW,coatH+2);
  const index=Math.max(0,portraits.indexOf(who.portrait))*3+view,rect=rects.head[index];
  const h=[36,35,33][build],W=h*rect[2]/rect[3];
  c.save();
  const neckX=(side?-.018:build===2?-.038:-.019)*W;
  c.translate(neckX,-coatH+(side?9:north?9.5:large?7.9:6.6));
  c.rotate((side?(w[8]-tilt)*.56-run*.12:v.axisAngles[6])+.018*walk-windTorso*.48);
  c.drawImage(shape.head,-W*(side?.45:.5),-h,W,h);
  c.restore();
  // Replace only the front fold of the collar over the neck.
  c.save();c.translate(0,-coatH);
  const seam=side?5:north?4:large?3:2.9;
  c.beginPath();c.moveTo(-10,seam-.9);
  c.quadraticCurveTo(0,seam+3,10,seam-.9);
  c.lineTo(10,13);c.lineTo(-10,13);c.closePath();c.clip();
  c.drawImage(shape.coat,-coatW/2,0,coatW,coatH+2);
  c.restore();c.restore();
}
function paint(c,who,v,x,y,scale,now,large=false){
  const view=v.heading===3?1:v.heading;
  c.save();c.imageSmoothingEnabled=true;c.translate(x,y);
  if(!large){
    c.fillStyle='rgba(5,20,32,.27)';c.beginPath();c.ellipse(0,-1,25*scale,6*scale,0,0,Math.PI*2);c.fill();
  }
  c.scale(v.heading===3?-scale:scale,scale);
  if(who.alive===false||who.hp===0)c.rotate(1.48);
  c.translate(-128,-228);
  if(!large){
    const p=weight(who,v);
    legs(c,v,view===1,view===2,outfit(who,view,false),p);
    c.translate(view===1?p.shift:p.turn*p.sink*.7,p.sink);
  }
  body(c,who,v,view,large,now);
  c.restore();
}
let mode=0,walker,lastStep=0,distance=0;
const cycles=['Walk','Run','Stop'];
globalThis.document?.getElementById('cycle-preview')?.addEventListener('click',event=>{
  mode=(mode+1)%3;
  event.currentTarget.textContent=cycles[mode];
  walker=null;
});
export function animate(canvas,draft,kit,now){
  if(!mode){
    if(!walker)preview(canvas,draft,kit,false);
    return;
  }
  const heading=draft.facing,run=mode===2;
  if(!walker||walker.heading!==heading){
    walker=createRigVisual(rig);distance=0;lastStep=now;
  }
  distance+=Math.min(.05,now-lastStep)*(run?286:74);
  lastStep=now;
  const c=canvas.getContext('2d');
  const x=[0,1,0,-1][heading]*distance,y=[1,0,-1,0][heading]*distance;
  sampleArbalist(rig,walker,{x,y,now,heading,sprint:run},motion);
  c.clearRect(0,0,canvas.width,canvas.height);
  paint(c,{...kit,...draft},walker,192,333,1.51,now);
}
export function preview(canvas,draft,kit,large){
  const c=canvas.getContext('2d'),v=createRigVisual(rig);
  c.clearRect(0,0,canvas.width,canvas.height);
  const heading=large?0:draft.facing;
  sampleArbalist(rig,v,{x:0,y:0,now:0,heading},motion);
  const who={...kit,...draft};
  if(large)paint(c,who,v,410,1914,9.55,0,true);
  else {walker=mode?null:v;distance=0;lastStep=0;paint(c,who,v,192,333,1.51,0);}
}
export function draw(c,who,x,y,d,alpha,now,identity){
  let v=poses.get(identity);
  if(!v){v=createRigVisual(rig);poses.set(identity,v);}
  const a=who.action;
  const action=['bash','cast'].includes(a?.kind)?a.kind:undefined;
  const timing=action==='bash'?crossbowBash:action==='cast'?castTiming:a?.kind==='attack'?(a.beat??beat(who.weapon,a.step,who.rank)):weapons[who.weapon];
  sampleArbalist(rig,v,{x,y,now,field:true,planted:!!a||who.hurt>0,heading:a?.heading??d,aiming:a?.kind==='attack'&&who.weapon==='crossbow',
    action,attack:a?.t||0,windup:timing.windup,end:timing.end,guard:who.guard,block:who.block||0,
    sprint:who.sprint,crouch:who.crouch||a?.kind==='dodge'},motion);
  c.save();c.globalAlpha*=alpha;paint(c,who,v,x,y,.78,now);c.restore();
}
export {arbalistWalkSpeed,arbalistGuardSpeed,arbalistCrouchSpeed} from './arbalist-rig.mjs?v=12';
