/* Alpine Lifestyle Hub: authored 3D cutaway, reference sheets 18–21.
   Existing game callbacks, NPC activities and seats remain compatible. */
(function(root,factory){var api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.YetiRoomLifestyle=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
function build(o){
  var T=o.THREE,r=o.room,floor=o.floor||1,wood=0xa66c39,wall=0x92582e,beam=0x59361e,trim=0xc88a4d,stone=0xb3a29e,cream=0xf1dbb4,purple=0x7948a0,purpleLight=0x9a61b1,amber=0xffcb60,blue=0x436e9d,metal=0x434956,dark=0x2b2738,teal=0x347c65;
  r.userData.obstacles=r.userData.obstacles||[];r.userData.seats=r.userData.seats||[];
  var batch={},counts={}, interactive=0,base=new T.Group();base.name='lifestyle-authored-interior';r.add(base);
  function ob(x,z,w,d){r.userData.obstacles.push([x,z,w,d]);}
  function part(type,x,y,z,w,h,d,color,ry,rx,rz,em,tag){
    var item={x,y,z,w,h,d,color,ry:ry||0,rx:rx||0,rz:rz||0};var key=type+(em?'Glow':'');if(!batch[key])batch[key]=[];if(tag){var mesh=new T.Mesh(geometry(type),new T.MeshStandardMaterial({color,roughness:.8,flatShading:true,emissive:em?color:0,emissiveIntensity:em?.74:0}));mesh.position.set(x,y,z);mesh.rotation.set(item.rx,item.ry,item.rz);mesh.scale.set(w,h,d);Object.assign(mesh.userData,tag);mesh.castShadow=true;mesh.receiveShadow=true;base.add(mesh);interactive++;return mesh;}batch[key].push(item);}
  function b(w,h,d,c,x,y,z,tag,ry,em){return part('box',x,y,z,w,h,d,c,ry,0,0,em,tag);}
  function cyl(w,h,d,c,x,y,z,ry,rx,tag){return part('cyl',x,y,z,w,h,d,c,ry,rx,0,false,tag);}
  function sphere(w,h,d,c,x,y,z){part('ico',x,y,z,w,h,d,c);}
  function ring(w,h,d,c,x,y,z,rx){part('ring',x,y,z,w,h,d,c,0,rx||0);}
  function geometry(k){if(k==='soft'){var q=new T.Shape(),a=.40;q.moveTo(-a+.10,-a);q.lineTo(a-.10,-a);q.quadraticCurveTo(a,-a,a,-a+.10);q.lineTo(a,a-.10);q.quadraticCurveTo(a,a,a-.10,a);q.lineTo(-a+.10,a);q.quadraticCurveTo(-a,a,-a,a-.10);q.lineTo(-a,-a+.10);q.quadraticCurveTo(-a,-a,-a+.10,-a);var g=new T.ExtrudeGeometry(q,{depth:.80,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.10,bevelThickness:.10,curveSegments:3});g.translate(0,0,-.40);return g;}return k==='box'?new T.BoxGeometry(1,1,1):k==='cyl'?new T.CylinderGeometry(.5,.5,1,16):k==='ico'?new T.IcosahedronGeometry(.5,1):k==='ring'?new T.TorusGeometry(.42,.08,6,24):new T.ConeGeometry(.5,1,5);}
  function label(txt,x,y,z,w){if(!o.signPlane)return;var v=o.signPlane(txt,'#493427','#fff0cd',w,.27);v.position.set(x,y,z);base.add(v);}
  function rug(x,z,w,d,c){b(w,.024,d,amber,x,.035,z);b(w-.12,.020,d-.12,c,x,.05,z);b(w-.30,.011,d-.30,c===blue?0x547fb1:0x8854a5,x,.063,z);}
  function lamp(x,y,z){b(.22,.38,.20,beam,x,y,z);b(.15,.27,.15,amber,x,y,z+.05,null,0,true);b(.29,.07,.26,trim,x,y+.20,z);b(.27,.05,.25,trim,x,y-.19,z);ring(.13,.13,.08,beam,x,y+.28,z);}
  function plant(x,z,y,sz){sz=sz||1;y=y||0;cyl(.36*sz,.42*sz,.36*sz,0xcdb7a0,x,y+.21*sz,z);cyl(.29*sz,.05*sz,.29*sz,beam,x,y+.43*sz,z);for(var i=0;i<7;i++){var a=i*Math.PI*2/7;part('ico',x+Math.cos(a)*.14*sz,y+.64*sz,z+Math.sin(a)*.13*sz,.22*sz,.46*sz,.13*sz,i%2?0x78a941:0x447b37,a,0,Math.sin(a)*.65);}}
  function framedMountains(x,y,z,w,h){
    b(w+.08,h+.08,.14,trim,x,y,z);b(w,h,.11,beam,x,y,z+.035);b(w-.13,h-.13,.055,0x75a5dd,x,y,z+.10,null,0,true);
    var v=[],c=[],co=new T.Color();function tr(a,b,d,color){co.setHex(color);[a,b,d].forEach(p=>{v.push(x+p[0]*w,y+p[1]*h,z+.147+p[2]);c.push(co.r,co.g,co.b);});}
    // Real layered color geometry behind window muntins, no artwork texture.
    [-.31,-.11,.10,.30].forEach((u,i)=>{var peak=.29-.13*(i%2);tr([u-.18,-.39,0],[u,peak,.001],[u+.19,-.39,0],i%2?0x6c88be:0x577aaf);tr([u-.058,peak-.21,.004],[u,peak,.005],[u+.064,peak-.22,.004],0xe8eff7);});
    for(var j=0;j<7;j++){var u=-.43+j*.14,ht=.11+(j%3)*.045;tr([u-.065,-.40,.01],[u,-.40+ht,.01],[u+.066,-.40,.01],0x365b6b);tr([u-.035,-.40+ht*.50,.015],[u,-.40+ht,.015],[u+.034,-.40+ht*.50,.015],0xd5e6ee);}
    var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();var m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));m.name='procedural-alpine-window';base.add(m);interactive++;
    for(var i=1;i<3;i++)b(.06,h-.12,.035,beam,x-w/2+i*w/3,y,z+.195);b(w-.15,.07,.035,beam,x,y,z+.195);b(w+.16,.10,.21,trim,x,y-h*.50,z+.11);
  }
  function shelving(x,z,w,kind){b(w,2.2,.36,beam,x,1.1,z);[.28,.88,1.46,2.05].forEach((y,j)=>{b(w+.10,.10,.52,trim,x,y,z+.04);for(var k=0;k<3;k++){var xx=x-w*.32+k*w*.32;if(kind==='clothes'){b(.34,.11,.26,[purple,blue,cream][(j+k)%3],xx,y+.10,z+.10);b(.31,.055,.24,[purpleLight,cream,0x68adcc][(j+k)%3],xx,y+.18,z+.10);}else if(kind==='gym'){cyl(.2,.22,.2,[0x897ab8,cream,0x5c90c4][k],xx,y+.17,z+.13);cyl(.16,.04,.16,cream,xx,y+.29,z+.13);}else {b(.14,.30,.18,[purple,0x5c8fa0,trim][k],xx,y+.20,z+.13);}}});}
  function cup(x,z,y){cyl(.18,.17,.18,cream,x,y+.085,z);cyl(.13,.025,.13,beam,x,y+.18,z);ring(.12,.12,.07,cream,x+.10,y+.10,z);}
  function snack(x,z,y){cyl(.32,.045,.32,cream,x,y+.02,z);for(var k=0;k<6;k++)sphere(.10,.09,.10,0xf6b64b,x+Math.cos(k)*.10,y+.08,z+Math.sin(k)*.09);}
  function table(x,z,w,d,c,solid){if(solid!==false)ob(x,z,w,d);b(w,.11,d,c,x,.61,z);[-1,1].forEach(a=>[-1,1].forEach(k=>b(.10,.58,.10,beam,x+a*(w/2-.11),.30,z+k*(d/2-.11))));}
  function chair(x,z,yaw,col,w){w=w||.86;var seat={local:[x,z],height:.40,yaw:yaw};r.userData.seats.push(seat);ob(x,z,w,w);
    function rotated(px,pz){return [x+px*Math.cos(yaw)+pz*Math.sin(yaw),z-px*Math.sin(yaw)+pz*Math.cos(yaw)];}
    function cb(w,h,d,c,px,y,pz,tag){var p=rotated(px,pz);part('soft',p[0],y,p[1],w,h,d,c,yaw,0,0,false,tag);}
    cb(w,.24,w,col,0,.18,0,{seat});cb(w-.12,.12,w-.13,purpleLight,0,.34,0,{seat});cb(w,.53,.18,col,0,.55,-w*.40,{seat});cb(.13,.26,w,col,-w*.44,.46,0,{seat});cb(.13,.26,w,col,w*.44,.46,0,{seat});cb(.34,.24,.07,cream,0,.69,-w*.30);[-.3,.3].forEach(a=>[-.3,.3].forEach(k=>cb(.1,.12,.1,beam,a,.06,k)));
  }
  function stool(x,z,yaw,col,register){var seat={local:[x,z],height:.40,yaw:yaw};if(register!==false){r.userData.seats.push(seat);ob(x,z,.57,.57);}cyl(.60,.13,.60,col,x,.34,z,0,0,register===false?undefined:{seat});for(var j=0;j<3;j++){var a=j*2.094;cyl(.075,.32,.075,beam,x+.18*Math.cos(a),.16,z+.18*Math.sin(a));}}
  function roundTable(x,z,w,c,tag){ob(x,z,w,w);cyl(w*.43,.57,w*.43,beam,x,.285,z);cyl(w,.16,w,trim,x,.61,z,0,0,tag);cyl(w*.85,.04,w*.85,c,x,.71,z,0,0,tag);}
  // Cutaway lodge shell, wood floor with alternating board tones, thick visible stone base.
  b(10,.28,8,stone,0,-.14,0);b(9.82,.055,7.82,wood,0,.005,0);
  for(var i=0;i<20;i++){var xx=-4.65+i*.49;b(.46,.045,7.76,[0xb77c46,0xc48850,0xa96d40,0xbb7b48][i%4],xx,.023,0);for(var j=0;j<3;j++)b(.45,.012,.025,beam,xx,.051,-2.5+j*2.6+(i%2?.55:0));}
  b(10,3.25,.20,wall,0,1.625,-3.92);b(.20,3.25,8,wall,-4.92,1.625,0);
  for(var i=0;i<20;i++)b(.035,3.20,.035,beam,-4.74+i*.49,1.60,-3.79);
  for(var i=0;i<16;i++)b(.035,3.20,.035,beam,-4.79,1.60,-3.73+i*.49);
  [0.16,3.03,3.23].forEach(y=>{b(10,.16,.25,y===3.23?trim:beam,0,y,-3.79);b(.25,.16,8,y===3.23?trim:beam,-4.79,y,0);});
  [-4.72,-1.7,1.67,4.72].forEach(x=>{b(.21,3.24,.29,beam,x,1.62,-3.69);b(.32,.20,.36,stone,x,3.27,-3.69);});
  // Low rail shows the cutaway but never occludes the player or the central doorway.
  [-4.8,-3.1,-1.4,2.1,3.7,4.8].forEach(x=>{b(.20,.46,.21,trim,x,.23,3.83);b(.25,.10,.27,stone,x,.50,3.83);});
  [-3.10,3.40].forEach(x=>{b(3.18,.10,.16,beam,x,.15,3.83);b(3.18,.10,.16,trim,x,.44,3.83);for(var j=0;j<8;j++)b(.07,.28,.08,wood,x-1.44+j*.41,.29,3.83);});
  b(1.70,.11,.48,trim,.50,.055,3.53);lamp(-4.55,2.65,-3.56);lamp(4.32,2.65,-3.56);
  // Three snow-flower balcony boxes and glowing entry lanterns sit on the visible rim,
  // outside the 3.35 walk limit so they cannot obstruct seats or stair approaches.
  [-3.25,-.90,3.30].forEach(x=>{b(1.13,.23,.36,wood,x,.24,3.82);b(1.20,.08,.41,trim,x,.39,3.82);for(var j=0;j<7;j++){sphere(.20,.16,.20,j%2?0x628b3e:0x79a347,x-.49+j*.16,.48,3.82);sphere(.13,.11,.13,cream,x-.49+j*.16,.55,3.80);}});
  [-4.65,4.65].forEach(x=>{b(.20,.62,.20,trim,x,.31,3.78);b(.25,.33,.25,beam,x,.78,3.78);b(.18,.24,.18,amber,x,.78,3.78,null,0,true);b(.31,.07,.31,trim,x,.98,3.78);});

  // Stairs belong at right edge on both floors, leaving the current transition approach open.
  for(var i=0;i<10;i++){var z=floor===1?-.90-i*.26:2.40-i*.26,y=.075+i*.14;b(.64,y*2,.25,wood,4.73,y,z);b(.68,.065,.28,trim,4.73,2*y+.04,z);}
  ob(4.73,floor===1?-2.07:1.23,.68,2.60);b(.12,1.54,.12,beam,4.99,.77,floor===1?-2.11:1.22);
  label(floor===1?'UPSTAIRS':'DOWNSTAIRS',4.14,2.87,-3.52,1.25);
  if(floor===1){
    // Boutique left: tiered folded clothing, racks, fitting curtain and mirror.
    rug(-3.2,-.7,2.54,3.82,0x5a8587);shelving(-3.6,-3.45,1.54,'clothes');ob(-3.6,-3.43,1.65,.55);
    b(.48,1.65,2.24,beam,-4.47,.825,-.55);ob(-4.47,-.55,.55,2.24);
    b(.17,.09,2.10,trim,-4.12,1.54,-.55);
    for(var i=0;i<5;i++){var z=-1.39+i*.41,c=[blue,purple,0xe2ae5d,0x629c9d,0xe8d1a8][i];b(.30,.58,.25,c,-4.10,1.13,z,{directSection:'shop'});b(.40,.27,.30,c,-4.10,1.28,z);b(.10,.30,.32,c,-4.27,1.02,z);}
    b(1.12,.60,.60,trim,-2.70,.30,-2.86,{directSection:'shop'});ob(-2.70,-2.86,1.12,.60);for(var j=0;j<3;j++)b(.28,.10,.38,[purple,blue,amber][j],-2.99+j*.29,.68,-2.86);
    label('BOUTIQUE',-3.22,2.70,-3.52,2.25);
    // Fitting room at rear-left; draped actual pleated curtain and rounded mirror.
    b(.86,2.03,.56,beam,-1.60,1.015,-3.31);ob(-1.60,-3.31,.86,.56);for(var i=0;i<9;i++)b(.105,1.78,.09,i%2?purple:purpleLight,-2.02+i*.105,1.06,-2.98);cyl(.93,.07,.10,trim,-1.60,1.99,-2.91);
    b(.58,1.55,.10,trim,-.71,1.0,-3.54,{directSection:'fitting'});b(.44,1.36,.05,0x9fc2d2,-.71,1.0,-3.46,{directSection:'fitting'});b(.035,1.19,.01,0xd2e6ec,-.81,1.03,-3.425,null,-.10);b(.025,.53,.012,0xe5f4f7,-.72,1.34,-3.424,null,-.10);
    // Warm lounge center: masonry fireplace, mantel artwork, small snack table.
    var fx=.15; b(1.66,1.53,.48,stone,fx,.765,-3.38);ob(fx,-3.38,1.66,.49);
    for(var j=0;j<5;j++)for(var i=0;i<4;i++){if(j<3&&i>0&&i<3)continue;b(.39,.27,.05,[0xa99890,0xaa9688,0xc8b2a0][(i+j)%3],fx-.60+i*.4,.14+j*.29,-3.11);}
    b(.79,.72,.07,0x432b27,fx,.48,-3.06);b(.96,.09,.17,beam,fx,.11,-3.01);for(var i=0;i<4;i++)part('cone',fx+(i-1.5)*.14,.37+i%2*.12,-2.98,.22,.50,.12,i%2?amber:0xf18b36,0,0,0,true);
    b(1.79,.15,.67,trim,fx,1.56,-3.37);framedMountains(fx,2.19,-3.57,1.18,.77);plant(-.79,-3.24,0,.85);plant(1.12,-3.2,0,.85);lamp(-.86,2.40,-3.57);lamp(1.15,2.40,-3.57);
    rug(-.3,1.18,2.42,2.42,purple);chair(-1.4,1.6,Math.PI/2,purple,.93);chair(.80,.81,-Math.PI/2,purple,.93);
    roundTable(-.30,1.30,.82,wood);cup(-.49,1.25,.73);snack(-.16,1.36,.73);
    // Tall hearth mantel supports an actual warm local light, open flame and fire logs.
    for(var j=0;j<3;j++)cyl(.16,.54,.16,0x7f4c29,fx+(j-1)*.19,.20,-2.89,j*.33,Math.PI/2);
    function warmth(x,y,z,power,dist){var light=new T.PointLight(0xffb35b,power,dist,2);light.position.set(x,y,z);base.add(light);}
    warmth(fx,.65,-2.79,2.1,4.1);
    lamp(-.30,1.06,1.30);warmth(-.30,1.15,1.3,1.4,3.1);
    // Café right: pastry case, barista back shelving, warm menu, seating and tray.
    shelving(2.76,-3.48,1.58,'cafe');ob(2.76,-3.48,1.58,.52);
    label('CAFÉ',2.75,2.71,-3.51,1.50);
    // Recognizable existing café/crew order workflow: wall menu and order counter.
    label('ORDER HERE',2.42,.39,-2.05,1.33);
    label('COCOA • SNACKS',2.75,2.40,-3.50,1.48);
    label('FITTING',-1.43,2.33,-3.41,.94);

    b(2.35,.62,.66,beam,2.42,.31,-2.43);ob(2.42,-2.43,2.35,.66);b(2.49,.105,.76,trim,2.42,.665,-2.43);
    b(1.15,.055,.47,trim,1.95,.73,-2.44);b(1.21,.065,.51,beam,1.95,1.16,-2.44);[-.57,.57].forEach(dx=>{b(.055,.41,.45,trim,1.95+dx,.95,-2.44);});b(1.12,.045,.42,trim,1.95,.94,-2.44);
    for(var j=0;j<2;j++)for(var i=0;i<4;i++){part('soft',1.51+i*.27,.82+j*.20,-2.34,.20,.12,.20,i%2?0xeaaa45:0xf6d987);sphere(.08,.05,.08,cream,1.51+i*.27,.90+j*.20,-2.34);}
    var glass=new T.Mesh(new T.BoxGeometry(1.10,.37,.028),new T.MeshStandardMaterial({color:0xaaddf1,transparent:true,opacity:.22,roughness:.16,depthWrite:false}));glass.position.set(1.95,.95,-2.18);base.add(glass);interactive++;

    b(.43,.43,.35,dark,3.21,.94,-2.43);b(.18,.1,.19,cream,3.21,.73,-2.16);cup(3.47,-2.39,.72);lamp(2.15,2.30,-3.56);
    roundTable(2.1,-1.52,.68,wood);stool(2.1,-.72,Math.PI,purple);cup(2.10,-1.55,.76);snack(2.35,-1.43,.74);stool(1.30,-1.64,Math.PI,purple);stool(3.36,-1.63,Math.PI,purple);
    plant(3.64,-3.30,0,.70);plant(-4.38,2.85,0,.92);plant(4.25,2.85,0,.82);
  }else{
    // Gym left: true treadmill belt/deck, weight rack, compact bench, exercise ball.
    rug(-3.35,-.30,3.04,6.60,blue);framedMountains(-3.24,2.46,-3.57,2.25,1.16);lamp(-2.0,2.62,-3.51);
    // Wall-mounted reception and equipment wayfinding; no new reception mechanic.
    label('GYM • CHECK IN',-3.10,2.98,-3.47,1.62);
    label('CARDIO',-3.20,1.90,-3.52,1.07);
    label('STRENGTH',-4.34,1.57,-3.45,.97);
    var tx=-3.2,tz=-1.54;ob(tx,tz,1.10,2.34);b(1.10,.18,2.35,metal,tx,.30,tz,{directSection:'gym'});b(.91,.105,2.08,dark,tx,.477,tz,{directSection:'gym'});for(var i=0;i<11;i++)b(.86,.012,.023,0x595c69,tx,.536,tz-.93+i*.185);
    [-.47,.47].forEach(dx=>{b(.14,1.20,.15,metal,tx+dx,.88,tz-.9);b(.16,.12,.83,metal,tx+dx,1.19,tz-.52);});
    b(1.02,.40,.16,metal,tx,1.39,tz-.91,{directSection:'gym'});b(.79,.25,.025,0x62c2ea,tx,1.41,tz-.81,null,0,true);for(var j=0;j<5;j++)b(.10,.045+j*.023,.03,cream,tx-.27+j*.13,1.37,tz-.788);
    // A compact second treadmill tucked along the left-rear side; trainer mounts the existing main deck.
    var tx2=-3.75,tz2=-3.30;ob(tx2,tz2,1.04,.64);part('soft',tx2,.16,tz2,.64,.23,1.04,metal,Math.PI/2);b(.53,.09,.91,dark,tx2,.32,tz2,null,Math.PI/2);
    [-.26,.26].forEach(dz=>{b(.09,.70,.075,metal,tx2-.43,.52,tz2+dz);});b(.70,.25,.13,metal,tx2-.43,.89,tz2,{directSection:'gym'},Math.PI/2);b(.53,.15,.025,0x65bedb,tx2-.35,.90,tz2,null,Math.PI/2,true);
    // Stationary cardio bike on the rear right edge of the gym, away from entry aisle.
    ob(-2.12,-2.99,.60,.70);cyl(.59,.12,.59,metal,-2.12,.28,-2.95,0,Math.PI/2);cyl(.41,.14,.41,purple,-2.12,.28,-2.94,0,Math.PI/2);b(.10,.74,.12,metal,-2.12,.40,-3.06);b(.32,.10,.25,dark,-2.12,.75,-2.84);b(.10,.91,.10,metal,-2.12,.46,-3.30);b(.40,.10,.13,metal,-2.12,.94,-3.30);b(.32,.24,.12,blue,-2.12,1.08,-3.29,{directSection:'gym'});
    // Weights aligned along left wall, keeping existing strength spot at [-2.5,2.5].
    ob(-4.42,-.1,.55,1.65);for(var j=0;j<2;j++){b(.48,.10,1.60,metal,-4.42,.31+j*.49,-.1);for(var k=0;k<4;k++){var z=-.67+k*.38;cyl(.11,.40,.11,metal,-4.40,.45+j*.49,z,0,Math.PI/2);var plate=.23+k*.026;cyl(plate,.12,plate,dark,-4.40,.45+j*.49,z-.14,0,Math.PI/2);cyl(plate,.12,plate,dark,-4.40,.45+j*.49,z+.14,0,Math.PI/2);cyl(plate*.57,.030,plate*.57,0xa2abb8,-4.40,.45+j*.49,z+.215,0,Math.PI/2);}}
    b(.10,1.1,.10,metal,-4.57,.55,-.89);b(.10,1.1,.10,metal,-4.57,.55,.69);
    ob(-3.78,1.47,.86,1.14);part('soft',-3.78,.49,1.47,.72,.16,1.08,purple,0,0,0,false,{directSection:'gym'});part('soft',-3.78,.68,1.13,.68,.14,.63,purpleLight,0,-.42);b(.60,.10,.98,metal,-3.78,.08,1.47);[-.39,.39].forEach(z=>b(.12,.36,.12,metal,-3.78,.24,1.47+z));
    b(.8,.045,.9,purple,-3.85,.045,2.78);part('soft',-3.88,.12,2.59,.31,.13,.20,cream);cyl(.12,.30,.12,purpleLight,-3.61,.19,2.97);cyl(.09,.07,.09,cream,-3.61,.38,2.97);b(.50,.10,.35,trim,-4.46,.64,2.28);for(var k=0;k<3;k++)part('soft',-4.46,.76+k*.10,2.28,.38,.11,.24,k%2?purple:cream);
    sphere(.64,.64,.64,purpleLight,-4.31,.32,-2.56);plant(-4.39,3.22,0,.77);cyl(.29,.3,.29,0x68a9d1,-4.46,1.02,2.28);b(.50,.80,.44,beam,-4.46,.4,2.28);ob(-4.46,2.28,.50,.44);
    // Central football lounge: two plush two-place couches represented as four cushions,
    // central lit table, pitch animation and banners, with existing active seat coords.
    rug(.17,.71,3.60,4.12,purple);
    var screenX=.15,screenZ=-3.66,screenY=2.03; b(3.24,1.82,.22,beam,screenX,screenY,screenZ,{directSection:'football'});b(3.00,1.56,.13,0x51a45a,screenX,screenY,screenZ+.16,{directSection:'football'},0,true);
    for(var j=0;j<6;j++)b(.46,1.50,.01,j%2?0x73b85f:0x59a34d,screenX-1.15+j*.46,screenY,screenZ+.235);
    b(2.84,.034,.025,cream,screenX,screenY,screenZ+.25);b(.034,1.46,.025,cream,screenX,screenY,screenZ+.25);ring(.55,.55,.07,cream,screenX,screenY,screenZ+.25);
    [-1,1].forEach(side=>{b(.03,1.43,.03,cream,screenX+side*1.39,screenY,screenZ+.25);b(.33,.52,.04,cream,screenX+side*1.25,screenY,screenZ+.246);b(.28,.43,.05,0x5ea95e,screenX+side*1.25,screenY,screenZ+.28);b(.28,.83,.36,metal,screenX+side*1.81,1.12,-3.41);for(var j=0;j<2;j++)part('cyl',screenX+side*1.81,.93+j*.37,-3.20,.20,.06,.20,dark,0,Math.PI/2);});
    r.userData.matchActors=[];for(var m=0;m<10;m++){var side=m<5?-1:1,j=m%5,xx=screenX+side*(.28+(j%3)*.38),yy=1.52+Math.floor(j/3)*.78+(j%2)*.09;var marker=b(.12,.13,.035,side<0?0xf2bb8c:0x84c8fc,xx,yy,screenZ+.29,{},0,true);var head=new T.Mesh(new T.IcosahedronGeometry(.52,0),new T.MeshBasicMaterial({color:0xf1edf5}));head.position.set(0,.67,.7);head.scale.set(.74,.64,.50);marker.add(head);r.userData.matchActors.push({mesh:marker,x:xx,y:yy,i:m});}
    r.userData.matchBall=b(.09,.09,.045,cream,screenX,screenY,screenZ+.30,{},0,true);
    [-1,1].forEach(side=>{for(var j=0;j<4;j++)b(.27,.014,.018,cream,screenX+side*1.26,screenY-.20+j*.13,screenZ+.30);for(var j=0;j<3;j++)b(.014,.53,.018,cream,screenX+side*(1.14+j*.11),screenY,screenZ+.30);});
    label('ALPINE FOOTBALL',screenX,3.0,-3.38,2.72);
    b(3.21,.22,.58,trim,screenX,.81,-3.48);[-1.64,1.97].forEach(x=>{b(.37,.73,.06,purple,x,2.73,-3.5);b(.44,.065,.07,amber,x,3.08,-3.47);label('▲',x,2.70,-3.44,.26);});
    chair(-.61,.4,Math.PI,purple,.98);chair(.91,.4,Math.PI,purple,.98);
    // Connected visual sofa wings extend away from the seating approach; center aisle remains clear.
    [-.61,.91].forEach(x=>{part('soft',x,.26,.41,1.14,.25,.90,purple);part('soft',x,.60,.79,1.12,.48,.18,purple);part('soft',x,.69,.90,.40,.33,.055,0xccab72);b(.35,.055,.025,cream,x,.72,.94);});
    // Trophy shelf decor, themed pennants and a low media ledge rather than bare wall.
    [-1.60,1.98].forEach(x=>{cyl(.19,.12,.19,beam,x,2.12,-3.18);cyl(.15,.19,.15,amber,x,2.27,-3.18);ring(.28,.24,.10,amber,x,2.39,-3.18);sphere(.22,.19,.22,amber,x,2.40,-3.18);});

    // Side lounge chair and trophy/bookcase against wall; central aisle remains open.
    chair(-1.10,-1.42,Math.PI/4,purple,.72);chair(1.55,-1.37,-Math.PI/4,purple,.72);
    roundTable(.18,-.70,.79,wood);cup(-.04,-.70,.75);cup(.40,-.70,.75);snack(.18,-.59,.75);lamp(.18,.98,-.83);var matchLight=new T.PointLight(0xffb35b,1.8,3.8,2);matchLight.position.set(.18,1.2,-.70);base.add(matchLight);
    shelving(-1.60,-3.47,.48,'books');shelving(1.98,-3.47,.48,'books');plant(1.94,-2.94,0,.55);
    // Recreation right: arcade cabinets, decorative prize wheel, card table with chips.
    framedMountains(3.25,2.49,-3.58,1.80,1.12);
    function arcade(x,z,c){ob(x,z,.64,.69);b(.68,1.58,.70,c,x,.79,z,{directSection:'games'});b(.61,.73,.17,dark,x,1.08,z+.37,{directSection:'games'});b(.50,.58,.04,0x354d8f,x,1.10,z+.48,null,0,true);b(.61,.22,.04,amber,x,1.49,z+.40,null,0,true);b(.67,.18,.45,c,x,.60,z+.39);for(var j=0;j<3;j++)sphere(.075,.05,.075,[amber,0xdc6e78,0x64c3ec][j],x-.13+j*.14,.72,z+.52);cyl(.08,.16,.08,metal,x-.20,.77,z+.48);sphere(.13,.10,.13,0xdd595f,x-.20,.88,z+.48);for(var j=0;j<4;j++)b(.085,.085,.015,cream,x-.17+j*.10,1.12+(j%2)*.10,z+.51);}
    arcade(2.72,-2.88,0x2d82ad);arcade(3.48,-2.88,0xa94b9d);
    var wx=4.25,wz=-2.84;ob(wx,wz,.62,.61);b(.56,.29,.47,beam,wx,.145,wz);b(.12,1.20,.14,beam,wx,.72,wz);part('cyl',wx,1.46,wz,.84,.14,.84,amber,0,Math.PI/2);
    for(var j=0;j<8;j++){var a=j*Math.PI/4;part('box',wx+.23*Math.cos(a),1.46+.23*Math.sin(a),wz+.08,.26,.24,.035,[0xb94f86,0x6d5eb2,amber,0x449a9f][j%4],0,0,a);}
    ring(.88,.88,.11,amber,wx,1.46,wz+.12);sphere(.15,.15,.10,cream,wx,1.46,wz+.17);for(var j=0;j<12;j++){var a=j*Math.PI/6;part('ico',wx+.40*Math.cos(a),1.46+.40*Math.sin(a),wz+.17,.075,.075,.06,amber,0,0,0,true);}part('cone',wx,1.90,wz+.19,.16,.20,.08,0xf07445,0,0,Math.PI);label('GAMES',3.45,3.05,-3.48,1.12);
    roundTable(3.45,.73,1.02,teal,{directSection:'games'});stool(3.45,2.07,Math.PI,0xb75c57);stool(3.45,-.23,0,0xb75c57);
    for(var j=0;j<5;j++)b(.11,.025,.17,cream,3.23+j*.10,.75,.73,null,-.25+j*.12);
    for(var j=0;j<3;j++)for(var k=0;k<3;k++)cyl(.095,.029,.095,[amber,0x6ca6d1,0xc84f4a][j],3.11+j*.23,.75+k*.027,.96);
    plant(2.37,-3.16,0,.6);plant(4.35,3.17,0,.7);
  }
  var dummy=new T.Object3D(),color=new T.Color();
  Object.keys(batch).forEach(key=>{var data=batch[key];if(!data.length)return;var glowing=key.endsWith('Glow'),type=glowing?key.slice(0,-4):key;var material=new T.MeshStandardMaterial({color:0xffffff,roughness:.78,flatShading:true,emissive:glowing?0xd3a560:0,emissiveIntensity:glowing?.65:0}),mesh=new T.InstancedMesh(geometry(type),material,data.length);mesh.name='lifestyle-'+key;data.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(v.rx,v.ry,v.rz);dummy.scale.set(v.w,v.h,v.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);color.setHex(v.color);mesh.setColorAt(i,color);});mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=!glowing;mesh.receiveShadow=true;base.add(mesh);counts[key]=data.length;});
  r.userData.lifestyle={floor,counts,interactive,source:floor===1?'art/18_Lifestyle_Hub.png':'art/19_Upper_floor.png; art/20_Gym.png; art/21_Viewing_centre.png',treadmill:{local:[-3.2,-1.54],deck:.531},geometryDraws:Object.keys(counts).length+interactive};
  return r.userData.lifestyle;
}
return {build};
});
