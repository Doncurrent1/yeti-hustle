/* Deterministic local exhibition fixture and visual scoreboard data.
 * No stakes, odds, rewards, token value, economic RNG or betting mechanics.
 * Uses its own deterministic integer hash, never Math.random. */
(function(root,factory){
 var api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.YetiStadiumFixtures=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 var TEAMS=Object.freeze([
  Object.freeze({id:"fb",name:"Frost Blue",short:"FB",color:"#438edb"}),
  Object.freeze({id:"gr",name:"Glacier Red",short:"GR",color:"#cf5350"}),
  Object.freeze({id:"su",name:"Snowdrift United",short:"SU",color:"#F1C957"}),
  Object.freeze({id:"ic",name:"Icicle City",short:"IC",color:"#3AD6B5"})
 ]);
 // Six distinct pairings per rotation. Subsequent cycle reverses home/away.
 var PAIRS=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];
 function hash(text){
  var h=2166136261;
  for(var i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),16777619);}
  return h>>>0;
 }
 function fixture(day,runId){
  if(!Number.isInteger(day)||day<1||day>30||typeof runId!=="string"||!runId)return null;
  var k=day-1,pair=PAIRS[k%PAIRS.length],flip=Math.floor(k/PAIRS.length)%2===1;
  var home=TEAMS[pair[flip?1:0]],away=TEAMS[pair[flip?0:1]];
  var id="stadium-match:"+encodeURIComponent(runId)+":"+day;
  var homeScore=hash(id+":home-score")%4,awayScore=hash(id+":away-score")%4,goals=[];
  function goalsFor(side,count){
   for(var i=0;i<count;i++){
    var minute=1+hash(id+":"+side+":"+i)%89;
    // A unique minute keeps score events readable. No reliance on RNG.
    while(goals.some(function(g){return g.minute===minute;}))minute=minute>=89?1:minute+1;
    goals.push(Object.freeze({minute:minute,side:side}));
   }
  }
  goalsFor("home",homeScore);goalsFor("away",awayScore);goals.sort(function(a,b){return a.minute-b.minute;});
  return Object.freeze({id:id,day:day,home:home,away:away,homeScore:homeScore,awayScore:awayScore,
   goals:Object.freeze(goals),notice:"Local fictional exhibition. No rewards or betting."});
 }
 function scoreboardAt(f,minute){
  if(!f||!Array.isArray(f.goals)||!f.home||!f.away)return null;
  var t=Math.max(0,Math.min(90,Math.floor(Number.isFinite(minute)?minute:0)));
  var seen=f.goals.filter(function(g){return g.minute<=t;});
  var last=seen[seen.length-1],homeScore=seen.filter(function(g){return g.side==="home";}).length;
  var awayScore=seen.length-homeScore,status=t===0?"kickoff":t===90?"full-time":t===45?"half-time":"in-play";
  return Object.freeze({id:f.id,day:f.day,home:f.home,away:f.away,homeScore:homeScore,awayScore:awayScore,
   minute:t,status:status,crowd:t===90?"full-time":last&&t-last.minute<=2?last.side+"-cheer":"ambient",
   lastGoal:last||null,notice:f.notice});
 }
 // Generic optional personal-best record for a SEPARATE future practice
 // activity's own score. No scoring formula/reward/in-game Cash specified.
 // The caller decides if/when an actual practice attempt exists and persists
 // this local-only cosmetic record; do not use exhibition score as points.
 function personalBest(previous,attempt){
  if(!attempt||!Number.isSafeInteger(attempt.points)||attempt.points<0||
     typeof attempt.id!=="string"||!attempt.id)return {ok:false,changed:false,best:previous||null};
  if(previous&&previous.id===attempt.id)return {ok:true,changed:false,best:previous};
  if(previous&&Number.isSafeInteger(previous.points)&&previous.points>=attempt.points)
   return {ok:true,changed:false,best:previous};
  return {ok:true,changed:true,best:Object.freeze({points:attempt.points,id:attempt.id})};
 }
 return Object.freeze({TEAMS:TEAMS,fixture:fixture,scoreboardAt:scoreboardAt,personalBest:personalBest});
});
