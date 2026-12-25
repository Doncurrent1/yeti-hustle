// Execute the actual inline destination function against a controlled collision-safe router.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const from=src.indexOf('function outdoorEntranceNear('),near=src.slice(from,src.indexOf('function positionLabels',from));
const go=src.slice(src.indexOf('function goToLocation('),src.indexOf('/* ---------------- Economy helpers'));
let calls=[],home={id:'home',name:'Home',door:[4,6]},bank={id:'bank',name:'Bank',door:[10,10]};
const s={playing:true,S:{over:false},modalOpen:()=>false,doorTransitionActive:false,gymActivity:null,sleepActivity:null,LOCATIONS:[home,bank],playerSeat:null,window:{},activeRoom:null,yeti:{position:{x:3,z:6}},outdoorRouter:{},ensureAudio(){},sfx(){},cancelRoute(){calls.push('cancel')},clearManual(){calls.push('clear')},toast(){},openPanel(id){calls.push(id)},locationPath(loc){return [[0,0],loc.door]},outdoorWalk(path,finish){calls.push(JSON.parse(JSON.stringify(path)));s.yeti.position.x=path.at(-1)[0];s.yeti.position.z=path.at(-1)[1];finish();}};
vm.createContext(s);vm.runInContext(near+go,s);
assert.equal(s.outdoorEntranceNear(home),true);s.goToLocation('home');assert.deepEqual(calls,[[home.door],'home']);
calls=[];s.goToLocation('home');assert.deepEqual(calls,['cancel','clear','home']);
calls=[];s.yeti.position={x:3,z:6};s.goToLocation('home',()=>calls.push('delivery'));assert.deepEqual(calls,[[home.door],'delivery']);
calls=[];s.yeti.position={x:0,z:0};s.goToLocation('bank');assert.deepEqual(calls,[[bank.door],'bank']);
console.log('Direct door approach, zero-distance entry, delivery and distant route PASS');
