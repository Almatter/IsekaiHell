// World-space routes. Ordinary ledges remain usable when the machinery is idle.
export function routesFor(r){
 const sites=[];
 if(r.id===0||r.id===11)return sites;
 const limit=(r.fire||r.width)-870;
 const start=[535,610,705,560][r.tier];
 for(let x=start;x<limit;x+=[1920,1660,1860,1970][r.tier]){
  if(r.doors.some(d=>!d.y&&Math.abs(x-d.x)<210))continue;
  const i=sites.length;
  const site={x,index:i,until:0};
  sites.push(site);
  // A high route, outside the ordinary single-jump envelope.
  const height=[274,365,305,444][r.tier];
  const offset=[430,220,264,276][r.tier];
  const ledge=[x+offset,height,260];
  if(!r.climb||ledge[0]<r.width-1050){
   const close=r.ledges.find(([u,v])=>Math.abs(u-ledge[0])<245&&Math.abs(v-height)<96);
   site.ledge=close||ledge;
   if(!close)r.ledges.push(ledge);

  }
 }
 if(!r.climb){
  const clear=sites.map(b=>b.ledge).filter(([x,h])=>!r.doors.some(d=>Math.abs(x-d.x)<170&&Math.abs(h-d.y)<135));
  if(clear.length)r.cache=clear[r.id%clear.length]
 }
 return sites
}
export const liftHeight=(x,t)=>18+340*(.5-.5*Math.cos(t*1.38+x*.007));
export function formation(r,pack){
 const end=(r.fire||r.width)-800;
 if(r.id===0||r.id===11)return [...pack].map((code,i)=>[code,r.id===11?r.width*.66:1020+i*(end-1020)/(pack.length-1)]);
 const front=['sw','bh','ws','shw'][r.tier];
 const order=r.id===1?'sw'+pack.slice(2):front+pack.slice(front.length);
 // Preserve named elites and give each group a quiet approach.
 const list=/[SW]/.test(pack)?pack:order;
 const sizes=[[2,2,3],[2,3,2],[3,2,2],[3,3,2]][r.tier];
 const groups=[];
 for(let i=0;i<list.length;){
  const n=sizes[groups.length%3];
  groups.push(list.slice(i,i+n));i+=n
 }
 return groups.flatMap((group,k)=>{
  const stride=r.tier===1?232:185;
  const center=1010+(end-1200)*k/Math.max(1,groups.length-1);
  return [...group].map((code,j)=>[code,center+stride*(j-(group.length-1)/2)])
 })
}
