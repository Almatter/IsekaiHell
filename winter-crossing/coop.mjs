const version = 'WC2.';
const limit = 18000;
const stun = {urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']};

function unpack(text,type) {
  const token=text.trim();
  if(!token.startsWith(version)||token.length>limit||!/^[a-zA-Z0-9_-]+$/.test(token.slice(version.length))) {
    throw new Error('Paste a complete Winter Crossing code.');
  }
  const data=JSON.parse(atob(token.slice(version.length).replace(/-/g,'+').replace(/_/g,'/')));
  if(data?.type!==type||typeof data.sdp!=='string'||!data.sdp.startsWith('v=0')) throw new Error('This is the wrong kind of connection code.');
  return {type,sdp:data.sdp};
}
function pack(description) {
  const encoded=btoa(JSON.stringify({type:description.type,sdp:description.sdp})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return version+encoded;
}
function gather(connection) {
  if(connection.iceGatheringState==='complete') return Promise.resolve();
  return new Promise(resolve=>{
    const finish=()=>{
      clearTimeout(timer);
      connection.removeEventListener('icegatheringstatechange',onState);
      resolve();
    };
    const onState=()=>{if(connection.iceGatheringState==='complete'||connection.signalingState==='closed') finish();};
    const timer=setTimeout(finish,6500);
    connection.addEventListener('icegatheringstatechange',onState);
  });
}
export function createCoop(role,{opened,receive,closed}) {
  if(!globalThis.RTCPeerConnection) throw new Error('This browser does not support direct co-op connections.');
  const connection=new RTCPeerConnection({iceServers:[stun]});
  let channel=null,finished=false,grace;
  const close=(reason='Co-op session closed.')=>{
    if(finished) return;
    finished=true;clearTimeout(grace);
    channel?.close();
    connection.close();
    closed(reason);
  };
  const attach=next=>{
    channel=next;
    channel.addEventListener('open',opened);
    channel.addEventListener('close',()=>close('Your co-op partner disconnected.'));
    channel.addEventListener('error',()=>close('The co-op connection stopped responding.'));
    channel.addEventListener('message',event=>{
      if(typeof event.data!=='string'||event.data.length>16384) return;
      let packet;
      try { packet=JSON.parse(event.data); } catch {return;}
      if(packet&&typeof packet.kind==='string') receive(packet);
    });
  };
  if(role==='host') attach(connection.createDataChannel('winter-crossing'));
  else connection.addEventListener('datachannel',event=>{
    if(event.channel.label==='winter-crossing'&&!channel) attach(event.channel);
    else event.channel.close();
  });
  connection.addEventListener('connectionstatechange',()=>{
    clearTimeout(grace);
    if(connection.connectionState==='disconnected')grace=setTimeout(()=>{
      if(connection.connectionState==='disconnected')close('Direct connection interrupted.')
    },8000);
    if(connection.connectionState==='failed') close('Direct connection failed on this network.');
  });
  async function invite() {
    await connection.setLocalDescription(await connection.createOffer());
    await gather(connection);
    if(finished) throw new Error('The room was closed.');
    return pack(connection.localDescription);
  }
  async function answer(code) {
    await connection.setRemoteDescription(unpack(code,'offer'));
    await connection.setLocalDescription(await connection.createAnswer());
    await gather(connection);
    if(finished) throw new Error('The room was closed.');
    return pack(connection.localDescription);
  }
  async function accept(code) {
    await connection.setRemoteDescription(unpack(code,'answer'));
  }
  function send(packet) {
    if(channel?.readyState!=='open'||channel.bufferedAmount>16384) return false;
    channel.send(JSON.stringify(packet));
    return true;
  }
  return {role,invite,answer,accept,send,close};
}
