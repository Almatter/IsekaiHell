import {lines} from './watch-lines.mjs?v=35';
import {moments} from './watch-story.mjs?v=41';
import {esc,band,fame,elapsed} from './crossing-record.mjs?v=42';
import {legacy,fateText} from './watch-card.mjs?v=47';

// Use the same sequence for a live finish and its later reading.
export function script(r){
 if(r.fate==='defeat')return [];
 return [...(r.fate==='home'?moments.ending:[r.fate]),r.account,band[r.rank]]
  .filter(k=>Object.hasOwn(lines,k))
  .map(key=>({key,form:moments.ending.includes(key)?r.narrator??r.look.form:r.look.form}))
}

const stamp=r=>esc(r.name)+' · '+(r.finishedAt?new Date(r.finishedAt).toLocaleDateString()+' · ':'')+elapsed(r.duration);
export function archive(cards,btn){
 return ['Endings','Chronicles saved on this browser',
  '<div class="memories">'+cards.map((r,i)=>btn('ending-'+i,
   '<small>'+stamp(r)+'</small><strong>'+esc(r.title)+'</strong>'+fateText(r)+' · '+legacy(r)[0])).join('')+
  '</div>'+btn('closeEndings','Back to title')]
}
export function epilogue(r,btn){
 const [title,after]=legacy(r),parts=script(r);
 const text=parts.length?parts.map(({key})=>'<p data-line>'+esc(lines[key])+'</p>').join(''):
  '<p>The beacon stayed dark. The Horde reached the army before the warning did.</p>';
 return [esc(r.title),stamp(r),
  '<div class="epilogue"><canvas id="memoryArt" width="770" height="786" aria-hidden="true"></canvas><article>'+
  '<h2>'+fateText(r)+'</h2>'+btn('endingBack','Back')+
  (parts.length?btn('listen','Play narration',true)+'<small id="reading" role="status"></small>':'')+
  text+'<h2>Legacy · '+title+'</h2><p>'+after+'</p>'+
  (parts.length?'<small>Reputation · '+fame[r.rank]+'</small>':'')+
  (r.choices?.length?'<details><summary>Choices made</summary>'+r.choices.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':'')+
  '</article></div>']
}

// Playback is local to the reader. It never enters the live dialogue queue.
export function reader(duck){
 let audio=null;
 const toggle=()=>document.querySelector('[data-id="listen"]');
 const mark=i=>document.querySelectorAll('[data-line]').forEach((p,j)=>p.classList.toggle('reading',i===j));
 function stop(note=''){
  if(!audio)return;
  audio.onended=audio.onerror=null;audio.pause();audio=null;duck(false);
  mark(-1);
  if(toggle()){
   toggle().textContent='Play narration';
   document.querySelector('#reading').textContent=note
  }
 }
 function listen(r,volume){
  if(audio)return stop();
  const status=document.querySelector('#reading');
  if(!volume){status.textContent='Voice audio is muted in Settings.';return}
  const sequence=script(r),player=audio=new Audio();
  player.volume=volume;duck(true);
  toggle().textContent='Stop narration';
  let index=0;
  const failed=()=>{if(audio===player)stop('Recording unavailable. You can still read the ending.')};
  function next(){
   if(audio!==player)return;
   if(index===sequence.length)return stop();
   const {key,form}=sequence[index];
   mark(index++);status.textContent=index+' / '+sequence.length;
   player.src='./assets/watch/'+(4+form%2)+'-'+key+'.mp3?v=35';
   player.play().catch(failed)
  }
  player.onended=next;player.onerror=failed;next()
 }
 return {listen,stop}
}
