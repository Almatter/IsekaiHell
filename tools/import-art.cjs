// Supply a directory of original images extracted from the DOCX word/media folder.
// Match by content, since Google may renumber images on each export.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp')
const catalog=require('./world-art.json')
async function build(){
 const dir=process.argv[2],sources=new Map(),used=new Set()
 for(const name of fs.readdirSync(dir)){
  const file=path.join(dir,name)
  if(fs.statSync(file).isFile())sources.set(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),file)
 }
 for(const items of Object.values(catalog))items.sort((a,b)=>Number(!!a.person)-Number(!!b.person))
 const out='World/art'
 fs.mkdirSync(out,{recursive:true})
 for(const [place,items] of Object.entries(catalog))for(const item of items){
  const hash=item.hash,file=sources.get(hash)
  if(!file)throw Error('Review changed or missing image for '+place+' '+item.caption)
  item.id=hash.slice(0,16);delete item.hash
  if(used.has(hash))continue
  used.add(hash)
  const img=sharp(file).rotate()
  for(const [size,suffix,quality] of [[1800,'',89],[420,'-sm',82]]){
   await img.clone().resize(size,size,{fit:'inside',withoutEnlargement:true}).webp({quality}).toFile(out+'/'+item.id+suffix+'.webp')
  }
 }
 fs.writeFileSync('World/art.js','const artwork='+JSON.stringify(catalog)+'\n')
 console.log(used.size+' source images packaged. Unassigned files for review:',[...sources].filter(([h])=>!used.has(h)).map(([,p])=>path.basename(p)))
}
build().catch(e=>{console.error(e);process.exitCode=1})
