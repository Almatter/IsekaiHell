import {rating} from './standing.mjs?v=25';
import {awards,elapsed,esc,fame,band} from './crossing-record.mjs?v=31';
import {lines} from './watch-lines.mjs?v=25';
const emblems=[
'M12 13L33 34M16 8L38 30L39 39L30 37L8 16ZM9 22L22 9M8 8L13 13',
'M15 16V11Q24 0 33 11V16M11 17H37L33 37H15ZM24 20L20 29L24 33L28 29ZM12 40H36',
'M8 10H40V30H29L32 41L24 36L16 41L18 30H8ZM8 11L22 20L27 15L24 26L40 10',
'M6 16L30 10L35 29L11 36ZM7 17L22 24L30 10M33 18A8 8 0 1 0 34 18L36 33L41 40',
'M24 7L31 14L24 21L17 14ZM13 24L20 31L13 38L6 31ZM35 24L42 31L35 38L28 31Z',
'M21 31L16 36Q5 40 8 28L18 18Q28 14 28 24M27 17L32 12Q43 8 40 20L30 30Q20 34 20 24M16 32L32 16',
'M24 5Q24 15 34 19Q45 34 24 41Q3 34 14 19L16 26ZM24 22Q14 36 24 40Q34 36 24 22Z',
'M24 5L39 18L24 43L9 18ZM9 18H39M24 5L18 18L24 43L30 18Z',
'M7 18H21L18 33H10ZM27 18H41L38 33H30ZM14 17Q24 -2 34 17M11 37H37',
'M9 12L17 21L24 8L31 21L39 12L35 32H13ZM14 37H34M24 22V28',
'M8 22A16 16 0 0 1 31 9L19 25L28 22L16 38M40 24A16 16 0 0 1 21 39L34 18L25 22L36 12',
'M5 24Q24 2 43 24Q24 46 5 24ZM24 17A7 7 0 1 1 23.9 17M24 5V10M24 38V43'
];
const frame='M24 1L45 12V32L24 47L3 32V12Z';
export function badge(i){
 if(!awards[i])return '';
 return '<svg class="medal" viewBox="0 0 48 48" aria-hidden="true"><path fill="#102642" stroke="#eabb69" d="'+frame+'"/><path stroke="#ffe7a4" stroke-width="2" fill="none" d="'+emblems[i]+'"/></svg>'
}
const paths=emblems.map(s=>new Path2D(s)),outline=new Path2D(frame);
export function seal(ctx,i,x,y,size){
 if(!paths[i])return;
 ctx.save();ctx.translate(x,y);ctx.scale(size/48,size/48);ctx.strokeStyle='#ffd788';ctx.lineWidth=2;ctx.fillStyle='#0a1d38';ctx.fill(outline);ctx.stroke(outline);ctx.stroke(paths[i]);ctx.restore()
}
export const fateText=r=>r.fate==='defeat'?'Crownwatch fell':r.companion?'Witness to the High Fire':r.fate==='home'?'Returned from Crownwatch':r.fate==='lever'?'Fell holding the outer lights':'Fell beneath the tower lens';
export function legacy(r){
 if(r.fate==='defeat')return ['The dark shore','The warning died at Crownwatch.'];
 if(r.fate==='lever')return ['The last convoy','The wounded reached the shore under the light you held.'];
 if(r.fate==='ashes')return ['The broken lens','The tower fell with its commander. The beacon burned for one last night.'];
 if(r.feats.includes(0))return ['The unmarked road','The watch learns your route. Future messengers can slip past the patrols.'];
 if(r.feats.includes(5))return ['The open gallery','Those who escaped the gallery return each winter to guide the next company.'];
 if(r.feats.includes(1))return ['The lamp school','The youngest recruits train to carry a warning with only their issued kit.'];
 if(r.feats.includes(11))return ['The new cipher','The watch replaces its stolen signals. False orders can no longer open the gates.'];
 return ['The second watch','The Kingdom posts sentries on both sides of every gate. The ambush will never work the same way again.']
}
export function summary(r,full){
 return ['Winter Crossing   /   '+r.name+' · '+r.party,'Execution · '+rating(r),fateText(r),'Reputation · '+r.title+' · '+fame[r.rank],'Legacy · '+legacy(r).join(' — '),elapsed(r.duration)+' · '+r.falls+' falls · '+r.upgrades+' upgrades · '+r.carried+' renown carried',r.feats.map(i=>awards[i][0]).join(' • '),full?[r.enemy,...r.choices,'Seed '+r.seed].join(' / '):''].filter(Boolean).join('\n')
}
export function paint(canvas,r,full,portrait,bg){
 const g=canvas.getContext('2d'),w=1080;
 canvas.width=w;canvas.height=full?1660:1350;
 const h=canvas.height;
 g.fillStyle='#071226';g.fillRect(0,0,w,h);
 g.drawImage(bg,170,0,912,621,0,0,w,740);
 const wash=g.createLinearGradient(0,0,0,745);
 for(const [y,col] of [[0,'#040c1bee'],[.6,'#04162b44'],[1,'#071226']])wash.addColorStop(y,col);
 g.fillStyle=wash;g.fillRect(0,0,w,745);
 g.drawImage(portrait,235,116,610,623);
 g.fillStyle=wash;g.fillRect(0,505,w,240);
 g.strokeStyle='#cfab6a';g.lineWidth=2;g.strokeRect(25,25,w-50,h-50);g.strokeRect(34,34,w-68,h-68);
 const label=(s,y,size=32,col='#d9edf8',x=540,width=960,font='Georgia')=>{
  g.font='bold '+size+'px '+font;g.fillStyle=col;g.textAlign='center';g.shadowColor='#000';g.shadowBlur=10;g.fillText(s,x,y,width);g.shadowBlur=0
 };
 label('W I N T E R    C R O S S I N G    /    '+rating(r),95,32,'#ffe3af');
 label(r.name,573,77,'white');label((awards[r.badge]?.[0]||'Kingdom soldier')+'   /   '+r.party,628,31);
 if(awards[r.badge])seal(g,r.badge,78,483,115);
 label(r.title,712,59,'#ffda92');label(fateText(r)+'   ·   '+fame[r.rank],758);label('Legacy   ·   '+legacy(r)[0],810,32,'#a8e6ff');
 [elapsed(r.duration),r.falls,r.upgrades,r.carried].forEach((s,i)=>{
  label(s,898,44,'white',196+230*i,220);label(['TIME','FALLS','UPGRADES','CARRIED'][i],938,22,'#e1bf89',196+230*i,210,'Arial')
 });
 label(r.earned+' earned   /   '+r.spent+' spent   /   '+r.lost+' lost   ·   '+r.kills+(r.party==='Solo'?'':' party')+(r.kills===1?' kill':' kills'),1008,30);
 label('D I S T I N C T I O N S',1090,24,'#ffda92');
 r.feats.forEach((i,j)=>seal(g,i,540-r.feats.length*40+j*80,1118,72));
 const titles=r.feats.map(i=>awards[i][0]);
 label(titles.slice(0,4).join('   ◆   ')||'The warning reached the shore',1242,28);
 label(titles.slice(4).join('   ◆   '),1287,28);
 if(full){
  label(r.enemy+'   /   Seed '+r.seed,1360,31,'#ffda92');
  r.choices.forEach((s,i)=>label(s,1420+i*49,28));
  label(r.build,1594,30,'#ffda92')
 }
}
export function accountText(r){
 return '<h2>Reputation · '+fame[r.rank]+'</h2><p>'+esc(lines[r.account]||'')+' '+esc(lines[band[r.rank]])+'</p><h2>Legacy · '+legacy(r)[0]+'</h2><p>'+legacy(r)[1]+'</p>'
}
