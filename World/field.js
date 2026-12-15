const units=document.querySelector('#units')
try{if(localStorage.getItem('ih-atlas-units')==='us')units.value='us'}catch{}
units.onchange=()=>{
 try{localStorage.setItem('ih-atlas-units',units.value)}catch{}
 update()
}
function elevation(m){return Math.round(units.value==='us'?m/0.3048:m).toLocaleString('en-US')+(units.value==='us'?' ft':' m')}
function degrees(c){return units.value==='us'?Math.round(c*1.8+32)+' °F':c+' °C'}
function relief(x,y,z){
 // Compare opposing slopes, excluding water so coastlines don't become valleys.
 const sample=(dx,dy)=>{
 const u=Math.floor(x)+dx,v=Math.floor(y)+dy
 if(u<0||v<0||u>=918||v>=848)return null
 const i=(v*918+u)*4
 return raw[i+2]?raw[i+1]*18:null
 }
 let low=z,high=z,valley=false,ridge=false
 for(const [a,b] of [[1,0],[0,1],[1,1],[1,-1]])for(const d of [3,7,12]){
  const l=sample(a*d,b*d),r=sample(-a*d,-b*d)
  for(const t of [l,r])if(t!==null){low=Math.min(low,t);high=Math.max(high,t)}
  if(l===null||r===null)continue
  if(Math.min(l,r)>z+220)valley=true
  if(Math.max(l,r)<z-220)ridge=true
 }
 const span=high-low
 const land=valley&&!ridge?'Valley floor':ridge&&!valley?'Exposed ridge':span>=750?'Mountain country':span>=300?'Hill country':span>=130?'Rolling terrain':z>=1000?'High plateau':'Level ground'
 const air=z>=2500?'High altitude · thin air can make exertion harder':z>=1500?'Higher altitude · climbs may feel more tiring':z>=600?'Mid elevation · little change in breathing':'Low altitude · air similar to sea level'
 return '<div class="relief"><b>'+land+'</b> · '+(span>=750?'steep surrounding slopes':span>=300?'uneven ground':'gentle slopes')+'<br>'+air+'<br><span>About '+elevation(z)+' above sea level</span></div>'
}
const islands=[
 {name:"Gala'Kraoth",x:540,y:70,r:10,info:'Northern offshore island. The Republic’s Adventuring Guild has posted exploration jobs here.'},
 {name:'Holy City of Vegard',x:752,y:54,r:5,info:'A cliffside island in the far northeast, reached by bridges.'},
 {name:'Odai Island',x:18,y:462,r:6,info:'A West Empire RP linked from Hondoshire Harbor names Odai Island. Its placement off the harbor is conjectural.',url:'https://www.rpnation.com/threads/odai-island-west-empire-a-monstrous-task.539446/'},
 {name:'Abandoned Island Town',x:390,y:427,r:4,info:'Inland island in Continental Lake. A former thieves’ hideout, later reclaimed for trade.'},
 {name:'Unnamed southern island',x:515,y:813,r:8,info:'Visible on the original continent map. No matching name or affiliation was found in World Lore.',url:'../assets/lore/world-01.webp'}
]
function addIslands(){
 for(const a of islands){
 let r=get(a.name)
 if(!r){
 const unknown=a.name==='Unnamed southern island'
 r=register(a.name,'west',[a.info],{type:'Island',url:a.url,...(unknown?{country:'Unassigned',parent:'',id:'unknown'}:{})})
 }
 r.island=a;r.type='Island'
 if(!r.p){r.p=[r.name,a.x,a.y,2,12,ids.indexOf(r.id)];points.push(r.p)}
 else r.p.splice(1,4,a.x,a.y,2,12)
 }
}
function drawIslands(c,s){
 c.save();c.lineJoin='round'
 for(const a of islands){
 c.save();c.translate(a.x,a.y)
 const outline=new Path2D()
 for(let j=0;j<32;j++){
 const t=j*Math.PI/16,r=a.r*(1+.13*Math.sin(5*t+a.x)+.09*Math.cos(3*t))
 outline.lineTo(Math.cos(t)*r,Math.sin(t)*r*.77)
 }
 outline.closePath()
 c.strokeStyle='#2a98a9';c.lineWidth=1.8;c.stroke(outline)
 c.strokeStyle='#ffe1a0';c.lineWidth=.65;c.stroke(outline)
 c.fillStyle='#80b971';c.fill(outline)
 c.fillStyle='#438663'
 for(let j=0;j<10;j++){c.beginPath();c.arc(Math.cos(j*4)*a.r*.46,Math.sin(j*3)*a.r*.36,a.r*.16,0,7);c.fill()}
 c.restore()
 }
 c.beginPath();c.moveTo(752,56);c.lineTo(749,64);c.lineTo(754,74)
 c.strokeStyle='#080809';c.lineWidth=Math.max(3.6/s,.8);c.stroke()
 c.strokeStyle='#ffd899';c.lineWidth=Math.max(1.2/s,.3);c.stroke()
 c.restore()
}
