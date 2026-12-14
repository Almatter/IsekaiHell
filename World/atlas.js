const $=s=>document.querySelector(s), canvas=$('canvas'),ctx=canvas.getContext('2d'),season=$('#season'),panel=$('aside'),places=$('#places')
const names=['Open sea','The Republic','Otenzian Empire','Ororoot Empire','Grand Duchy','See of Chearon','Ryke','Widersia','Continental Lake','Kingdom of Rotia']
const ids=['','republic','east','west','duchy','fae-see','ryke','widersia','lake','kingdom']
const biomes=['Water','Alpine snow','Highlands','Desert','Frozen forest','Marsh','Deep forest','Woodland','Grassland']
const nations=[[0,0],[504,288],[758,424],[154,517],[337,511],[452,584],[593,395],[564,692],[411,448],[170,269]]
const points=nations.map(([x,y],i)=>[names[i],x,y,1,3,i]).slice(1)
points.push(...[
['Ryken',583,385,2,10,6],['Quang',62,602,2,7,3],['Clockhaven',559,702,2,10,7],['Bishri',405,707,2,7,5],['Otenzel',830,585,2,6,2],['Hornbach',153,191,2,6,9],['Okiro',378,391,2,7,1],['Crustanton',424,460,2,8,8],['Aslan',349,456,2,7,4],['Paizu Mountains',649,253,1.5,5,1],['Simiyu Desert',218,442,1.6,5,3],['Rotem City',231,467,3,8,3],['Shikoba Village',280,382,2,8,3],['Hondoshire Harbor',44,470,2,8,3],['Vaitiare Barony',248,610,3,9,3],
['Duchy of Seroria',624,379,4,10,6],['Duchy of Brysta',559,406,4,10,6],['Sadek County',615,414,7,17,6],['Caelia Barony',634,409,10,30,6],['Stonewall',634,412,16,38,6],['Yemaya',628,406,16,38,6],['Sootspire',640,405,16,38,6],['Kirkwall',638,417,16,38,6],['Border Hill',644,415,16,38,6]])
const details={Stonewall:'The seat of Baroness Regula Caelia and the administrative center of the barony.',Yemaya:'A village rebuilding among the ruins of a former city after the Fell Blight.',Sootspire:'A mining village beneath Sootspire Hill in northeastern Caelia.',Kirkwall:'An agricultural settlement near the eastern frontier and Border Hill.','Border Hill':'A frontier outpost near Kirkwall.','Caelia Barony':'The smallest barony in Sadek County. Stonewall, Yemaya, Sootspire and Kirkwall lie within its borders.'}
const boundaries=[
[3,[[521,379],[551,382],[581,389],[598,391],[609,379],[604,350]]],
[3,[[598,391],[594,407],[598,420],[590,446]]],
[6,[[594,407],[609,400],[622,402],[638,399],[660,402]]],
[6,[[609,379],[628,372],[652,375],[662,371]]],
[9,[[622,402],[638,399],[647,402],[648,411],[645,419],[636,422],[624,419],[622,402]]],
[3,[[224,595],[243,588],[256,599],[268,613],[257,633],[233,628],[224,595]]]]
const roads=[[[583,385],[595,392],[609,396],[617,405],[628,406],[634,412],[638,417],[644,415]],[[634,412],[637,410],[640,405]]]
const rivers=[[[464,409],[486,403],[506,392],[522,378],[551,375],[569,380],[583,385],[598,380],[610,358],[634,341]],[[34,605],[62,602],[89,593],[117,571],[138,550],[160,545],[172,534]],[[36,454],[75,463],[96,450],[124,431],[122,397],[154,366]],[[29,494],[65,485],[96,485],[117,471],[96,450]],[[376,712],[383,662],[362,627],[335,611],[311,611]],[[825,532],[786,512],[737,496],[696,469],[673,462]],[[389,398],[392,381],[373,345],[336,315]]]
let w,h,fit,k=1,cx=459,cy=424,mode=0,borders=true,selected,raw,edges=[],layers=[],hits=[]
const land=new Image(),survey=new Image()
land.src='land.webp';survey.src='survey.png'
const temps=['#9cbafa','#68d5dd','#91ce82','#f4d874','#e57646','#a52d49'],heights=['#397864','#91b765','#e1c578','#b17b59','#7d7077','#faf8ef']
function temp(i){return Math.round(26-Math.abs(Math.floor(i/4/918)-424)*.056-raw[i+1]*.106+[0,9,-2,-11][season.selectedIndex]+(raw[i+2]===3?6:raw[i+2]===4?-9:0))}
function layer(){
 let key=mode===1?1:2+season.selectedIndex
 if(layers[key])return layers[key]
 const el=document.createElement('canvas');el.width=918;el.height=848
 const c=el.getContext('2d'),d=c.createImageData(918,848),colors=(mode===1?heights:temps).map(s=>[1,3,5].map(j=>parseInt(s.slice(j,j+2),16)))
 for(let i=0;i<raw.length;i+=4)if(raw[i+2]){
 let v=mode===1?raw[i+1]*18:temp(i),j=(mode===1?[200,500,1000,1800,2600]:[0,10,20,30,40]).filter(t=>v>=t).length
 d.data.set([...colors[j],220],i)}
 c.putImageData(d,0,0);return layers[key]=el
}
function size(){
 w=canvas.clientWidth;h=canvas.clientHeight;fit=Math.min(w/936,(h-(w<741?147:110))/848);fit=Math.max(.14,fit)
 canvas.width=w*devicePixelRatio;canvas.height=h*devicePixelRatio;draw()
}
const scale=()=>fit*k,mid=()=>h/2+(w<741?25:8)
function world(x,y){return [cx+(x-w/2)/scale(),cy+(y-mid())/scale()]}
function draw(){
 if(!raw)return
 const s=scale(),d=devicePixelRatio
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(w/2,mid());ctx.scale(s,s);ctx.translate(-cx,-cy)
 ctx.drawImage(land,0,0,918,848);if(mode)ctx.drawImage(layer(),0,0)
 function line(a,color,width,dash=[]){
 ctx.beginPath();for(const p of a)ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=width/s;ctx.setLineDash(dash.map(n=>n/s));ctx.stroke()}
 ctx.lineJoin='round'
 for(const a of rivers)line(a,'#3894b5',Math.min(7,s*.8+1))
 if(borders){
 ctx.strokeStyle='#411b32';ctx.lineWidth=2/s;ctx.stroke(edges)
 ctx.strokeStyle='#ffe5ab';ctx.lineWidth=.8/s;ctx.stroke(edges)
 for(const [z,a] of boundaries)if(k>=z){line(a,'#371c30',3,[7,4]);line(a,z===9?'#ffcc63':'#fff2cc',1.5,[7,4])}}
 if(k>=8)for(const a of roads){line(a,'#633e24',3);line(a,'#ffe8a8',1.6)}
 ctx.restore();hits=[]
 const used=[]
 for(const p of [...points].reverse()){
 let [name,x,y,z]=p
 if(k<z||z===1&&k>3||z>=4&&z<16&&k>z*2.4)continue
 x=(x-cx)*s+w/2;y=(y-cy)*s+mid()
 if(w<600&&k<1.6&&z===1)name=["","Republic","Otenzia","Ororoot","Duchy","Chearon","Ryke","Widersia","Lake","Rotia"][p[5]]
 let font=z===1?Math.min(22,Math.max(w<600?10:13,16*s)):15
 ctx.font='bold '+font+'px '+(z===1?'Georgia':'Arial')
 let l=ctx.measureText(name).width/2+4
 if(x+l<0||x-l>w||y<0||y>h)continue
 if(used.some(([a,b,c])=>Math.abs(x-a)<c+l&&Math.abs(y-b)<font+6))continue
 used.push([x,y,l]);hits.push([x,y,l,p])
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3.5;ctx.strokeStyle='#13202b';ctx.fillStyle=z===1?'#fff3c9':'#fff'
 if(z!==1){ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.stroke();ctx.fillStyle='#ffd478';ctx.fill();y-=16}
 ctx.strokeText(name,x,y);ctx.fillText(name,x,y)
 }
 if(selected){ctx.beginPath();ctx.arc((selected[0]-cx)*s+w/2,(selected[1]-cy)*s+mid(),10,0,7);ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()}
 $('#status').textContent=k.toFixed(1)+'×  ·  '+(k<3?'Select a place or point':k<8?'Regions · draft':'Local detail · draft')
}
function inspect(x,y,p){
 let i=4*(Math.floor(y)*918+Math.floor(x))
 if(x<0||y<0||x>=918||y>=848)return
 selected=[x,y,p]
 const id=p?.[5]??raw[i],country=window.IH_LORE.countries.find(c=>c.id===ids[id]),name=p?.[0]||names[id]
 const j=country?.blocks.findIndex(b=>b.text?.startsWith('Location')&&b.text.includes(name))
 const desc=details[name]||(j>=0?country.blocks.slice(j+1).find(b=>b.type==='p'&&b.text)?.text?.split('. ')[0]:p&&p[2]===1?country?.summary:'')
 panel.hidden=false
 $('article').innerHTML='<small>'+ (p?names[id]:'TERRAIN SAMPLE')+'</small><h2></h2>'+(raw[i+2]?'<p><strong>'+biomes[raw[i+2]]+' · '+raw[i+1]*18+' m</strong><br>'+season.value+' mean · '+temp(i)+' °C</p><small>ESTIMATED ELEVATION & CLIMATE</small>':'<p>Water · no land estimate</p>')+'<p id="description"></p>'+(country?'<a href="../lore.html#'+ids[id]+'">Read lore ↗</a>':'')+(p&&k<p[4]?'<br><button id="focus">Explore here →</button>':'')
 $('h2').textContent=name;$('#description').textContent=desc||''
 if($('#focus'))$('#focus').onclick=()=>go(p)
 draw()
}
function closePanel(){selected=null;panel.hidden=true;draw()}
function go(p){closePanel();k=p[4];cx=p[1];cy=p[2];draw()}
function zoom(f,x=w/2,y=mid()){
 const [a,b]=world(x,y);k=Math.max(1,Math.min(55,k*f));cx=a-(x-w/2)/scale();cy=b-(y-mid())/scale();clamp()
}
function clamp(){cx=Math.max(0,Math.min(918,cx));cy=Math.max(0,Math.min(848,cy));if(k===1){cx=459;cy=424}draw()}
function update(){
 const grad=mode===1?heights:temps
 $('#legend').innerHTML=mode?(mode===1?'0':'<0')+'<i style="background:linear-gradient(90deg,'+grad.join(',')+')"></i>'+(mode===1?'2600+ m':'40+ °C')+' · est.':''
 if(selected)inspect(...selected);draw()
}
async function start(){
 await Promise.all([land.decode(),survey.decode()])
 const c=document.createElement('canvas');c.width=918;c.height=848
 const g=c.getContext('2d');g.drawImage(survey,0,0);raw=g.getImageData(0,0,918,848).data
 edges=new Path2D()
 for(let y=1;y<848;y++)for(let x=1;x<918;x++){
 const i=(y*918+x)*4
 if(!raw[i])continue
 if(raw[i-4]&&raw[i]!==raw[i-4]){edges.moveTo(x,y);edges.lineTo(x,y+1)}
 if(raw[i-3672]&&raw[i]!==raw[i-3672]){edges.moveTo(x,y);edges.lineTo(x+1,y)}}
 size();window.onresize=size
 points.forEach((p,i)=>places.add(new Option(p[0],i)))
 places.onchange=()=>{if(places.value!=='')go(points[+places.value]);places.value=''}
 $('#close').onclick=closePanel
 $('#info').onclick=()=>{selected=null;draw();panel.hidden=false;$('article').innerHTML='<small>FIELD NOTES / FIRST EDITION</small><h2>Map coverage</h2><p>Drag to pan. Pinch or scroll to zoom. Tap land for the selected season’s estimated mean temperature. Use Find a place to visit Caelia Barony.</p><p>Coasts and nations follow the <a href="../assets/lore/world-01.webp">builder map</a>. Dotted boundaries, routes, settlement positions and terrain are drafts. Temperatures use latitude, season, biome and elevation.</p><p>Still unmapped — most counties and baronies outside eastern Ryke, floating islands, minor roads, portals and city interiors.</p><a href="https://docs.google.com/document/d/181IiajpVkWnGqRkUgeKhGYo0gM7b-NB2CTfm7CaTfUE/edit?tab=t.s0y0xcwundae">Caelia source ↗</a>'}
 const modes=[...$('#modes').children]
 modes.forEach((b,i)=>b.onclick=()=>{mode=i;modes.forEach((a,j)=>a.classList.toggle('on',i===j));update()})
 season.onchange=()=>modes[2].click()
 $('#borders').onclick=e=>{borders=!borders;e.target.classList.toggle('on',borders);e.target.setAttribute('aria-pressed',borders);draw()}
 const [plus,minus,home]=$('#zoom').children
 plus.onclick=()=>zoom(1.6);minus.onclick=()=>zoom(1/1.6);home.onclick=()=>{closePanel();zoom(0)}
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),e.offsetX,e.offsetY)}
 let fingers=new Map(),origin,moved
 function gesture(){const [a,b]=[...fingers.values()];return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]:[...a,0]}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);origin=[e.offsetX,e.offsetY];fingers.set(e.pointerId,origin);moved=fingers.size>1}
 canvas.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return
 const [x,y,d]=gesture();fingers.set(e.pointerId,[e.offsetX,e.offsetY]);const [a,b,r]=gesture()
 if(Math.hypot(e.offsetX-origin[0],e.offsetY-origin[1])>4)moved=true
 cx-=(a-x)/scale();cy-=(b-y)/scale();if(d)zoom(r/d,a,b);else clamp()
 }
 canvas.onpointercancel=e=>{fingers.delete(e.pointerId);moved=true}
 canvas.onpointerup=e=>{
 fingers.delete(e.pointerId);if(moved)return
 let x=e.offsetX,y=e.offsetY,p=hits.find(([a,b,l])=>Math.abs(x-a)<l&&y>b-25&&y<b+11)?.[3]
 if(p)inspect(p[1],p[2],p);else inspect(...world(x,y))}
}
start().catch(e=>{$('#status').textContent='Map unavailable · reload to retry';console.error(e)})

