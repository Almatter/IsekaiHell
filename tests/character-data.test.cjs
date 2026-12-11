const test=require('node:test');
const assert=require('node:assert/strict');
require('../js/character-data.js');
const data=globalThis.IH_CHARACTER_DATA;

test('sheets display both measurement systems and preserve unrecognized write-ins',()=>{
  assert.equal(data.displayHeight('6′ 2″'),'6′ 2″ (≈ 188 cm)');
  assert.equal(data.displayHeight('1,88 m'),'1,88 m (≈ 6′ 2″)');
  assert.equal(data.heightInCm('6 ft 2 in'),187.96);
  assert.equal(data.displayWeight('75 kg'),'75 kg (≈ 165.3 lb)');
  assert.equal(data.displayWeight('165 lbs'),'165 lbs (≈ 74.8 kg)');
  assert.equal(data.displayWeight('Varies by form'),'Varies by form');
});
test('share snapshots round-trip names, notes, and nested character data',async()=>{
  const character={identity:{name:'Dánae 🐉',backstory:'A "quoted" story\nwith a second line.'},stats:{Speed:'E'},skillGrants:{form:{name:'Mist'}},skills:[{id:'s1',name:'Transformation',grade:'F'}]};
  const token=await data.encode(character);
  assert.match(token,/^z1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await data.decode(token),character);
  await assert.rejects(data.decode(token.slice(0,-9)));
  await assert.rejects(data.decode('j1.'+'a'.repeat(64001)));
});
test('imports reject unexpected prototype keys',()=>{
  assert.throws(()=>data.parse('{"identity":{"__proto__":{"x":1}}}'));
});
test('the old character migrates once and subsequent saves keep separate entries',()=>{
  const old={identity:{name:'First'},stats:{}};
  const items=new Map([['ih-character-builder-save',JSON.stringify(old)]]);
  const storage={getItem:key=>items.get(key)??null,setItem:(key,value)=>items.set(key,value)};
  const library=data.loadLibrary(storage,()=> 'one',item=>item);
  assert.equal(library.active,'one');
  assert.deepEqual(library.entries,[{id:'one',character:old}]);
  library.entries.push({id:'two',character:{identity:{name:'Second'},stats:{}}});
  data.writeLibrary(storage,{...library,active:'two'});
  const restored=data.loadLibrary(storage,()=>assert.fail('must not migrate again'),item=>item);
  assert.equal(restored.active,'two');
  assert.deepEqual(restored.entries,library.entries);
  assert.equal(items.get('ih-character-builder-save'),JSON.stringify(old));
});
