// Regular UV mesh in local bone space. Bind each vertex to two adjacent
// segments of a three-joint chain. Row zero stays on the rigid parent.
export function skin(image,x,y,w,h,cols,rows,axis='down'){
 const points=[],faces=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,v=j/rows;
  const distance=axis==='left'?Math.max(0,1-2*u):v;
  const weight=distance*2,first=Math.min(1,Math.floor(weight));
  const k=points.length;
  points.push({x:x+w*u,y:y+h*v,u,v,first,weight:weight-first});
  if(i&&j)faces.push([k-cols-2,k-cols-1,k-1],[k,k-1,k-cols-1])
 }
 return {image,x,y,w,h,axis,points,faces,cols,rows}
}

function rotateBone(parent,x,y,angle){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const a=parent.a*cos-parent.b*sin,b=parent.a*sin+parent.b*cos;
 return {a,b,x:parent.x+(parent.a-a)*x-(parent.b-b)*y,
  y:parent.y+(parent.b-b)*x+(parent.a-a)*y}
}
export function deform(c,mesh,mid,tip,from=0,to=mesh.cols){
 const {image,x,y,w,h,points,faces,cols,rows,axis}=mesh;
 const bones=[{a:1,b:0,x:0,y:0}];
 for(const angle of [mid,tip]){
  const q=(bones.length-1)*.5;
  bones.push(rotateBone(bones.at(-1),axis==='left'?x+w*(1-q)/2:0,axis==='left'?0:y+h*q,angle))
 }
 for(const p of points){
  const l=bones[p.first],r=bones[p.first+1],s=p.weight;
  const a=l.a+(r.a-l.a)*s,b=l.b+(r.b-l.b)*s;
  p.X=a*p.x-b*p.y+l.x+(r.x-l.x)*s;
  p.Y=b*p.x+a*p.y+l.y+(r.y-l.y)*s;
 }
 for(const [i,j,k] of faces){
  const o=points[i],u=points[j],v=points[k];
  const col=Math.min(i%(cols+1),j%(cols+1));
  if(col<from||col>=to)continue;
  // Right triangles, with UV axes aligned to the two legs.
  const a=(u.X-o.X)/(u.x-o.x),b=(u.Y-o.Y)/(u.x-o.x);
  const d=(v.X-o.X)/(v.y-o.y),e=(v.Y-o.Y)/(v.y-o.y);
  const centerX=(o.X+u.X+v.X)/3,centerY=(o.Y+u.Y+v.Y)/3;
  c.save();c.beginPath();
  // A subpixel bleed seals antialiased triangle edges.
  for(const p of [o,u,v]){
   const dx=p.X-centerX,dy=p.Y-centerY,f=1+1.1/Math.max(1,Math.hypot(dx,dy));
   c.lineTo(centerX+dx*f,centerY+dy*f)
  }
  c.closePath();c.clip();
  c.transform(a,b,d,e,o.X,o.Y);
  const sx=Math.min(o.u,u.u)*image.width,sy=Math.min(o.v,v.v)*image.height;
  const sw=image.width/cols,sh=image.height/rows;
  const pad=1.4;
  c.drawImage(image,sx-pad*image.width/w,sy-pad*image.height/h,sw+2*pad*image.width/w,sh+2*pad*image.height/h,Math.min(0,u.x-o.x)-pad,Math.min(0,v.y-o.y)-pad,w/cols+2*pad,h/rows+2*pad);
  c.restore()
 }
}
