// Host world objectives, personal falls and attributes. Preserve pre-score chronicles.
export const maximum={Beacon:20,Vanguards:20,Quests:20,Pace:20,Survival:10,Restraint:10};
export const par=r=>2*r.stages+10;
export function points(r){
 const lost=Math.max(0,Math.ceil((r.duration-60*par(r))/120));
 return {Beacon:r.fate==='defeat'?0:20,Vanguards:r.fronts*5,Quests:r.quests*4,
  Pace:Math.max(0,20-lost),Survival:Math.max(0,10-r.falls*2),Restraint:10-r.maxed*2}
}
export const score=r=>Object.values(points(r)).reduce((a,b)=>a+b,0);
export function rating(r){
 if(!r.stages)return 'Legacy chronicle';
 const n=score(r),grade=r.fate==='defeat'?'F':n===100?'S':n>=90?'A':n>=80?'B':n>=70?'C':n>=60?'D':'E';
 return grade+' · '+n+'/100'
}
