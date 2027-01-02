// Each pointer owns its key until release. Moving on the pad can change
// direction without lifting the thumb or cancelling another finger's attack.
const glyphs={
 j:'M5 19 19 5l8-1-1 8-14 14M5 15l12 12M9 23l-6 6m9-9 11-11',
 g:'M16 3 5 8v8q0 8 11 14 11-6 11-14V8Z M16 8v16M10 13h12',
 w:'M5 15 16 4l11 11M8 22l8-8 8 8M16 16v13',
 shift:'M4 10h9l5 6-5 6H4m12-15 10 9-10 9M3 16h8',
 q:'M16 2 22 13 16 26 10 13Z M6 8 2 17l14 13 14-13-4-9M16 6v13',
 h:'M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9Z',
 c:'M6 12a11 11 0 0 1 20-1l2 3m0-9v9h-9M26 20a11 11 0 0 1-20 1l-2-3m0 9v-9h9',
 map:'M3 7l9-4 9 4 8-4v22l-8 4-9-4-9 4ZM12 3v22m9-18v22',
 e:'M3 16h23m-9-9 9 9-9 9'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+glyphs[k]+'"/></svg>';
export const mobile=matchMedia('(pointer:coarse),(max-width:850px)');
export function setupTouch(root,canvas,down,up,cancel,openMap){
 const buttons={},active=new Map();
 root.innerHTML='<div id="steer" role="group" aria-label="Slide left or right to move, down to drop"><i>◀</i><i>▶</i><i>▼</i><b></b></div>';
 for(const [k,label] of Object.entries({g:'Guard',shift:'Dash',w:'Jump',j:'Strike',q:'Art',c:'Cycle',h:'Heal',e:'Use',map:'Map'})){
  const b=buttons[k]=document.createElement('button');
  b.innerHTML=svg(k)+'<span>'+label+'</span>';
  if(k==='map'){b.id='quickMap';b.onclick=openMap}else b.dataset.k=k;
  root.append(b)
 }
 const pad=root.querySelector('#steer'),nub=pad.querySelector('b');
 function steer(e){
  const r=pad.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.42;
  nub.style.transform='translate('+Math.max(-40,Math.min(40,100*x))+'%,'+Math.max(-32,Math.min(63,115*y))+'%)';
  return y>.24&&Math.abs(x)<.27?'s':x<-.086?'a':x>.086?'d':''
 }
 function change(id,k,el,abort=false){
  const prev=active.get(id);
  if(prev?.k===k)return;
  active.delete(id);
  if(prev?.k&&![...active.values()].some(a=>a.k===prev.k)){
   if(abort)cancel(prev.k);else up(prev.k);
   prev.el.classList.remove('down')
  }
  if(el){active.set(id,{k,el});if(k){down(k);el.classList.add('down')}}
 }
 for(const el of [pad,canvas,...document.querySelectorAll('[data-k]')]){
  el.onpointerdown=e=>{
   if(el===canvas&&e.pointerType==='touch')return;
   el.setPointerCapture(e.pointerId);
   change(e.pointerId,el===pad?steer(e):el.dataset.k||(e.button===2?'g':e.button===1?'q':'j'),el)
  };
  const release=e=>{
   if(!active.has(e.pointerId))return;
   change(e.pointerId,null,null,e.type!=='pointerup');
   if(el===pad)nub.style.transform=''
  };
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=release
 }
 pad.onpointermove=e=>{if(active.has(e.pointerId))change(e.pointerId,steer(e),pad)};
 let last='';
 return {
  reset(){active.clear();nub.style.transform='';last=''},
  update(p,prompt,chart,count,cost,canHeal,damageCost,dashCost){
   if(!mobile.matches||root.hidden)return;
   const state=[prompt,chart,count,p.focus<cost,p.cd>0||p.st<dashCost,p.st<damageCost,p.charge>=.4,canHeal,Math.floor(p.heal+.001)].join('/');
   if(last===state)return;last=state;
   buttons.e.hidden=!prompt;buttons.e.lastChild.textContent=prompt;
   buttons.q.hidden=!count;buttons.map.hidden=!chart;buttons.c.hidden=count<2;
   buttons.q.classList.toggle('dim',p.focus<cost);
   buttons.shift.classList.toggle('dim',p.cd>0||p.st<dashCost);
   buttons.j.classList.toggle('dim',p.st<damageCost);
   buttons.j.classList.toggle('charged',p.charge>=.4);
   buttons.h.classList.toggle('dim',!canHeal);buttons.h.lastChild.textContent='Heal '+(Math.floor(p.heal+.001))
  }
 }
}
