(function(root){
'use strict';

const LIBRARY_KEY='ih-character-library-v1';
const LEGACY_KEY='ih-character-builder-save';
const MAX_BYTES=2*1024*1024;
const LIBRARY_FORMAT='isekai-hell-character-library';
const MAX_LIBRARY_FILE_BYTES=16*1024*1024;
const MAX_LINK_LENGTH=64000;
const MAX_PACKED_BYTES=512*1024;
const SHARE_API='https://isekai-hell-character-shares.handy-staircase.workers.dev';

function parse(text){
  return JSON.parse(text,(key,value)=>{
    if(['__proto__','constructor','prototype'].includes(key))throw new Error('Unsupported character field.');
    return value;
  });
}

function readLibrary(storage){
  const raw=storage.getItem(LIBRARY_KEY);
  if(!raw)return {active:null,entries:[]};
  const library=parse(raw);
  if(library.version!==1||!Array.isArray(library.entries))throw new Error('Saved character library could not be read.');
  return library;
}

function writeLibrary(storage,library){
  storage.setItem(LIBRARY_KEY,JSON.stringify({...library,version:1}));
}

function loadLibrary(storage,newId,normalize){
  const library=readLibrary(storage);
  if(storage.getItem(LIBRARY_KEY)!==null)return library;
  const legacy=storage.getItem(LEGACY_KEY);
  if(!legacy)return library;
  const character=normalize(parse(legacy));
  const id=newId();
  const migrated={active:id,entries:[{id,character}]};
  writeLibrary(storage,migrated);
  return migrated;
}

function exportLibrary(entries){
  return JSON.stringify({format:LIBRARY_FORMAT,version:1,entries},null,2);
}

function readTransfer(text,normalize,newId){
  const data=parse(text);
  if(data?.format!==LIBRARY_FORMAT)return [{id:newId(),character:normalize(data)}];
  if(data.version!==1||!Array.isArray(data.entries))throw new Error('Invalid library file.');
  return data.entries.map(entry=>{
    if(typeof entry?.id!=='string'||!entry.id)throw new Error('Invalid library entry.');
    const character=normalize(entry.character);
    if(!entry.share)return {id:entry.id,character,...(entry.conflictDraft===true?{conflictDraft:true}:{})};
    if(typeof entry.share.id!=='string'||typeof entry.share.key!=='string'||typeof entry.share.published!=='boolean')throw new Error('Invalid share details.');
    const share=parseHostedLink(`#share=${entry.share.id}.${entry.share.key}`);
    return {id:entry.id,character,share:{...share,published:entry.share.published,listed:entry.share.listed===true,
      ...(typeof entry.share.revision==='string'?{revision:entry.share.revision}:{})},...(entry.pendingUpdate===true?{pendingUpdate:true}:{})};
  });
}

function mergeLibraries(library,imported){
  const entries=[...library.entries];
  const ids=new Set(entries.map(entry=>entry.id));
  const shares=new Set(entries.map(entry=>entry.share?.id).filter(Boolean));
  for(const entry of imported){
    if(ids.has(entry.id)||shares.has(entry.share?.id))continue;
    entries.push(entry);
    ids.add(entry.id);
    if(entry.share)shares.add(entry.share.id);
  }
  return {...library,entries};
}

async function readBytes(stream,limit){
  const reader=stream.getReader();
  const chunks=[];
  let length=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.length;
      if(length>limit)throw new Error('This character is too large for a share link. Use JSON instead.');
      chunks.push(value);
    }
  }finally{
    reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
  const bytes=new Uint8Array(length);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  return bytes;
}

async function encode(character){
  const json=JSON.stringify(character);
  const source=new TextEncoder().encode(json);
  if(source.length>MAX_BYTES)throw new Error('This character is too large for a share link. Use JSON instead.');
  const compressed=typeof CompressionStream==='function';
  const bytes=compressed?await readBytes(new Blob([source]).stream().pipeThrough(new CompressionStream('deflate')),MAX_BYTES):source;
  const chunks=[];
  for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
  const token=(compressed?'z1.':'j1.')+btoa(chunks.join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  if(token.length>MAX_LINK_LENGTH)throw new Error('This character is too large for a share link. Use JSON instead.');
  return token;
}

async function decode(token){
  if(token.length>MAX_LINK_LENGTH||!/^(?:z1|j1)\.[A-Za-z0-9_-]+$/.test(token))throw new Error('Invalid character link.');
  const bytes=Uint8Array.from(atob(token.slice(3).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const json=token.startsWith('z1.')?await readBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')),MAX_BYTES):bytes;
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(json));
}

async function pack(character){
  const source=new TextEncoder().encode(JSON.stringify(character));
  if(source.length>MAX_BYTES)throw new Error('This character is too large to publish. Use JSON to keep a copy.');
  const compressed=typeof CompressionStream==='function';
  const bytes=compressed?await readBytes(new Blob([source]).stream().pipeThrough(new CompressionStream('deflate')),MAX_PACKED_BYTES-1):source;
  if(bytes.length>=MAX_PACKED_BYTES)throw new Error('This character is too large to publish. Use JSON to keep a copy.');
  const packed=new Uint8Array(bytes.length+1);
  packed[0]=compressed?1:0;
  packed.set(bytes,1);
  return packed;
}

async function unpack(packed){
  if(packed.length<2||packed.length>MAX_PACKED_BYTES||![0,1].includes(packed[0]))throw new Error('Unsupported shared character data.');
  const payload=packed.subarray(1);
  const bytes=packed[0]===1?await readBytes(new Blob([payload]).stream().pipeThrough(new DecompressionStream('deflate')),MAX_BYTES):payload;
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

function randomToken(length){
  const bytes=crypto.getRandomValues(new Uint8Array(length));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

function newShare(){return {id:randomToken(16),key:randomToken(32),published:false}}

function parseHostedLink(hash){
  const match=/^#share=([A-Za-z0-9_-]{22})(?:\.([A-Za-z0-9_-]{43}))?$/.exec(hash);
  if(!match)throw new Error('This character link is incomplete.');
  return {id:match[1],key:match[2]||null,published:true};
}

async function requestShare(share,method,body){
  const headers=share.key?{Authorization:`Bearer ${share.key}`} : {};
  if(body)headers['Content-Type']='application/octet-stream';
  if(method==='PUT'&&share.revision!=null)headers['X-IH-Revision']=share.revision;
  const response=await fetch(`${SHARE_API}/characters/${share.id}`,{method,headers,body,credentials:'omit',redirect:'error'});
  if(response.ok)return response;
  if(response.status===400)throw new Error('Could not publish this character. Check its registry details and sheet size.');
  if(response.status===403)throw new Error('This edit key is invalid. Open the view link or ask for the private edit link.');
  if(response.status===404)throw new Error('This shared character could not be found.');
  if(response.status===409)throw Object.assign(new Error(await response.text()),{status:409});
  if(response.status===422)throw new Error(await response.text());
  if(response.status===410)throw new Error('This published sheet was deleted. Its old links have expired.');
  if(response.status===429)throw new Error('Too many requests. Try again in a minute.');
  throw new Error('Character sharing is temporarily unavailable. Try again later.');
}

async function fetchShareInfo(share){
  const response=await requestShare(share,'GET');
  return {character:await unpack(new Uint8Array(await response.arrayBuffer())),listed:response.headers.get('X-IH-Registry')==='listed',revision:response.headers.get('X-IH-Revision')};
}

async function publishShare(share,character,profile){
  const snapshot=await pack(character);
  let body=snapshot;
  if(profile!==undefined){
    const details=new TextEncoder().encode(JSON.stringify(profile));
    if(details.length>64*1024)throw new Error('This registry profile is too large.');
    body=new Uint8Array(5+details.length+snapshot.length);
    body[0]=2;
    new DataView(body.buffer).setUint32(1,details.length);
    body.set(details,5);
    body.set(snapshot,5+details.length);
  }
  const response=await requestShare(share,'PUT',body);
  return {listed:response.headers.get('X-IH-Registry')==='listed',revision:response.headers.get('X-IH-Revision')};
}

async function fetchHistory(id,before,section='history'){
  const query=before?'?before='+encodeURIComponent(before):'';
  const response=await fetch(`${SHARE_API}/characters/${id}/${section}${query}`,{credentials:'omit',redirect:'error'});
  if(!response.ok)throw new Error(section==='history'?'Could not load the change log. Try again later.':'Could not load RP History. Try again later.');
  return response.json();
}

async function gradeRequest(share,url,confirmation){
  const action=confirmation?'claim':'preview';
  const response=await fetch(`${SHARE_API}/characters/${share.id}/grades/${action}`,{
    method:'POST',credentials:'omit',redirect:'error',
    headers:{Authorization:`Bearer ${share.key}`,'Content-Type':'application/json'},
    body:JSON.stringify({url,confirmation,revision:share.revision})
  });
  if(!response.ok)throw new Error(await response.text());
  return response.json();
}

async function deleteShare(share){
  await requestShare(share,'DELETE');
}


function measurementInput(value){
  return String(value??'').trim().toLowerCase().replace(/[′’]/g,"'").replace(/[″”]/g,'"').replace(/(\d),(\d)/g,'$1.$2');
}

function heightMeasurement(value){
  const input=measurementInput(value);
  const metric=/^(\d+(?:\.\d+)?)\s*(cm|m|mm)$/.exec(input);
  const imperial=/^(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in\.?|inches?)?)?$/.exec(input);
  const inches=/^(\d+(?:\.\d+)?)\s*(?:"|in\.?|inches?)$/.exec(input);
  let cm;
  if(metric)cm=Number(metric[1])*({cm:1,m:100,mm:0.1}[metric[2]]);
  else if(imperial)cm=(Number(imperial[1])*12+Number(imperial[2]||0))*2.54;
  else if(inches)cm=Number(inches[1])*2.54;
  return cm>0&&Number.isFinite(cm)?{cm,metric:!!metric}:null;
}

function heightInCm(value){
  const measurement=heightMeasurement(value);
  return measurement?Math.round(measurement.cm*1000)/1000:null;
}

function roundMeasurement(value){return Math.round(value*10)/10}

function displayHeight(value){
  const original=String(value??'').trim();
  const height=heightMeasurement(original);
  if(!height)return original;
  if(!height.metric)return `${original} (≈ ${roundMeasurement(height.cm)} cm)`;
  const tenths=Math.round(height.cm/2.54*10);
  const feet=Math.floor(tenths/120);
  const inches=(tenths%120)/10;
  return `${original} (≈ ${feet?`${feet}′ `:''}${inches}″)`;
}

function displayWeight(value){
  const original=String(value??'').trim();
  const match=/^(\d+(?:\.\d+)?)\s*(kg|kilograms?|kilos?|g|grams?|lb\.?|lbs\.?|pounds?|oz\.?|ounces?|st\.?|stones?)$/.exec(measurementInput(original));
  if(!match)return original;
  const amount=Number(match[1]);
  if(!Number.isFinite(amount)||amount<=0)return original;
  const unit=match[2];
  const kgPerLb=0.45359237;
  if(/^(?:kg|kilo|g)/.test(unit)){
    const kg=unit.startsWith('g')?amount/1000:amount;
    return `${original} (≈ ${roundMeasurement(kg/kgPerLb)} lb)`;
  }
  const pounds=unit.startsWith('st')?amount*14:/^(?:oz|ounce)/.test(unit)?amount/16:amount;
  return `${original} (≈ ${roundMeasurement(pounds*kgPerLb)} kg)`;
}

async function fetchRegistry(params,signal){
  const response=await fetch(`${SHARE_API}/registry?${params}`,{signal,credentials:'omit',redirect:'error'});
  if(!response.ok)throw new Error('Could not load the Character Registry.');
  return response.json();
}

function itemLine({name,quantity}){
  return quantity==null?name:`${quantity} × ${name}`;
}

function itemListText(character){
  if(typeof character.itemsText==='string')return character.itemsText.replace(/\r\n?/g,'\n');
  return (Array.isArray(character.rewardItems)?character.rewardItems:[])
    .filter(item=>typeof item?.name==='string'&&item.name.trim())
    .map(itemLine).join('\n');
}

root.IH_CHARACTER_DATA={encode,decode,parse,readLibrary,writeLibrary,loadLibrary,exportLibrary,readTransfer,mergeLibraries,LIBRARY_KEY,MAX_LIBRARY_FILE_BYTES,pack,unpack,newShare,parseHostedLink,fetchShareInfo,publishShare,deleteShare,heightInCm,displayHeight,displayWeight,fetchRegistry,fetchHistory,gradeRequest,itemLine,itemListText};
})(typeof window==='undefined'?globalThis:window);
