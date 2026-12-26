// Stored on the host world. Seeded order is shared by saves and visiting heroes.
export function march(seed,road,rooms){
 const order=road.filter(i=>i!==11&&rooms[i].fire);
 let x=(seed^0xb5da19f7)>>>0;
 for(let n=order.length-1;n>0;n--){
  x=(Math.imul(1664525,x)+1013904223)>>>0;
  const j=Math.floor((n+1)*x/4294967296);
  [order[n],order[j]]=[order[j],order[n]]
 }
 const legs=road.length-1,limit=legs*3;
 return {limit,left:limit,order,uses:{},lost:[],secrets:[],shelters:[],legs,paidLegs:[]}
}
// Carry the watches already spent into the new budget without reviving lost shelters.
export function updateMarch(m,road){
 if(m.legs!=null)return;
 m.legs=road.length-1;
 const spent=m.limit-m.left;
 m.limit=m.legs*3;
 m.left=m.left?Math.max(0,m.limit-spent):0;
 m.shelters=Object.keys(m.uses).map(Number);
 m.paidLegs=[]
}
// Companions following the same main route share the initial crossing cost.
// Returning through a gate, or making the same crossing again, costs another watch.
export function crossingCost(m,traveller,road,from,to){
 const i=road.indexOf(from);
 if(i<0||road[i+1]!==to)return 1;
 const crossed=traveller.crossed??=[];
 if(crossed.includes(to))return 1;
 crossed.push(to);
 if(m.paidLegs.includes(to))return 0;
 m.paidLegs.push(to);
 return 1
}
export const stock=(m,i)=>Math.max(0,3-(m.uses[i]||0));
export const danger=m=>Math.min(4,Math.floor(4*(m.limit-m.left)/m.limit));
export function forecast(m){
 const i=m.lost.length;
 if(i>=m.order.length)return null;
 // The direct route plus a supplied rest at each shelter is safe.
 const first=m.limit-m.legs-m.order.length-1;
 return {id:m.order[i],at:Math.floor(first*(m.order.length-i)/m.order.length)}
}
export function advance(m,n,protect){
 m.left=Math.max(0,m.left-n);
 let next=forecast(m);
 const gone=[];
 while(next&&m.left<=next.at){
  if(next.id===protect){
   const k=m.lost.length;
   if(k+1>=m.order.length)break;
   [m.order[k],m.order[k+1]]=[m.order[k+1],m.order[k]]
  }
  const id=m.order[m.lost.length];
  gone.push(id);m.lost.push(id);next=forecast(m)
 }
 return gone
}
export function report(m,rooms){
 const known=m.shelters||[];
 const entries=known.map(i=>{
  const n=stock(m,i);
  return '<div>'+rooms[i].name+' · '+(m.lost.includes(i)?'Overrun':n?n+(n===1?' rest':' rests'):'Training only')+'</div>'
 });
 return '<article><h2>'+(m.left?'Horde · '+m.left+(m.left===1?' watch left':' watches left'):'The Horde has arrived')+'</h2><p>Crossing, death or supplied rest · 1 watch each</p>'+(m.freeTrips?'<p>Sky relay · Free crossings remaining: '+m.freeTrips+'</p>':'')+'<h2>Discovered shelters</h2>'+(entries.join('')||'<p>None discovered</p>')+'</article>'
}
