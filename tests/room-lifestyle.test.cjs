const assert=require('node:assert/strict');require('../assets/three.min.js');const T=global.THREE,Hub=require('../js/yeti-room-lifestyle.js'),NPC=require('../js/yeti-npcs.js');
for(const floor of [1,2]){
 const r=new T.Group();r.userData={id:'hangout',floor,sx:floor===1?1.05:1.25,sz:floor===1?.95:1,obstacles:[],seats:[]};const meta=Hub.build({THREE:T,room:r,floor});assert(meta.geometryDraws<70&&meta.interactive>0);const tags=new Set();r.traverse(o=>{if(o.userData.directSection)tags.add(o.userData.directSection)});
 const points=floor===1?[[-2,0],[2.5,0],[2.5,.3],[-.9,2.5],[3.5,-1]]:[[-2,-.75],[-2,-1.5],[-2.5,2.5],[0,1.65],[2.25,1.25],[3.7,3]];
 for(const goal of [...points,[.5,3]]){const path=NPC.roomPath(r,{x:.5,z:2.6},{x:goal[0],z:goal[1]},[]);assert(path.length>0,`floor ${floor} missing route to ${goal}`);assert(NPC.roomPath(r,path.at(-1),{x:.5,z:3},[]).length,`no return ${goal}`);}
 for(const target of floor===1?[[2.1,-.72],[-1.4,1.6]]:[[-.61,.4],[.91,.4],[3.45,2.07]])assert(r.userData.seats.some(s=>s.local[0]===target[0]&&s.local[1]===target[1]));
 if(floor===1)assert(tags.has('shop'));else{assert(tags.has('gym')&&tags.has('football')&&tags.has('games'));assert(meta.treadmill.deck>=.525&&meta.treadmill.deck<=.54);assert.equal(r.userData.matchActors.length,10);assert(r.userData.matchBall?.isMesh);}
 console.log(`Lifestyle floor ${floor}: ${meta.geometryDraws} geometry draws + labels, ${r.userData.seats.length} real seats, ${r.userData.obstacles.length} solids, valid forward and exit routes`);
}
