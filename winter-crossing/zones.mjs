import {restArea} from './encounters.mjs?v=12';

export const zones = {
  floes:{name:'Drift Ice'},
  dial:{
    structures:[[0,230,827],[1,2360,870],[2,587,446],[4,2020,450]],
    name:'Drowned Astrolabe',width:2560,height:1707,art:'astrolabe',fire:{x:250,y:820,radius:112},
    arrival:{x:271,y:840},gate:{x:98,y:940},destination:'beacon',marker:[68,23],
    walls:[[448,192,270,160],[1900,104,185,270],[1900,1110,150,190],[326,1120,214,128]],caches:[]
  },
  watchfire:{
    name:'Last Watchfire',width:1536,height:1024,art:'terrain-overview',tiles:'terrain',fire:restArea,
    arrival:{x:1290,y:420},gate:{x:1465,y:523},destination:'floes',marker:[12,18],
    walls:[[144,184,210,135],[957,216,139,100],[1098,126,322,179],[1402,240,95,133],[22,772,211,237],[1340,724,185,285]],
    caches:[]
  },
  beacon:{
    structures:[[0,766,1320],[1,466,232],[1,1546,495],[7,2215,341]],
    name:'Broken Beacon',width:2304,height:1536,art:'beacon-overview',tiles:'beacon',fire:{x:244,y:876,radius:108},
    arrival:{x:255,y:922},gate:{x:94,y:867},destination:'watchfire',marker:[80,12],
    walls:[[974,730,125,55],[1495,366,200,76],[1780,1175,72,170]],
    hazard:{x:1510,y:870,radius:143},
    caches:[{id:'beacon-tent',x:805,y:1267,item:'crossbow'},{id:'beacon-tail',x:1986,y:1230,item:'lance'}]
  }
};
