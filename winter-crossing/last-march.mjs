// Each shelter has its own supplies, independent of the Horde clock.
export function march(road){
 const legs=road.length-1,limit=legs*3;
 return {limit,left:limit,uses:{},secrets:[],shelters:[],legs,paidLegs:[]}
}
export function updateMarch(m,road){
 // Reopen previously overrun shelters with their remaining supplies.
 delete m.lost;
 delete m.order;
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
export function advance(m,n){
 m.left=Math.max(0,m.left-n)
}
export function report(m,rooms){
 const known=m.shelters||[];
 const entries=known.map(i=>{
  const n=stock(m,i);
  return '<div>'+rooms[i].name+' · '+(n?n+(n===1?' rest':' rests'):'Training only')+'</div>'
 });
 return '<article><h2>'+(m.left?'Horde · '+m.left+(m.left===1?' watch left':' watches left'):'The Horde has arrived')+'</h2><p>Crossing, death or supplied rest · 1 watch each</p>'+(m.freeTrips?'<p>Sky relay · Free crossings remaining: '+m.freeTrips+'</p>':'')+'<h2>Discovered shelters</h2>'+(entries.join('')||'<p>None discovered</p>')+'</article>'
}
