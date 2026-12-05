const worldWidth = 1536, worldHeight = 1024, size = 256;
export const world = {width:worldWidth,height:worldHeight};
export const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

export function loadImage(path) {
  const image = new Image();
  image.src = new URL(path, import.meta.url);
  return image.decode().then(() => image);
}

export function terrainRenderer(overview,{width=worldWidth,height=worldHeight,tiles='terrain'}={}) {
  const columns=Math.ceil(width/size), rows=Math.ceil(height/size);
  const entries = new Map();
  const spareTiles = 4;
  const decodeLimit = 3;
  const prefetchMargin = 56;
  let decoding = 0;

  function request(x,y) {
    const key = x + '-' + y;
    const cached = entries.get(key);
    if (cached && (!cached.retryAt || performance.now()<cached.retryAt)) {
      entries.delete(key);
      entries.set(key,cached);
      return cached.image;
    }
    if (decoding>=decodeLimit) return null;
    const entry = {image:null};
    entries.set(key,entry);
    decoding++;
    loadImage('./assets/' + tiles + '/' + key + '.webp').then(image => {
      entry.image = image;
    }).catch(error => {
      entry.retryAt = performance.now()+5000;
      console.error('Terrain detail',key,error);
    }).finally(() => { decoding--; });
    return null;
  }

  function draw(ctx,camera,low) {
    if (low) {
      entries.clear();
      ctx.drawImage(overview,0,0,width,height);
      return;
    }
    const left = clamp(Math.floor(camera.x/size),0,columns-1);
    const right = clamp(Math.floor((camera.x+camera.w)/size),0,columns-1);
    const top = clamp(Math.floor(camera.y/size),0,rows-1);
    const bottom = clamp(Math.floor((camera.y+camera.h)/size),0,rows-1);
    // Warm nearby tiles only once visible tiles have loaded.
    let covered = true;
    for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
      if(!request(x,y)) covered=false;
    }
    if(!covered)ctx.drawImage(overview,0,0,width,height);
    for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
      const image=entries.get(x+'-'+y)?.image;
      // Tiles include an edge pixel on each side for filtered sampling.
      if(image)ctx.drawImage(image,2,2,512,512,x*size,y*size,size,size);
    }
    if(covered){
      const nearLeft=clamp(Math.floor((camera.x-prefetchMargin)/size),0,columns-1);
      const nearRight=clamp(Math.floor((camera.x+camera.w+prefetchMargin)/size),0,columns-1);
      const nearTop=clamp(Math.floor((camera.y-prefetchMargin)/size),0,rows-1);
      const nearBottom=clamp(Math.floor((camera.y+camera.h+prefetchMargin)/size),0,rows-1);
      let spare=spareTiles;
      for(let y=nearTop;y<=nearBottom&&spare;y++) for(let x=nearLeft;x<=nearRight&&spare;x++){
        if(x>=left&&x<=right&&y>=top&&y<=bottom)continue;
        request(x,y);
        spare--;
      }
    }
    // Prefer visible tiles over recently touched ones, regardless of request order.
    const limit=(right-left+1)*(bottom-top+1)+spareTiles;
    if(entries.size>limit){
      for(const key of entries.keys()){
        const [x,y]=key.split('-').map(Number);
        if(x<left||x>right||y<top||y>bottom)entries.delete(key);
        if(entries.size<=limit)break;
      }
    }
  }
  draw.release=()=>entries.clear();
  return draw;
}
