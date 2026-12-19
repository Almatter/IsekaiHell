import {createCoop} from './coop.mjs?v=22';

const signalEndpoint='wss://planet-ih-multiplayer.handy-staircase.workers.dev';
const secretPattern=/^[a-f0-9]{32}$/;
const fragmentPattern=/^W10 ([a-f0-9]{8}) (\d{1,3}) (\d{1,3}) ([A-Za-z0-9_-]{1,77})$/;
const maximumFragments=75;
const pause=msec=>new Promise(resolve=>setTimeout(resolve,msec));
const encode=new TextEncoder();
const decode=new TextDecoder();

export function roomFromLink(text){
  try{
    const url=new URL(text,location.href);
    const key=url.searchParams.get('room')??'';
    return url.origin===location.origin
      && url.pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,'')
      && secretPattern.test(key)?key:null;
  }catch{return null;}
}

export function createInvite(key){
  const url=new URL(location.pathname,location.origin);
  url.searchParams.set('room',key);
  return url.href;
}

function text64(bytes){
  return btoa(Array.from(bytes,value=>String.fromCharCode(value)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function from64(text){
  return Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),value=>value.charCodeAt(0));
}
async function secretMaterial(secret){
  const [hash,rawKey]=await Promise.all([
    crypto.subtle.digest('SHA-256',encode.encode('winter-crossing-room:'+secret)),
    crypto.subtle.digest('SHA-256',encode.encode('winter-crossing-key:'+secret))
  ]);
  const hex=Array.from(new Uint8Array(hash).slice(0,16),value=>value.toString(16).padStart(2,'0')).join('');
  const room=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  const key=await crypto.subtle.importKey('raw',rawKey,'AES-GCM',false,['encrypt','decrypt']);
  return {room,key};
}
async function transform(data,compressed){
  const transformStream=compressed?new CompressionStream('deflate'):new DecompressionStream('deflate');
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(transformStream)).arrayBuffer());
}
function associatedData(room,sender,recipient,role){return encode.encode(room+':'+sender+':'+recipient+':'+role);}

async function seal(signal,material,sender,recipient,role){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const packed=await transform(encode.encode(signal),true);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:associatedData(material.room,sender,recipient,role)},material.key,packed);
  const framed=new Uint8Array(12+ciphertext.byteLength);
  framed.set(iv);
  framed.set(new Uint8Array(ciphertext),12);
  return text64(framed);
}

async function unseal(text,material,sender,recipient,role){
  const framed=from64(text);
  const compressed=await crypto.subtle.decrypt({name:'AES-GCM',iv:framed.subarray(0,12),additionalData:associatedData(material.room,sender,recipient,role)},material.key,framed.subarray(12));
  return decode.decode(await transform(compressed,false));
}

