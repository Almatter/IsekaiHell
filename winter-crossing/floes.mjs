import {farmPools} from './schools.mjs';
export function readRun(raw){
  return {seed:raw?.seed>>>0,depth:Math.max(0,Math.min(9999,Math.floor(Number(raw?.depth)||0))),complete:raw?.complete===true};
}
export const isDrift=id=>/^drift-[0-7]$/.test(id);
export const marks=w=>w.cacheClaims.filter(isDrift).length;
export const warden=e=>e.id==='western-0'||e.id.startsWith('warden-');
export const stages=['The White Road','The Drowned Fleet','The Hag’s Teeth'];
export function operation(depth){
  return [
    {mode:'recover',quota:6,label:'Recover logs',prompt:'Recover log'},
    {mode:'raid',quota:5,label:'Ignite powder stores',prompt:'Ignite powder · dodge clear'},
    {mode:'hunt',quota:4,label:'Slay marked captains',prompt:''}
  ][(depth-1)%3];
}
export function makeFloes(run){
  let n=run.seed;
  const rng=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rng()*a.length)];
  const depth=run.depth;
  const mission=operation(depth);
  const zone={mission,name:stages[(depth-1)%3]+' · '+depth,width:9600,height:7040,arrival:{x:240,y:3520},
    next:{x:9250,y:4120},gate:{x:9390,y:3520},destination:'beacon',marker:[43,15],walls:[],groups:[],caches:[],sites:[],tiles:[]};
  const {sites,caches,groups,walls}=zone;
  const theme=pick([0,1,2,3,4,5,6,7,8]);
  for(let i=0;i<660;i++)zone.tiles.push([rng()<.22?theme:Math.floor(rng()*9),Math.floor(rng()*4)]);
  sites.push([0,276,3470],[1,9390,3520],[0,9280,3150],[2,9250,4120]);
  const add=(type,x,y,base,boss=false)=>{
    const health=({horde:84,bandit:72,hexer:104,cinder:82})[type];
    groups.push({id:(boss?'warden':'drift')+'-'+type+'-'+groups.length,type,base,
      health:Math.round((boss?320:health)*(1+.24*(depth-1))),grade:boss||type==='hexer'||type==='cinder'?'E':'F',
      route:[[x,y],[x+108,y-78],[x-84,y-168],[x-105,y+26]]});
  };
  const raid=mission.mode==='raid',hunt=mission.mode==='hunt';
  const pool=raid?['bandit','cinder','horde','bandit','cinder']:hunt?['hexer','horde','bandit','hexer','horde']:['horde','bandit','horde','hexer','cinder'];
  for(let row=0;row<8;row++)for(let col=0;col<11;col++){
    const x=650+col*812+Math.round(rng()*320);
    let y=414+row*835+Math.round(rng()*316);
    // Give the arch, camp and shrine their own approach. Keep the same random stream.
    if(col===10&&row===3)y-=710;
    if(col===10&&row===4)y+=790;
    const objective=col===1+((row*5+theme)%8);
    const kind=objective?pick([2,3,4,5]):pick([6,7,8]);
    if(objective||rng()<.65){
      const tower=objective&&(row+theme)%3!==1;
      sites.push([tower?9+(depth-1)%3:kind,x,y]);
      walls.push(tower?[x-117,y-136,234,114]:[x-82,y-113,164,83]);
    }
    if(objective){
      caches.push({id:'drift-'+row,x,y:y+30,guards:[],item:pick(['shadow','rally','quarrel','ward','orb','lance','banditLeather','dirk','crossbow','well','rime'])});
      add(pick(['hexer','cinder']),x-185,y+110,1);
    }
    const type=objective?(raid?'bandit':row%2?'horde':'bandit'):pick(pool);
    add(type,x+149,y+148,objective?3:['hexer','cinder'].includes(type)?1:pick([1,2,2,3]));
    if(objective){
      const site=caches.at(-1);
      site.guards=raid?[]:groups.slice(-2).map(g=>g.id);
      if(hunt){
        const captain=groups.at(row%2?-2:-1);
        captain.health=Math.round(captain.health*1.7);
        captain.grade='E';
        site.guards=[captain.id];
        site.captain=captain.id+'-0';
        [site.x,site.y]=captain.route[0];
      }
    }
  }
  add(['horde','hexer','cinder'][(depth-1)%3],9060,3520,1,true);
  return zone;
}
export function guarded(cache,all){
  return cache.guards?.some(prefix=>all.get(prefix+'-0')?.hp>0);
}
export function driftLoot(e,depth,random=Math.random){
  const boss=warden(e);
  const extras={horde:['rime'],bandit:['banditLeather','dirk','banditLeather','dirk'],hexer:['well','orb'],cinder:['fire','lance']};
  const pool=boss?farmPools.boss:[...extras[e.type],...farmPools[e.type]];
  const item=boss||random()<.12+.63*(1-Math.exp(-.12*(depth-1)))?pool[Math.floor(random()*pool.length)]:null;
  return {renown:boss?Math.min(48,8+4*depth):e.grade==='F'?1:3,item};
}
export function driftGoal(w,z,enemies){
  const n=marks(w);
  const {quota,label}=z.mission;
  const goals=n<quota?z.caches.filter(p=>!w.cacheClaims.includes(p.id)):w.run.complete?[z.gate]:[...enemies].filter(warden);
  let best=Infinity,dir='';
  for(const p of goals){
    const dx=p.x-w.x,dy=p.y-w.y,d=Math.hypot(dx,dy);
    if(d<best){best=d;dir=['E','SE','S','SW','W','NW','N','NE'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];}
  }
  return 'Drift '+w.run.depth+' · '+(n<quota?label+' '+n+'/'+quota:w.run.complete?'East arch':'Slay the warden')+' · '+dir;
}
// Feather atlas edges once. Draw only visible cells, including on the low quality path.
export function landmark(g,art,i,x,y,spires){
  if(i>=9&&spires){
    const frame=i-9,w=[378,452,405][frame];
    g.drawImage(spires,frame*512,0,512,1024,x-w/2,y-w*1.965,w,w*2);
    return;
  }
  const w=[555,442,470,592,408,390,245,390,246][i];
  g.drawImage(art,i%3*640,Math.floor(i/3)*688,640,688,x-w/2,y-w*.98,w,w*1.075);
}
export function floeRenderer(z,ice,art,spires){
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const tiles=Array.from({length:9},(_,i)=>{
    const c=canvas(416,416),g=c.getContext('2d');
    g.drawImage(ice,i%3*416+6,Math.floor(i/3)*416+6,404,404,0,0,416,416);
    g.globalCompositeOperation='destination-in';
    for(const axis of [0,1]){
      const mask=g.createLinearGradient(0,0,axis*416,(1-axis)*416);
      for(const p of [0,.2,.8,1])mask.addColorStop(p,p===0||p===1?'transparent':'#fff');
      g.fillStyle=mask;g.fillRect(0,0,416,416);
    }
    return c;
  });
  function draw(g,v,low,chart=false){
    g.drawImage(ice,8,8,400,400,0,0,z.width,z.height);
    for(let r=Math.max(0,Math.floor((v.y-60)/320));r<Math.min(22,Math.ceil((v.y+v.h+60)/320));r++)
    for(let c=Math.max(0,Math.floor((v.x-60)/320));c<Math.min(30,Math.ceil((v.x+v.w+60)/320));c++){
      const [tile,angle]=z.tiles[r*30+c];
      g.save();g.translate(c*320+160,r*320+160);g.rotate(angle*Math.PI/2);g.drawImage(tiles[tile],-208,-208);g.restore();
    }
    // Break up the ice with broad, stationary pools of coloured light.
    const theme=(z.mission.mode==='hunt'?2:z.mission.mode==='raid'?1:0);
    g.save();
    g.fillStyle=['#75cbef19','#09143942','#2b10464a'][theme];
    g.fillRect(v.x,v.y,v.w,v.h);
    for(const [i,x,y] of z.sites){
      if(x<v.x-420||x>v.x+v.w+420||y<v.y-420||y>v.y+v.h+420)continue;
      if(i>=9){
        if(!low&&!chart){
          g.save();g.translate(x,y);g.scale(1,-.38);g.globalAlpha=.115;
          landmark(g,art,i,0,0,spires);g.restore();
        }
        const glow=g.createRadialGradient(x,y,8,x,y,388);
        const color=['#4eeaff','#ff8633','#c946ff'][i-9];
        glow.addColorStop(0,color+'85');glow.addColorStop(1,color+'00');
        g.globalCompositeOperation='screen';g.fillStyle=glow;g.fillRect(x-388,y-388,776,776);
        g.globalCompositeOperation='source-over';
      }
      g.save();g.translate(x,y-19);g.scale(1,.29);
      const shadow=g.createRadialGradient(0,0,0,0,0,224);
      shadow.addColorStop(0,'#051431be');shadow.addColorStop(1,'#05143100');
      g.fillStyle=shadow;g.fillRect(-224,-224,448,448);g.restore();
    }
    g.restore();
    if(chart)for(const [i,x,y] of z.sites){
      if(x<v.x-310||x>v.x+v.w+310||y<v.y-40||y>v.y+v.h+580)continue;
      landmark(g,art,i,x,y,spires);
    }
  }
  draw.chart=()=>{
    const c=canvas(960,704),g=c.getContext('2d');
    g.scale(.1,.1);draw(g,{x:0,y:0,w:z.width,h:z.height},false,true);return c.toDataURL('image/webp',.82);
  };
  draw.release=()=>{};
  return draw;
}
