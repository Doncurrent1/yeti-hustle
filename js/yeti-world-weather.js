/* Yeti Hustle living-world visual weather. State-derived only: no game RNG, save,
   movement, camera, economy or audio changes. Seven reusable, bounded GPU batches without per-frame scene allocations. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.YetiWorldWeather = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var PHASES = {
    morning: { hemi:[0xe5e9ff, 0xb7a3c3,1.72], sun:[0xffd1a5,1.40], rim:[0xffc2a0,.34], fog:0xc4cee8, density:.005, lamp:.78 },
    afternoon:{ hemi:[0xdaedff,0xa4accb,1.95], sun:[0xfff3dc,1.52], rim:[0xc9e4ff,.30], fog:0xc1d9ee, density:.004, lamp:.58 },
    evening:{ hemi:[0xe7b4ba,0xa393bc,1.39], sun:[0xffb475,.98], rim:[0xf3c3b0,.39], fog:0xbda7bf, density:.0055, lamp:.88 },
    night:{ hemi:[0x8aa7e4,0x8292ba,1.04], sun:[0x92b5ff,.54], rim:[0xadc7ff,.43], fog:0x718bb9, density:.006, lamp:1.0 }
  };
  var WEATHER = {
    Rain:{ tint:0xb5cce6, mix:.24, sun:.77, hemi:.94, fog:.007, wind:1.05, speed:8.4, strength:.50 },
    Snow:{ tint:0xe1efff, mix:.12, sun:.94, hemi:1.0, fog:.003, wind:.48, speed:1.6, strength:.78 },
    Freezing:{ tint:0xc6f3ff, mix:.27, sun:.87, hemi:.99, fog:.004, wind:.68, speed:.9, strength:.65 }
  };
  var INDOOR = { hemi:[0xf5e7d6,0xb3a2bd,1.48],sun:[0xffe0be,.72],rim:[0xf8c2a0,.24],fog:0xffffff,density:0,lamp:1 };
  function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
  function finite(x){return Number.isFinite(x);}
  function phaseKey(p){return Object.prototype.hasOwnProperty.call(PHASES,p)?p:"morning";}
  function weatherKey(w){return Object.prototype.hasOwnProperty.call(WEATHER,w)?w:"Snow";}
  function copy(a){return a.slice();}
  function mixColor(a,b,t){var c=0;for(var n of [16,8,0])c|=Math.round(((a>>n)&255)*(1-t)+((b>>n)&255)*t)<<n;return c;}
  function mixProfile(a,b,t){function mix(x,y){return x+(y-x)*t;}return {hemi:[mixColor(a.hemi[0],b.hemi[0],t),mixColor(a.hemi[1],b.hemi[1],t),mix(a.hemi[2],b.hemi[2])],sun:[mixColor(a.sun[0],b.sun[0],t),mix(a.sun[1],b.sun[1])],rim:[mixColor(a.rim[0],b.rim[0],t),mix(a.rim[1],b.rim[1])],fog:mixColor(a.fog,b.fog,t),density:mix(a.density,b.density),lamp:mix(a.lamp,b.lamp)};}
  function profile(weather,phase,indoors,blend,nextPhase){
    var p=indoors?INDOOR:PHASES[phaseKey(phase)], w=WEATHER[weatherKey(weather)];if(!indoors&&finite(blend)&&blend>0&&nextPhase&&PHASES[nextPhase])p=mixProfile(p,PHASES[nextPhase],clamp(blend,0,1));
    var out={hemi:copy(p.hemi),sun:copy(p.sun),rim:copy(p.rim),fog:p.fog,density:p.density,lamp:p.lamp,tint:p.fog,mix:0};
    if(!indoors){out.hemi[2]*=w.hemi;out.sun[1]*=w.sun;out.tint=w.tint;out.mix=w.mix;out.density+=w.fog;}
    return out;
  }
  // Accumulation derives only from the saved weather/day/energy phase. It does
  // not measure real wall time or require a new saved field. Visual interpolation
  // between these targets gives a gradual coating while the season advances.
  function snowAccumulationTarget(weather,phase,day){
    if(weatherKey(weather)!=='Snow')return 0;
    var base={morning:.16,afternoon:.29,evening:.37,night:.44}[phaseKey(phase)];
    var variation=((seedFor(day,'Snow')>>>8)%7-3)*.008;
    return clamp(base+variation,.12,.48);
  }
  function seedFor(day,w){var n=Number.isFinite(+day)?Math.floor(+day):1;return ((n*2654435761)^(weatherKey(w)==="Rain"?0xabc1:weatherKey(w)==="Snow"?0xbc12:0xc123))>>>0;}
  function rng(seed){var x=seed||1;return function(){x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
  function create(options){
    var T=options&&options.THREE, scene=options&&options.scene;
    if(!T||!scene)throw new Error("World weather requires injected THREE and scene");
    var lights=options.lights||{}, mobile=!!(typeof options.isMobile==='function'?options.isMobile():options.isMobile),
      capacity=mobile?90:155, actorCap=mobile?5:8, printLimit=mobile?18:26, rippleCount=mobile?5:8,patchLimit=mobile?12:20;
    var terrain=typeof options.terrainHeight==='function'?options.terrainHeight:function(){return 0;};
    var ground=typeof options.surfaceHeight==='function'?options.surfaceHeight:options.terrainHeight||function(){return 0;};
    function height(x,z){var h=ground(x,z);return finite(h)?h:0;}
    var group=new T.Group();group.name='ambient-weather-fx';group.visible=false;scene.add(group);
    var oldFog=scene.fog, fog=new T.FogExp2(0xc8deee,0), original={}, lampOriginal=[];
    Object.keys(lights).forEach(function(key){var l=lights[key];if(l&&l.color) original[key]={color:l.color.clone(),ground:l.groundColor&&l.groundColor.clone(),intensity:l.intensity};});
    (options.lampGlows||[]).forEach(function(g){if(g&&g.material)lampOriginal.push({mat:g.material,opacity:g.material.opacity});});
    var dotTexture=(function(){var side=32,data=new Uint8Array(side*side*4);for(var y=0;y<side;y++)for(var x=0;x<side;x++){var d=Math.hypot((x+.5-side/2)/(side/2),(y+.5-side/2)/(side/2)), i=(y*side+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*Math.pow(Math.max(0,1-d*d),1.8));}var t=new T.DataTexture(data,side,side,T.RGBAFormat);t.needsUpdate=true;return t;})();
    function geo(count){var g=new T.BufferGeometry(), arr=new Float32Array(count*3);g.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);return {geometry:g,array:arr};}
    function pointBatch(count,color,size,opacity){var b=geo(count);b.mat=new T.PointsMaterial({color:color,size:size,sizeAttenuation:false,transparent:true,opacity:opacity,map:dotTexture,depthWrite:false,alphaTest:.012});b.object=new T.Points(b.geometry,b.mat);b.object.frustumCulled=false;b.object.visible=false;group.add(b.object);return b;}
    function lineBatch(count,color,opacity){var b=geo(count);b.mat=new T.LineBasicMaterial({color:color,transparent:true,opacity:opacity,depthWrite:false});b.object=new T.LineSegments(b.geometry,b.mat);b.object.frustumCulled=false;b.object.visible=false;group.add(b.object);return b;}
    var flakes=pointBatch(capacity,0xf3f9ff,2.7,.8), rain=lineBatch(capacity*2,0xbcdaf5,.48), rings=lineBatch(rippleCount*12*2,0xb0d5ee,.42),
      breath=pointBatch(actorCap*3,0xe9f7ff,mobile?4.8:6,.36), smoke=pointBatch(8,0xdde6f1,mobile?6:8,.32), snowStep=pointBatch(9,0xf2fbff,mobile?3.2:4.0,.48), dustStep=pointBatch(9,0xc8b9a3,mobile?2.6:3.2,.29);
    var pawGeo=new T.CircleGeometry(1,8), pawMat=new T.MeshBasicMaterial({color:0x7798b4,transparent:true,opacity:.40,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    var footprints=new T.InstancedMesh(pawGeo,pawMat,printLimit*4);footprints.count=0;footprints.frustumCulled=false;footprints.visible=false;group.add(footprints);
    // Ground-conforming irregular powder patches, one static mesh. Anchors away
    // from main door/route centres; only material opacity changes with weather.
    var patchAnchors=options.snowAnchors||[[-16,-6],[-15,2],[-12,6],[-9,8],[-5,12],[3,14],[7,10],[12,8],[15,5],[16,-3],[11,-7],[8,-10],[2,-9],[-5,-7],[-8,-5],[-13,-10],[-14,-14],[-8,-15],[6,-17],[17,-12]], patchVertices=[];
    var patchRandom=rng(0x59455449);
    function terrainY(x,z){var y=terrain(x,z);return finite(y)?y:0;}
    function addPatch(x,z,r,rz){
      var segments=10, points=[];for(var i=0;i<segments;i++){var ang=i/segments*2*Math.PI,d=.80+patchRandom()*.25;points.push([x+Math.cos(ang)*r*d,z+Math.sin(ang)*rz*d]);}
      for(var i=0;i<segments;i++){var a=points[i],b=points[(i+1)%segments];patchVertices.push(x,terrainY(x,z)+.018,z,a[0],terrainY(a[0],a[1])+.018,a[1],b[0],terrainY(b[0],b[1])+.018,b[1]);}
    }
    for(var pi=0;pi<Math.min(patchLimit,patchAnchors.length);pi++){var a=patchAnchors[pi];addPatch(a[0],a[1],.48+patchRandom()*.48,.30+patchRandom()*.40);}
    var patchGeometry=new T.BufferGeometry();patchGeometry.setAttribute('position',new T.Float32BufferAttribute(patchVertices,3));
    var patchMaterial=new T.MeshBasicMaterial({color:0xf6fbff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    var powder=new T.Mesh(patchGeometry,patchMaterial);powder.name='weather-snow-accumulation';powder.visible=false;group.add(powder);
    var powderAmount=0;
    var dummy=new T.Object3D(), targetColor=new T.Color(), tintColor=new T.Color(), worldVec=new T.Vector3(), tmpVec=new T.Vector3();
    var particles=[], rippleAnchors=[], marks=[], stepMarks=[], lastPlayer=null, whichFoot=0, npcPrintTracks=new Map(), runKey='', now=0, current=null, first=true, disposed=false, counts={};
    function setDraw(batch,count){batch.geometry.setDrawRange(0,count);batch.object.visible=count>0;if(count)batch.geometry.attributes.position.needsUpdate=true;}
    function write(arr,index,x,y,z){var k=index*3;arr[k]=x;arr[k+1]=y;arr[k+2]=z;}
    function clearDynamic(){[flakes,rain,rings,breath,smoke,snowStep,dustStep].forEach(function(b){setDraw(b,0);});}
    function seed(day,w,px,pz){
      var random=rng(seedFor(day,w)), radius=mobile?11:16;particles=[];rippleAnchors=[];
      for(var i=0;i<capacity;i++){var x=px+(random()*2-1)*radius,z=pz+(random()*2-1)*radius,h=height(x,z);particles.push({x:x,z:z,y:h+.25+random()*8,base:h,speed:.65+random()*.7,drift:random()*2-1,shift:random()*10});}
      // On-ground ring positions from the existing town's walkable plaza/trails,
      // never visual collision meshes. Callers may provide exact path anchors.
      var anchors=options.rainAnchors||[[3,4],[2,6],[6,4],[8,5],[-2,2],[-5,0],[3,-1],[4,-6]];
      for(var k=0;k<rippleCount;k++){var a=anchors[k%anchors.length]||[px,pz];rippleAnchors.push({x:a[0]+(random()-.5)*.35,z:a[1]+(random()-.5)*.35,shift:random(),period:1+random()*.7});}
      marks=[];stepMarks=[];footprints.count=0;lastPlayer=null;whichFoot=0;npcPrintTracks.clear();now=0;
    }
    function lightColor(l,color,p,alpha){if(!l||!l.color)return;targetColor.setHex(color);if(p.mix)targetColor.lerp(tintColor,p.mix);l.color.lerp(targetColor,alpha);}
    function applyLight(p,alpha,inside){
      var h=lights.hemi,s=lights.sun,r=lights.rim;tintColor.setHex(p.tint);
      if(h){lightColor(h,p.hemi[0],p,alpha);if(h.groundColor){targetColor.setHex(p.hemi[1]);h.groundColor.lerp(targetColor,alpha);}h.intensity+=(p.hemi[2]-h.intensity)*alpha;}
      if(s){lightColor(s,p.sun[0],p,alpha);s.intensity+=(p.sun[1]-s.intensity)*alpha;}
      if(r){lightColor(r,p.rim[0],p,alpha);r.intensity+=(p.rim[1]-r.intensity)*alpha;}
      if(inside){if(scene.fog===fog)scene.fog=oldFog;}
      else {if(scene.fog!==fog)scene.fog=fog;targetColor.setHex(p.fog);if(p.mix)targetColor.lerp(tintColor,p.mix);fog.color.lerp(targetColor,alpha);fog.density+=(p.density-fog.density)*alpha;}
      lampOriginal.forEach(function(rec){rec.mat.opacity+=(rec.opacity*p.lamp-rec.mat.opacity)*alpha;});
    }
    function rainOrSnow(dt,w,px,pz){
      var spec=WEATHER[w],radius=mobile?11:16,isRain=w==='Rain',isIce=w==='Freezing';
      var total=isIce?Math.floor(capacity*.50):capacity;
      flakes.mat.color.setHex(isIce?0xc8f7ff:0xf5fbff);flakes.mat.size=isIce?1.85:2.7;flakes.mat.opacity=spec.strength;
      rain.mat.opacity=spec.strength;
      for(var i=0;i<total;i++){
        var p=particles[i], oldX=p.x,oldZ=p.z;
        p.x+=dt*(spec.wind+Math.sin(now*1.25+p.shift)*.20);p.z+=dt*p.drift*.15;p.y-=dt*spec.speed*p.speed;
        if(p.x>px+radius)p.x-=2*radius;else if(p.x<px-radius)p.x+=2*radius;
        if(p.z>pz+radius)p.z-=2*radius;else if(p.z<pz-radius)p.z+=2*radius;
        if(Math.abs(oldX-p.x)>radius||Math.abs(oldZ-p.z)>radius){p.base=height(p.x,p.z);p.y=p.base+2+(i%17)/17*6;}
        // Recheck slowly, evenly distributed across the frame; no raycasts.
        if(i%5===Math.floor(now*20)%5)p.base=height(p.x,p.z);
        if(p.y<p.base+.08){p.base=height(p.x,p.z);p.y=p.base+7+(i%13)/13*1.7;}
        if(isRain){var len=.28+.16*p.speed;write(rain.array,i*2,p.x,p.y,p.z);write(rain.array,i*2+1,p.x-.085,p.y+len,p.z-.022);}
        else write(flakes.array,i,p.x,p.y,p.z);
      }
      setDraw(rain,isRain?total*2:0);setDraw(flakes,isRain?0:total);
    }
    function updateRipples(w,px,pz){
      var n=0; if(w==='Rain')rippleAnchors.forEach(function(a){if(Math.hypot(a.x-px,a.z-pz)>13)return;var age=(now/a.period+a.shift)%1,r=.055+.32*age;
        for(var j=0;j<12;j++){var q=j/12*2*Math.PI,q2=(j+1)/12*2*Math.PI,x=a.x+r*Math.cos(q),z=a.z+r*.63*Math.sin(q),x2=a.x+r*Math.cos(q2),z2=a.z+r*.63*Math.sin(q2);write(rings.array,n++,x,height(x,z)+.047,z);write(rings.array,n++,x2,height(x2,z2)+.047,z2);}});
      setDraw(rings,n);
    }
    function recordMark(x,z,track,minStep){
      if(!track)return {x:x,z:z,foot:0};
      var dx=x-track.x,dz=z-track.z,d=Math.hypot(dx,dz);
      if(d>=minStep&&d<=1.65){var ang=Math.atan2(dx,dz),side=(track.foot++%2?1:-1)*.09;
        marks.push({x:x-Math.sin(ang)*.10+Math.cos(ang)*side,z:z-Math.cos(ang)*.10-Math.sin(ang)*side,ang:ang,at:now});
        if(marks.length>printLimit)marks.shift();track.x=x;track.z=z;
      }else if(d>1.65){track.x=x;track.z=z;}
      return track;
    }
    function updatePrints(state,w,px,pz){
      if(w==='Rain'||!state.player){marks=[];lastPlayer=null;npcPrintTracks.clear();footprints.count=0;footprints.visible=false;return;}
      lastPlayer=recordMark(px,pz,lastPlayer,.32);
      // At most two nearby, visible, currently supplied outdoor actors. Stale
      // identities disappear immediately when the caller changes its NPC pool.
      var retained=new Set(), actors=state.npcActors||[];
      for(var j=0;j<actors.length&&retained.size<2;j++){
        var actor=getActor(actors[j]);if(!actor||actor===state.player||!actor.position||actor.visible===false)continue;
        if(actor.getWorldPosition)actor.getWorldPosition(worldVec);else worldVec.copy(actor.position);
        if(Math.hypot(worldVec.x-px,worldVec.z-pz)>8)continue;
        retained.add(actor);npcPrintTracks.set(actor,recordMark(worldVec.x,worldVec.z,npcPrintTracks.get(actor),.40));
      }
      npcPrintTracks.forEach(function(track,actor){if(!retained.has(actor))npcPrintTracks.delete(actor);});
      marks=marks.filter(function(m){return now-m.at<14;});
      var n=0;marks.forEach(function(m){var shrink=state.reducedMotion?1:Math.min(1,(14-(now-m.at))/3), ca=Math.cos(m.ang),sa=Math.sin(m.ang);
        [[0,0,.062,.095],[-.050,.103,.024,.030],[0,.120,.024,.030],[.050,.103,.024,.030]].forEach(function(v){var x=m.x+v[0]*ca+v[1]*sa,z=m.z-v[0]*sa+v[1]*ca;dummy.position.set(x,height(x,z)+.026,z);dummy.rotation.set(-Math.PI/2,0,-m.ang);dummy.scale.set(v[2]*shrink,v[3]*shrink,1);dummy.updateMatrix();footprints.setMatrixAt(n++,dummy.matrix);});});
      footprints.count=n;footprints.visible=n>0;if(n)footprints.instanceMatrix.needsUpdate=true;
    }
    function getActor(a){return a&&(a.group||a.g||a.object||a);}
    function updateBreath(state,w,px,pz){
      var n=0, actors=[state.player].concat(state.npcActors||[]).slice(0,actorCap), cycle=w==='Freezing'?2.9:4.2;
      if(w==='Rain'){setDraw(breath,0);return;}
      actors.forEach(function(item,i){var a=getActor(item);if(!a||!a.position||a.visible===false)return;
        if(a.getWorldPosition)a.getWorldPosition(worldVec);else worldVec.copy(a.position);if(Math.hypot(worldVec.x-px,worldVec.z-pz)>10)return;
        var tick=(now+i*.73)%cycle;if(tick>1.05)return;
        if(a.getWorldDirection)a.getWorldDirection(tmpVec);else tmpVec.set(Math.sin(a.rotation&&a.rotation.y||0),0,Math.cos(a.rotation&&a.rotation.y||0));
        var sy=a.scale&&a.scale.y>0&&a.scale.y<.5?a.scale.y:.227;
        for(var k=0;k<3;k++){var age=tick-.18*k;if(age<0||age>.82)continue;var dist=.16+age*.44;write(breath.array,n++,worldVec.x+tmpVec.x*dist+(k-1)*.035,worldVec.y+sy*2.75+age*.09,worldVec.z+tmpVec.z*dist+(k-1)*.028);}
      });breath.mat.opacity=w==='Freezing'?.48:.30;setDraw(breath,n);
    }
    function updateSmoke(state){
      var chimney=typeof options.chimney==='function'?options.chimney():null,n=0;if(chimney&&finite(chimney.x)&&finite(chimney.y)&&finite(chimney.z)){
        for(var i=0;i<8;i++){var a=(now*.35+i/8)%1;write(smoke.array,n++,chimney.x+a*.62+Math.sin(a*5+i)*.05,chimney.y+.08+a*1.45,chimney.z+a*.19);}}
      setDraw(smoke,n);
    }
    // Reuse existing soft weather dot texture and the exact movement footfall,
    // never spawn on a timer or on wood, water, ice, slush, interiors or reduced motion.
    function footfall(state){
      if(disposed||!state||state.indoors||state.reducedMotion||!finite(state.x)||!finite(state.z)||!['snow','stone'].includes(state.surface)||state.weather==='Rain'||state.surface==='snow'&&state.weather!=='Snow')return false;
      var dx=finite(state.dx)?state.dx:0,dz=finite(state.dz)?state.dz:0,n=Math.hypot(dx,dz);if(n<.0001)return false;
      var x=state.x-dx/n*.12,z=state.z-dz/n*.12;
      stepMarks.push({x:x,z:z,at:now,kind:state.surface,dx:dx/n,dz:dz/n});if(stepMarks.length>3)stepMarks.shift();return true;
    }
    function updateStepPuffs(){
      stepMarks=stepMarks.filter(function(m){return now-m.at<.26;});
      var snow=0,dust=0;stepMarks.forEach(function(m){var age=Math.max(0,now-m.at),b=m.kind==='snow'?snowStep:dustStep;
       for(var i=0;i<3;i++){var side=(i-1)*(.035+age*.14),back=.04+age*.12,x=m.x-m.dx*back+m.dz*side,z=m.z-m.dz*back-m.dx*side,y=height(x,z)+.035+Math.sin(Math.min(1,age/.26)*Math.PI)*.12;
        write(b.array,m.kind==='snow'?snow++:dust++,x,y,z);}
      });
      snowStep.mat.opacity=snow?Math.max(.08,.48*(1-(now-stepMarks[0].at)/.3)):.48;dustStep.mat.opacity=dust?Math.max(.05,.29*(1-(now-stepMarks[0].at)/.3)):.29;
      setDraw(snowStep,snow);setDraw(dustStep,dust);
    }
    function update(dt,state){
      if(disposed)return;state=state||{};dt=clamp(finite(dt)?dt:0,0,.10);var w=weatherKey(state.weather),phase=phaseKey(state.phase),inside=!!state.indoors, reduced=!!state.reducedMotion;
      var px=state.player&&state.player.position&&finite(state.player.position.x)?state.player.position.x:0,pz=state.player&&state.player.position&&finite(state.player.position.z)?state.player.position.z:0;
      var key=String(state.day||1)+'|'+w;if(key!==runKey){runKey=key;seed(state.day,w,px,pz);}
      var p=profile(w,phase,inside,state.phaseBlend,state.nextPhase), transition=first||reduced?1:1-Math.exp(-dt*4.5);first=false;applyLight(p,transition,inside);
      var visible=state.playing!==false&&!inside;group.visible=visible;
      if(!visible){clearDynamic();stepMarks=[];lastPlayer=null;npcPrintTracks.clear();footprints.visible=false;}
      else {if(!reduced){now+=dt;rainOrSnow(dt,w,px,pz);updateRipples(w,px,pz);updateBreath(state,w,px,pz);updateSmoke(state);updateStepPuffs();}else {clearDynamic();stepMarks=[];}updatePrints(state,w,px,pz);}
      var snowTarget=snowAccumulationTarget(w,phase,state.day||1);
      if(reduced)powderAmount=snowTarget;
      else powderAmount+=(snowTarget-powderAmount)*(1-Math.exp(-dt*1.7));
      if(snowTarget===0&&powderAmount<.006)powderAmount=0;
      patchMaterial.opacity=powderAmount;powder.visible=visible&&powderAmount>.005;
      current={weather:w,phase:phase,indoors:inside,day:state.day||1,reducedMotion:reduced,visible:visible,snowAccumulation:powderAmount,snowAccumulationTarget:snowTarget,npcFootprintTrackCount:npcPrintTracks.size};
      counts={snow:flakes.geometry.drawRange.count,rain:rain.geometry.drawRange.count/2,ripples:rings.geometry.drawRange.count/24,breath:breath.geometry.drawRange.count,smoke:smoke.geometry.drawRange.count,footprints:footprints.visible?footprints.count/4:0,powderPatches:powder.visible?patchVertices.length/90:0,snowStep:snowStep.geometry.drawRange.count,dustStep:dustStep.geometry.drawRange.count};
    }
    function dispose(){if(disposed)return;disposed=true;scene.remove(group);if(scene.fog===fog)scene.fog=oldFog;[flakes,rain,rings,breath,smoke,snowStep,dustStep].forEach(function(b){b.geometry.dispose();b.mat.dispose();});pawGeo.dispose();pawMat.dispose();patchGeometry.dispose();patchMaterial.dispose();dotTexture.dispose();
      Object.keys(original).forEach(function(k){var l=lights[k],o=original[k];l.color.copy(o.color);if(l.groundColor&&o.ground)l.groundColor.copy(o.ground);l.intensity=o.intensity;});lampOriginal.forEach(function(rec){rec.mat.opacity=rec.opacity;});}
    return {update:update,footfall:footfall,dispose:dispose,debugState:function(){return Object.assign({},current,{counts:Object.assign({},counts),capacity:capacity,actorCap:actorCap,sunIntensity:lights.sun&&lights.sun.intensity,fogDensity:scene.fog===fog?fog.density:0});}};
  }
  return {create:create,visualProfile:profile,seedFor:seedFor,snowAccumulationTarget:snowAccumulationTarget};
});
