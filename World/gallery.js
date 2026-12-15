const galleryDialog=document.createElement('dialog')
galleryDialog.id='viewer'
galleryDialog.setAttribute('aria-label','World Lore illustrations')
galleryDialog.innerHTML='<button class="exit" aria-label="Close illustration">×</button><img><div class="viewerBar"><button class="prev" aria-label="Previous illustration">‹</button><div aria-live="polite"></div><button class="next" aria-label="Next illustration">›</button></div>'
document.body.append(galleryDialog)
let currentArt=[],currentImage=0
const artPath=(a,small=false)=>'art/'+a.id+(small?'-sm':'')+'.webp'
function gallery(name){
 const items=artwork[name]
 if(!items)return ''
 const lead=items[0]
 return '<div class="gallery"><button class="cover" data-gallery="'+escapeHTML(name)+'" data-photo="0"><img src="'+artPath(lead,true)+'" alt="'+escapeHTML(lead.caption)+'"><span>⤢　'+(items.length===1?'Enlarge':items.length+' images')+'</span></button><div class="artTitle">'+escapeHTML(lead.caption===name?name:name+' · '+lead.caption)+'</div>'+
 (lead.credit?'<div class="credit">'+escapeHTML(lead.credit)+'</div>':'')+
 (items.length>1?'<div class="strip">'+items.map((a,i)=>'<button data-gallery="'+escapeHTML(name)+'" data-photo="'+i+'" title="'+escapeHTML(a.caption)+'"><img loading="lazy" src="'+artPath(a,true)+'" alt="'+escapeHTML(a.caption)+'"></button>').join('')+'</div>':'')+'</div>'
}
function placePortraits(r){
 const items=artwork[r.name]
 if(!items)return
 const lines=[...document.querySelectorAll('article details h4,article details p')]
 items.forEach((a,i)=>{
 if(!a.person)return
 const label=fold(a.person)
 const el=lines.find(n=>fold(n.textContent).trim()===label)||lines.find(n=>fold(n.textContent).startsWith(label))||lines.find(n=>fold(n.textContent).includes(label))
 if(!el)return
 const button=document.createElement('button')
 button.className='portrait';button.dataset.photo=i;button.dataset.gallery=r.name
 button.innerHTML='<img loading="lazy" src="'+artPath(a,true)+'" alt="'+escapeHTML(a.person)+'">'
 el.before(button)
 })
}
function displayImage(index){
 currentImage=(index+currentArt.length)%currentArt.length
 const a=currentArt[currentImage],img=galleryDialog.querySelector('img')
 img.src=artPath(a);img.alt=a.caption
 galleryDialog.querySelector('.viewerBar div').innerHTML='<small>WORLD LORE　'+(currentImage+1)+' / '+currentArt.length+'</small><b>'+escapeHTML(a.caption)+'</b>'+(a.credit?'<div class="credit">'+escapeHTML(a.credit)+'</div>':'')
 galleryDialog.querySelectorAll('.viewerBar button').forEach(b=>b.disabled=currentArt.length===1)
}
document.querySelector('article').addEventListener('click',e=>{
 const btn=e.target.closest('[data-photo]')
 if(!btn)return
 currentArt=artwork[btn.dataset.gallery];displayImage(Number(btn.dataset.photo));galleryDialog.showModal()
})
galleryDialog.querySelector('.prev').onclick=()=>displayImage(currentImage-1)
galleryDialog.querySelector('.next').onclick=()=>displayImage(currentImage+1)
galleryDialog.querySelector('.exit').onclick=()=>galleryDialog.close()
galleryDialog.onclick=e=>{if(e.target===galleryDialog)galleryDialog.close()}
galleryDialog.onkeydown=e=>{
 if(e.key==='ArrowLeft')displayImage(currentImage-1)
 if(e.key==='ArrowRight')displayImage(currentImage+1)
 if(e.key==='Escape')e.stopPropagation()
}
let touch
galleryDialog.ontouchstart=e=>{touch=e.touches.length===1?e.touches[0]:null}
galleryDialog.ontouchend=e=>{
 if(!touch||window.visualViewport?.scale>1)return
 const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY
 if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)displayImage(currentImage-Math.sign(dx))
 touch=null
}
