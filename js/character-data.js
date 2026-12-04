(function(root){
'use strict';

const LIBRARY_KEY='ih-character-library-v1';
const LEGACY_KEY='ih-character-builder-save';
const MAX_BYTES=2*1024*1024;
const MAX_LINK_LENGTH=64000;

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

root.IH_CHARACTER_DATA={encode,decode,parse,readLibrary,writeLibrary,loadLibrary,LIBRARY_KEY,MAX_BYTES};
})(typeof window==='undefined'?globalThis:window);
