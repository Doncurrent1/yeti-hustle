const assert=require('node:assert/strict'),N=require('../js/yeti-navigation-ui.js');
assert.deepEqual(N.touchPreferences(null),{side:'left',size:'normal',style:'stick',assist:true});
assert.deepEqual(N.touchPreferences({side:'right',size:'large',style:'dpad',assist:false}),{side:'right',size:'large',style:'dpad',assist:false});
assert.deepEqual(N.touchPreferences({side:'middle',size:'tiny',style:'unknown',assist:0}),{side:'left',size:'normal',style:'stick',assist:true});
assert.equal(N.stickVector(0,0,3,0,30,true).x,0,'dead zone preserved');
const drift=N.stickVector(0,0,20,3,30),assisted=N.stickVector(0,0,20,3,30,true);assert(drift.z>0&&assisted.z===0&&Math.abs(Math.hypot(drift.x,drift.z)-Math.hypot(assisted.x,assisted.z))<1e-12);
const diagonal=N.stickVector(0,0,30,30,30,true);assert(diagonal.x>0&&diagonal.z>0&&Math.abs(Math.hypot(diagonal.x,diagonal.z)-1)<1e-12);
assert.deepEqual(N.dpadVector(0,0,0,0,40),{x:0,z:0});assert.deepEqual(N.dpadVector(0,0,25,5,40),{x:1,z:0});assert.deepEqual(N.dpadVector(0,0,-25,5,40),{x:-1,z:0});assert.deepEqual(N.dpadVector(0,0,5,-25,40),{x:0,z:-1});assert.deepEqual(N.dpadVector(0,0,5,25,40),{x:0,z:1});
console.log('Touch preferences, unchanged dead zone, cardinal assistance magnitude, diagonals and four-direction pad PASS');
