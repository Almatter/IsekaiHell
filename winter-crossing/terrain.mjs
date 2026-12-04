const worldWidth = 1536, worldHeight = 1024, size = 256;
export const world = {width:worldWidth,height:worldHeight};
export const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

export function loadImage(path) {
  const image = new Image();
  image.src = new URL(path, import.meta.url);
  return image.decode().then(() => image);
}

export function terrainRenderer(overview) {
  const entries = new Map();
  const limit = 24;
  function request(x,y) {
    const key = x + '-' + y;
    if (entries.has(key)) {
      const entry = entries.get(key);
      entries.delete(key);
      entries.set(key,entry);
      return entry;
    }
    // Leave busy entries in the map until they resolve. This bounds in-flight
    // work if the viewport changes before image decoding finishes.
    if (entries.size >= limit) {
      const expired = [...entries].find(([, entry]) => !entry.pending);
      if (!expired) return null;
      entries.delete(expired[0]);
    }
    const entry = {image:null,pending:true};
    entries.set(key,entry);
    loadImage('./assets/terrain/' + key + '.webp').then(image => {
      entry.image = image;
    }).catch(error => console.error('Terrain detail',key,error)).finally(() => {
      entry.pending = false;
    });
    return entry;
  }
  return (ctx,camera,low) => {
    ctx.drawImage(overview,0,0,worldWidth,worldHeight);
    if (low) return;
    const left = clamp(Math.floor(camera.x/size),0,5);
    const right = clamp(Math.floor((camera.x+camera.w)/size),0,5);
    const top = clamp(Math.floor(camera.y/size),0,3);
    const bottom = clamp(Math.floor((camera.y+camera.h)/size),0,3);
    for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
      const entry = request(x,y);
      if (entry?.image) {
        // Tiles include an edge pixel on each side for filtered sampling.
        ctx.drawImage(entry.image,2,2,512,512,x*size,y*size,size,size);
      }
    }
  };
}
