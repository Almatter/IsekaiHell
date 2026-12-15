const records=[],docBase='https://docs.google.com/document/d/181IiajpVkWnGqRkUgeKhGYo0gM7b-NB2CTfm7CaTfUE/edit?tab='
const slug=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
const get=name=>records.find(r=>r.name===name)
const topics={Mining:/mining|miners?|ore deposits|quarry/i,Trade:/merchant|commerce|trading|trade\b/i,Magic:/magic|enchant|mana|arcane/i,Faith:/worship|shrine|priest|church|temple/i,Education:/school|universit|academ|student|scholar/i,Agriculture:/farmer|farming|agricultur|harvest|crops/i,Seafaring:/sailor|fishing|seafaring|ships?\b|harbo[u]?r/i,Industry:/engineer|factory|industrial|machinery|smithy/i,Ruins:/ruin|abandoned|destroyed/i}
const caNames=['Stonewall','Sootspire','Yemaya','Kirkwall']
const renames={'Quang, Capital City':'Quang','The Paizu Mountains':'Paizu Mountains','Sootspire Village':'Sootspire','Yemaya Ruins':'Yemaya','Stonewall, Seat of Caelia Barony in Sadek County':'Stonewall','???':'Unnamed border desert','Family - Desrosiers':'Desrosiers Estate'}
const parents={'Guifei City':'Yang Province','Zhaojun City':'Yang Province','Qinghe Village':'Xianmu Province','Caelia Barony':'Sadek County','Sadek County':'Duchy of Seroria','Osun':'Sadek County','Nightshade County':'Duchy of Seroria','Ironwright County':'Duchy of Seroria',Sylvarin:'Duchy of Brysta',Valyra:'Duchy of Brysta','Border Hill':'Kirkwall','Bloody Bohemia':'Caelia Barony','Macer’s Tavern':'Ryken','The Underbelly':'Ryken','Grand Art Gallery':'Ryken','Ryken Adventurer’s Guild':'Ryken',"Ryken Adventurer's Guild":'Ryken','The Imperial Logia Academy of Ryken':'Ryken','The Celestine Academy for Seekers of Lore and Legends':'The City of Azuran','Vaitiare Town':'Vaitiare Barony','Desrosiers Estate':'Quang','Monster Tamer Estate':'Cipactli Forest','Fort Nan Gau':'Nan Gau Region','Nan Pass':'Nan Gau Region','Nohara-shi City':'Nara no Nox Shogunate','Masanori Domain':'Nara no Nox Shogunate','Tower of Paizu Mountains':'Paizu Mountains',"Frozen Giant's Hand":'Paizu Mountains','Crustanton, Library':'Crustanton','South Bishri, Airship Port & Customs Gate':'Bishri','Wise Owl Library':'Aslan',"Amaru's Bathhouse of Miracles":'Aslan','Third Factory Street':'Clockhaven','The Slippery Soaperation':'Clockhaven','Robotics & Steelwork Inc.':'Clockhaven'}
for(const n of caNames)parents[n]='Caelia Barony'
function register(name,id,lines,meta={}){
 const i=ids.indexOf(id),country=names[i]||'Sky Nation',p=points.find(p=>p[0]===name)
 let r=get(name)
 if(r){r.lines.push(...lines);return r}
 const type=meta.type||(name===country?'Country':/county|duchy|barony|province|region|shogunate|domain/i.test(name)?'Region':/village|town|city|harbor|Stonewall|Kirkwall|Sootspire|Yemaya|Osun|Bishri|Applegrove|Wmgroth|Glymergloom|Arborhaven/i.test(name)?'Settlement':/forest|woods|volcano|gorge|mountain|desert|sound|pass|hill/i.test(name)?'Landscape':'Landmark')
 r={name,id,country,type,lines,p,parent:meta.parent||parents[name]||(name===country?'':country),url:docBase+library[id].tab,...meta}
 records.push(r);return r
}
function catalog(){
 const extra={'Duchy of Seroria':'Duchy of Seroria','Duchy of Brysta':'Duchy of Brysta','Count Hadi':'Sadek County','Countess Amara':'Nightshade County','County Bartholomew':'Ironwright County','Barony Ludd':'Garanth Barony','Count Eldrin':'Sylvarin','Countess Isolde':'Valyra'}
 for(const [id,src] of Object.entries(library)){
 if(['caelia','history'].includes(id))continue
 const i=ids.indexOf(id),country=names[i]||'Sky Nation',lines=src.lines
 let stops=[]
 lines.forEach((l,j)=>{
 let m=l.match(/^(Location|Capital) [—–-] (.+)/),name=m?.[2]?.replace(/\[\d+\]/g,'').trim()
 if(!name&&(Object.hasOwn(anchors,l)||l==='Paizu Mountains'||l==='Family - Desrosiers'))name=l
 if(name)stops.push([j,renames[name]||name,m?.[1]])
 })
 register(country,id,lines.slice(0,stops[0]?.[0]),{type:'Country'})
 for(const [k,[j,name,kind]] of stops.entries()){
 const end=stops[k+1]?.[0]??lines.length
 let block=lines.slice(j+1,end)
 const split=block.findIndex(l=>['Security','Factions','Culture & Festivals','Duchies and Counties','Religion','Economy','Travel','Current Situation'].includes(l))
 if(split>=0){get(country).lines.push(...block.slice(split));block=block.slice(0,split)}
 register(name,id,block,kind==='Capital'?{type:'Capital'}:{})
 }
 if(id==='ryke')for(const [label,name] of Object.entries(extra)){const j=lines.findIndex(l=>l.startsWith(label));if(j>=0)register(name,id,lines.slice(j,j+2),{type:'Region'})}
 }
 const {lines,tab}=library.caelia,url=docBase+tab
 const idx=caNames.map(n=>lines.findIndex((l,j)=>l===n&&lines[j+1]==='Overview'))
 const other=lines.indexOf('Other Locations'),history=lines.indexOf('Regional History & Development')
 register('Caelia Barony','ryke',lines.slice(0,idx[0]).concat(lines.slice(history)),{url})
 register('Bloody Bohemia','ryke',lines.slice(other+2,history),{url})
 caNames.forEach((n,i)=>{
 const r=get(n);r.lines=lines.slice(idx[i]+1,idx[i+1]??other);r.url=url
 let a=r.lines.findIndex(l=>l.startsWith('Locations &')),b=r.lines.indexOf('NPCs')
 if(a<0||b<a)return
 let loc
 for(const l of r.lines.slice(a+1,b)){
 if(l.length<45&&!/[.!?:]$/.test(l)){
 loc=register(l,'ryke',[],{parent:n,type:'Landmark',url})
 }else if(loc)loc.lines.push(l)
 }
 })
 for(const p of [...points])if(!get(p[0]))register(p[0],ids[p[5]],[details[p[0]]||p[0]],{type:'Region'})
 for(const row of additions)register(row.name,row.country,row.lines||[],{...row,country:names[ids.indexOf(row.country)]})
 for(const c of window.IH_LORE.countries){
 for(const [j,b] of c.blocks.entries()){
 const m=b.text?.match(/^Location [–—-] (.+)/);if(!m)continue
 const n=m[1].replace(/\[\d+\]/g,'').replace(/^The Holy City/,'Holy City')
 if(!get(renames[n]||n))register(n,c.id,c.blocks.slice(j+1).slice(0,3).filter(b=>b.type==='p').map(b=>b.text),{url:'../lore.html#'+c.id})
 }}
 addIslands()
 for(const r of records){
 const i=ids.indexOf(r.id),base=get(r.parent)?.p
 if(!r.p&&i>0){
 const [x,y]=anchors[r.name]||[r.x,r.y]
 if(offsets[r.name]&&base){
 const [a,b]=offsets[r.name];r.p=[r.name,base[1]+a,base[2]+b,42,112,i]
 }else if(x!=null)r.p=[r.name,x,y,5,14,i]
 else if(base&&r.parent!==r.country){r.p=[r.name,base[1],base[2],99,35,i];r.shared=true}
 else{r.p=[r.name,...nations[i],99,4,i];r.shared=true}
 if(!r.shared)points.push(r.p)
 }
 if(r.p&&!r.island&&!offsets[r.name]&&!r.shared&&r.name!=="Gala'Kraoth"){
 const p=r.p,[,x,y]=p
 let best=Infinity
 for(let dy=-28;dy<=28;dy++)for(let dx=-28;dx<=28;dx++){
 let j=((y+dy)*918+x+dx)*4
 if(raw[j]!==i)continue
 let score=dx*dx+dy*dy
 if(score<best){best=score;p[1]=x+dx;p[2]=y+dy}
 }}
 r.text=[r.island?'Island':'',r.name,r.country,r.parent,...r.lines,...(r.tags||[]),r.type==='Country'?upbringing[r.id]:''].join(' ')
 r.topics=[...new Set([...(r.tags||[]),...Object.keys(topics).filter(t=>topics[t].test(r.text))])]
 r.people=Object.entries({Human:/\bhumans?\b/i,Beastkin:/beastmen|beastman|beastkin|beast-folk/i,Fae:/\bfae\b/i,Construct:/\bconstructs?\b/i,Dwarf:/dwar(f|ves|ven)/i,Harpy:/harp(y|ies)/i,Elf:/\b(elf|elves|elven)\b/i}).filter(([,re])=>re.test(r.text)).map(([n])=>n)
 r.key=slug(r.name)
 }
}

