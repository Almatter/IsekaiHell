export function createSoundscape() {
  let audio, music, effects, wind, noise, mode = 'title';
  let bank;
  const samples={sword:0,heavy:1,dirk:2,staff:3,crossbow:4,hit:5,block:6,shatter:7,spell:8,blast:9};
  function layer(id,at,step,heavy){
    if(!bank||!Object.hasOwn(samples,id))return;
    const source=audio.createBufferSource(),level=audio.createGain();
    source.buffer=bank;
    source.playbackRate.value=(heavy?.87:1)*(1+step*.031+Math.random()*.055);
    level.gain.value=heavy?.59:id==='spell'?.26:.42;
    source.connect(level).connect(effects);
    source.start(at,samples[id]+.014,.965);
  }
  let musicVolume = .65, effectsVolume = .75;
  const cue = (hz, length, type, strength, bus, at, finish = hz, attack = .02) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(finish, at + length);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,strength), at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + length + .01);
  };
  const note = (pitch, length, strength, bus, at, soft = false) => {
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    cue(hz, length, soft ? 'sine' : 'triangle', strength, bus, at, hz, soft ? .30 : .018);
    if (!soft) cue(hz * 2.01, length * .62, strength > .04 ? 'triangle' : 'sine', strength * .22, bus, at, hz * 2, .018);
  };
  const grit = (length, filter, start, end, strength, bus, at) => {
    const source = audio.createBufferSource(), tone = audio.createBiquadFilter(), envelope = audio.createGain();
    source.buffer = noise;
    tone.type = filter;
    tone.frequency.setValueAtTime(start, at);
    tone.frequency.exponentialRampToValueAtTime(end, at + length);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(strength, at + .014);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(tone).connect(envelope).connect(bus);
    source.start(at, Math.random() * .28);
    source.stop(at + length + .01);
  };
  const tracks=new Map();
  let playing,requested,ambience=0;
  function schedule(){
    if(!audio||document.hidden||!audio.state||mode===requested)return;
    requested=mode;
    if(playing?.name===mode){void playing.element.play().catch(()=>{requested=null;});return;}
    let track=tracks.get(mode);
    if(!track){
      const element=new Audio(new URL('./assets/score/'+mode+'.mp3?v=29',import.meta.url));
      element.loop=true;
      const bus=audio.createGain();bus.gain.value=0;
      audio.createMediaElementSource(element).connect(bus).connect(music);
      track={element,bus,name:mode};tracks.set(mode,track);
    }
    track.element.play().then(()=>{
      if(mode!==track.name||document.hidden){if(playing!==track)track.element.pause();return;}
      const old=playing,t=audio.currentTime;
      if(old&&old!==track){
        old.bus.gain.setTargetAtTime(0,t,.18);
        setTimeout(()=>{if(playing!==old)old.element.pause();},950);
      }
      playing=track;
      track.bus.gain.setTargetAtTime(1,t,.21);
    }).catch(()=>{if(mode===track.name)requested=null;});
  }
  function silence(){
    requested=null;
    for(const {element} of tracks.values())element.pause();
    void audio.suspend().catch(()=>{});
  }
  const start = () => {
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = new Context();
      fetch(new URL('./assets/score/foley.mp3',import.meta.url)).then(r=>r.arrayBuffer())
        .then(data=>audio.decodeAudioData(data)).then(buffer=>{bank=buffer;}).catch(()=>{});
      music = audio.createGain();
      effects = audio.createGain();
      const master = audio.createDynamicsCompressor();
      master.connect(audio.destination);
      music.connect(master);
      effects.connect(master);
      music.gain.value = musicVolume;
      effects.gain.value = effectsVolume;
      const length = Math.ceil(audio.sampleRate * 5);
      noise = audio.createBuffer(1,length,audio.sampleRate);
      const samples = noise.getChannelData(0);
      for(let i=0;i<length;i++) samples[i] = Math.random()*2-1;
      wind=audio.createGain();
      wind.gain.value=(mode==='title'||mode==='lament')?0:mode==='rest'?.042:.18;
      wind.connect(effects);
      const air=audio.createBufferSource(), tone=audio.createBiquadFilter();
      const swell=audio.createGain(), gust=audio.createOscillator(), depth=audio.createGain();
      air.buffer=noise;air.loop=true;
      tone.type='bandpass';tone.frequency.value=730;tone.Q.value=.65;
      swell.gain.value=.41;gust.frequency.value=.073;depth.gain.value=.033;
      gust.connect(depth).connect(swell.gain);
      air.connect(tone).connect(swell).connect(wind);
      air.start();gust.start();
      const echo=audio.createDelay(),wet=audio.createGain(),filter=audio.createBiquadFilter();
      echo.delayTime.value=.146;wet.gain.value=.135;filter.frequency.value=3300;
      effects.connect(echo).connect(filter).connect(wet).connect(master);
      wet.connect(echo);
      setInterval(()=>{
        if(audio.state!=='running'||document.hidden||(mode==='title'||mode==='lament')||mode==='rest')return;
        const t=audio.currentTime;
        if(t<ambience)return;
        ambience=t+6+Math.random()*11;
        grit(2.8,'bandpass',380,105,.038,effects,t);
        cue(84,2.5,'sine',.023,effects,t,39,.45);
        for(let i=0;i<3;i++)grit(.24,'highpass',2100,460,.041,effects,t+.3+Math.random()*.45);
      },1700);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) silence();
        else void audio.resume().then(schedule).catch(() => {});
      });
      window.addEventListener('pagehide',silence);
      window.addEventListener('pageshow', () => audio.resume().then(schedule).catch(() => {}));
    }
    void audio.resume().then(schedule).catch(() => {});
  };
  const state = next => {
    if (next === mode) return;
    mode = next;
    if (audio) {
      schedule();
      wind.gain.setTargetAtTime((mode==='title'||mode==='lament')?0:mode==='rest'?.042:.18,audio.currentTime,.7);
    }
  };
  const volume = (song, sound) => {
    musicVolume = song;
    effectsVolume = sound;
    if (audio) {
      music.gain.setTargetAtTime(song,audio.currentTime,.03);
      effects.gain.setTargetAtTime(sound,audio.currentTime,.03);
    }
  };
  const play = (id,step=0,heavy=false) => {
    if (!audio || (audio.state !== 'running' && id!=='confirm')) return;
    const t = audio.currentTime;
    if(id==='confirm'){
      cue(480,.062,'triangle',.075,effects,t,235,.002);
      cue(987.77,.14,'sine',.089,effects,t,987.77,.002);
      cue(1479.98,.245,'sine',.068,effects,t+.047,1479.98,.003);
      cue(2960,.125,'sine',.016,effects,t+.048,2955,.003);
      return
    }
    if(id==='hover'){
      cue(740,.082,'sine',.048,effects,t,990,.003);
      cue(1479.98,.13,'sine',.018,effects,t+.016,1481,.003);
      return
    }
    if(id==='marchBeat'){
      const root=[73.42,69.30,55,49][Math.min(3,step)];
      grit(.74,'lowpass',1750,75,.56,effects,t);
      cue(137,.85,'sine',.4,effects,t,34,.012);
      cue(79,.42,'triangle',.14,effects,t+.12,42,.028);
      for(const detune of [1,.992,1.5,2.01,3.01,4.02]){
        const f=root*detune;
        cue(f*.95,heavy?2.4:1.4,'sawtooth',.043/detune,music,t,f,.14);
        cue(f,heavy?2.7:1.75,'sine',.102/detune,music,t,f*.981,.09)
      }
      if(heavy)for(const f of [196,294,397,562,755])cue(f,2.8,'sine',.055,effects,t+.05,f*.98,.015);
      return
    }
    if(id==='message'){
      for(const [i,hz] of [880,1318.51].entries()){
        cue(hz,.32,'sine',.14,effects,t+i*.105,hz,.006);
        cue(hz*2,.14,'sine',.024,effects,t+i*.105,hz*2,.004)
      }
      return
    }
    layer(id,t,step,heavy);
    if(id==='bell'){
      grit(.16,'highpass',2350,950,.18,effects,t);
      [146.83,294,351,439,590,805,1211,1670].forEach((hz,i)=>{
        cue(hz,3.7-i*.37,'sine',.11/(1+i*.45),effects,t,hz*.999,.006);
        cue(hz+1.23,2.9-i*.29,'sine',.042/(1+i*.55),effects,t+.019,hz+1,.014)
      });return
    }
    if(id==='renown'){
      [988,1480,1976].forEach((hz,i)=>cue(hz,.29,'sine',.043,effects,t+i*.038,hz*1.002));return;
    }
    if(id==='finish'){
      [740,1109,1480,2217].forEach((hz,i)=>cue(hz,.46,'sine',.057,effects,t+i*.041,hz*1.006));
      grit(.23,'highpass',3600,1200,.13,effects,t);return
    }
    const profiles={sword:[2350,.23,620],dirk:[4200,.14,1230],heavy:[980,.39,238],staff:[1510,.29,175],crossbow:[3400,.16,355]};
    if(Object.hasOwn(profiles,id)){
      const [hz,dur,body]=profiles[id],pitch=(1+.065*step)*(heavy?.76:1);
      grit(dur,'bandpass',hz*pitch,240,.45,effects,t);
      grit(dur*.58,'highpass',4400,1900,.065,effects,t+.025);
      cue(body*pitch,dur,'sine',.057,effects,t,body*.38);
      if(id==='crossbow'){
        grit(.08,'lowpass',3000,300,.9,effects,t);
        cue(820,.18,'triangle',.06,effects,t,230);
      }
      if(id==='sword'||id==='dirk'||id==='heavy'){
        for(const r of [2.11,3.56,5.23])cue(body*r*pitch,.32,'sine',.032,effects,t+.03,body*r*pitch*.96);
      }
      if(heavy)cue(112,.42,'sine',.24,effects,t,36);
      return;
    }
    if(id==='shatter'||id==='blast'){
      const blast=id==='blast';
      grit(.56,'lowpass',blast?1200:3900,80,.72,effects,t);
      cue(127,.53,'sine',blast?.32:.17,effects,t,34);
      for(let j=0;j<6;j++)grit(.085,'highpass',1200+j*420,4500,.075,effects,t+Math.random()*.28);
      return;
    }
    if(id==='chat'){
      note(76,.24,.043,effects,t);
      note(81,.27,.038,effects,t+.075);
      return;
    }
    if (id === 'step' || id === 'snow') {
      const snow = id === 'snow';
      grit(.12,'lowpass',snow ? 430 : 730,snow ? 130 : 260,snow?.025:.086,effects,t);
      return;
    }
    if(id==='block'){
      for(const hz of [860,1361,2484,3312])cue(hz,.52,'sine',.061,effects,t,hz*.99);
      grit(.16,'bandpass',3100,570,.27,effects,t);
      cue(930,.21,'triangle',.12,effects,t,490,.011);
      cue(1473,.14,'sine',.055,effects,t,980,.008);
      return;
    }
    if (id === 'strike' || id === 'dodge' || id === 'hurt') {
      grit(.24,'bandpass',id === 'hurt' ? 1350 : 2400,190,.38,effects,t);
      if (id === 'hurt') cue(132,.19,'triangle',.15,effects,t,53);
      return;
    }
    if (id === 'hit' || id === 'alert') {
      if(id==='hit'){grit(.085,'bandpass',1650,230,.64,effects,t);cue(110,.22,'sine',.23,effects,t,42);}
      grit(.20,'lowpass',id === 'hit' ? 3500 : 900,210,.28,effects,t);
      cue(id === 'hit' ? 167 : 280,.31,'triangle',.18,effects,t,63);
      return;
    }
    if(id==='spell'){grit(.7,'bandpass',460,5400,.18,effects,t);cue(210,.5,'sine',.09,effects,t,830,.1);}
    const notes = id === 'spell' ? [57,64,69,74] : id === 'save' ? [57,64,69] : [64,69];
    notes.forEach((pitch,i) => note(pitch,.65,.07,effects,t + i*.065));
  };
  return {start,state,volume,play};
}
