export function points(r){
 return {Victory:1000,Renown:Math.min(150,r.carried)*4,Distinctions:r.feats.length*75,Survival:Math.max(0,300-50*r.falls),Pace:Math.max(0,300-Math.floor(r.duration/12))}
}
export const score=r=>Object.values(points(r)).reduce((a,b)=>a+b,0);
