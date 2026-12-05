const width=384,height=256;

export function createIceDrift(){
  let pattern;
  return function paint(ctx,camera,time,low){
    if(!pattern){
      const tile=document.createElement('canvas');
      tile.width=width;tile.height=height;
      const art=tile.getContext('2d');
      let seed=728;
      function random(){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return seed/4294967296;
      }
      art.fillStyle='#e7f6ff';
      for(let i=0;i<24;i++){
        const x=7+random()*(width-14),y=6+random()*(height-12);
        const size=.40+random()*.74;
        art.globalAlpha=.21+random()*.36;
        art.beginPath();
        art.ellipse(x,y,size*(i%5===0?3.1:1.45),size*.72,-.16,0,2*Math.PI);
        art.fill();
      }
      pattern=ctx.createPattern(tile,'repeat');
      if(!pattern)return;
    }
    const gust=Math.sin(time*.83);
    const x=(camera.x*.34+time*71+gust*12)%width;
    const y=(camera.y*.34+time*12+gust*4)%height;
    ctx.save();
    ctx.fillStyle=pattern;
    ctx.globalAlpha*=(low?.46:.70)+gust*.085;
    ctx.translate(x,y);
    ctx.fillRect(camera.x-x,camera.y-y,camera.w,camera.h);
    ctx.restore();
  };
}
