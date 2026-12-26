import {sealed,concealed} from './front.mjs?v=41';
import {watchOrders,sideOrders,quests} from './watch-story.mjs?v=41';
import {rooms,road,active,contracts,beacons} from './expedition.mjs?v=31';
import {regions} from './fleet.mjs?v=18';

export function captainMap(run,zone,locked,party=[]){
 const room=rooms[zone],seen=i=>run.seen.includes(i),done=i=>run.cleared.includes(i),litFire=i=>run.litFire.includes(i);
 const visible=(i,d)=>!concealed(run.march,d)&&!sealed(run.march,i,d);
 const known=i=>rooms[i].trial||seen(i)||i===4||quests.some(q=>q.id===i)||beacons.includes(i)||rooms[i].doors.some(d=>visible(i,d)&&seen(d.to))||contracts.some(t=>t.id===i);
 const nodes=new Map();
 const bands=regions.map((name,t)=>{
  const row=road.filter(i=>rooms[i].tier===t);
  const y=58+t*128;
  row.forEach((id,k)=>nodes.set(id,[72+876*(t%2?1-k/(row.length-1):k/(row.length-1)),y]));
  return '<text x="8" y="'+(y-33)+'" fill="#93caeb" font-size="16" letter-spacing="3">'+name.toUpperCase()+'</text>'
 });
 for(const i of [12,13,14,15]){
  const [x,y]=nodes.get(rooms[i].doors[0].to);
  nodes.set(i,[x+(x<510?68:-68),y+54])
 }
 if(rooms[28]){
  const [x,y]=nodes.get(rooms[28].doors[0].to);
  nodes.set(28,[x>500?855:165,y+54])
 }
 for(const i of [29,30]){
  if(!rooms[i])continue;
  const [x,y]=nodes.get(rooms[i].doors[0].to);
  const available=Array.from({length:6},(_,j)=>105+j*162).filter(u=>[...nodes.values()].every(([v,w])=>Math.abs(w-y-54)>44||Math.abs(u-v)>139));
  nodes.set(i,[available.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0]??x,y+54])
 }
 const paths=[],labels=[];
 for(const i of active){
  const [x,y]=nodes.get(i);
  for(const d of rooms[i].doors){
   if(i>d.to||!visible(i,d))continue;
   const [u,v]=nodes.get(d.to);
   const shortcut=Math.abs(road.indexOf(i)-road.indexOf(d.to))>1&&road.includes(i)&&road.includes(d.to);
   const path=shortcut?' C '+x+' '+(y+90)+' '+u+' '+(v-90)+' ':' L ';
   paths.push('<path d="M '+x+' '+y+path+u+' '+v+'" fill="none" stroke="'+(seen(i)&&seen(d.to)?'#92e4ff':'#436586')+'" stroke-width="3" '+(shortcut?'stroke-dasharray="7 6"':'')+'/>')
  }
  const here=i===zone,anchor=beacons.includes(i),lit=known(i);
  const label=lit?rooms[i].name.split(' '):['?'];
  const split=label.length>1&&label.join(' ').length>13?Math.ceil(label.length/2):label.length;
  const lines=[label.slice(0,split).join(' '),label.slice(split).join(' ')].filter(Boolean);
  const color=here?'#fff':anchor&&!litFire(i)?'#ffcf7d':seen(i)?'#a6ecff':lit?'#afbed7':'#738699';
  const icon=here?'YOU':run.march?.shelters?.includes(i)&&run.march.lost.includes(i)?'×':anchor?(litFire(i)?'✓':'✦'):done(i)?'✓':run.march?.shelters?.includes(i)?(run.march?.uses[i]>=3?'◇':'◆'):'';
  labels.push('<g transform="translate('+x+' '+y+')"><path d="M-66 -20H56L66 -10V20H-56L-66 10Z" fill="'+(here?'#185990':'#091b32')+'" stroke="'+color+'" stroke-width="'+(here?3:1)+'"/>'+
   lines.map((l,k)=>'<text text-anchor="middle" y="'+(lines.length===1?6:k*16-2)+'" font-size="15" fill="'+color+'">'+l+'</text>').join('')+
   (icon?'<text x="52" y="-16" text-anchor="middle" font-weight="bold" fill="#ffdd9b" stroke="#08182c" stroke-width="4" paint-order="stroke" font-size="15">'+icon+'</text>':'')+'</g>')
 }

 const markers=[],counts=new Map();
 for(const member of party){
  if(!nodes.has(member.zone))continue;
  const [x,y]=nodes.get(member.zone),i=counts.get(member.zone)||0;
  counts.set(member.zone,i+1);
  markers.push('<g class="partyPin" transform="translate('+(x-52+(i%5)*21)+' '+(y-20-20*Math.floor(i/5))+')"><title>'+member.name+' · '+rooms[member.zone].name+'</title><circle r="11" stroke="#07172e" stroke-width="2" fill="'+member.color+'"/><text y="5" fill="#031327" font-family="system-ui" font-size="15" font-weight="bold" text-anchor="middle">'+member.number+'</text></g>')
 }
 const legend=party.map(m=>'<span style="color:'+m.color+'">'+m.number+' · '+m.name+' — '+rooms[m.zone].name+'</span>').join(' &nbsp; ');
 const task=room.trial?(done(zone)?'Case recovered':'Recover the far case'):room.chase&&!done(zone)?'Escape the pursuing Horde':done(zone)?beacons.includes(zone)&&!litFire(zone)?'Light the beacon':'Patrol defeated':zone===11&&run.march.assault>0?'Hold the High Fire':zone===11?'Defeat the beacon guard':beacons.includes(zone)&&!litFire(zone)?'Light the relay':road.includes(zone)?room.hunt?'Cross · optional vanguard':'Cross · optional patrol':'Clear the patrol';
 const item=(complete,text)=>'<div class="order'+(complete?' complete':'')+'">'+(complete?'✓ ':'◇ ')+text+'</div>';
 return watchOrders(run,zone,rooms,beacons)+
 '<div class="sea"><svg viewBox="0 0 1020 525" role="img" aria-label="Captain’s map. You are at '+room.name+'">'+bands.join('')+paths.join('')+labels.join('')+markers.join('')+'</svg><div class="partyKey">'+legend+'</div></div>'+
 '<div class="keyline">✦ Beacon　 ◆ Supplied　 ◇ Training　 × Overrun　 ✓ Cleared　 ? Beyond sight　 ┄ Shortcut</div>'+
 '<div class="split"><article><h2>'+room.name+' · '+task+'</h2>'+room.doors.filter(d=>visible(zone,d)).map(d=>'<div>'+(d.y?'↑ ':d.x<300?'← ':'→ ')+rooms[d.to].name+(locked(d)?' · '+locked(d):'')+'</div>').join('')+
 '<h2>Optional crossings</h2>'+[29,30].map(i=>item(done(i),rooms[i].name+' · from '+rooms[rooms[i].doors[0].to].name+' · recover the far case for 3 iron and 13 renown. Pair with '+(i===29?'the Ossuary':'the Bell Loft')+' for score credit.')).join('')+
 item(run.smith,'Rescue Oren at Keelbreak · Shelter forge')+
 (done(zone)&&(!beacons.includes(zone)||litFire(zone))?'<p>'+room.line+'</p>':'')+'</article><article><h2>Watch orders · 8 renown each</h2>'+
 contracts.map(t=>item(run.paid.includes(t.id),t.verb+' · '+rooms[t.id].name)).join('')+
 item(run.marks.length>=5,'Watch seals · '+run.marks.length+' / 5')+'</article></div>'+sideOrders(run,rooms)
}
