import {moments,speakers} from './watch-story.mjs?v=24';
import {lines,durations} from './watch-lines.mjs?v=34';
export function createVoices(box,duck,portrait){
 const variants={dash:6,hurt:4,finish:4,strike:3},last={};
 const audio=new Audio(),queue=[];
 let current=null,timeout,ready=0,playing=true;
 function stop(){
  clearTimeout(timeout);audio.pause();current=null;box.hidden=true;duck(false)
 }
 box.onclick=()=>{if(current?.story){stop();next()}};
 function reset(){queue.length=0;stop();ready=0}
 function next(){
  if(!playing||current||!queue.length)return;
  const take=current=queue.shift();
  const {story,id,key,name}=take;
  if(story){
   box.replaceChildren();
   const still=portrait(take.speaker,take.look);
   if(still){still.className="speakerArt";still.setAttribute("aria-hidden","true");box.append(still)}
   const label=document.createElement('b');label.textContent=name;
   const words=document.createElement('span');words.textContent=lines[key];box.append(label,words);box.hidden=false;duck(true)
  }
  const finish=()=>{if(current===take){stop();next()}};
  audio.src='./assets/watch/'+id+'.mp3?v=34';
  audio.onended=finish;
  timeout=setTimeout(finish,(durations[id]+1.5)*1000);
  if(audio.volume)void audio.play().catch(()=>{})
 }
 function play(key,look,story=false){
  for(const line of story&&moments[key]||[key])enqueue(line,look,story)
 }
 function enqueue(key,look,story){
  if(!key)return;
  const now=performance.now();
  if(!story){
   const power=key.startsWith('power');
   if(key==='dash'&&Math.random()<.62)return;
   if(!playing||current?.story||(!power&&(current||now<ready)))return;
   if(power&&current)stop();
   ready=now+(power?1300:key==='dash'?2850:1700);
   if(variants[key]){
    const n=variants[key],i=last[key]===undefined?Math.floor(Math.random()*n):(last[key]+1+Math.floor(Math.random()*(n-1)))%n;
    last[key]=i;if(i)key+=i
   }
  }else if(current&&!current.story)stop();
  const [speaker,name]=['opening','winter','fall','alone','ashes','lever','rescued','blame','cost','proof','known','local','rolls','kingdom','pit','ice','rivet','verse','courier','flag','gate','echo','chainfall','funeral','dispatch','oil'].includes(key)?[4,'Keeper of the Rolls']:speakers[key]||[look.form,look.name];
  const id=(speaker===4?4+look.form%2:speaker===0?2:speaker===2?0:speaker)+'-'+key;
  queue.push({key,id,story,name,speaker,look});next()
 }
 function active(on){
  playing=on&&!document.hidden;
  if(!playing){
   if(current?.story)queue.unshift(current);
   stop()
  }else next()
 }
 return {play,reset,active,volume:v=>{audio.volume=v}}
}
