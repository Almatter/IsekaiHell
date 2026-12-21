// Stored on the host world. Seeded order is shared by saves and visiting heroes.
export function march(seed,road,rooms){
 const order=road.filter(i=>i!==11&&rooms[i].fire);
 let x=(seed^0xb5da19f7)>>>0;
 for(let n=order.length-1;n>0;n--){
  x=(Math.imul(1664525,x)+1013904223)>>>0;
  const j=Math.floor((n+1)*x/4294967296);
  [order[n],order[j]]=[order[j],order[n]]
 }
 const limit=road.length+17;
 return {limit,left:limit,order,uses:{},lost:[],secrets:[]}
}
export const stock=(m,i)=>Math.max(0,3-(m.uses[i]||0));
export const danger=m=>Math.min(4,Math.floor(4*(m.limit-m.left)/m.limit));
export function forecast(m){
 const i=m.lost.length;
 if(i>=m.order.length)return null;
 return {id:m.order[i],at:Math.floor(m.limit*.65*(1-i/m.order.length))}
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
 const next=forecast(m);
 return '<article><h2>'+(m.left?'Horde · '+m.left+' watches left':'The Horde has arrived')+'</h2><p>Each crossing and each death costs the party 1 watch. A shelter rest costs 3. The Horde grows stronger as it closes in. At zero, the final push faces the full invasion.</p>'+
 (next?'<p>Next to fall · '+rooms[next.id].name+' at '+next.at+' watches</p>':'')+
 m.order.map(i=>'<div>'+rooms[i].name+' · '+(m.lost.includes(i)?'Destroyed':stock(m,i)?stock(m,i)+' rests':'Training only')+'</div>').join('')+'</article>'
}