// Mirror actual browser global exports required by the extracted Three.js town.
// Individual suites still decide whether to enable other optional visual modules.
module.exports=function(ctx){
 ctx.window=ctx.window||{};
 // Declared outside the extracted geometry section in the browser runtime.
 ctx.camRig=null;ctx.stadiumWatch=null;
 for(const [name,file] of [['YetiTownExpansion','yeti-town-expansion'],['YetiStadiumScene','yeti-stadium-scene'],['YetiStadiumFixtures','yeti-stadium-fixtures'],['YetiStadiumMatchMotion','yeti-stadium-match-motion']]){
   const mod=require('../js/'+file+'.js');ctx[name]=ctx.window[name]=mod;
 }
 return ctx;
};
