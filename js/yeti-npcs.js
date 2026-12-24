/* Living town: lightweight, visual-only NPC scheduling and prop-aware movement.
   Pure route helpers are exported for regression tests; the game injects its approved Yeti factory. */
(function(root){
  'use strict';
  var TAU=Math.PI*2, CLEARANCE=.34, WALK_SPEED=1.35;
  // Original Alpine resident palettes, additional highlights/shadows are applied
  // to every tuft by the same Concept C rig. No collectible artwork or NFT identity.
  var PALETTES=[
    {id:'ice',blue:0x85b9cd,dark:0x426c91,lav:0x77a4bc,tuftLight:0xadd7e4,tuftShade:0x6b9ab7,fringe:0x93c2d5},
    {id:'lilac',blue:0xb39bcf,dark:0x665790,lav:0xb79bd3,tuftLight:0xd1bae9,tuftShade:0x9a80b3,fringe:0xc3a9dd},
    {id:'amber',blue:0xcdad75,dark:0x7e6280,lav:0xd0a9a0,tuftLight:0xf1d69d,tuftShade:0xb79159,fringe:0xe3c38b},
    {id:'rose',blue:0xc98da6,dark:0x805a86,lav:0xd896b4,tuftLight:0xe9b3c8,tuftShade:0xb2769b,fringe:0xd8a0b6},
    {id:'mint',blue:0x7ca99f,dark:0x426b78,lav:0x8bb9b7,tuftLight:0xa4d3c0,tuftShade:0x628d8e,fringe:0x8cbeae},
    {id:'slate',blue:0x8995ae,dark:0x46577e,lav:0x8d9bbd,tuftLight:0xb3bdd1,tuftShade:0x75829e,fringe:0xa1acc4},
    {id:'cream',blue:0xe9d9c6,dark:0x786a95,lav:0x98a0c1,tuftLight:0xf7e8d4,tuftShade:0xccb8a8,fringe:0xe6d3bb}
  ];
  // The orange Concept C scarf is the hero's visual signature. Residents retain
  // white faceted fur/blue features and use restrained non-orange occupation accents.
  var ROLE_COLORS={banker:0x335b98,merchant:0x34877f,trainer:0x775ba3,courier:0x52835a,supporter:0x9d475f,customer:0x587f9b,shopper:0x527e72,guest:0x8b70a5,gamer:0x375b8b,nightWatch:0x59678f,fisher:0x568286,boardClerk:0x685b9b,boardReader:0x587f91,socialGuestA:0x37968e,socialGuestB:0x835b9c};
  function roleColor(role,i){
    // Merchants and service roles have recognizable uniforms; visitors vary even
    // when sharing an occupation tag, rather than appearing as identical shoppers.
    if(role==='shopper'||role==='customer'||role==='guest')return [0x368982,0x686aa1,0x57819b,0x936387][i%4];
    return ROLE_COLORS[role]||[0x368982,0x686aa1,0x57819b,0x936387][i%4];
  }
  function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
  function dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
  function point(p){return Array.isArray(p)?{x:p[0],z:p[1]}:{x:p.x,z:p.z};}
  function finitePoint(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z);}
  function outsideFree(p,locations,margin){
    margin=margin==null?CLEARANCE:margin;
    if(!finitePoint(p)||Math.abs(p.x)>23||Math.abs(p.z)>23)return false;
    return !(locations||[]).some(function(l){
      var dx=p.x-l.pos[0],dz=p.z-l.pos[1],f=l.footprint;
      if(!f)return Math.hypot(dx,dz)<(l.r||2)+margin;
      var c=Math.cos(f.yaw||0),sn=Math.sin(f.yaw||0),lx=c*dx-sn*dz,lz=sn*dx+c*dz;
      return Math.abs(lx)<f.w/2+margin&&Math.abs(lz)<f.d/2+margin;
    });
  }
  function clearSegment(a,b,free){
    var steps=Math.max(1,Math.ceil(dist(a,b)/.18));
    for(var i=0;i<=steps;i++){var t=i/steps;if(!free({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}))return false;}
    return true;
  }
  // Sample the authored plaza/bridge route and retain a contiguous clear span.
  // No arbitrary line across snow, river, or building footprints is invented.
  function safeTrail(raw,locations){
    var points=(raw||[]).map(point).filter(finitePoint),samples=[],free=function(p){return outsideFree(p,locations);};
    for(var i=1;i<points.length;i++){var a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(dist(a,b)/.20));
      for(var j=0;j<n;j++){var t=j/n;samples.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
    }
    if(points.length)samples.push(points[points.length-1]);
    var runs=[],run=[];
    samples.forEach(function(p){if(free(p)){if(run.length&&!clearSegment(run[run.length-1],p,free)){runs.push(run);run=[];}run.push(p);}else if(run.length){runs.push(run);run=[];}});
    if(run.length)runs.push(run);
    runs.sort(function(a,b){return b.length-a.length;});
    return runs[0]&&runs[0].length>=3?runs[0]:[];
  }
  function localToWorld(room,p){return {x:room.position.x+p.x*(room.userData.sx||1),z:room.position.z+p.z*(room.userData.sz||1)};}
  function roomFree(room,p,margin){
    if(!room||!room.userData||!finitePoint(p))return false;
    margin=margin==null?CLEARANCE:margin;var sx=room.userData.sx||1,sz=room.userData.sz||1;
    if(p.x< -4.25||p.x>4.25||p.z< -3.15||p.z>3.35)return false;
    return !(room.userData.obstacles||[]).some(function(r){return Math.abs(p.x-r[0])<r[2]/2+margin/sx&&Math.abs(p.z-r[1])<r[3]/2+margin/sz;});
  }
  function nearestRoomSafe(room,p,avoid){
    var best=null,bestDist=Infinity;
    for(var x=-4;x<=4;x+=.25)for(var z=-3;z<=3;z+=.25){var c={x:x,z:z};if(!roomFree(room,c))continue;
      // Leave the door approach and other fixed interaction approach cells clear.
      if(z>2.15&&Math.abs(x-.5)<1.15)continue;
      if((avoid||[]).some(function(q){return Math.hypot((c.x-q.x)*(room.userData.sx||1),(c.z-q.z)*(room.userData.sz||1))<.7;}))continue;
      var d=dist(c,p);if(d<bestDist){best=c;bestDist=d;}}
    return best;
  }
  // Interior movement uses the same calibrated local floor axes as player roomWalk.
  function worldToLocal(room,p){return {x:(p.x-room.position.x)/(room.userData.sx||1),z:(p.z-room.position.z)/(room.userData.sz||1)};}
  function roomDistance(room,a,b){return Math.hypot((a.x-b.x)*(room.userData.sx||1),(a.z-b.z)*(room.userData.sz||1));}
  function roomPath(room,start,goal,avoid){
    if(!room||!finitePoint(start)||!finitePoint(goal))return [];
    avoid=avoid||[];var margin=.23,step=.25,cells=new Map();
    function clear(p,ignore){return roomFree(room,p,margin)&&(ignore||!avoid.some(function(v){return roomDistance(room,p,v)<(v.radius||.58);}));}
    function key(p){return Math.round(p.x/step)+','+Math.round(p.z/step);}
    for(var xi=-16;xi<=16;xi++)for(var zi=-12;zi<=12;zi++){var p={x:xi*step,z:zi*step};if(clear(p,false))cells.set(key(p),p);}
    var candidates=Array.from(cells.values());if(!candidates.length)return [];
    function segment(a,b,allowStart){var n=Math.max(1,Math.ceil(roomDistance(room,a,b)/.10));for(var j=0;j<=n;j++){var k=j/n,p={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};if(!clear(p,allowStart&&j===0))return false;}return true;}
    var startCell=candidates.slice().sort(function(a,b){return roomDistance(room,a,start)-roomDistance(room,b,start);}).find(function(p){return segment(start,p,true);});
    if(!startCell)return [];
    // BFS from the actual start; take the closest reachable station even if busy.
    var queue=[startCell],prev=new Map([[key(startCell),null]]),best=startCell,bestD=roomDistance(room,startCell,goal),at=0;
    while(at<queue.length){var p=queue[at++],d=roomDistance(room,p,goal);if(d<bestD){best=p;bestD=d;}if(d<.08){best=p;break;}
      [[step,0],[-step,0],[0,step],[0,-step]].forEach(function(v){var n=cells.get(key({x:p.x+v[0],z:p.z+v[1]}));if(n&&!prev.has(key(n))&&segment(p,n,false)){prev.set(key(n),p);queue.push(n);}});
    }
    if(bestD>.60)return [];
    var route=[];for(var p=best;p;p=prev.get(key(p)))route.unshift(p);if(roomDistance(room,start,route[0])>.025)route.unshift(start);
    if(clear(goal,false)&&segment(route[route.length-1],goal,false)&&roomDistance(room,route[route.length-1],goal)>.025)route.push(goal);
    // Remove collinear grid points only; collision clearance is retained.
    return route.filter(function(p,i){if(i===0||i===route.length-1)return true;var a=route[i-1],b=route[i+1];return !((Math.abs(a.x-p.x)<1e-7&&Math.abs(p.x-b.x)<1e-7)||(Math.abs(a.z-p.z)<1e-7&&Math.abs(p.z-b.z)<1e-7));});
  }
  var SEATS={home:[[2.1,-1.5]],'hangout:1':[[2.1,-.72],[-1.4,1.6]],'hangout:2':[[-.61,.4],[.91,.4],[3.45,2.07]]};
  function sameSeat(a,b){return a&&b&&Math.abs(a[0]-b[0])<.08&&Math.abs(a[1]-b[1])<.08;}
  function itineraryFor(id,floor,index,role){
    var side=index%2?-1:1,entry=[side*1.9,2.9],exit=[side*1.75,3.0];
    function stage(kind,p,dwell,yaw){return {kind:kind,p:p,dwell:dwell,yaw:yaw};}
    var arrival=stage('arrive',entry,.5,Math.PI),departure=stage('depart',exit,1.1,0);
    if(id==='bank')return [arrival,stage('queue',[side*2.45,1.25],1.6,Math.PI),stage('trade',[side*2.45,-.05],1.4,Math.PI),departure];
    if(id==='market')return [arrival,stage('browse',[side*3.0,1.15],1.5,Math.PI),stage('queue',[side*2.25,.65],1.1,Math.PI),stage('trade',[side*2.25,-.05],1.5,Math.PI),departure];
    if(id==='hangout'&&floor===1){
      var seats=SEATS['hangout:1'],seat=seats[(index-1)%seats.length],approach=seat[0]>0?[2.1,.35]:[-2.4,1.6];
      return [arrival,stage('browse',[-2.6,-.6],1.7,Math.PI),{kind:'seat',p:approach,seat:seat,dwell:2.8,height:.40,yaw:seat[0]>0?Math.PI:Math.PI/2},departure];
    }
    if(id==='hangout'&&floor===2&&role!=='trainer'){
      var seat2=role==='gamer'?[3.45,2.07]:index>=4?[.91,.4]:[-.61,.4],ap=role==='gamer'?[2.35,2.65]:seat2[0]>0?[1.8,1.05]:[-1.6,1.0];
      return [arrival,{kind:'seat',p:ap,seat:seat2,height:.40,activity:role==='gamer'?'games':'cheer',yaw:Math.PI,dwell:3.5},departure];
    }
    return null;
  }
  function capFor(width,average,indoor){
    var mobile=width<768;var cap=indoor?(mobile?3:5):(mobile?4:7);
    if(average>.05)cap=Math.max(2,cap-2);else if(average>.039)cap=Math.max(2,cap-1);
    return cap;
  }
  function indoorSpecs(id,floor){
    if(id==='market')return [
      {role:'merchant',activity:'desk',p:[1.15,-2.18],platform:.24,yaw:0,section:'market',approach:[0,-.15],fixed:true},
      {role:'shopper',activity:'browse',p:[-2.6,1.35],yaw:Math.PI},
      {role:'shopper',activity:'browse',p:[2.8,1.05],yaw:Math.PI},
      {role:'shopper',activity:'idle',p:[-3.5,.2],yaw:.8},
      {role:'shopper',activity:'idle',p:[3.7,2.6],yaw:-.6}];
    if(id==='bank')return [
      {role:'banker',activity:'desk',p:[1.15,-2.18],platform:.24,yaw:0,section:'bank',approach:[0,-.15],fixed:true},
      {role:'customer',activity:'queue',p:[-2.4,.55],yaw:Math.PI},
      {role:'customer',activity:'queue',p:[-2.4,1.7],yaw:Math.PI},
      {role:'customer',activity:'queue',p:[2.65,.65],yaw:Math.PI},
      {role:'customer',activity:'queue',p:[2.65,1.8],yaw:Math.PI}];
    if(id==='hangout'&&floor===1)return [
      {role:'merchant',activity:'desk',p:[-2.7,-2.0],yaw:0,section:'shop',approach:[-2,0],fixed:true},
      {role:'guest',activity:'sit',p:[2.1,-.72],yaw:Math.PI,seat:.40,fixed:true},
      {role:'guest',activity:'sit',p:[-1.4,1.6],yaw:Math.PI/2,seat:.40,fixed:true},
      {role:'shopper',activity:'browse',p:[-3.2,.25],yaw:Math.PI},
      {role:'guest',activity:'wave',p:[3.4,1.7],yaw:-1.2}];
    if(id==='hangout')return [
      {role:'trainer',activity:'treadmill',p:[-3.2,-1.54],yaw:Math.PI,seat:.525,fixed:true,equipment:'treadmill'},
      {role:'supporter',activity:'cheer',p:[-.61,.4],yaw:Math.PI,seat:.40,fixed:true},
      {role:'gamer',activity:'games',p:[3.45,2.07],yaw:Math.PI,seat:.40,fixed:true},
      {role:'trainer',activity:'strength',p:[-2.5,2.5],yaw:0,fixed:false,equipment:'strength'},
      {role:'supporter',activity:'sit',p:[.91,.4],yaw:Math.PI,seat:.40,fixed:true}];
    // Home is the player's private room, not a public NPC venue.
    return [];
  }
  function create(opts){
    if(!opts||!opts.THREE||!opts.scene||typeof opts.makeModel!=='function')throw Error('NPC scene and approved model factory required');
    var THREE=opts.THREE,scene=opts.scene,scale=opts.scale||.227,container=new THREE.Group();container.name='LivingWorld NPCs';scene.add(container);
    var pool=[],active=[],room=null,lastKey='',elapsed=0,avg=.020,cap=0,reserved=false,phase='morning',weather='Snow',day=1,lastSpec='',currentPlayer=null,seatReserved=null,seatRequested=null,seatRequestAge=0,outdoorSeatReserved=null;
    var slowFrames=0,fastSeconds=0,qualityLevel=0,cullAge=.25,shadowLite=null,frameMean=.02;
    function locations(){return typeof opts.locations==='function'?opts.locations():opts.locations||[];}
    function surface(x,z){return typeof opts.surfaceHeight==='function'?opts.surfaceHeight(x,z):0;}
    function mesh(g,geometry,color,x,y,z){var m=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:color,roughness:.82,flatShading:true}));m.position.set(x,y,z);g.add(m);return m;}
    // Small role props, attached to the real articulated model, not image overlays.
    function accessories(a){
      var root=a.g,props={};
      var bag=new THREE.Group();root.add(bag);mesh(bag,new THREE.BoxGeometry(.70,.62,.38),0x9f6238,.66,1.18,.24);var strap=mesh(bag,new THREE.BoxGeometry(.16,1.4,.07),0x794b2e,.20,1.65,.55);strap.rotation.z=-.48;props.bag=bag;
      var rod=new THREE.Group();root.add(rod);var pole=mesh(rod,new THREE.CylinderGeometry(.025,.035,2.4,5),0x966c40,.75,1.55,1.00);pole.rotation.x=.74;mesh(rod,new THREE.CylinderGeometry(.009,.009,1.00,4),0xeee9ce,.75,1.1,1.86);props.rod=rod;
      var umbrella=new THREE.Group();root.add(umbrella);mesh(umbrella,new THREE.CylinderGeometry(.045,.045,3.2,6),0x805832,.65,2.45,.25);mesh(umbrella,new THREE.ConeGeometry(1.45,.6,8),0xf4bc48,.65,4.1,.25);props.umbrella=umbrella;
      var ledger=new THREE.Group();root.add(ledger);var book=mesh(ledger,new THREE.BoxGeometry(.78,.12,.58),0x305c72,0,1.15,.86);book.rotation.x=-.22;props.ledger=ledger;
      props.weights=[];[a.parts.armL,a.parts.armR].forEach(function(arm){if(!arm)return;var weight=new THREE.Group();weight.position.set(0,-1.04,.18);arm.add(weight);var bar=mesh(weight,new THREE.CylinderGeometry(.07,.07,.48,6),0xadb9c0,0,0,0);bar.rotation.z=Math.PI/2;[-.21,.21].forEach(function(x){var bell=mesh(weight,new THREE.CylinderGeometry(.18,.18,.12,8),0x303943,x,0,0);bell.rotation.z=Math.PI/2;});props.weights.push(weight);});
      Object.keys(props).forEach(function(k){if(k!=='weights')props[k].visible=false;});props.weights.forEach(function(w){w.visible=false;});return props;
    }
    // New clothing silhouettes are authored low-poly geometry, attached to the
    // existing torso/head bones. No extra animation rig or gameplay collider.
    function residentWardrobe(a){
      var p=a.parts,result={};if(!p.torso||!p.head)return result;
      function group(parent,name){var g=new THREE.Group();g.name='Resident '+name;g.visible=false;parent.add(g);result[name]=g;return g;}
      function ell(g,c,x,y,z,w,h,d){var m=mesh(g,new THREE.IcosahedronGeometry(1,1),c,x,y,z);m.scale.set(w,h,d);return m;}
      function panel(g,c,x,y,z,w,h,d){return mesh(g,new THREE.BoxGeometry(w,h,d),c,x,y,z);}
      function cloth(g,c){var m=ell(g,c,0,.65,.18,.84,.92,.72);m.userData.wardrobeTint=true;return m;}
      var vest=group(p.torso,'vest');cloth(vest,0x375982);
      [-1,1].forEach(function(side){var flap=panel(vest,0xd8dce5,side*.27,1.04,.73,.21,.42,.07);flap.rotation.z=side*.35;});
      for(var i=0;i<3;i++)ell(vest,0xe2bf73,0,.43+i*.25,.89,.062,.062,.036);
      var badge=panel(vest,0xe2bf73,.37,.89,.82,.27,.16,.06);
      var apron=group(p.torso,'apron');var bib=ell(apron,0x456b64,0,.52,.64,.76,.77,.22);bib.userData.wardrobeTint=true;
      [-1,1].forEach(function(side){var strap=panel(apron,0xb9aa8f,side*.43,1.08,.75,.12,.48,.09);strap.rotation.z=side*.16;});
      panel(apron,0xd9bd88,0,.31,.84,.48,.28,.09);
      var jersey=group(p.torso,'jersey');cloth(jersey,0x6c60a0);
      panel(jersey,0xf1eee7,0,.85,.86,.27,.29,.07);panel(jersey,0xf1eee7,0,.35,.86,.58,.11,.07);
      var parka=group(p.torso,'parka');cloth(parka,0x4e7860);
      panel(parka,0xdad8c7,0,.65,.87,.065,1.05,.05);
      [-1,1].forEach(function(side){var q=panel(parka,0x344f52,side*.38,.32,.79,.30,.24,.09);q.rotation.z=side*.12;});
      var cap=group(p.head,'knit');ell(cap,0x48697a,0,1.46,0,.73,.43,.66).userData.wardrobeTint=true;
      var brim=mesh(cap,new THREE.TorusGeometry(.62,.09,5,12),0xdad7ce,0,1.29,0);brim.rotation.x=Math.PI/2;ell(cap,0xe4d9c5,0,1.89,0,.16,.16,.16);
      var earmuffs=group(p.head,'earmuffs');var band=mesh(earmuffs,new THREE.TorusGeometry(.80,.065,5,12,Math.PI),0x3c4563,0,1.0,.08);[-1,1].forEach(side=>ell(earmuffs,0x52677e,side*.79,.96,.12,.20,.25,.23).userData.wardrobeTint=true);
      return result;
    }
    function dressResident(a,role,accent){
      var w=a.wardrobe||{},i=a.i;Object.keys(w).forEach(k=>w[k].visible=false);
      var body=role==='banker'||role==='boardClerk'?'vest':role==='merchant'?'apron':role==='trainer'||role==='supporter'?'jersey':role==='courier'||role==='nightWatch'||role==='fisher'?'parka':i%3===0?'parka':i%3===1?'vest':'jersey';
      var head=role==='nightWatch'||role==='fisher'||role==='guest'&&i%2===0?'knit':role==='customer'||role==='shopper'||role==='gamer'?'earmuffs':null;
      [body,head].forEach(k=>{if(!k||!w[k])return;w[k].visible=true;w[k].traverse(m=>{if(m.isMesh&&m.userData.wardrobeTint)m.material.color.setHex(accent);});});
      return {body:body,head:head};
    }
    // Merge static faceted meshes by matching material within a single rig bone.
    // Preserve every facet and articulation, but reduce draw calls per NPC dramatically.
    // Keep interactive outfit groups and eye groups untouched for expression/wardrobe.
    function compactRig(parts){
      var utils=THREE.BufferGeometryUtils;if(!utils||!utils.mergeGeometries)return;
      ['torso','head','armL','armR','legL','legR'].forEach(function(key){
        var bone=parts[key];if(!bone)return;var groups={};
        bone.children.slice().forEach(function(m){if(!m.isMesh||!m.material||Array.isArray(m.material)||m.material.map||!m.geometry||m===parts.mask)return;
          var material=m.material,color=material.color?material.color.getHex():0;
          var tag=[material.type,color,material.side,material.flatShading,material.roughness,material.metalness,material.opacity,material.transparent].join(':');
          (groups[tag]||(groups[tag]=[])).push(m);
        });
        Object.values(groups).forEach(function(items){if(items.length<2)return;var geos=[];
          items.forEach(function(m){m.updateMatrix();var g=m.geometry.clone();if(g.index){var non=g.toNonIndexed();g.dispose();g=non;}Object.keys(g.attributes).forEach(function(name){if(name!=='position'&&name!=='normal')g.deleteAttribute(name);});if(!g.getAttribute('normal'))g.computeVertexNormals();g.clearGroups();g.applyMatrix4(m.matrix);geos.push(g);});
          var merged=null;try{merged=utils.mergeGeometries(geos,false);}catch(e){}geos.forEach(function(g){g.dispose();});if(!merged)return;
          var mat=items[0].material,combined=new THREE.Mesh(merged,mat);combined.castShadow=items.some(function(m){return m.castShadow;});combined.receiveShadow=items.some(function(m){return m.receiveShadow;});bone.add(combined);
          items.forEach(function(m){bone.remove(m);if(m.geometry&&m.geometry.dispose)m.geometry.dispose();if(m.material!==mat&&m.material.dispose)m.material.dispose();});
        });
      });
    }
    function applyShadows(a){a.g.traverse(function(o){if(!o.isMesh)return;if(o.userData.npcOriginalShadow===undefined)o.userData.npcOriginalShadow=!!o.castShadow;o.castShadow=!shadowLite&&o.userData.npcOriginalShadow;});}
    function actor(i){
      if(pool[i])return pool[i];var model=opts.makeModel(scale,PALETTES[i%PALETTES.length],i);if(!model||!model.group)throw Error('Invalid NPC model');
      var a={g:model.group,parts:model.parts||{},i:i,hold:0,blocked:0,t:0};compactRig(a.parts);a.g.scale.setScalar(scale);a.g.name='LivingWorld NPC '+i;a.g.visible=false;container.add(a.g);a.props=accessories(a);a.wardrobe=residentWardrobe(a);
      // Private copies ensure a reused/cached model material cannot recolor the hero.
      if(a.parts.outfits&&a.parts.outfits.scarf)a.parts.outfits.scarf.traverse(function(m){if(m.isMesh&&m.material&&m.material.color)m.material=m.material.clone();});
      applyShadows(a);pool.push(a);return a;
    }
    function style(a,s){
      var p=a.props,parts=a.parts,role=s.role;['bag','rod','umbrella','ledger'].forEach(function(k){p[k].visible=false;});p.weights.forEach(function(w){w.visible=false;});
      var outfits=parts.outfits||{};Object.keys(outfits).forEach(function(k){outfits[k].visible=false;});
      var accent=roleColor(role,a.i),dress=dressResident(a,role,accent);
      if(outfits.scarf){outfits.scarf.visible=true;outfits.scarf.traverse(function(m){if(m.isMesh&&m.material&&m.material.color)m.material.color.setHex(accent);});if(parts.conceptScarf)parts.conceptScarf.visible=false;}
      else if(parts.conceptScarf)parts.conceptScarf.visible=true;
      if(outfits.cap&&!dress.head&&role==='trainer'){outfits.cap.visible=true;outfits.cap.traverse(function(o){if(o.isMesh&&o.material&&o.material.color){o.material.color.setHex(role==='fisher'?0xf4bd4d:role==='nightWatch'?0x8162a3:role==='trainer'?0xef8540:0x7a90b5);}});}
      if(outfits.shades&&role==='gamer')outfits.shades.visible=true;
      p.bag.visible=role==='courier';p.rod.visible=role==='fisher';p.ledger.visible=role==='banker'||role==='merchant'||role==='boardClerk'||role==='boardReader';
      p.weights.forEach(function(w){w.visible=s.activity==='strength';});
      p.umbrella.visible=!room&&weather==='Rain'&&s.activity==='walk'&&a.i%2===0;
      if(parts.flame)parts.flame.visible=false;
      a.g.userData.npc={role:role,activity:s.activity,section:s.section||null,accent:accent,palette:PALETTES[a.i%PALETTES.length].id,wardrobe:dress.body,headwear:dress.head};
    }
    function setActor(a,s){
      a.spec=s;a.role=s.role;a.activity=s.activity;a.activityAge=0;a.carrying=false;a.cycleCount=0;a.greetTime=0;a.itinerary=s.itinerary||null;a.stageIndex=0;a.roomPath=[];a.roomPathIndex=0;a.dwell=0;a.stageMode='walk';a.retryIn=0;a.exited=false;a.outdoorShelter=0;a.mount=null;a.seatLocal=null;a.route=s.route||[];a.routeIndex=0;a.direction=1;a.hold=0;a.blocked=0;a.t=(a.i+1)*.73;a.baseY=s.seat||0;
      var p=point(s.p||a.route[0]||{x:0,z:0});if(room)p=localToWorld(room,p);a.g.position.set(p.x,room?0:surface(p.x,p.z),p.z);a.g.rotation.y=s.yaw||0;
      if(a.route.length){a.routeIndex=Math.min(a.route.length-1,s.startIndex||0);var at=a.route[a.routeIndex];a.g.position.set(at.x,surface(at.x,at.z),at.z);a.routeIndex=Math.min(a.route.length-1,a.routeIndex+1);}
      a.inactive=false;a.rendered=true;a.g.visible=true;style(a,s);
    }
    function outdoorSpecs(limit){
      var locs=locations(),trails=locs.map(function(l){return {id:l.id,door:point(l.door),route:safeTrail(opts.pathFor?opts.pathFor(l):[l.pos,l.door],locs)};}).filter(function(r){return r.route.length;});
      var specs=[],occupied=[],roles=['courier','guest','customer','shopper','nightWatch','creator','supporter'];
      if(weather==='Rain'||weather==='Freezing')trails.sort(function(a,b){return Number(['bank','market','hangout'].includes(b.id))-Number(['bank','market','hangout'].includes(a.id));});
      function available(p){return outsideFree(p,locs)&&!(outdoorSeatReserved&&dist(p,outdoorSeatReserved)<.75)&&!(currentPlayer&&finitePoint(currentPlayer)&&dist(p,currentPlayer)<.85)&&!occupied.some(function(q){return dist(p,q)<.80;});}
      function put(s,p){if(!available(p))return false;occupied.push(p);specs.push(s);return true;}
      // Keep the shared plaza populated, but don't spawn in destination entrances.
      var walkingCount=Math.max(1,limit-(phase==='night'||weather==='Rain'?0:1));
      for(var i=0;i<walkingCount&&trails.length;i++){
        var tr=trails[(i+(day-1))%trails.length],ratio=tr.id==='home'?.80:.34+((i*3)%5)*.10;
        var preferred=Math.min(tr.route.length-2,Math.floor(tr.route.length*ratio)),indices=tr.route.map(function(_,j){return j;}).filter(function(j){return j<tr.route.length-1;}).sort(function(a,b){return Math.abs(a-preferred)-Math.abs(b-preferred);});var start=indices.find(function(j){return available(tr.route[j]);});if(start==null)continue;put({role:phase==='night'&&i===0?'nightWatch':roles[i%roles.length],activity:'walk',route:tr.route,startIndex:start,shelterDoor:['bank','market','hangout'].includes(tr.id)&&dist(tr.route[tr.route.length-1],tr.door)<.30},tr.route[start]);
      }
      if(specs.length<limit&&phase!=='night'&&weather!=='Rain'){
        if(day%3===0&&put({role:'fisher',activity:'fish',p:[12,-6.45],seat:0,yaw:Math.PI},{x:12,z:-6.45})){}
        else put({role:'restingGuest',activity:'sit',p:[5.5,6.0],seat:.615,yaw:.1},{x:5.5,z:6.0});
      }
      if(limit>=5&&phase==='afternoon'&&weather==='Snow'&&specs.length>=4){
        var pa={x:4.1,z:5.35},pb={x:4.95,z:5.35};
        if(available(pa)&&available(pb)){specs[specs.length-1]={role:'socialGuestA',activity:'wave',p:pa,yaw:Math.PI/2};specs[specs.length-2]={role:'socialGuestB',activity:'wave',p:pb,yaw:-Math.PI/2};occupied.push(pa,pb);}
      }
      // Board attendant is placed beside the physical gig board, never on its door marker.
      if(limit>=3&&phase==='afternoon'&&weather!=='Rain'){
        var board=locs.find(function(l){return l.id==='gigs';});if(board){var p={x:board.door[0]+.85,z:board.door[1]+.7};if(available(p)&&specs.length){specs[0]={role:'boardClerk',activity:'desk',p:p,yaw:.6,section:'gigs',id:'gigs',approach:board.door};occupied.push(p);
          // One reader stands alongside the clerk when budget permits, not in the doorway.
          var q={x:p.x+.8,z:p.z-.35};if(limit>=4&&available(q)&&specs.length>=3)specs[1]={role:'boardReader',activity:'browse',p:q,yaw:Math.atan2(p.x-q.x,p.z-q.z)};}}
      }
      return specs;
    }
    function roomSpecs(limit){
      var specs=indoorSpecs(room.userData.id,room.userData.floor||1).slice(0,limit).map(function(s){return Object.assign({},s);}),occupied=[];if(currentPlayer&&finitePoint(currentPlayer))occupied.push(worldToLocal(room,currentPlayer));if(seatReserved)occupied.push(point(seatReserved));
      // Keep the indoor interaction corridor open and station staff only in occupied furniture zones.
      return specs.filter(function(s,i){
        if((s.equipment||s.activity)===reserved){s.equipment=null;s.activity='idle';s.fixed=false;s.p=reserved==='treadmill'?[-1.6,2.2]:[-1.6,1.2];delete s.seat;}
        if(!s.section){var plan=s.equipment==='strength'?strengthPlan(room):itineraryFor(room.userData.id,room.userData.floor||1,i,s.role);if(plan){s.itinerary=plan;s.activity='walk';s.fixed=false;s.p=plan[0].p;delete s.seat;}}
        var p=point(s.p);if(!s.fixed){var safe=nearestRoomSafe(room,p,occupied);if(!safe)return false;s.p=safe; p=safe;}
        else if(s.role==='merchant'&&room.userData.id==='hangout') { // a shopkeeper is on the customer-accessible side of the shelf
          var safe=nearestRoomSafe(room,p,occupied);if(safe){p=safe;s.p=safe;}
        }
        occupied.push(p);return true;
      });
    }
    function rebuild(limit){
      var specs=room?roomSpecs(limit):outdoorSpecs(limit);active=[];
      pool.forEach(function(a){a.g.visible=false;a.rendered=false;a.inactive=true;});
      specs.forEach(function(s,i){var a=actor(i);setActor(a,s);active.push(a);});
      cap=limit;
    }
    function playerPos(player){return player&&(player.position||player);}
    function tooNear(p,a,player){
      if(player&&finitePoint(player)&&dist(p,player)<.64)return true;
      if(!room&&outdoorSeatReserved&&dist(p,outdoorSeatReserved)<.75)return true;
      return active.some(function(other){return other!==a&&!other.inactive&&!other.exited&&dist(p,other.g.position)<.53;});
    }
    function move(a,dt,player){
      if(a.activity!=='walk'||a.route.length<2||a.greetTime>0)return false;
      if(a.outdoorShelter>0){a.outdoorShelter=Math.max(.001,a.outdoorShelter-dt);if(a.outdoorShelter<=.001&&!tooNear(a.g.position,a,player)){a.outdoorShelter=0;a.exited=false;a.hold=.35;}return false;}
      if(a.hold>0){a.hold-=dt;return false;}
      var to=a.route[a.routeIndex],p=a.g.position,d=dist(p,to);
      if(d<.035){a.routeIndex+=a.direction;if(a.routeIndex<0||a.routeIndex>=a.route.length){var atPublicDoor=a.routeIndex>=a.route.length&&a.spec.shelterDoor&&(weather==='Rain'||weather==='Freezing');a.direction*=-1;a.routeIndex=clamp(a.routeIndex,0,a.route.length-1);a.hold=.5+(a.i%3)*.3;if(atPublicDoor){a.outdoorShelter=2.5+(a.i%3)*.75;a.exited=true;}}return false;}
      var speed=WALK_SPEED*(weather==='Rain'?.92:weather==='Freezing'?.88:1)*(a.role==='courier'?1.14:1),step=Math.min(d,speed*dt);
      var next={x:p.x+(to.x-p.x)*step/d,z:p.z+(to.z-p.z)*step/d};
      if(!outsideFree(next,locations())||tooNear(next,a,player)){a.blocked+=dt;if(a.blocked>1.1){a.blocked=0;a.direction*=-1;a.routeIndex=clamp(a.routeIndex+a.direction,0,a.route.length-1);a.hold=.25+a.i*.06;}return false;}
      a.blocked=0;var yaw=Math.atan2(to.x-p.x,to.z-p.z),delta=((yaw-a.g.rotation.y+Math.PI*3)%TAU)-Math.PI;a.g.rotation.y+=delta*Math.min(1,dt*10);a.g.position.x=next.x;a.g.position.z=next.z;return true;
    }
    function roomAvoid(a,player){var avoid=[];if(player&&finitePoint(player)){var p=worldToLocal(room,player);p.radius=.63;avoid.push(p);}active.forEach(function(v){if(v!==a&&!v.inactive&&!v.exited){var p=worldToLocal(room,v.g.position);p.radius=.54;avoid.push(p);}});return avoid;}
    function seatAvailable(a,seat,player){if(sameSeat(seatReserved,seat)||sameSeat(seatRequested,seat))return false;var at=localToWorld(room,point(seat));return !tooNear(at,a,player)&&!active.some(function(v){return v!==a&&!v.inactive&&sameSeat(v.seatLocal,seat);});}
    function nextStage(a){if(a.itinerary[a.stageIndex].kind==='trade')a.carrying=true;if(a.itinerary[a.stageIndex].kind==='depart')a.carrying=false;a.activityAge=0;a.stageIndex=(a.stageIndex+1)%a.itinerary.length;a.stageMode='walk';a.roomPath=[];a.roomPathIndex=0;a.blocked=0;a.dwell=0;a.retryIn=0;a.activity='walk';a.g.userData.npc.activity='walk';delete a.spec.seat;}
    function goalFor(a,stage,avoid){
      // Station goals stay out of the main entry/exit corridor and reserved player interaction point.
      var target=point(stage.p),safe=nearestRoomSafe(room,target,avoid);return safe||target;
    }
    function beginUnmount(a,force){
      var target=a.mountApproach;if(!target)return false;var at=localToWorld(room,target);
      if(!force&&tooNear(at,a,currentPlayer))return false;
      a.mount={from:{x:a.g.position.x,z:a.g.position.z},to:at,t:0,out:true};a.stageMode='unmount';return true;
    }
    function yieldToPlayer(a,dt,player){
      if(!player||a.exited||a.mount||a.stageMode==='seated'||dist(a.g.position,player)>=.64)return false;
      var start=worldToLocal(room,a.g.position),old=dist(a.g.position,player),best=null,bestDistance=old;
      [[.35,0],[-.35,0],[0,.35],[0,-.35],[.35,.35],[-.35,.35],[.35,-.35],[-.35,-.35]].forEach(function(v){var local={x:start.x+v[0],z:start.z+v[1]},at=localToWorld(room,local),d=dist(at,player);
        if(d>bestDistance&&roomFree(room,local,.23)&&roomFree(room,{x:(local.x+start.x)/2,z:(local.z+start.z)/2},.23)&&!active.some(function(other){return other!==a&&!other.inactive&&!other.exited&&dist(at,other.g.position)<.54;})){best=at;bestDistance=d;}});
      if(!best)return false;var d=dist(a.g.position,best),step=Math.min(d,.94*dt);if(d<.001)return false;var nx=a.g.position.x+(best.x-a.g.position.x)*step/d,nz=a.g.position.z+(best.z-a.g.position.z)*step/d;
      if(dist({x:nx,z:nz},player)<=old)return false;a.g.position.x=nx;a.g.position.z=nz;a.g.rotation.y=Math.atan2(best.x-nx,best.z-nz);a.roomPath=[];a.roomPathIndex=0;a.stageMode='walk';a.activity='walk';return true;
    }
    function moveIndoor(a,dt,player){
      if(!a.itinerary||a.greetTime>0)return false;
      if(yieldToPlayer(a,dt,player))return true;
      var mode=a.stageMode,stage=a.itinerary[a.stageIndex];
      if(a.mount){var m=a.mount;m.t=clamp(m.t+dt/.30,0,1);a.g.position.x=m.from.x+(m.to.x-m.from.x)*m.t;a.g.position.z=m.from.z+(m.to.z-m.from.z)*m.t;
        if(m.t>=1){a.mount=null;if(m.out){a.seatLocal=null;delete a.spec.seat;nextStage(a);}else{a.stageMode='seated';a.activityAge=0;a.activity=stage.activity||'sit';a.spec.seat=stage.height||.4;a.g.rotation.y=stage.yaw||0;a.dwell=stage.dwell||2.5;a.g.userData.npc.activity=a.activity;}}return false;}
      if(a.exited){a.dwell-=dt;if(a.dwell<=0&&!tooNear(a.g.position,a,player)){
        // On each departure, alternate a lounge/café chair when a second physical slot is free.
        if(a.role!=='gamer'){var sitStage=a.itinerary.find(function(v){return v.kind==='seat';}),chairs=SEATS['hangout:'+room.userData.floor]||[];
          if(sitStage&&room.userData.id==='hangout'&&chairs.length>1){var alternate=chairs.slice(0,2).find(function(p){return !sameSeat(p,sitStage.seat)&&seatAvailable(a,p,player);});
            if(alternate){sitStage.seat=alternate.slice();if(room.userData.floor===1){sitStage.p=alternate[0]>0?[2.1,.35]:[-2.4,1.6];sitStage.yaw=alternate[0]>0?Math.PI:Math.PI/2;}else{sitStage.p=alternate[0]>0?[1.8,1.05]:[-1.6,1.0];sitStage.yaw=Math.PI;}}}}
        a.exited=false;a.rendered=true;a.g.visible=true;nextStage(a);}return false;}
      if(mode==='dwell'||mode==='seated'){a.dwell-=dt;if(a.dwell>0&&!(a.seatLocal&&(sameSeat(seatReserved,a.seatLocal)||sameSeat(seatRequested,a.seatLocal))))return false;
        if(mode==='seated'){if(!beginUnmount(a,false))a.dwell=.4;}else if(stage.kind==='depart'){a.exited=true;a.g.visible=false;a.rendered=false;a.stageMode='departed';a.dwell=1.1+(a.i%3)*.45;}else nextStage(a);return false;}
      if(!a.roomPath.length){if(a.retryIn>0){a.retryIn=Math.max(0,a.retryIn-dt);return false;}if(stage.kind==='seat'&&!seatAvailable(a,stage.seat,player)){nextStage(a);return false;}
        var avoid=roomAvoid(a,player),start=worldToLocal(room,a.g.position),goal=goalFor(a,stage,avoid);a.roomPath=roomPath(room,start,goal,avoid);a.roomPathIndex=a.roomPath.length>1?1:0;a.mountApproach=goal;
        if(!a.roomPath.length){a.blocked+=.30;a.retryIn=.30;if(a.blocked>1.4)nextStage(a);return false;}}
      var nextLocal=a.roomPath[a.roomPathIndex],to=localToWorld(room,nextLocal),cur=a.g.position,d=dist(cur,to);
      if(d<.035){a.roomPathIndex++;if(a.roomPathIndex>=a.roomPath.length){a.roomPath=[];a.blocked=0;
          if(stage.kind==='seat'){
            if(!seatAvailable(a,stage.seat,player)){nextStage(a);return false;}
            a.seatLocal=stage.seat.slice();a.mountApproach=worldToLocal(room,cur);a.mount={from:{x:cur.x,z:cur.z},to:localToWorld(room,point(stage.seat)),t:0,out:false};a.stageMode='mount';a.activity='sit';a.spec.seat=stage.height||.4;
          }else{a.activity=stage.kind==='arrive'||stage.kind==='depart'?'idle':stage.kind;if(a.activity==='pushup'&&!proneClear(room,worldToLocal(room,cur),player,a))a.activity='stretch';a.g.userData.npc.activity=a.activity;a.g.rotation.y=stage.yaw||0;a.stageMode='dwell';a.dwell=(stage.dwell||1)*(1+((day+a.i+a.cycleCount)%3)*.08);if(stage.kind==='depart')a.cycleCount++;}
        }return false;}
      var speed=.94*(phase==='night'?.86:1),step=Math.min(d,speed*dt),next={x:cur.x+(to.x-cur.x)*step/d,z:cur.z+(to.z-cur.z)*step/d},local=worldToLocal(room,next);
      if(!roomFree(room,local,.23)||tooNear(next,a,player)){a.blocked+=.25;a.retryIn=.25;a.roomPath=[];a.roomPathIndex=0;if(a.blocked>1.6)nextStage(a);return false;}
      a.blocked=0;var yaw=Math.atan2(to.x-cur.x,to.z-cur.z),delta=((yaw-a.g.rotation.y+Math.PI*3)%TAU)-Math.PI;a.g.rotation.y+=delta*Math.min(1,dt*10);cur.x=next.x;cur.z=next.z;return true;
    }
    // A standing stretch/strength zone is on clear gym flooring; only enable a
    // horizontal floor exercise when its entire footprint clears tracked furniture.
    function proneClear(r,p,player,a){var sx=r.userData.sx||1,sz=r.userData.sz||1;for(var dx=-.42;dx<=.42;dx+=.21)for(var dz=0;dz<=.96;dz+=.24){var q={x:p.x+dx/sx,z:p.z+dz/sz};if(!roomFree(r,q,.04)||tooNear(localToWorld(r,q),a,player))return false;}return true;}
    function strengthPlan(r){
      var preferred={x:-2.5,z:2.5},safe=nearestRoomSafe(r,preferred,[])||preferred;
      var floor=null;for(var x=-2.5;x<=-1.1;x+=.15)for(var z=.15;z<=1.05;z+=.15){var c={x:x,z:z};if(roomFree(r,c,.58)&&roomFree(r,{x:x,z:z-.45},.37)&&roomFree(r,{x:x,z:z+.45},.37)){floor=c;break;}if(floor)break;}
      var out=[{kind:'strength',p:[safe.x,safe.z],dwell:4,yaw:0},{kind:'stretch',p:[safe.x,safe.z],dwell:2,yaw:0}];
      if(floor)out.push({kind:'pushup',p:[floor.x,floor.z],dwell:3,yaw:0});
      out.push({kind:'rest',p:[safe.x,safe.z],dwell:2,yaw:0});return out;
    }
    function activityVariation(a,dt,reduced){
      if(reduced)return;a.activityAge+=dt;
      if(a.spec.equipment==='treadmill'&&!a.itinerary){var t=a.activityAge%12;a.activity=t<8?'treadmill':t<10?'stretch':'rest';a.g.userData.npc.activity=a.activity;}
      if(a.stageMode==='seated'&&a.role==='supporter'){var t=a.activityAge%5;a.activity=t<1.7?'cheer':t<3.3?'celebrate':'disappointed';a.g.userData.npc.activity=a.activity;}
    }
    function pose(a,dt,moving,reduced){
      var p=a.parts,t=a.t+=dt,activity=a.activity,seat=a.spec.seat||0,hip=.9*scale,sitting=['sit','cheer','games','celebrate','disappointed'].includes(activity),running=activity==='treadmill';
      a.g.rotation.x=0;a.g.rotation.z=0;a.props.weights.forEach(function(w){w.visible=activity==='strength';});a.props.bag.visible=a.role==='courier'||(a.role==='shopper'&&a.carrying);a.props.ledger.visible=!!a.spec.section||a.role==='boardReader'||(a.role==='customer'&&a.carrying);
      var swing=reduced?0:(moving||running?Math.sin(t*(running?14:8))*.72:Math.sin(t*2.1)*.045);
      if(p.armL){p.armL.rotation.x=swing;p.armL.rotation.z=-.27;}
      if(p.armR){p.armR.rotation.x=-swing;p.armR.rotation.z=.27;}
      if(p.legL){p.legL.rotation.x=moving||running?swing*.87:0;}
      if(p.legR){p.legR.rotation.x=moving||running?-swing*.87:0;}
      if(sitting){if(p.legL)p.legL.rotation.x=-Math.PI/2;if(p.legR)p.legR.rotation.x=-Math.PI/2;}
      if(activity==='desk'||activity==='games'||activity==='fish'||activity==='trade'||activity==='browse'){if(p.armL)p.armL.rotation.x=-.44-(reduced?0:.08*Math.sin(t*3.3));if(p.armR)p.armR.rotation.x=-.58-(reduced?0:.10*Math.sin(t*3.9));}
      if(activity==='strength'){var lift=reduced?-.7:-.60-Math.abs(Math.sin(t*2.0))*1.3;if(p.armL)p.armL.rotation.x=lift;if(p.armR)p.armR.rotation.x=lift;}
      if(activity==='cheer'||activity==='celebrate'||activity==='wave'||a.greetTime>0){var wave=reduced?-.5:-.6-Math.max(0,Math.sin(t*(a.greetTime>0?8:1.6)))*.95;if(p.armR)p.armR.rotation.x=wave;if((activity==='cheer'||activity==='celebrate')&&p.armL)p.armL.rotation.x=wave*.8;}
      if(activity==='stretch'){if(p.armL)p.armL.rotation.z=-1.35;if(p.armR)p.armR.rotation.z=1.35;}
      if(activity==='disappointed'){if(p.armL)p.armL.rotation.x=-1.15;if(p.armR)p.armR.rotation.x=-1.15;}
      if(p.head){p.head.rotation.z=reduced?0:Math.sin(t*.9)*.045;p.head.rotation.x=activity==='disappointed'?.24:0;}
      if(p.eyes)(p.eyes||[]).forEach(function(e,i){
        var happy=activity==='cheer'||activity==='celebrate'||activity==='wave'||a.greetTime>0,down=activity==='disappointed',focused=activity==='desk'||activity==='trade'||activity==='strength';
        e.scale.y=!reduced&&t%4.5>4.33?.13:happy?.68:down?.75:focused?.90:1;
        e.rotation.z=happy?(i?-.10:.10):down?(i?.14:-.14):0;
      });
      var floor=room?0:surface(a.g.position.x,a.g.position.z);
      a.g.position.y=floor+(a.spec.platform||0)+(sitting?Math.max(0,seat-hip):running||activity==='fish'||a.spec.equipment==='treadmill'?seat:0)+(moving||running?reduced?0:Math.abs(swing)*.04:0);
      if(activity==='pushup'){a.g.rotation.x=Math.PI/2-.12;a.g.position.y=.23+(reduced?0:.045*Math.sin(t*4));if(p.armL)p.armL.rotation.x=-1.3;if(p.armR)p.armR.rotation.x=-1.3;}
      if(!room&&weather==='Freezing'&&!reduced&&!moving&&p.torso)p.torso.rotation.z=Math.sin(t*17)*.015;else if(p.torso)p.torso.rotation.z=0;
    }
    function update(dt,state){
      state=state||{};dt=clamp(Number(dt)||.016,.001,.12);var raw=clamp(Number(state.frameDt)||dt,.001,.5);elapsed+=raw;
      // Use the real frame duration (animation dt may be clamped), degrade within five
      // slow frames, and recover only after sustained fast frames to avoid oscillation.
      avg=avg*.8+raw*.2;frameMean=avg;
      if(raw>.05){slowFrames++;fastSeconds=0;if(slowFrames>=5)qualityLevel=2;else if(slowFrames>=3)qualityLevel=Math.max(qualityLevel,1);}
      else{slowFrames=Math.max(0,slowFrames-1);if(raw<.035){fastSeconds+=raw;if(fastSeconds>6&&qualityLevel>0){qualityLevel--;fastSeconds=0;}}else fastSeconds=0;}
      if(!state.playing){container.visible=false;return;}container.visible=true;if(seatRequested){seatRequestAge+=raw;if(seatRequestAge>3.5)seatRequested=null;}
      var nextRoom=state.room||null,roomChanged=nextRoom!==room;if(roomChanged){room=nextRoom;reserved=false;seatReserved=null;seatRequested=null;outdoorSeatReserved=null;}
      day=Number(state.day)||1;phase=state.phase||'morning';weather=state.weather||'Snow';currentPlayer=playerPos(state.player);
      var width=typeof opts.viewportWidth==='function'?opts.viewportWidth():900,base=capFor(width,.02,!!room),desired=qualityLevel===2?2:Math.max(2,base-qualityLevel);
      var lite=width<768||!!state.graphicsLow;if(lite!==shadowLite){shadowLite=lite;pool.forEach(applyShadows);}
      if(!room&&(phase==='night'||weather==='Rain'||weather==='Freezing'))desired=Math.max(2,desired-1);
      var key=(room?room.userData.id+':'+room.userData.floor:'out')+':'+day+':'+phase+':'+weather;
      if(roomChanged||key!==lastKey||!active.length&&lastSpec!==key||desired<cap||(desired>cap&&elapsed>5)){
        lastKey=key;lastSpec=key;rebuild(desired);elapsed=0;cullAge=.25;pool.forEach(applyShadows);
      }
      var player=playerPos(state.player),cam=state.camera;
      cullAge+=raw;var recull=cullAge>=.18;if(recull)cullAge=0;
      if(recull&&cam&&cam.isCamera)cam.updateMatrixWorld();
      active.forEach(function(a){
        if(a.inactive)return;if(a.greetTime>0)a.greetTime=Math.max(0,a.greetTime-dt);var moving=!state.reducedMotion&&(room?moveIndoor(a,dt,player):move(a,dt,player));if(a.exited){a.g.visible=false;a.rendered=false;return;}
        if(recull||!cam){var visible=true;if(cam&&cam.isCamera){var v=new THREE.Vector3(a.g.position.x,a.g.position.y+.48,a.g.position.z).project(cam);visible=v.x> -1.16&&v.x<1.16&&v.y> -1.22&&v.y<1.22&&v.z>=-1&&v.z<=1;}
          a.rendered=visible;a.g.visible=visible;}
        activityVariation(a,dt,!!state.reducedMotion);if(a.rendered)pose(a,dt,moving,!!state.reducedMotion);
        else {a.t+=dt;if(!room&&a.activity==='walk')a.g.position.y=surface(a.g.position.x,a.g.position.z);}
      });
    }
    function interact(raycaster){
      if(!raycaster||!container.visible||!active.length)return null;
      container.updateMatrixWorld(true);
      var hits=raycaster.intersectObjects(active.filter(function(a){return !a.inactive&&!a.exited&&a.rendered&&a.g.visible;}).map(function(a){return a.g;}),true);
      if(!hits.length)return null;
      var hit=hits.find(function(h){var n=h.object;while(n&&n!==container){if(n.visible===false)return false;n=n.parent;}return true;});if(!hit)return null;
      var g=hit.object;while(g&&g.parent!==container)g=g.parent;
      var a=active.find(function(v){return v.g===g;});if(!a)return null;
      return {role:a.role,section:a.spec.section||null,id:a.spec.id||(room&&room.userData.id)||null,approach:a.spec.approach&&a.spec.approach.slice(),world:[a.g.position.x,a.g.position.z],actorIndex:a.i};
    }
    // Free social acknowledgement: only a nearby, active pedestrian/patron can wave.
    // The player-facing animation stays in the game controller; no economy state is touched.
    function greet(actorRef,player){
      var i=typeof actorRef==='number'?actorRef:actorRef&&actorRef.actorIndex,a=active.find(function(v){return v.i===i&&!v.inactive;});player=playerPos(player)||currentPlayer;
      if(!a||a.spec.section||!player||!finitePoint(player)||dist(a.g.position,player)>1.8||(a.spec.equipment||['treadmill','fish','strength','pushup'].includes(a.activity)))return false;
      a.greetTime=1.35;a.hold=Math.max(a.hold,1.35);a.g.rotation.y=Math.atan2(player.x-a.g.position.x,player.z-a.g.position.z);return true;
    }
    function reserveEquipment(targetRoom,kind){
      if(!room||targetRoom&&targetRoom!==room||room.userData.id!=='hangout'||room.userData.floor!==2||kind&&!['gym','strength','treadmill'].includes(kind))return null;
      var selected=kind==='treadmill'?'treadmill':'strength',preferred=selected==='treadmill'?{x:-2,z:-1.5}:{x:-2.5,z:2.5},spot=roomFree(room,preferred,.20)?preferred:nearestRoomSafe(room,preferred,[]);if(!spot)return null;
      reserved=selected;active.forEach(function(a){var pos=localToWorld(room,spot);if(a.spec.equipment!==selected&&a.activity!==selected&&dist(a.g.position,pos)>=.65)return;var safe=nearestRoomSafe(room,selected==='treadmill'?{x:-1.6,z:2.2}:{x:-1.6,z:1.2},[spot,{x:.5,z:3}]);if(safe){var s=Object.assign({},a.spec,{activity:'idle',p:safe,fixed:false,equipment:null,itinerary:null});delete s.seat;setActor(a,s);}else{a.g.visible=false;a.rendered=false;a.inactive=true;}});
      return [spot.x,spot.z];
    }
    function reserveSeat(targetRoom,seat){
      if(!targetRoom||targetRoom!==room||!Array.isArray(seat))return false;
      var key=room.userData.id==='home'?'home':room.userData.id+':'+room.userData.floor;
      var physical=(room.userData.seats||[]).map(function(s){return s.local;});var valid=(physical.length?physical:SEATS[key]||[]).find(function(p){return sameSeat(p,seat);});if(!valid)return false;
      if(sameSeat(seatReserved,valid))return true;
      var at=localToWorld(room,point(valid)),occupants=active.filter(function(a){return !a.inactive&&!a.exited&&(sameSeat(a.seatLocal,valid)||dist(a.g.position,at)<.57);});
      if(occupants.length){seatRequested=valid.slice();seatRequestAge=0;
        occupants.forEach(function(a){if(sameSeat(a.seatLocal,valid)&&a.stageMode==='seated')a.dwell=0;});return false;}
      seatRequested=null;seatReserved=valid.slice();return true;
    }
    function reserveOutdoorSeat(worldPoint){var p=point(worldPoint);if(room||!finitePoint(p)||![[5.5,6],[8,-5],[-3,9]].some(function(q){return dist(p,point(q))<.1;}))return false;if(active.some(function(a){return !a.inactive&&!a.exited&&dist(p,a.g.position)<.75;}))return false;outdoorSeatReserved=p;return true;}
    function releaseSeat(){seatReserved=null;seatRequested=null;outdoorSeatReserved=null;}
    function releaseEquipment(){if(!reserved)return;reserved=false;if(room&&room.userData.id==='hangout'&&room.userData.floor===2)rebuild(cap||3);}
    function dispose(){
      scene.remove(container);var geos=new Set(),materials=new Set();pool.forEach(function(a){a.g.traverse(function(o){if(o.isMesh){if(o.geometry)geos.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){if(m)materials.add(m);});}});});
      geos.forEach(function(g){if(g.dispose)g.dispose();});materials.forEach(function(m){if(m.dispose)m.dispose();});pool=[];active=[];
    }
    return {update:update,interact:interact,greet:greet,reserveEquipment:reserveEquipment,reserveGym:function(){return reserveEquipment(room,'gym');},releaseGym:releaseEquipment,releaseEquipment:releaseEquipment,reserveSeat:reserveSeat,reserveOutdoorSeat:reserveOutdoorSeat,releaseSeat:releaseSeat,actorGroups:function(){return active.filter(function(a){return !a.inactive&&!a.exited&&a.rendered&&a.g.visible;}).map(function(a){return a.g;});},dispose:dispose,snapshot:function(){return {day:day,phase:phase,weather:weather,cap:cap,room:room&&room.userData.id||null,reserved:reserved,pool:pool.length,qualityLevel:qualityLevel,frameMean:frameMean,seatReserved:seatReserved&&seatReserved.slice(),renderedCount:active.filter(function(a){return !a.inactive&&!a.exited&&a.rendered;}).length,active:active.filter(function(a){return !a.inactive;}).map(function(a){return {role:a.role,activity:a.activity,x:a.g.position.x,y:a.g.position.y,z:a.g.position.z,section:a.spec.section||null,rendered:!!a.rendered,stage:a.itinerary&&a.itinerary[a.stageIndex]?.kind||null,mode:a.stageMode,exited:!!a.exited,sheltering:a.outdoorShelter>0,seat:a.seatLocal&&a.seatLocal.slice(),pathLength:a.roomPath?.length||0,carrying:!!a.carrying,equipment:a.spec.equipment||null};})};}};
  }
  var api={create:create,outsideFree:outsideFree,safeTrail:safeTrail,clearSegment:clearSegment,roomFree:roomFree,nearestRoomSafe:nearestRoomSafe,localToWorld:localToWorld,worldToLocal:worldToLocal,roomDistance:roomDistance,roomPath:roomPath,itineraryFor:itineraryFor,capFor:capFor,indoorSpecs:indoorSpecs};root.YetiNPCs=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
