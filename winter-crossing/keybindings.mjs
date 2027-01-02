// Actions keep the same internal IDs as the touch controls and combat code.
const defaults={
 a:['Move left','a','arrowleft'],d:['Move right','d','arrowright'],
 w:['Jump','w','arrowup',' '],s:['Drop / plunge','s','arrowdown'],
 shift:['Dash','shift'],j:['Strike','j'],g:['Guard','g','k'],q:['Use art','q'],
 c:['Cycle arts','tab','c'],h:['Heal','h'],e:['Interact','e'],
 m:['Map','m'],i:['Character info','i'],t:['Party chat','t','enter']
};
const fresh=()=>Object.fromEntries(Object.entries(defaults).map(([id,row])=>[id,row.slice(1)]));
const names={' ':'Space',arrowup:'↑',arrowleft:'←',arrowright:'→',arrowdown:'↓',control:'Ctrl',shift:'Shift',enter:'Enter',tab:'Tab',backspace:'Backspace',delete:'Delete',home:'Home',end:'End',pageup:'Page Up',pagedown:'Page Down',insert:'Insert'};
const display=k=>names[k]||k.toUpperCase();
const allowed=k=>typeof k==='string'&&(Object.hasOwn(names,k)||k.length===1&&k.toLowerCase()===k);
const encode=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function keyboard(saved,store){
 const actions=Object.keys(defaults),pressed=new Map();
 let layout=fresh(),target=null;
 const valid=actions.every(id=>Array.isArray(saved?.[id])&&saved[id].length===layout[id].length&&saved[id].every(allowed));
 if(valid){
  const all=actions.flatMap(id=>saved[id]);
  if(new Set(all).size===all.length)for(const id of actions)layout[id]=saved[id].slice()
 }
 const owner=k=>actions.find(id=>layout[id].includes(k));
 const label=id=>display(layout[id][0]);
 function draw(box,note=''){
  box.innerHTML=actions.map(id=>'<div><span>'+defaults[id][0]+'</span>'+layout[id].map((key,i)=>{
   const picking=target?.id===id&&target.slot===i;
   return '<button data-bind="'+id+'" data-slot="'+i+'" aria-pressed="'+picking+'" aria-label="'+defaults[id][0]+' key '+(i+1)+'">'+(picking?'Press a key…':encode(display(key)))+'</button>'
  }).join('')+'</div>').join('')+'<p role="status"></p>';
  box.lastChild.textContent=note
 }
 function mount(box){
  target=null;draw(box);
  box.onclick=e=>{
   const b=e.target.closest('[data-bind]');if(!b)return;
   target={id:b.dataset.bind,slot:Number(b.dataset.slot)};
   draw(box,'Press a key or Escape to cancel.')
  }
 }
 function capture(e,box){
  if(!target||!box)return false;
  e.preventDefault();
  const k=e.key.toLowerCase();
  if(k==='escape'){target=null;draw(box);return true}
  if(!allowed(k)||e.metaKey||e.altKey||e.isComposing){box.lastChild.textContent='Choose a single letter, number, arrow or control key.';return true}
  const {id,slot}=target,old=layout[id][slot],other=owner(k);
  if(other)layout[other][layout[other].indexOf(k)]=old;
  layout[id][slot]=k;target=null;store(layout);
  draw(box,other&&other!==id?'Swapped with '+defaults[other][0]+'.':'Saved on this device.');
  return true
 }
 function press(e){
  const id=owner(e.key.toLowerCase());
  if(id)pressed.set(e.code||e.key,id);
  return id
 }
 function release(e){
  const code=e.code||e.key,id=pressed.get(code);pressed.delete(code);
  if(id&&![...pressed.values()].includes(id))return id
 }
 return {owner,label,press,release,mount,capture,clear(){target=null;pressed.clear()},
  reset(box){target=null;layout=fresh();store(layout);draw(box,'Default keys restored.')},
  guide:()=>actions.map(id=>defaults[id][0]+' '+layout[id].map(k=>encode(display(k))).join(' / ')).join(' · ')}
}
