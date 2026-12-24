const assert=require('node:assert/strict');
const R=require('../js/yeti-radio.js');
class FakeMedia{
  constructor(){this.events=new Map();this.src='';this.volume=1;this.muted=false;this.currentTime=0;this.paused=true;this.plays=0;this.loads=0;this.reject=false;this.pending=null;this.operations=[];}
  addEventListener(k,fn){if(!this.events.has(k))this.events.set(k,new Set());this.events.get(k).add(fn);}
  removeEventListener(k,fn){this.events.get(k)?.delete(fn);}
  emit(k){for(const fn of [...this.events.get(k)||[]])fn();}
  play(){this.plays++;this.paused=false;return this.pending||(this.reject?Promise.reject(new Error('no play')):Promise.resolve());}
  pause(){this.paused=true;this.operations.push('pause');this.emit('pause');}
  removeAttribute(k){assert.equal(k,'src');this.src='';this.operations.push('detach-src');}
  load(){this.loads++;this.operations.push('load');}
}
const file=(name,type='audio/mpeg',size=1)=>({name,type,size});
async function run(){
 let made=[],revoked=[],madeURLs=[],holds=0,releases=0,detaches=0,operations=[];
 const engine=R.createEngine({
  createMedia:()=>{const a=new FakeMedia();made.push(a);return a;},
  createURL:f=>{const u='blob:fake/'+madeURLs.length;madeURLs.push([f.name,u]);return u;},
  revokeURL:u=>{assert.equal(made.at(-1).src,'');assert(made.at(-1).paused);revoked.push(u);operations.push('revoke');},
  acquireMusicHold:()=>{holds++;return ()=>{releases++;operations.push('release');};},
  connectMedia:a=>()=>{assert.equal(a.src,'');detaches++;operations.push('disconnect');}
 });
 assert.equal(engine.getState().status,'unavailable');
 for(const s of R.STATIONS.slice(0,3)){assert(engine.selectStation(s.id));assert.equal(engine.getState().count,0);assert.equal(await engine.play(true),false);}
 assert.equal(made.length,0);assert.equal(holds,0);
 assert.equal(engine.selectStation('spotify'),false);
 assert.equal(R.approvedTracks({tracks:[{station:'alpine',approved:true,title:'Never',src:'assets/radio/local.mp3',rights:'Approved'}]}).get('alpine').length,0);
 const testTracks=[
  {station:'alpine',approved:true,title:'Approved local manifest fixture',src:'assets/radio/local.mp3',rights:'User-approved test fixture'},
  {station:'alpine',approved:true,src:'https://example.com/music.mp3',rights:'test'},
  {station:'alpine',approved:true,src:'assets/radio/../test.mp3',rights:'test'},
  {station:'radio',approved:true,src:'assets/radio/local.mp3',rights:'test'},
  {station:'local',approved:true,src:'assets/radio/local.mp3',rights:'test'},
  {station:'alpine',approved:false,src:'assets/radio/local.mp3',rights:'test'},
  {station:'alpine',approved:true,src:'assets/radio/local.mp3',rights:''},
  {station:'alpine',approved:true,src:'assets/radio/local.mp3?remote=1',rights:'test'}
 ];
 assert.equal(R.approvedTracks({approved:true,tracks:testTracks}).get('alpine').length,1);
 assert.deepEqual(engine.setLocalFiles([file('owned.mp3'),file('other.wav','audio/wav'),file('not.mp4','video/mp4'),file('too big.mp3','audio/mpeg',101*1024*1024)]),{accepted:2,rejected:2});
 assert.equal(engine.getState().track,'owned.mp3');
 assert.equal(madeURLs.length,0);assert.equal(made.length,0);assert.equal(await engine.play(),false);
 assert.equal(await engine.play(true),true);assert.equal(made.length,1);assert.equal(made[0].plays,1);assert.equal(holds,1);assert.equal(releases,0);
 assert.equal(await engine.play(true),false);assert.equal(made[0].plays,1);
 engine.setVolume(40);engine.setGlobalAudio({muted:true,music:50});assert.equal(made[0].volume,.4,'connected Music bus applies global gain once');assert(made[0].muted);
 engine.setMuted(true);engine.setGlobalAudio({muted:false});assert(made[0].muted);engine.setMuted(false);assert(!made[0].muted);
 assert.equal(engine.pause(),true);assert(made[0].paused);assert.equal(releases,1);assert.equal(engine.getState().status,'paused');
 assert.equal(await engine.play(true),true);assert.equal(made[0].plays,2);assert.equal(holds,2);
 assert.equal(engine.skip(1,false),false);
 assert.equal(await engine.skip(1,true),true);assert.equal(engine.getState().track,'other.wav');assert.equal(revoked.length,1);assert.equal(detaches,1);assert.equal(releases,2);assert(operations.indexOf('disconnect')<operations.indexOf('revoke'));
 made[0].emit('ended');assert.equal(engine.getState().status,'playing','stale old media event ignored');
 made[1].emit('ended');assert.equal(engine.getState().status,'ended');assert.equal(releases,3);assert.equal(made.length,2,'end does not auto-play');
 assert.equal(await engine.play(true),true);assert.equal(made[1].plays,2);
 made[1].emit('error');assert.equal(engine.getState().status,'error');assert.equal(detaches,2);assert.equal(revoked.length,2);assert.equal(releases,4);
 assert.equal(await engine.play(true),true,'retry same selected track');assert.equal(made.length,3);
 engine.selectStation('alpine');assert.equal(engine.getState().status,'unavailable');assert.equal(revoked.length,3);assert.equal(releases,5);engine.selectStation('local');assert.equal(engine.getState().count,0,'local files cleared when leaving station');
 engine.setLocalFiles([file('test.flac','')]);assert.equal(await engine.play(true),true);engine.close();
 assert.equal(engine.getState().count,0);assert.equal(revoked.length,4);assert.equal(detaches,4);assert.equal(holds,releases);engine.destroy();assert.equal(await engine.play(true),false);
 // Direct playback without Music bus still observes game volume.
 let a;const direct=R.createEngine({manifest:{approved:true,tracks:testTracks},createMedia:()=>a=new FakeMedia()});
 direct.setGlobalAudio({music:50});direct.setVolume(40);assert.equal(await direct.play(true),true);assert.equal(a.src,'assets/radio/local.mp3');assert.equal(a.volume,.2);
 direct.close();
 // Failed start and stale play resolution on the same selected file.
 let reject=true,resolver,old;let h=0,r=0,dis=0;
 const racing=R.createEngine({createMedia:()=>{old=new FakeMedia();if(reject)old.reject=true;else old.pending=new Promise(ok=>{resolver=ok;});return old;},
 createURL:()=> 'blob:local',revokeURL:()=>{assert.equal(old.src,'');dis++;},
 acquireMusicHold:()=>{h++;return ()=>r++;}});
 racing.setLocalFiles([file('same.mp3')]);assert.equal(await racing.play(true),false);assert.equal(racing.getState().status,'error');assert.equal(h,r);assert.equal(dis,1);
 reject=false;const first=racing.play(true);assert.equal(racing.getState().status,'loading');
 racing.close();resolver();assert.equal(await first,false);assert.equal(racing.getState().status,'unavailable');assert.equal(h,r);assert.equal(dis,2);
 console.log('Radio engine PASS: approved local-only manifest, empty stations, explicit Play, one media hold, mute/volume, retry, skip, stale event, close and URL revocation.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
