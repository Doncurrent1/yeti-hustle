const assert=require('node:assert/strict'), C=require('../js/yeti-camera.js');
for(const portrait of [true,false])for(const mode of [.72,1,1.26])for(const room of [null,'home','market','bank','hangout']){
 const opts={portrait,mode,room};const idle=C.contextualZoomTarget(opts),travel=C.contextualZoomTarget({...opts,moving:true}),rest=C.contextualZoomTarget({...opts,moving:false});
 assert(idle>0&&idle===rest);assert(mode>1.1?travel===idle:travel<idle&&travel>=idle*.83);
 assert.equal(C.contextualZoomTarget({...opts,reducedMotion:true,moving:true}),idle);
 assert.equal(C.contextualZoomTarget({...opts,reducedMotion:true,approach:{zoom:1.12},interacting:true}),idle);
 let z=idle;for(let i=0;i<60;i++){let next=C.damp(z,travel,1/60,3.5);assert(next<=z&&next>=travel-1e-9);z=next;}
 for(let i=0;i<60;i++){let next=C.damp(z,idle,1/60,3.5);assert(next>=z&&next<=idle+1e-9);z=next;}
}
assert(C.contextualZoomTarget({portrait:true,room:'home',mode:1})>C.contextualZoomTarget({portrait:true,room:'hangout',mode:1}));
assert(C.contextualZoomTarget({portrait:true,mode:1,approach:{zoom:1.12}})>C.contextualZoomTarget({portrait:true,mode:1}));
console.log('Contextual camera: movement pullback, stationary recovery, room context, fixed overview, reduced motion and no overshoot PASS');

for (const room of [null,'home','market','bank','hangout']) {const opt={portrait:true,mode:1,room,stableTravel:true};assert.equal(C.contextualZoomTarget(opt),C.contextualZoomTarget({...opt,moving:true,approach:{zoom:1.12},interacting:true}));}
console.log('Alpha stable travel: projection unchanged across waypoint/approach and movement transitions PASS');
