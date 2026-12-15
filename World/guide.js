let showing,backTo,query='',filters={},directoryMode=''
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'")
function currentSeason(date=new Date()){
 let month=Number(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'numeric'}).format(date))
 return Math.floor(month%12/3+3)%4
}
function initGuide(){
 for(const id of ['discover','research','origins'])$('#'+id).onclick=()=>{filters={};query='';directory(id)}
 season.options[2].text='Fall'
 season.querySelectorAll('option')[currentSeason()].text+=' • now'
 $('article').onclick=e=>{
 const b=e.target.closest('[data-key]')
 if(b)openRecord(records.find(r=>r.key===b.dataset.key))
 if(e.target.id==='back')directory(directoryMode)
 if(e.target.id==='returnMap')closePanel()
 if(e.target.id==='random')openRecord(backTo[Math.floor(Math.random()*backTo.length)])
 if(e.target.id==='share'){navigator.clipboard.writeText(location.href).then(()=>e.target.textContent='Link copied').catch(()=>window.prompt('Location link',location.href))}
 }
 window.addEventListener('hashchange',followHash)
 followHash()
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()})
}
function followHash(){
 const r=records.find(r=>r.key===location.hash.slice(1))
 if(r)openRecord(r)
}
function show(html){
 panel.hidden=false;$('article').innerHTML=html;panel.scrollTop=0
}
function closePanel(){showing=null;selected=null;panel.hidden=true;history.replaceState(null,'',location.pathname+location.search);draw()}
function weatherUpdate(){
 if(!$('#weather')||!selected)return
 const [x,y]=selected,i=(Math.floor(y)*918+Math.floor(x))*4,t=temp(i),b=raw[i+2],z=raw[i+1]*18,q=season.selectedIndex
 if(showing?.island){
 $('#weather').innerHTML='<small>ISLAND · APPROXIMATE POSITION</small><h3>'+escapeHTML(showing.island.info)+'</h3>Local elevation and weather are undocumented.'
 return
 }
 let sky=b===3?'Dry air, clear skies and dusty gusts. Nights cool quickly.':b===1||t<=-4?'Frost and persistent snow cover are likely. Expect icy footing.':t<3?'Cold mornings with frost, sleet or wet snow.':b===5?'Low mist over the wetlands, humid air and frequent drizzle.':b===2?'Exposed ridges are windy. Cloud and fog can settle in the valleys.':b===6||b===7?['Rain showers and damp woodland paths.','Humid afternoons, dense shade and passing storms.','Cool morning mist, wet leaf litter and intermittent rain.','Damp, cloudy woodland with cold nights.'][q]:['Variable cloud and passing showers.','Warm afternoons with occasional thunderstorms.','Breezy days, cool nights and morning fog.','Short days, cool winds and overcast spells.'][q]
 if(b===0)sky=raw[i]===8?'Lake surface conditions may include drifting mist and wind chop. Underwater conditions are undocumented.':'Sea breezes, spray and patches of coastal fog are possible.'
 $('#weather').innerHTML='<small>'+['SPRING','SUMMER','FALL','WINTER'][q]+' · SEASONAL ESTIMATE</small><h3>'+(b?biomes[b]+' · '+degrees(t)+' mean':biomes[b]+' · surface')+'</h3>'+sky+(b?relief(x,y,z):'')
}
function inspect(x,y){
 const island=islands.find(a=>Math.hypot(x-a.x,(y-a.y)/.77)<=a.r)
 if(island)return openRecord(get(island.name),false)
 if(x<0||y<0||x>=918||y>=848)return
 closePanel();selected=[x,y]
 const r=get(names[raw[4*(Math.floor(y)*918+Math.floor(x))]])
 show('<small>TERRAIN SAMPLE</small><h2>'+(r?.name||'Open sea')+'</h2><div id="weather"></div>'+(r?link(r,'Explore '+r.name):''))
 weatherUpdate();draw()
}
function link(r,text=r.name){return '<button class="entry" data-key="'+r.key+'">'+escapeHTML(text)+'</button>'}
function art(r){
 if(artwork[r.name])return gallery(r.name)
 if(r.island)return ''
 if(artwork[r.parent]&&r.parent!==r.country&&!artwork[r.parent][0].person)return '<small>REGIONAL VIEW · '+escapeHTML(r.parent)+'</small>'+gallery(r.parent)
 let i=ids.indexOf(r.id)-1
 if(r.url.endsWith('s0y0xcwundae')||r.parent==='Caelia Barony')return '<div class="scene caelia"></div>'
 if(i<0||r.island&&!artwork[r.name])return ''
 return '<div class="scene"><img alt="" src="realms.webp" style="left:-'+(i%3*100)+'%;top:50%;transform:translateY(-'+(Math.floor(i/3)*100/3+16.667)+'%)"></div>'
}
function marked(s){
 let a=fold(s).indexOf(fold(query.trim()))
 return a<0||!query.trim()?escapeHTML(s):escapeHTML(s.slice(0,a))+'<mark>'+escapeHTML(s.slice(a,a+query.trim().length))+'</mark>'+escapeHTML(s.slice(a+query.trim().length))
}
function section(label,lines,open=false){
 if(!lines.length)return ''
 return '<details '+(open?'open':'')+'><summary>'+escapeHTML(label)+'</summary>'+lines.map(l=>l.length<57&&!/[.?!]$/.test(l)?'<h4>'+marked(l)+'</h4>':'<p>'+marked(l)+'</p>').join('')+'</details>'
}
function openRecord(r,focus=true){
 if(!r)return
 showing=r
 history.replaceState(null,'','#'+r.key)
 const p=r.p
 selected=p?[p[1],p[2]]:null
 if(p&&focus){
 k=p[4];cx=p[1]-(w>740?175/scale():0);cy=p[2]+(w<=740?h*.22/scale():0)
 }
 const chain=[];let a=get(r.parent)
 while(a&&!chain.includes(a)){chain.unshift(a);a=get(a.parent)}
 const kids=records.filter(v=>v.parent===r.name)
 const hist=library.history.lines.filter(l=>l.toLowerCase().includes(r.name.toLowerCase())&&l.length>5)
 const chunks=[['Overview',[]]]
 for(const l of r.lines){
 if(/^(NPCs|Associated Roleplays|Locations & .+|History .+|Government .+|Agriculture .+|Infrastructure .+|Factions|Travel|Economy|Security|Culture|Religion|Current Situation|Regional History .+|Shogunates & Regions|Assets & Development|Settlement Directory|Duchies and Counties|Culture & Festivals|Slavery|Political .+)$/.test(l))chunks.push([l,[]])
 else if(l!=='Overview')chunks.at(-1)[1].push(l)
 }
 const matches=l=>query.trim()&&fold(l).includes(fold(query.trim()))
 const sections=chunks.map(([title,ls],i)=>section(title,ls,i===0&&ls.length<9||ls.some(matches))).join('')
 show((directoryMode?'<button id="back">‹ Results</button>':'')+art(r)+'<div class="crumbs">'+chain.map(v=>link(v)).join(' › ')+'</div><small>'+r.type.toUpperCase()+'</small><h2>'+escapeHTML(r.name)+'</h2>'+
 (p?'<div id="weather"></div><small>'+(r.shared?'Shown at parent location':'Approximate map position')+'</small>':'<p>Floating islands · no fixed position</p>')+
 '<div class="actions"><button id="returnMap">Map</button><button id="share">Share</button><a target="_blank" rel="noopener" href="'+escapeHTML(r.url)+'">Source ↗</a></div>'+
 (r.type==='Country'?'<h3>Growing up here</h3><p>'+escapeHTML(upbringing[r.id]||'')+'</p><a href="../create.html">Character builder ↗</a>':'')+
 (details[r.name]?'<p>'+escapeHTML(details[r.name])+'</p>':'')+
 (kids.length?'<details '+(kids.length<10?'open':'')+'><summary>Within '+escapeHTML(r.name)+' · '+kids.length+'</summary>'+kids.map(v=>link(v)).join('')+'</details>':'')+
 sections+section('RP archive · title matches',hist)+
 (r.id==='unknown'?'':'<p><a href="../lore.html#'+r.id+'">More about '+escapeHTML(r.country)+' ↗</a></p>'))
 placePortraits(r);weatherUpdate();draw()
 if(query.trim()&&$('article mark'))panel.scrollTop=Math.max(0,$('article mark').offsetTop-100)
}
function directory(mode){
 closePanel();directoryMode=mode
 const origins=mode==='origins',research=mode==='research'
 const options=(key,label,values)=>'<select aria-label="'+label+'" data-filter="'+key+'"><option value="">'+label+'</option>'+[...new Set(values)].sort().map(v=>'<option '+(filters[key]===v?'selected':'')+'>'+escapeHTML(v)+'</option>').join('')+'</select>'
 show('<small>SECOND CONTINENT</small><h2>'+({origins:'Find your origin',research:'Research lore',discover:'Discover places'})[mode]+'</h2><p>'+(origins?'Choose a homeland by local occupations and traditions. Open a country for Growing up here.':research?'Search names, residents, history and local customs.':'Explore settlements, landscapes and local landmarks.')+'</p><input type="search" id="query" aria-label="Search lore" placeholder="Search names and lore…" value="'+escapeHTML(query)+'"><div class="filters">'+options('country','All nations',records.map(r=>r.country))+options('type','All types',records.map(r=>r.type))+options('topic','All interests',records.flatMap(r=>r.topics))+options('terrain','All biomes',biomes)+options('people','Peoples mentioned',records.flatMap(r=>r.people))+options('climate','Seasonal mean',['Freezing','Cool','Mild','Hot'])+'</div><div id="results"></div>')
 function refresh(){
 const q=fold(query.trim())
 backTo=records.filter(r=>{
 const p=r.p
 const t=p?temp(4*(Math.floor(p[2])*918+Math.floor(p[1]))):null
 const climate=r.island||t===null?'':t<=0?'Freezing':t<12?'Cool':t<25?'Mild':'Hot'
 return (!filters.people||r.people.includes(filters.people))&&(!filters.climate||filters.climate===climate)&&(!q||fold(r.text).includes(q))&&(!filters.type||filters.type===r.type)&&(!filters.topic||r.topics.includes(filters.topic))&&(!filters.country||r.country===filters.country)&&(!filters.terrain||!r.island&&p&&biomes[raw[(Math.floor(p[2])*918+Math.floor(p[1]))*4+2]]===filters.terrain)
 }).sort((a,b)=>Number(fold(b.name).includes(q))-Number(fold(a.name).includes(q))||Number(b.type==='Country')-Number(a.type==='Country')||a.name.localeCompare(b.name))
 const world=research&&q?window.IH_LORE.intro.filter(b=>b.text&&fold(b.text).includes(q)).map(b=>b.text):[]
 const titles=research&&q?library.history.lines.filter(l=>fold(l).includes(q)):[]
 $('#results').innerHTML='<div class="actions"><strong>'+backTo.length+' places</strong>'+(origins&&backTo.length?'<button id="random">Random origin</button>':'')+'</div>'+backTo.map(r=>{
 const sample=q?r.lines.find(l=>fold(l).includes(q)):null
 let start=sample?Math.max(0,fold(sample).indexOf(q)-38):0
 return '<button class="result" data-key="'+r.key+'"><small>'+escapeHTML(r.country)+' / '+r.type+'</small><b>'+marked(r.name)+'</b>'+(sample?marked(sample.slice(start,start+128)):escapeHTML(r.topics.slice(0,4).join(' · ')))+'</button>'
 }).join('')+section('World lore',world,true)+section('RP archive · '+titles.length,titles,true)+(!world.length&&!titles.length&&!backTo.length?'<p>No matches. Try a broader search or clear a filter.</p>':'')
 }
 $('#query').oninput=e=>{query=e.target.value;refresh()}
 panel.querySelectorAll('[data-filter]').forEach(s=>s.onchange=()=>{filters[s.dataset.filter]=s.value;refresh()})
 refresh()
}
function notes(){
 closePanel()
 show('<small>ATLAS / FIELD NOTES</small><h2>Map coverage</h2>'+gallery("World")+'<p>'+records.length+' entries. Drag or pinch to explore. Select land for seasonal conditions. Discover filters the directory, Research searches the text, and Origins highlights homelands.</p><p>Eastern US seasons follow calendar months. Spring begins March 1, summer June 1, fall September 1 and winter December 1. Change the season to plan a different scene.</p><p>Choose Metric or US standard for atlas readings. Source text keeps its original units. Weather, biomes and elevations are estimates. Terrain descriptions compare nearby elevations. Breathing notes assume a human traveler. Temperature uses latitude, height, season and terrain. Artwork is illustrative. Small boundaries and routes are drafts. Locations without precise coordinates are inferred or grouped at their parent.</p><p>Still incomplete — detailed borders, interiors, minor routes and the positions of moving islands. RP archive matches are by title.</p><a href="'+docBase+'t.v7vr3rzhqihu">World Lore ↗</a> · <a href="../lore.html">Builder lore ↗</a>')
}
