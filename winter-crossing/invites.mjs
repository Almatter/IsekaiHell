import {createCoop} from './coop.mjs?v=4';

const signalEndpoint='wss://planet-ih-multiplayer.handy-staircase.workers.dev';
const secretPattern=/^[a-f0-9]{32}$/;
const fragmentPattern=/^WC4 (\d{1,3}) (\d{1,3}) ([A-Za-z0-9_-]{1,85})$/;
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
function associatedData(room,sender,role){return encode.encode(room+':'+sender+':'+role);}

async function seal(signal,material,sender,role){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const packed=await transform(encode.encode(signal),true);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:associatedData(material.room,sender,role)},material.key,packed);
  const framed=new Uint8Array(12+ciphertext.byteLength);
  framed.set(iv);
  framed.set(new Uint8Array(ciphertext),12);
  return text64(framed);
}

async function unseal(text,material,sender,role){
  const framed=from64(text);
  const compressed=await crypto.subtle.decrypt({name:'AES-GCM',iv:framed.subarray(0,12),additionalData:associatedData(material.room,sender,role)},material.key,framed.subarray(12));
  return decode.decode(await transform(compressed,false));
}

export function createLinkedCoop(role,secret,{available,opened,receive,closed},endpoint=signalEndpoint){
  if(!secretPattern.test(secret))throw new Error('This invitation is incomplete.');
  let finished=false,paired=false,consumed=false;
  let socket,material,self,peer,timeout;
  const parts=new Map();
  const end=reason=>{
    if(finished)return;
    finished=true;
    clearTimeout(timeout);
    socket?.close();
    direct.close();
    closed(reason);
  };
  const direct=createCoop(role,{
    opened(){
      if(finished)return;
      paired=true;
      clearTimeout(timeout);
      socket?.close();
      opened();
    },
    receive,
    closed:end
  });
  const wire=packet=>{
    if(socket?.readyState!==WebSocket.OPEN||finished||paired)return false;
    socket.send(JSON.stringify(packet));
    return true;
  };
  async function publish(signal){
    const text=await seal(signal,material,self,role);
    const fragments=text.match(/.{1,85}/g)??[];
    if(!fragments.length||fragments.length>maximumFragments)throw new Error('The invitation could not fit this connection.');
    for(const [index,data] of fragments.entries()){
      if(!wire({type:'say',text:'WC4 '+index+' '+fragments.length+' '+data})){
        if(paired||finished)return;
        throw new Error('The room connection was interrupted.');
      }
      if(index<fragments.length-1)await pause(560);
    }
  }
  function choosePeer(players){
    if(peer||!self||!Array.isArray(players))return;
    const id=players.find(player=>typeof player?.id==='string'&&player.id!==self)?.id;
    if(!id)return;
    peer=id;
    clearTimeout(timeout);
    timeout=setTimeout(()=>end('The invite connected to the room, but the browsers could not connect to each other.'),85000);
    if(role==='host')void direct.invite().then(publish).catch(error=>end(error.message));
  }
  async function handleSignal(entry){
    if(consumed||entry?.playerId!==peer||typeof entry.text!=='string')return;
    const match=fragmentPattern.exec(entry.text);
    if(!match)return;
    const [,index,count,data]=match;
    const total=Number(count);
    if(total<1||total>maximumFragments||Number(index)>=total)return;
    parts.set(Number(index),data);
    if(parts.size!==total)return;
    const text=Array.from({length:total},(_,i)=>parts.get(i)??'').join('');
    consumed=true;
    const signal=await unseal(text,material,peer,role==='host'?'guest':'host');
    if(role==='host')await direct.accept(signal);
    else await publish(await direct.answer(signal));
  }
  async function connect(){
    material=await secretMaterial(secret);
    if(finished)return;
    socket=new WebSocket(new URL('/rooms/'+material.room,endpoint));
    socket.addEventListener('open',()=>{
      wire({type:'join',token:crypto.randomUUID(),create:role==='host',name:role==='host'?'Crossing host':'Crossing guest'});
    });
    socket.addEventListener('message',event=>{
      if(finished||paired||typeof event.data!=='string')return;
      let packet;
      try{packet=JSON.parse(event.data);}
      catch{return;}
      if(packet?.type==='welcome'){
        self=packet.player?.id;
        if(!self||packet.host!==(role==='host')){end('This invitation is unavailable.');return;}
        if(role==='guest'&&!packet.players?.some(player=>player.id!==self)){
          end('The host has left this crossing.');return;
        }
        clearTimeout(timeout);
        available?.();
        choosePeer(packet.players);
      }else if(packet?.type==='roster'){
        choosePeer(packet.players);
      }else if(packet?.type==='chat'){
        void handleSignal(packet.entry).catch(error=>end(error.message));
      }
    });
    socket.addEventListener('close',()=>{
      if(!paired&&!finished)end(role==='guest'?'This invitation expired or its host left.':'Could not reach the room service.');
    });
  }
  timeout=setTimeout(()=>end('Could not reach the room service.'),12000);
  void connect().catch(error=>end(error.message));
  return {role,send:direct.send,close:()=>end('Co-op room closed.')};
}
