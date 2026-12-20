export const arms=[
 ['Rotian service blade','sword',0,22,11,1,217,'Balanced six-cut chain with a rising finisher.'],
 ['Steibach greatsword','heavy',0,54,24,1.55,260,'Long, deliberate swings. Charged blows stagger armored foes.'],
 ['Rimecut dirk','dirk',0,15,7,.70,145,'Short, fast cuts. Slip behind an armored guard.'],
 ['Valcori staff','staff',1,23,16,1.22,710,'Send a spark through the ranks. Charge to pierce.'],
 ['Draegath crossbow','crossbow',1,14,12,1.13,860,'Five quick bolts, then a short reload. Charge to pierce the front line.']
];
const standard=[0,1,6,7,3,2];
export const combo=[standard,[0,7,2],[0,1,6,7,8,3,2],[0,1,7,2],[0,1,6,7,2]];
export function timing(cut,id){
 const tempo=arms[id][5],wind=[.085,.115,.165,.21,.105,0,.075,.13,.064][cut]*tempo;
 return {wind,end:wind+[.143,.157,.24,.32,.185,0,.12,.155,.105][cut]*tempo+(id===4&&cut===2?.16:0)}
}
export const chargedCombo=[[7,1,2],[7,2],[6,1,8,2],[7,2],[1,6,2]];
export const defaults=[0,1,2,3,4,1];
export const power=(i,stats)=>arms[i][3]+(i===4?3:4)*stats[arms[i][2]];

// Slam radius and damage multiplier follow weapon tempo, fastest to slowest.
export const plunge=[[214,1.55],[310,2],[130,1.15],[255,1.73],[181,1.36]];
