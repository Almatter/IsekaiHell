const chords = [[45,52,57,60,64],[41,48,53,57,60],[48,55,60,64,67],[43,50,55,59,62]];
const motifs = {
  crossing: [[0,69],[5,72],[9,67],[13,64]],
  rest: [[0,69],[3,72],[6,76],[10,74],[12,72]],
  boss: [[0,69],[.5,64],[1,60],[1.5,64],[2.5,69],[3,71],[4,72],[5,69],[5.5,65],[6,60],[7,65],[7.5,69],[8,74],[9,69],[10,65],[10.5,62],[11.5,65],[12,68],[13,71],[14,76],[15,68]],
  battle: [[0,57],[1.5,57],[3,60],[4,53],[5.5,57],[6.5,65],[8,60],[9.5,67],[11,64],[12,55],[13.5,59],[15,62]]
};
const titleScore = [
  {chord:[45,52,57,60,64],melody:[[0,69,2],[2,72,1],[3,76,1]]},
  {chord:[41,48,53,57,60],melody:[[0,77,2],[2,76,1],[3,72,1]]},
  {chord:[48,55,60,64,67],melody:[[0,67,2],[2,72,2]]},
  {chord:[43,50,55,59,62],melody:[[0,71,3]]},
  {chord:[45,52,57,60,64],melody:[[0,69,2],[2,72,1],[3,76,1]]},
  {chord:[41,48,53,57,60],melody:[[0,77,2],[2,79,1],[3,76,1]]},
  {chord:[38,45,50,53,57],melody:[[0,74,2],[2,72,1],[3,69,1]]},
  {chord:[40,47,52,56,62],melody:[[0,68,2],[2,64,1]]}
];
const beat = .66;
const loop = 16 * beat;

export function createSoundscape() {
  let audio, music, effects, wind, noise, body, nextBar, mode = 'title';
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
  const writeBar = at => {
    if (body) {
      const fading = body;
      fading.gain.setTargetAtTime(.0001, at, .17);
      setTimeout(() => fading.disconnect(), 1500);
    }
    body = audio.createGain();
    body.gain.setValueAtTime(.0001, at);
    body.gain.setTargetAtTime(1, at, .20);
    body.connect(music);
    if(mode==='dial'){
      // A three-beat bell figure over the evacuation march.
      const pulse=60/94;
      const passage=[
        [[38,45,53,60],[69,74,76,77]],[[34,41,50,57],[77,76,72,69]],
        [[41,48,57,64],[72,69,65,67]],[[36,43,52,62],[64,67,72,76]],
        [[38,45,53,60],[74,77,81,79]],[[31,38,46,53],[79,77,74,70]],
        [[34,41,50,57],[69,72,74,77]],[[33,40,49,55],[76,73,69,64]]
      ];
      passage.forEach(([pad,line],i)=>{
        const t=at+i*3*pulse;
        for(const n of pad)note(n,3*pulse,.019,body,t,true);
        [0,2,1,3,1,2].forEach((k,j)=>note(pad[k]+12,.39,.018,body,t+j*pulse/2));
        line.forEach((n,j)=>note(n,(j%2?.45:.87)*pulse,.048,body,t+[0,1,1.5,2.5][j]*pulse));
        cue(90,.38,'sine',.041,body,t,36);
      });
      nextBar=at+24*pulse;
      return;
    }
    if(mode==='title'){
      const quarter=60/84;
      titleScore.forEach(({chord,melody},i)=>{
        const time=at+i*quarter*4;
        note(chord[0]-12,quarter*3.87,.044,body,time,true);
        for(const pitch of chord.slice(1))note(pitch,quarter*3.78,.017,body,time,true);
        for(const offset of [0,1,2,3])note(chord[[1,2,3,2][offset]],quarter*.82,.026,body,time+offset*quarter);
        for(const [offset,pitch,duration] of melody)note(pitch,quarter*duration*.89,.065,body,time+offset*quarter);
      });
      nextBar=at+titleScore.length*4*quarter;
      return;
    }
    const boss=mode==='boss';
    const intense = boss||mode === 'battle';
    const harmony=boss?[[45,52,57,60,64],[41,48,53,57,60],[38,45,50,53,57],[40,47,52,56,62]]:chords;
    const notes = motifs[mode];
    harmony.forEach((chord, i) => {
      const time = at + i * beat * 4;
      for (const pitch of chord) note(pitch, 3.1, intense ? .016 : .022, body, time, true);
      if (mode !== 'rest') note(chord[0] - 12, 2.8, .034, body, time, true);
      if(boss){
        for(const offset of [0,1,2,3])note(chord[0]-12,.36,.048,body,time+beat*offset);
        for(const offset of [0,2])note(chord[4]+12,1.1,.024,body,time+beat*offset);
      }
      if (intense) for (const offset of [0,1.5,3]) cue(94,.31,'sine',.09,body,time+beat*offset,35);
    });
    for (const [offset,pitch] of notes) {
      const time = at + offset * beat;
      note(pitch, intense ? .68 : 1.75, intense ? .09 : .056, body, time);
      if (!intense) note(pitch - 12, 1.6, .018, body, time + .25);
    }
    nextBar = at + loop;
  };
  const schedule = () => {
    if (audio.state !== 'running' || document.hidden) return;
    if (nextBar < audio.currentTime + .18) writeBar(Math.max(nextBar,audio.currentTime + .03));
  };
  const start = () => {
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = new Context();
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
      wind.gain.value=mode==='title'?0:mode==='rest'?.042:.18;
      wind.connect(effects);
      const air=audio.createBufferSource(), tone=audio.createBiquadFilter();
      const swell=audio.createGain(), gust=audio.createOscillator(), depth=audio.createGain();
      air.buffer=noise;air.loop=true;
      tone.type='bandpass';tone.frequency.value=730;tone.Q.value=.65;
      swell.gain.value=.41;gust.frequency.value=.073;depth.gain.value=.033;
      gust.connect(depth).connect(swell.gain);
      air.connect(tone).connect(swell).connect(wind);
      air.start();gust.start();
      nextBar = 0;
      setInterval(schedule,120);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void audio.suspend().catch(() => {});
        else void audio.resume().catch(() => {});
      });
      window.addEventListener('pagehide', () => audio.suspend().catch(() => {}));
      window.addEventListener('pageshow', () => audio.resume().catch(() => {}));
    }
    void audio.resume().then(schedule).catch(() => {});
  };
  const state = next => {
    if (next === mode) return;
    mode = next;
    if (audio) {
      nextBar = audio.currentTime + .03;
      wind.gain.setTargetAtTime(mode==='title'?0:mode==='rest'?.042:.18,audio.currentTime,.7);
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
  const play = id => {
    if (audio?.state !== 'running') return;
    const t = audio.currentTime;
    if(id==='chat'){
      note(76,.24,.043,effects,t);
      note(81,.27,.038,effects,t+.075);
      return;
    }
    if (id === 'step' || id === 'snow') {
      const snow = id === 'snow';
      grit(.12,'lowpass',snow ? 430 : 730,snow ? 130 : 260,.025,effects,t);
      return;
    }
    if(id==='block'){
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
      grit(.20,'lowpass',id === 'hit' ? 3500 : 900,210,.28,effects,t);
      cue(id === 'hit' ? 167 : 280,.31,'triangle',.18,effects,t,63);
      return;
    }
    const notes = id === 'spell' ? [57,64,69,74] : id === 'save' ? [57,64,69] : [64,69];
    notes.forEach((pitch,i) => note(pitch,.65,.07,effects,t + i*.065));
  };
  return {start,state,volume,play};
}