export function createLinkedCoop(role,secret,{available,opened,receive,disconnected,closed},endpoint=signalEndpoint){
  if(!secretPattern.test(secret))throw new Error('This invitation is incomplete.');
  let finished=false,socket,material,self,timeout;
  let outgoing=Promise.resolve(), lastSent=0;
  const peers=new Map();
  function end(reason){
    if(finished)return;
    if(role==='host')wire({type:'close'});
    finished=true;
    clearTimeout(timeout);
    socket?.close();
    for(const peer of peers.values()){
      clearTimeout(peer.timer);
      if(peer.paired)peer.direct.send({kind:'leave-room'});
      peer.direct.close();
    }
    peers.clear();
    closed(reason);
  }
  function wire(packet){
    if(socket?.readyState!==WebSocket.OPEN||finished)return false;
    socket.send(JSON.stringify(packet));return true;
  }
  async function transmit(signal,peer){
    const text=await seal(signal,material,self,peer.id,role);
    const fragments=text.match(/.{1,77}/g)??[];
    if(!fragments.length||fragments.length>maximumFragments)throw new Error('The invitation could not fit this connection.');
    for(const [index,data] of fragments.entries()){
      await pause(Math.max(0,lastSent+550-Date.now()));
      if(finished||peers.get(peer.id)!==peer||peer.paired)return;
      if(!wire({type:'say',text:'W10 '+peer.id.slice(0,8)+' '+index+' '+fragments.length+' '+data})){
        throw new Error('The room connection was interrupted.');
      }
      lastSent=Date.now();
    }
    if(!peer.paired&&peers.has(peer.id))peer.timer=setTimeout(()=>peer.direct.close('Connection timed out.'),75000);
  }
  function publish(signal,peer){
    const pending=outgoing.then(()=>transmit(signal,peer));
    outgoing=pending.catch(()=>{});
    return pending;
  }
  function choosePeers(players){
    if(!self||!Array.isArray(players))return;
    // Joined guests leave signaling once the direct channel opens.
    // Stop sending old offers to disconnected guests without dropping live peers.
    if(role==='host')for(const peer of peers.values()){
      if(!peer.paired&&!peer.consumed&&!players.some(p=>p.id===peer.id))peer.direct.close('Joining player left.')
    }
    const candidates=role==='host'?players:players.filter(player=>player.name==='Crossing host');
    for(const candidate of candidates){
      const id=candidate?.id;
      if(typeof id!=='string'||id===self||peers.has(id))continue;
      const peer={id,parts:new Map(),consumed:false,paired:false};
      peer.direct=createCoop(role,{
        opened(){
          if(finished)return;
          peer.paired=true;
          clearTimeout(peer.timer);
          if(role==='guest'){clearTimeout(timeout);socket?.close();}
          opened(id);
        },
        receive(packet){
          if(finished)return;
          if(packet.kind==='leave-room')peer.direct.close('Your co-op partner left.');
          else receive(packet,id)
        },
        closed(reason){
          clearTimeout(peer.timer);
          peers.delete(id);
          if(finished)return;
          if(role==='guest')end(reason);
          else disconnected?.(id,reason);
        }
      });
      peers.set(id,peer);
      if(role==='host')void peer.direct.invite().then(signal=>publish(signal,peer)).catch(error=>peer.direct.close(error.message));
    }
  }
  async function handleSignal(entry){
    const peer=peers.get(entry?.playerId);
    if(!peer||peer.consumed||typeof entry.text!=='string')return;
    const match=fragmentPattern.exec(entry.text);
    if(!match||match[1]!==self.slice(0,8))return;
    const [,,index,count,data]=match;
    const total=Number(count);
    if(total<1||total>maximumFragments||Number(index)>=total)return;
    peer.parts.set(Number(index),data);
    if(peer.parts.size!==total)return;
    const text=Array.from({length:total},(_,i)=>peer.parts.get(i)??'').join('');
    peer.consumed=true;
    try{
      const signal=await unseal(text,material,peer.id,self,role==='host'?'guest':'host');
      if(role==='host')await peer.direct.accept(signal);
      else await publish(await peer.direct.answer(signal),peer);
    }catch(error){peer.direct.close(error.message);}
  }
  async function connect(){
    material=await secretMaterial(secret);
    if(finished)return;
    socket=new WebSocket(new URL('/rooms/'+material.room,endpoint));
    socket.addEventListener('open',()=>{
      wire({type:'join',token:crypto.randomUUID(),create:role==='host',name:role==='host'?'Crossing host':'Crossing guest'});
    });
    socket.addEventListener('message',event=>{
      if(finished||typeof event.data!=='string')return;
      let packet;
      try{packet=JSON.parse(event.data);}
      catch{return;}
      if(packet?.type==='welcome'){
        self=packet.player?.id;
        if(!self||packet.host!==(role==='host')){end('This invitation is unavailable.');return;}
        if(role==='guest'&&!packet.players?.some(player=>player.name==='Crossing host')){
          end('The host has left this crossing.');return;
        }
        clearTimeout(timeout);
        if(role==='guest')timeout=setTimeout(()=>end('Could not establish a direct connection to the host.'),145000);
        available?.();
        choosePeers(packet.players);
      }else if(packet?.type==='roster'){
        choosePeers(packet.players);
      }else if(packet?.type==='chat'){
        void handleSignal(packet.entry);
      }
    });
    socket.addEventListener('close',()=>{
      if(finished)return;
      if(role==='guest'&&[...peers.values()].some(peer=>peer.paired))return;
      end(role==='guest'?'This invitation expired or its host left.':'The room service disconnected.');
    });
  }
  timeout=setTimeout(()=>end('Could not reach the room service.'),12000);
  void connect().catch(error=>end(error.message));
  return {
    role,
    send(packet,id){
      if(id!==undefined)return peers.get(id)?.direct.send(packet)??false;
      let sent=false;
      for(const peer of peers.values())if(peer.direct.send(packet))sent=true;
      return sent;
    },
    close:()=>end('Co-op room closed.')
  };
}
