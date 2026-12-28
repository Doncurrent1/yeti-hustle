/* Yeti Hustle — static, reference-derived outdoor prop accents. All decorative.
   No road changes, picking targets, collisions, economy, quests or game RNG. */
(function(root,factory){'use strict';var api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.YetiWorldProps=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
  var REF={
    berry:'art/05_Vegetation.png — red berry shrub',shrub:'art/05_Vegetation.png — snow-covered shrub',grass:'art/05_Vegetation.png — dry/cold grasses',flowers:'art/05_Vegetation.png — alpine flowers',birch:'art/05_Vegetation.png — silver birch',sapling:'art/05_Vegetation.png — young spruce / fir',pine:'art/05_Vegetation.png — mountain pine',
    snowbank:'art/06_Terrain.png — small snowbanks',crystal:'art/06_Terrain.png — ice formations',boulder:'art/06_Terrain.png — small boulders',reeds:'art/07_Water.png — reed riverbank',pebbles:'art/07_Water.png — pebbled shoreline',
    signpost:'art/04_Trails_and_crossings.png; art/08_Street_furniture.png — trail signs',bridgeDetail:'art/04_Trails_and_crossings.png — snow-capped posts',
    planter:'art/08_Street_furniture.png — wooden box, stone bowl and barrel planters',mailbox:'art/08_Street_furniture.png — red mailbox',bins:'art/08_Street_furniture.png — waste and recycle bins',mapKiosk:'art/08_Street_furniture.png — map kiosk',hangingSign:'art/08_Street_furniture.png — hanging café / bed signs',curvedBench:'art/08_Street_furniture.png — curved seat',cafe:'art/08_Street_furniture.png — table and chairs',bollards:'art/08_Street_furniture.png — chained bollards',bikeRack:'art/08_Street_furniture.png — bike rack',lantern:'art/08_Street_furniture.png — twin lantern',
    campfire:'art/09_Interactive_props.png — campfire kettle tripod/log seats',delivery:'art/09_Interactive_props.png — delivery crates',woodcutting:'art/09_Interactive_props.png — stump/axe/log pile',chest:'art/09_Interactive_props.png — closed cosmetic chest',dockGear:'art/09_Interactive_props.png — fishing dock rod/bucket/tackle'
  };
  var COLORS={wood:0xaa6939,dark:0x573e36,warm:0xd99b5c,snow:0xf3f2ff,ice:0x79d9ec,iceLight:0xbdeefa,stone:0x9396b1,stoneDark:0x777d9a,pine:0x365d4e,green:0x587b53,greenLight:0x71985d,berry:0xcc493c,branch:0x8b543c,metal:0x62717e,amber:0xffcf77,grass:0xb7a363};
  function rng(seed){var x=seed>>>0;return function(){x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
  function finite(n){return Number.isFinite(n);}
  function point(p){return Array.isArray(p)?{x:p[0],z:p[1]}:{x:p.x,z:p.z};}
  function segmentDistance(x,z,a,b){var dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;if(!len)return Math.hypot(x-a.x,z-a.z);var q=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len));return Math.hypot(x-(a.x+dx*q),z-(a.z+dz*q));}
  function lineDistance(x,z,line){var d=Infinity;for(var i=1;i<line.length;i++)d=Math.min(d,segmentDistance(x,z,line[i-1],line[i]));return d;}
  function ellDistance(x,z,l){return Math.hypot((x-l.x)/l.rx,(z-l.z)/l.rz);}
  function create(options){
    options=options||{};var T=options.THREE,town=options.town||options.scene;if(!T||!town)throw new Error('World props require THREE and town');
    var mobile=!!(typeof options.isMobile==='function'?options.isMobile():options.isMobile), random=rng(options.seed||0x50524f50), h=typeof options.terrainHeight==='function'?options.terrainHeight:function(){return 0;};
    var root=new T.Group();root.name='approved-outdoor-prop-accents';town.add(root);root.userData.decorativeOnly=true;
    var placements=[], manifest={}, geometry={}, batches={}, shapes={}, disposed=false;
    var locations=options.locations||[], trails=(options.trails||[]).filter(p=>p.length>1).map(sample), river=sample(options.riverPoints||[[-18,-24],[-16,-20],[-15,-15],[-9,-9],[-6,1],[-10,10],[-6,24]]), bridges=options.bridgeSurfaces||[];
    var water=options.waterBounds||{}, lake=water.lake||{x:12,z:-7,rx:3.7,rz:2.775}, dock=water.dock||{x:12,z:-4.45,y:.16}, riverHalf=water.riverHalfWidth||.95;
    var reserved=[[-8,0,1.15],[3,4,1.35],[5.5,6,.95],[8,-5,.95],[-3,9,.95],[-9,-1,.65],[1,9,.65],[5,-8,.65],[8,3,.65],[-5,10,.65],[-13.8,0,.55],[-12.5,.8,.55],[-11.3,.6,.55],[-4.8,-13,.55],[-4.7,-11.8,.55],[-3.6,-11,.55],[13.8,5.2,.55],[15.1,5,.55],[16.3,4.2,.55]].map(a=>({x:a[0],z:a[1],r:a[2]}));
    (options.reserved||[]).concat(options.forestPositions||[]).forEach(function(p){if(Array.isArray(p))p={x:p[0],z:p[1],r:p[2]};if(finite(p.x)&&finite(p.z))reserved.push({x:p.x,z:p.z,r:Math.max(.18,Math.min(4,p.r||.5))});});
    bridges.forEach(function(b){reserved.push({x:b.x,z:b.z,r:2.15});});
    function sample(points){var pts=points.map(point);if(pts.length<3)return pts;var curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p.x,0,p.z)));return curve.getPoints(Math.max(40,pts.length*15)).map(v=>({x:v.x,z:v.z}));}
    function ground(x,z){var y=h(x,z);return finite(y)?y:0;}
    function valid(x,z,r,allow){
      allow=allow||{};if(!finite(x)||!finite(z)||Math.abs(x)+r>20.7||Math.abs(z)+r>20.7)return false;
      if(locations.some(function(l){var p=point(l.pos||l),spec=l.footprint||{},yaw=spec.yaw||0,dx=x-p.x,dz=z-p.z,localX=Math.cos(yaw)*dx-Math.sin(yaw)*dz,localZ=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
        var w=l.id==='home'?6.1:(spec.w||2*(l.r||2)),d=l.id==='home'?6.1:(spec.d||2*(l.r||2));
        if(Math.abs(localX)<w/2+r+.30&&Math.abs(localZ)<d/2+r+.30)return true;
        if(l.door){var door=point(l.door);if(Math.hypot(x-door.x,z-door.z)<r+1.0)return true;}return false;}))return false;
      if(trails.some(t=>lineDistance(x,z,t)<r+.88))return false;
      if(!allow.water&&lineDistance(x,z,river)<riverHalf+r+.18)return false;
      if(!allow.water&&ellDistance(x,z,{x:lake.x,z:lake.z,rx:lake.rx+r+.1,rz:lake.rz+r+.1})<1)return false;
      if(reserved.some(p=>Math.hypot(x-p.x,z-p.z)<r+p.r+.12))return false;
      if(allow.flat){var base=ground(x,z);if([[r,0],[-r,0],[0,r],[0,-r]].some(p=>Math.abs(ground(x+p[0],z+p[1])-base)>.38))return false;}
      return true;
    }
    function mark(kind,x,z,r,variant,status){var rec={kind:kind,x:+x.toFixed(3),z:+z.toFixed(3),r:r,variant:variant||kind,reference:REF[kind],status:status||'decorative-3d'};placements.push(rec);if(!manifest[kind])manifest[kind]={reference:REF[kind],placed:0,status:rec.status,variants:[]};var m=manifest[kind];m.placed++;if(m.variants.indexOf(rec.variant)<0)m.variants.push(rec.variant);return rec;}
    function add(shape,x,y,z,sx,sy,sz,color,ry,rx,rz){
      if(!shapes[shape])shapes[shape]=[];shapes[shape].push({x:x,y:y,z:z,sx:sx,sy:sy,sz:sz,color:color,ry:ry||0,rx:rx||0,rz:rz||0});
    }
    function rod(x1,y1,z1,x2,y2,z2,d,color){var v=new T.Vector3(x2-x1,y2-y1,z2-z1), q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()),e=new T.Euler().setFromQuaternion(q);add('cylinder',(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,d,v.length(),d,color,e.y,e.x,e.z);}
    function local(x,z,y,yaw){var c=Math.cos(yaw),s=Math.sin(yaw);return {part:function(shape,px,py,pz,sx,sy,sz,col,ry,rx,rz){add(shape,x+px*c+pz*s,y+py,z-px*s+pz*c,sx,sy,sz,col,yaw+(ry||0),rx,rz);},rod:function(a,b,d,col){rod(x+a[0]*c+a[2]*s,y+a[1],z-a[0]*s+a[2]*c,x+b[0]*c+b[2]*s,y+b[1],z-b[0]*s+b[2]*c,d,col);}};}
    function posNear(x,z,r,allow){if(valid(x,z,r,allow))return [x,z];for(var rings=1;rings<=6;rings++){var rad=rings*.53;for(var i=0;i<12;i++){var a=i/12*Math.PI*2+rings*.31,px=x+Math.cos(a)*rad,pz=z+Math.sin(a)*rad;if(valid(px,pz,r,allow))return [px,pz];}}return null;}
    function scatter(r,allow){for(var i=0;i<180;i++){var x=(random()*2-1)*18.8,z=(random()*2-1)*18.8;if(valid(x,z,r,allow))return [x,z];}return null;}
    function trailSide(r,allow){allow=allow||{};for(var i=0;i<130&&trails.length;i++){var t=trails[Math.floor(random()*trails.length)],k=1+Math.floor(random()*(t.length-2));k=Math.min(t.length-1,k);var a=t[k-1],b=t[k],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,d=(r+1.18+random()*2)*(random()<.5?-1:1),x=b.x-dz/len*d,z=b.z+dx/len*d;if(valid(x,z,r,allow))return [x,z];}return scatter(r,allow);}
    function place(kind,r,builder,preferred,variant,allow){allow=allow||{};var p=preferred?posNear(preferred[0],preferred[1],r,allow):(allow.trail?trailSide(r,allow):scatter(r,allow));if(!p&&preferred)p=trailSide(r,allow);if(!p){if(!manifest[kind])manifest[kind]={reference:REF[kind],placed:0,status:'not-placed-clearance',variants:[]};return false;}
      var x=p[0],z=p[1],y=ground(x,z),yaw=random()*Math.PI*2;builder(local(x,z,y,yaw),yaw);reserved.push({x:x,z:z,r:r});mark(kind,x,z,r,variant);return true;}
    function box(a,x,y,z,w,h,d,col,yaw){a.part('box',x,y,z,w,h,d,col,yaw||0);}
    function ball(a,x,y,z,w,h,d,col,yaw,roll){a.part('ico',x,y,z,w,h,d,col,yaw||0,0,roll||0);}
    function cyl(a,x,y,z,w,h,d,col,yaw,rx,rz){a.part('cylinder',x,y,z,w,h,d,col,yaw||0,rx||0,rz||0);}
    function cap(a,x,y,z,w,d){ball(a,x,y,z,w,.095,d,COLORS.snow);}
    function snowShrub(a){for(var i=0;i<4;i++){var q=i/4*2*Math.PI,x=Math.cos(q)*.16,z=Math.sin(q)*.13;ball(a,x,.19,z,.36,.31,.32,i%2?COLORS.pine:COLORS.green);ball(a,x,.33,z,.32,.11,.29,COLORS.snow);}ball(a,0,.28,0,.39,.36,.34,COLORS.greenLight);cap(a,0,.44,0,.38,.32);}
    function berry(a){for(var i=0;i<5;i++){var q=i/5*2*Math.PI,x=Math.cos(q)*.23,z=Math.sin(q)*.23,top=.37+(i%3)*.07;a.rod([0,.04,0],[x,top,z],.037,COLORS.branch);for(var j=0;j<2;j++){var e=.68+j*.25;ball(a,x*e,top*e,z*e,.10,.10,.10,COLORS.berry);}}cap(a,0,.048,0,.43,.37);}
    function grass(a,c){for(var i=0;i<7;i++){var q=i/7*2*Math.PI,h=.22+(i%3)*.075;a.rod([Math.cos(q)*.045,.015,Math.sin(q)*.045],[Math.cos(q)*.15,h,Math.sin(q)*.12],.035,c||COLORS.grass);}}
    function flowers(a,col){for(var i=0;i<3;i++){var q=i/3*2*Math.PI,x=Math.cos(q)*.12,z=Math.sin(q)*.12,y=.24+i*.035;a.rod([0,.03,0],[x,y,z],.025,COLORS.green);for(var j=0;j<4;j++){var q2=j/4*2*Math.PI;ball(a,x+Math.cos(q2)*.043,y,z+Math.sin(q2)*.043,.074,.048,.074,col);}ball(a,x,y+.031,z,.052,.034,.052,COLORS.amber);}}
    function birch(a){a.rod([0,.02,0],[.03,1.58,0],.15,0xdad9cc);for(var i=0;i<5;i++)box(a,.026,.19+i*.245,.068,.12,.045,.022,COLORS.dark,.1);for(var i=0;i<6;i++){var q=i/6*2*Math.PI,sy=.74+(i%3)*.23,x=Math.cos(q)*.42,z=Math.sin(q)*.38;a.rod([.02,sy,0],[x,sy+.48,z],.055,0xdbd8cc);a.rod([x*.66,sy+.31,z*.66],[x*1.14,sy+.63,z*1.14],.035,0xc9c8bd);cap(a,x,sy+.50,z,.22,.17);ball(a,x*1.12,sy+.59,z*1.12,.082,.053,.08,0xd7a950);}}
    function youngTree(a,variant){cyl(a,0,.23,0,.15,.46,.15,COLORS.dark);for(var i=0;i<3;i++){var y=.55+i*.40,w=(.92-i*.21)*(variant==='blue spruce'?.88:1);a.part('cone',0,y,0,w,.70,w,variant==='blue spruce'?0x426c79:COLORS.pine);a.part('cone',0,y+.16,0,w*.72,.42,w*.72,COLORS.snow);}cap(a,0,1.78,0,.13,.13);}
    function mountainPine(a){a.rod([0,.03,0],[.15,1.10,.02],.18,COLORS.dark);for(var i=0;i<4;i++){var q=i/4*2*Math.PI,x=Math.cos(q)*.42,z=Math.sin(q)*.37,y=.65+i*.20;a.rod([.07,y-.18,0],[x,y,z],.12,COLORS.branch);ball(a,x,y+.10,z,.85,.38,.69,COLORS.pine);ball(a,x,y+.26,z,.66,.13,.55,COLORS.snow);}}
    function snowbank(a){ball(a,-.19,.10,.05,.68,.21,.46,0xe7eaff);ball(a,.15,.16,0,.64,.25,.50,COLORS.snow);ball(a,.36,.055,-.17,.33,.13,.28,0xcfd9ef);}
    function crystal(a){for(var i=0;i<4;i++){var x=(i-1.5)*.15,y=.18+(i%3)*.14,z=(i%2)*.13-.06;a.part('crystal',x,y,z,.13+i*.018,.45+(i%3)*.19,.14,i%2?COLORS.iceLight:COLORS.ice,random()*3,.12*(i-2),-.16*(i-2));}cap(a,0,.035,0,.62,.41);}
    function boulder(a){ball(a,0,.16,0,.53,.40,.44,COLORS.stoneDark);ball(a,-.035,.30,.016,.49,.15,.39,COLORS.snow);ball(a,.27,.08,.11,.23,.18,.20,COLORS.stone);}
    function pebbles(a){for(var i=0;i<5;i++){var q=i/5*Math.PI*2;ball(a,Math.cos(q)*.19,.05,Math.sin(q)*.14,.13+.045*random(),.10,.13, i%2?COLORS.stone:0xb9becd);}}
    function reeds(a){for(var i=0;i<6;i++){var q=i/6*Math.PI*2,x=Math.cos(q)*.19,z=Math.sin(q)*.14,y=.32+i*.035;a.rod([0,.01,0],[x,y,z],.035,0xa68a52);ball(a,x,y+.055,z,.07,.13,.064,0x98774b);}ball(a,0,.035,0,.43,.08,.33,COLORS.snow);}
    function signpost(a){cyl(a,0,.68,0,.13,1.35,.13,COLORS.wood);cap(a,0,1.39,0,.22,.22);for(var i=0;i<3;i++){var s=i%2?1:-1,y=1.10-i*.27;box(a,s*.25,y,0,.63,.19,.10,COLORS.warm);a.part('cone',s*.61,y,0,.22,.25,.10,COLORS.warm,0,0,-s*Math.PI/2);if(i===0){a.rod([-.35,y-.035,.064],[-.23,y+.045,.064],.02,COLORS.snow);a.rod([-.23,y+.045,.064],[-.11,y-.035,.064],.02,COLORS.snow);}else {box(a,s*.25,y,.065,.10,.07,.016,COLORS.amber);}}}
    function planter(a,variant){if(variant==='wood box'){box(a,0,.20,0,.92,.36,.50,COLORS.wood);box(a,0,.38,0,1,.09,.58,COLORS.warm);box(a,0,.40,0,.82,.035,.42,COLORS.dark);}else if(variant==='stone bowl'){ball(a,0,.19,0,.79,.41,.76,COLORS.stoneDark);cyl(a,0,.36,0,.75,.07,.72,COLORS.stone);cyl(a,0,.405,0,.63,.045,.60,COLORS.dark);}else{cyl(a,0,.23,0,.57,.44,.57,COLORS.wood);for(var y of [.12,.37])cyl(a,0,y,0,.60,.067,.60,COLORS.metal);cyl(a,0,.46,0,.48,.045,.48,COLORS.dark);}
      var base=variant==='barrel'?.50:.43;for(var i=0;i<4;i++){var q=i/4*Math.PI*2,x=Math.cos(q)*.22,z=Math.sin(q)*.16;ball(a,x,base,z,.28,.21,.25,COLORS.green);ball(a,x,base+.12,z,.22,.075,.19,COLORS.snow);ball(a,x,base+.15,z,.09,.08,.09,COLORS.berry);}}
    function mailbox(a){box(a,0,.10,0,.47,.18,.41,COLORS.stone);box(a,0,.48,0,.43,.68,.38,0xb84139);ball(a,0,.83,0,.48,.19,.43,0xd35143);cap(a,0,.93,0,.49,.42);box(a,0,.61,.20,.26,.065,.025,COLORS.dark);box(a,0,.35,.205,.22,.13,.024,COLORS.amber);a.rod([-.10,.40,.221],[0,.32,.221],.018,COLORS.snow);a.rod([0,.32,.221],[.10,.40,.221],.018,COLORS.snow);}
    function bins(a){[-.25,.25].forEach((x,i)=>{box(a,x,.25,0,.40,.49,.40,i?0x4d8179:0x997044);ball(a,x,.52,0,.44,.16,.45,COLORS.dark);cap(a,x,.63,0,.43,.44);box(a,x,.39,.214,.22,.10,.023,COLORS.amber);box(a,x,.18,.217,.12,.12,.024,i?0x76bfa5:COLORS.snow);});}
    function mapKiosk(a){[-.44,.44].forEach(x=>cyl(a,x,.66,0,.13,1.32,.13,COLORS.wood));box(a,0,.87,0,1.03,.58,.12,COLORS.wood);box(a,0,.87,.079,.88,.46,.027,0xe9dcae);box(a,-.15,.90,.099,.10,.39,.012,0x75b9ca,.1);box(a,.12,.80,.102,.40,.055,.012,0xbd986b,-.25);[[.30,.93],[.03,1.02],[-.32,.78]].forEach(p=>ball(a,p[0],p[1],.113,.09,.08,.025,COLORS.berry));a.part('box',-.28,1.28,0,.63,.13,.28,COLORS.wood,0,0,.37);a.part('box',.28,1.28,0,.63,.13,.28,COLORS.wood,0,0,-.37);cap(a,0,1.47,0,.65,.26);}
    function hangingSign(a,variant){cyl(a,-.30,.66,0,.12,1.31,.12,COLORS.wood);box(a,.03,1.22,0,.75,.08,.10,COLORS.dark);a.rod([.17,1.18,0],[.17,.97,0],.035,COLORS.metal);box(a,.17,.83,0,.49,.33,.10,COLORS.warm);if(variant==='café'){box(a,.15,.83,.057,.16,.12,.025,COLORS.snow);a.part('torus',.25,.85,.064,.10,.10,.055,COLORS.snow);}else{box(a,.15,.82,.06,.26,.095,.025,COLORS.snow);box(a,.06,.87,.06,.06,.08,.025,COLORS.snow);}cap(a,-.3,1.34,0,.20,.18);}
    function curvedBench(a){for(var i=0;i<5;i++){var q=-.85+i*.425,x=Math.sin(q)*.63,z=-Math.cos(q)*.45;box(a,x,.40,z,.33,.12,.36,COLORS.warm,q);box(a,x,.65,z-.13,.33,.17,.085,COLORS.wood,q);if(i%2===0)box(a,x,.21,z,.10,.37,.14,COLORS.dark,q);}cap(a,-.50,.74,-.31,.33,.12);cap(a,.50,.74,-.31,.33,.12);}
    function cafe(a){cyl(a,0,.52,0,.81,.12,.81,COLORS.warm);cyl(a,0,.26,0,.17,.50,.17,COLORS.dark);[-.62,.62].forEach(x=>{box(a,x,.29,0,.35,.11,.35,COLORS.wood);[-.12,.12].forEach(z=>{box(a,x-.12,.13,z,.065,.26,.065,COLORS.dark);box(a,x+.12,.13,z,.065,.26,.065,COLORS.dark);});box(a,x,.46,x>0?.13:-.13,.34,.33,.07,COLORS.warm);});cyl(a,0,.63,0,.12,.15,.12,COLORS.stone);ball(a,0,.75,0,.17,.11,.17,COLORS.berry);}
    function bollards(a){[-.55,0,.55].forEach((x,i)=>{cyl(a,x,.31,0,.17,.62,.17,COLORS.wood);cap(a,x,.65,0,.24,.24);if(i<2)for(var j=0;j<5;j++){var q=(j+1)/6;a.part('torus',x+q*.55,.43-.10*Math.sin(q*Math.PI),0,.13,.10,.06,COLORS.metal,0,j%2?Math.PI/2:0);}});}
    function bikeRack(a){[-.47,0,.47].forEach(x=>a.part('arch',x,.06,0,.42,.53,.39,COLORS.metal));}
    function lantern(a){cyl(a,0,.66,0,.11,1.32,.11,COLORS.wood);box(a,0,1.28,0,.88,.10,.13,COLORS.dark);[-.39,.39].forEach(x=>{a.rod([x,1.29,0],[x,1.13,0],.038,COLORS.metal);box(a,x,.99,0,.15,.24,.15,COLORS.amber);box(a,x,1.125,0,.21,.055,.21,COLORS.dark);box(a,x,.856,0,.20,.055,.20,COLORS.dark);});cap(a,0,1.36,0,.22,.2);}
    function campfire(a){for(var i=0;i<8;i++){var q=i/8*Math.PI*2;ball(a,Math.cos(q)*.28,.095,Math.sin(q)*.28,.19,.16,.18,COLORS.stoneDark);}[-1,1].forEach(s=>cyl(a,0,.10,0,.12,.44,.12,COLORS.dark,s*.6,Math.PI/2));a.part('cone',0,.23,0,.34,.46,.34,0xf69936);a.part('cone',.03,.22,.02,.17,.36,.18,COLORS.amber);for(var i=0;i<3;i++){var q=i/3*Math.PI*2;a.rod([Math.cos(q)*.44,.02,Math.sin(q)*.44],[0,.98,0],.08,COLORS.wood);}a.rod([0,.96,0],[0,.65,0],.035,COLORS.dark);ball(a,0,.56,0,.29,.23,.26,0x505262);for(var s of [-1,1]){a.part('cylinder',s*.63,.115,0,.26,.50,.26,COLORS.wood,0,Math.PI/2);cap(a,s*.63,.27,0,.31,.49);}}
    function delivery(a){[-.26,.27].forEach((x,i)=>{var y=i?.18:.24,w=i?.42:.46;box(a,x,y,0,w,y*2,.41,COLORS.wood);[-1,1].forEach(s=>{box(a,x+s*w*.39,y,.22,.055,y*2,.04,COLORS.warm);box(a,x,y+s*y*.82,.22,w,.06,.04,COLORS.warm);});cap(a,x,2*y+.055,0,w,.40);box(a,x,y,.25,.13,.11,.035,COLORS.amber);});}
    function woodcutting(a){cyl(a,-.35,.19,0,.44,.37,.44,COLORS.wood);cyl(a,-.35,.38,0,.38,.035,.38,COLORS.warm);a.rod([-.40,.42,0],[-.59,.67,.02],.043,COLORS.dark);box(a,-.59,.67,.02,.18,.11,.095,COLORS.metal,.25);for(var i=0;i<4;i++){var x=.17+(i%2)*.20,y=.11+Math.floor(i/2)*.20;a.part('cylinder',x,y,0,.19,.52,.19,COLORS.wood,0,Math.PI/2);a.part('cylinder',x,y,.27,.155,.02,.155,COLORS.warm,0,Math.PI/2);}cap(a,.28,.40,0,.41,.48);}
    function chest(a){box(a,0,.19,0,.59,.36,.42,COLORS.wood);ball(a,0,.38,0,.59,.25,.42,COLORS.warm);[-.23,.23].forEach(x=>{box(a,x,.21,.224,.06,.37,.035,COLORS.metal);box(a,x,.40,.14,.065,.13,.16,COLORS.metal);});box(a,0,.24,.242,.12,.13,.05,COLORS.amber);cap(a,0,.51,0,.46,.31);}
    // Low visual counts, with deterministic clearances even when nearby forest grows.
    for(var i=0;i<(mobile?6:9);i++)place('berry',.28,berry,null,'red berries',{trail:true});
    for(var i=0;i<(mobile?4:7);i++)place('shrub',.33,snowShrub,null,'snow evergreen',{trail:true});
    for(var i=0;i<(mobile?8:13);i++)place('grass',.17,a=>grass(a,i%3?COLORS.grass:0xaec8c2),null,i%3?'dry amber':'frost pale',{trail:true});
    for(var i=0;i<(mobile?3:5);i++){var flowerColor=[0xf0e5c4,0x657eca,0xa979cb][i%3];place('flowers',.22,a=>flowers(a,flowerColor),null,['white','blue','purple'][i%3],{trail:true});}
    [[-17,7],[16,10],[-8,-18]].slice(0,mobile?2:3).forEach(p=>place('birch',.64,birch,p,'silver birch',{}));
    [[-15,10],[17,-9],[10,-16],[6,16]].slice(0,mobile?2:4).forEach((p,i)=>place('sapling',.55,a=>youngTree(a,i%2?'alpine fir':'blue spruce'),p,i%2?'alpine fir':'blue spruce',{}));
    place('pine',.67,mountainPine,[-17,-5],'mountain pine',{});
    for(var i=0;i<(mobile?4:7);i++)place('snowbank',.55,snowbank,null,'powder bank',{trail:true});
    [[8,-10],[-12,12],[17,-5]].slice(0,mobile?2:3).forEach(p=>place('crystal',.35,crystal,p,'blue ice cluster',{}));
    for(var i=0;i<(mobile?3:5);i++)place('boulder',.35,boulder,null,'small snow-capped boulder',{trail:true});
    // Edge dressing follows the actual river curve and never overlaps the deck or lake surface.
    function bankPoint(kind,r,builder){for(var i=0;i<90&&river.length>2;i++){var k=1+Math.floor(random()*(river.length-2)),a=river[k-1],b=river[k],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,side=random()<.5?-1:1,d=(riverHalf+r+.26+random()*.27)*side,x=b.x-dz/len*d,z=b.z+dx/len*d;if(valid(x,z,r,{})){builder(local(x,z,ground(x,z),random()*6.28));reserved.push({x:x,z:z,r:r});mark(kind,x,z,r,'riverbank');return true;}}return false;}
    for(var i=0;i<(mobile?4:7);i++)bankPoint('reeds',.24,reeds);
    for(var i=0;i<(mobile?4:7);i++)bankPoint('pebbles',.28,pebbles);
    for(var i=0;i<3;i++){var angle=[.4,2.35,4.85][i],x=lake.x+Math.cos(angle)*(lake.rx+.48),z=lake.z+Math.sin(angle)*(lake.rz+.48);place(i%2?'reeds':'pebbles',.26,i%2?reeds:pebbles,[x,z],'lake edge',{});}
    [[5.0,6.4],[-4.8,5.6],[5,-8.0]].forEach(p=>place('signpost',.48,signpost,p,'three-way trail sign',{flat:true}));
    place('mapKiosk',.65,mapKiosk,[1.2,5.4],'wooden map kiosk',{flat:true});
    place('mailbox',.35,mailbox,[-10.2,-.1],'red postbox',{flat:true});
    place('bins',.58,bins,[5.8,-1.2],'paired wood/recycle bins',{flat:true});
    [['wood box',[5,-.8]],['stone bowl',[8.5,4.2]],['barrel',[2.5,10.7]]].forEach(x=>place('planter',.58,a=>planter(a,x[0]),x[1],x[0],{flat:true}));
    place('hangingSign',.48,a=>hangingSign(a,'café'),[8.5,5.0],'café icon',{flat:true});
    place('hangingSign',.48,a=>hangingSign(a,'bed'),[-10.5,1.5],'bed icon',{flat:true});
    place('curvedBench',.75,curvedBench,[5.2,7.8],'curved snow seat',{flat:true});
    place('cafe',.98,cafe,[8.9,7.3],'outdoor table and two chairs',{flat:true});
    place('bollards',.73,bollards,[.3,8.4],'chain-linked snow posts',{flat:true});
    place('bikeRack',.71,bikeRack,[7.4,6.7],'three steel hoops',{flat:true});
    place('lantern',.61,lantern,[5.4,8.2],'twin hanging lantern',{flat:true});
    place('campfire',.95,campfire,[5.0,8.6],'tripod kettle and two log seats',{flat:true});
    [[-2.8,10.2],[4.4,1.3]].forEach(p=>place('delivery',.59,delivery,p,'marked wooden crates',{flat:true}));
    place('woodcutting',.61,woodcutting,[-12.7,2.9],'stump, axe and log stack',{flat:true});
    place('chest',.38,chest,[-15.5,3.4],'closed decorative chest',{flat:true});
    // Existing crossing geometry stays exactly as authored. Only small powder
    // caps on its five existing posts per side; no extra rails or deck pieces.
    bridges.forEach(function(b){if(!finite(b.x)||!finite(b.z))return;var a=local(b.x,b.z,finite(b.y)?b.y:ground(b.x,b.z),b.angle||0);[-.8,.8].forEach(z=>{[-1.6,-.8,0,.8,1.6].forEach(function(x){var deck=typeof options.bridgeDeckHeight==='function'?options.bridgeDeckHeight(x):(.18+.20*(1-Math.pow(Math.min(1,Math.abs(x)/1.80),2)))*Math.max(0,Math.min(1,(2.05-Math.abs(x))/.25));cap(a,x,deck+.62,z,.22,.22);});});mark('bridgeDetail',b.x,b.z,0,'existing bridge post snowcaps','existing-prop-detail');});
    // Fishing accessories occupy one edge of the existing dock, preserving its
    // central plank corridor. Rod does not add an action, reward or water mesh.
    if(finite(dock.x)&&finite(dock.z)){var d=local(dock.x+.64,dock.z-1.86,(finite(dock.y)?dock.y:.16)+.21,0);cyl(d,0,.11,0,.25,.22,.25,COLORS.metal);cyl(d,0,.22,0,.26,.045,.26,COLORS.dark);ball(d,.015,.245,0,.11,.07,.15,COLORS.ice);box(d,0,.10,-.37,.26,.20,.30,COLORS.wood);box(d,0,.225,-.37,.28,.065,.32,COLORS.warm);d.rod([.14,.12,.18],[.46,1.02,-.38],.037,COLORS.wood);d.rod([.46,1.02,-.38],[.58,.15,-.88],.014,COLORS.metal);ball(d,.58,.11,-.88,.07,.10,.07,COLORS.berry);mark('dockGear',dock.x+.64,dock.z-1.86,0,'rod, bucket and tackle box','existing-prop-detail');}
    // Continuous reference-derived landscape, integrated with original routes.
    // Surface veneers are visual only: no new walkable/collision level.
    var composition={terraceBands:0,stairTreads:0,pathPavers:0,riverBanks:0,lakeRim:0,ridgeFaces:0},cv=[],cc=[],ccolor=new T.Color();
    function tri(a,b,c,color){ccolor.setHex(color);[a,b,c].forEach(v=>{cv.push(...v);cc.push(ccolor.r,ccolor.g,ccolor.b);});}
    function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
    function skin(x,z,dy){return [x,ground(x,z)+dy,z];}
    function bridgeClear(x,z){return bridges.every(b=>Math.hypot(x-b.x,z-b.z)>2.35);}
    function waterClear(x,z,buffer){return lineDistance(x,z,river)>riverHalf+buffer&&ellDistance(x,z,{x:lake.x,z:lake.z,rx:lake.rx+buffer,rz:lake.rz+buffer})>1;}
    function pathClear(x,z,r){return trails.every(t=>lineDistance(x,z,t)>r);}
    // Exposed staggered rock strata beneath snowy terrace tops, cut around paths and water.
    [[-12,-3,3.6,6.8],[-2,-17.5,3.7,8.1],[-16,-20,1.8,5.9],[-9,-8,1.3,3.3]].forEach((t,ti)=>{
      var cx=t[0],cz=t[1],span=t[3]-t[2],bands=mobile?3:4,N=56;
      function rim(r,a,dy){return skin(cx+Math.cos(a)*r,cz+Math.sin(a)*r,dy);}
      for(var j=0;j<bands;j++)for(var i=0;i<N;i++){
        var a=i/N*Math.PI*2,b=(i+1)/N*Math.PI*2,ri=t[2]+span*(.16+j*.19)+.10*Math.sin(i*1.7+ti),ro=ri+span*.095;
        var mid=(a+b)/2,rm=(ri+ro)/2,x=cx+Math.cos(mid)*rm,z=cz+Math.sin(mid)*rm;
        if(!waterClear(x,z,.22)||!pathClear(x,z,.98)||!bridgeClear(x,z))continue;
        quad(rim(ri,a,.056),rim(ro,a,.055),rim(ro,b,.055),rim(ri,b,.056),[0x9ba2b6,0xaeb3c5,0x8995a8,0xb8bccb][(i+j+ti)%4]);composition.terraceBands++;
      }
    });
    // Stone path edge courses and low-relief stair treads conform to the authored grade.
    trails.forEach((route,ri)=>{
      var points=route.map(p=>new T.Vector3(p.x,0,p.z)),curve=new T.CatmullRomCurve3(points),length=curve.getLength(),count=Math.max(4,Math.floor(length/.42));
      for(var k=1;k<count-1;k++){
        var t=k/count,v=curve.getPointAt(t),d=curve.getTangentAt(t),x=v.x,z=v.z;
        if(!bridgeClear(x,z)||!waterClear(x,z,.2))continue;
        var before=curve.getPointAt(Math.max(0,t-.4/count)),after=curve.getPointAt(Math.min(1,t+.4/count));
        var slope=Math.abs(ground(before.x,before.z)-ground(after.x,after.z))/.34,stair=slope>.24&&(ri===0||ri===2);
        function tile(s0,s1,w0,w1,col){var xy=[[s0,w0],[s1,w0],[s1,w1],[s0,w1]].map(a=>skin(x+d.x*a[0]-d.z*a[1],z+d.z*a[0]+d.x*a[1],.124));quad(...xy,col);}
        if(stair){tile(-.18,.15,-.58,.58,k%3===0?0xb4b7c3:0xc7c3bf);tile(.15,.19,-.58,.58,0x888f9e);composition.stairTreads++;}
        else {[-1,1].forEach(side=>tile(-.18,.18,side*.40,side*.59,k%3===0?0xb3a99e:0xc4b5a8));composition.pathPavers+=2;}
      }
    });
    // Curved banks, subtle shallow foam and frozen lake edge; keep crossings clear.
    for(var i=1;i<river.length-1;i++){
      var a=river[i-1],b=river[i],d={x:b.x-a.x,z:b.z-a.z},len=Math.hypot(d.x,d.z)||1,nx=-d.z/len,nz=d.x/len,px=b.x,pz=b.z;
      if(!bridgeClear(px,pz)||!pathClear(px,pz,1.5)||Math.abs(px)>23||Math.abs(pz)>23||Math.abs(ground(a.x,a.z)-ground(b.x,b.z))>.14)continue;
      [-1,1].forEach(side=>{
        var n1=(riverHalf+.045)*side,n2=(riverHalf+.22+Math.sin(i*1.43)*.035)*side;
        quad(skin(a.x+nx*n1,a.z+nz*n1,.09),skin(b.x+nx*n1,b.z+nz*n1,.09),skin(b.x+nx*n2,b.z+nz*n2,.052),skin(a.x+nx*n2,a.z+nz*n2,.052),i%3?0xb1bdc8:0x90a2b4);composition.riverBanks++;
        if(i%3===0){var f=.90*side,g=.84*side;quad(skin(a.x+nx*f,a.z+nz*f,.101),skin(b.x+nx*f,b.z+nz*f,.101),skin(b.x+nx*g,b.z+nz*g,.101),skin(a.x+nx*g,a.z+nz*g,.101),0xc7eef6);}
      });
    }
    for(var i=0;i<56;i++){
      var a=i/56*6.283185,b=(i+1)/56*6.283185,mid=(a+b)/2,x=lake.x+Math.cos(mid)*lake.rx,z=lake.z+Math.sin(mid)*lake.rz;
      if(Math.abs(x-dock.x)<1.1&&z>lake.z)continue;
      function lakeP(q,delta,y){return [lake.x+Math.cos(q)*(lake.rx+delta),y,lake.z+Math.sin(q)*(lake.rz+delta)];}
      quad(lakeP(a,-.21,.066),lakeP(b,-.21,.066),lakeP(b,.10,.072),lakeP(a,.10,.072),i%3?0xbce7ef:0xd7eef5);quad(lakeP(a,.10,.071),lakeP(b,.10,.071),lakeP(b,.28,.03),lakeP(a,.28,.03),i%2?0xd2dce9:0xb9c5d4);composition.lakeRim++;
    }
    // Continuous snowline ridge silhouettes outside playable bounds on the far sides.
    function ridge(axis){var row=[],N=18;for(var i=0;i<=N;i++){var u=-29+i*58/N,base=1.6+.9*Math.sin(i*1.7),peak=6.5+2.9*Math.sin(i*1.31+.9)+1.8*Math.cos(i*2.2),snowY=peak*.70;
      function p(depth,y){return axis==='rear'?[u,y,-depth]:[-depth,y,u];}
      row.push([p(24.2,-.25),p(26.2,base),p(28.7,snowY),p(31.1,peak),p(35.4,.1)]);
    }for(var i=1;i<row.length;i++)for(var k=0;k<4;k++){var palette=[0x9ca9bd,0xa4acc4,0xf1f1f8,0xe8ecf6];quad(row[i-1][k],row[i][k],row[i][k+1],row[i-1][k+1],palette[k]);composition.ridgeFaces++;}}
    ridge('rear');ridge('west');
    var compositionGeometry=new T.BufferGeometry();compositionGeometry.setAttribute('position',new T.Float32BufferAttribute(cv,3));compositionGeometry.setAttribute('color',new T.Float32BufferAttribute(cc,3));compositionGeometry.computeVertexNormals();compositionGeometry.computeBoundingSphere();
    var compositionMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true,side:T.DoubleSide}),compositionMesh=new T.Mesh(compositionGeometry,compositionMaterial);compositionMesh.name='approved-landscape-composition';compositionMesh.userData.decorativeOnly=true;compositionMesh.receiveShadow=true;root.add(compositionMesh);
    geometry={box:new T.BoxGeometry(1,1,1),cylinder:new T.CylinderGeometry(.5,.5,1,7),cone:new T.ConeGeometry(.5,1,7),ico:new T.IcosahedronGeometry(.5,0),torus:new T.TorusGeometry(.37,.11,5,8),arch:new T.TorusGeometry(.42,.08,6,12,Math.PI),crystal:new T.CylinderGeometry(.13,.5,1,5)};
    var dummy=new T.Object3D(), col=new T.Color(), sharedMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.86,flatShading:true});
    Object.keys(shapes).forEach(function(key){var items=shapes[key],g=geometry[key];if(!g||!items.length)return;var mesh=new T.InstancedMesh(g,sharedMat,items.length);mesh.name='outdoor-props-'+key;mesh.userData.decorativeOnly=true;items.forEach(function(v,i){dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(v.rx,v.ry,v.rz);dummy.scale.set(v.sx,v.sy,v.sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);col.setHex(v.color);mesh.setColorAt(i,col);});mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.castShadow=!mobile;mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);batches[key]=mesh;});
    var totals={};Object.keys(shapes).forEach(k=>totals[k]=shapes[k].length);var instanceCount=Object.values(totals).reduce((a,b)=>a+b,0);
    function debugState(){return {placements:placements.map(p=>Object.assign({},p)),manifest:JSON.parse(JSON.stringify(manifest)),batches:Object.keys(batches).length,instances:instanceCount,batchCounts:Object.assign({},totals),mobile:mobile,composition:Object.assign({},composition),compositionTriangles:cv.length/9};}
    function dispose(){if(disposed)return;disposed=true;town.remove(root);Object.values(batches).forEach(m=>{if(typeof m.dispose==='function')m.dispose();});Object.values(geometry).forEach(g=>g.dispose());sharedMat.dispose();compositionGeometry.dispose();compositionMaterial.dispose();}
    return {root:root,debugState:debugState,dispose:dispose};
  }
  return {create:create,reference:REF,segmentDistance:segmentDistance};
});
