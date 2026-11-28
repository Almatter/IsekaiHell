(function($){
'use strict';
let ctx=null,lastHover=0;
const storageKey='ih-site-audio';
const group=document.body.dataset.musicGroup||'shared';
const prefs={sound:false,ambient:false,track:window.IHMusic?.groups?.[group]?.[0]||'wayfarer',group,locked:false};
const fxSelector='#btnSiteSound,#btnSound';
const musicSelector='#btnSiteAmbient,#btnAmbient';
const trackSelector='#btnSiteTrack,#btnTrack';

function restoreAudioPreferences(){
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};
    prefs.sound=saved.sound===true;
    prefs.ambient=saved.ambient===true;
  }catch(_){ /* The controls also work when browser storage is unavailable. */ }
  if(!prefs.ambient)window.IHMusic?.stop();
  render();
}
function saveAudioPreferences(){
  try{localStorage.setItem(storageKey,JSON.stringify({sound:prefs.sound,ambient:prefs.ambient}))}catch(_){}
}
function ensure(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;try{if(!ctx)ctx=new AC();if(ctx.state==='suspended')ctx.resume();return ctx}catch(_){return null}}
function tone(freq,dur,vol,start=0,type='sine'){if(!prefs.sound)return;const c=ensure();if(!c)return;const t=c.currentTime+start,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.02)}
function sound(kind){if(kind==='hover'){tone(740,.018,.005);tone(925,.018,.003,.012)}else if(kind==='select'){tone(520,.025,.009,0,'square')}else if(kind==='transition'){tone(430,.04,.01,0,'triangle');tone(570,.05,.008,.03,'triangle')}else if(kind==='reset'){tone(320,.055,.018,0,'sawtooth');tone(190,.09,.013,.05)}else if(kind==='confirm'){tone(660,.055,.02);tone(990,.075,.014,.045)}else tone(610,.022,.007,0,'square')}
function render(){
  const music=window.IHMusic;
  const queued=prefs.ambient&&!music?.get().playing;
  $(fxSelector).attr('aria-pressed',String(prefs.sound)).text(`FX: ${prefs.sound?'On':'Off'}`);
  $(musicSelector).attr('aria-pressed',String(prefs.ambient))
    .attr('title',queued?'Music resumes after you interact with the page':'Toggle background music')
    .text(`Music: ${prefs.ambient?'On':'Off'}`);
  $(trackSelector).text(`Track: ${music?.name(prefs.track)||prefs.track}`);
}
function setTrack(id,{lock=false}={}){
  if(!window.IHMusic?.presets?.[id])return;
  prefs.track=id;
  prefs.locked=lock;
  window.IHMusic.setPreset(id);
  render();
}
function setContext(id){setTrack(id,{lock:true})}
function setGroup(group='shared',preferred){
  prefs.group=group;
  prefs.locked=false;
  if(preferred)setTrack(preferred);
}
function cycleTrack(){
  const list=window.IHMusic?.groups?.[prefs.group]||['wayfarer'];
  setTrack(list[(list.indexOf(prefs.track)+1)%list.length]);
  sound('transition');
}
function resumeMusic(event){
  if(!event.isTrusted||!prefs.ambient||window.IHMusic?.get().playing)return;
  if(event.target instanceof Element&&event.target.closest(musicSelector))return;
  window.IHMusic?.start(prefs.track);
  render();
}
$(function(){
  window.IHMusic?.setPreset(prefs.track);
  restoreAudioPreferences();
  $(fxSelector).on('click',()=>{
    prefs.sound=!prefs.sound;
    saveAudioPreferences();
    render();
    if(prefs.sound)sound('confirm');
  });
  $(musicSelector).on('click',()=>{
    prefs.ambient=!prefs.ambient;
    saveAudioPreferences();
    if(prefs.ambient)window.IHMusic?.start(prefs.track);
    else window.IHMusic?.stop();
    render();
    if(prefs.ambient)sound('confirm');
  });
  $(trackSelector).on('click',cycleTrack);
  document.addEventListener('click',resumeMusic,true);
  document.addEventListener('keydown',resumeMusic,true);
  window.addEventListener('pagehide',()=>window.IHMusic?.stop());
  window.addEventListener('pageshow',event=>{if(event.persisted)restoreAudioPreferences()});
  window.addEventListener('storage',event=>{
    if(event.key===storageKey||event.key===null)restoreAudioPreferences();
  });
  if(!document.querySelector('#btnSound'))$(document).on('mouseenter focusin','.ui-btn,.site-link,.lore-nav-button,.country-card,.race-directory button,.race-tree-button,.race-tree-card,.gateway-card,.tutorial-choice,.tutorial-next,.tutorial-control,.codex-term,.rules-hud-toggle,summary',function(){const now=performance.now();if(now-lastHover>75){lastHover=now;sound('hover')}}).on('pointerdown','.ui-btn,.site-link,.lore-nav-button,.country-card,.race-directory button,.race-tree-button,.race-tree-card,.gateway-card,.tutorial-choice,.tutorial-next,.tutorial-control,.codex-term,.rules-hud-toggle,summary',()=>sound('click'));
  window.IHSiteSound={sound,setTrack,setContext,setGroup,getPrefs:()=>({...prefs})};
});
})(jQuery);
