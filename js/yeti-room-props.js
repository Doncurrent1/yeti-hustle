/* Approved 1.2 interior details. Batched, room-local, visual-only; no routes or economy changes. */
(function(root){'use strict';
function add(o){
  if(!o||!o.THREE||!o.room)throw Error('Room and THREE required');
  var T=o.THREE,r=o.room,id=o.id||r.userData.id,floor=o.floor||r.userData.floor||1,tier=Number(o.homeTier)||0;
  if(r.userData.roomPropInventory)return r.userData.roomPropInventory;
  var group=new T.Group();group.name='Approved interior props';r.add(group);var buckets={},inventory={},mats={};
  var C={wood:0xa76f40,dark:0x65412e,light:0xd89b5e,cream:0xf5e4c9,gold:0xe8b34d,teal:0x247f84,ink:0x25384a,purple:0x8859b4,steel:0x9ba4ad,green:0x78a74a,leaf:0x4b8a47,red:0xc85d52,orange:0xeaa44a,blue:0x39549b,stone:0xb3a6a2};
  function shape(name,type,col,x,y,z,w,h,d,rx,ry,rz,section,glow){
    inventory[name]=(inventory[name]||0)+1;var key=[type,col,section||'',glow||0].join(':');var b=buckets[key]||(buckets[key]={type:type,color:col,section:section,glow:glow||0,transforms:[]});
    var p=new T.Vector3(x,y,z),q=new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry||0,rz||0));b.transforms.push(new T.Matrix4().compose(p,q,new T.Vector3(w,h,d)));
  }
  function box(n,c,x,y,z,w,h,d,rx,ry,rz,s,g){shape(n,'box',c,x,y,z,w,h,d,rx,ry,rz,s,g);}
  function cyl(n,c,x,y,z,w,h,d,rx,ry,rz,s,g){shape(n,'cyl',c,x,y,z,w,h,d,rx,ry,rz,s,g);}
  function gem(n,c,x,y,z,w,h,d,rx,ry,rz,s){shape(n,'gem',c,x,y,z,w,h,d,rx,ry,rz,s);}
  function plant(n,x,y,z,s){s=s||1;cyl(n,C.wood,x,y+.12*s,z,.28*s,.24*s,.28*s);cyl(n,C.dark,x,y+.245*s,z,.245*s,.035*s,.245*s);for(var i=0;i<5;i++){var a=i*Math.PI*2/5;gem(n,i%2?C.green:C.leaf,x+Math.cos(a)*.10*s,y+.39*s,z+Math.sin(a)*.10*s,.14*s,.31*s,.11*s,Math.sin(a)*.52,0,-Math.cos(a)*.52);}}
  function mug(n,x,y,z,c,s){s=s||1;cyl(n,c||C.cream,x,y+.095*s,z,.16*s,.19*s,.16*s);cyl(n,C.dark,x,y+.194*s,z,.132*s,.012*s,.132*s);cyl(n,c||C.cream,x+.091*s,y+.115*s,z,.091*s,.045*s,.091*s,Math.PI/2);}
  function book(n,x,y,z,c,w,h,d,r){box(n,c,x,y+h/2,z,w,h,d,0,r||0);box(n,C.cream,x,y+h*.52,z+d*.47,w*.85,h*.77,.014,0,r||0);}
  function plaque(n,x,y,z,w,h,base){box(n,C.dark,x,y,z,w+.10,h+.10,.075);box(n,base||C.cream,x,y,z+.047,w,h,.025);gem(n,C.light,x-.17*w,y-.04*h,z+.065,.32*w,.48*h,.028,0,0,.12);gem(n,C.gold,x+.15*w,y-.10*h,z+.068,.38*w,.57*h,.028,0,0,-.11);}
  function shelf(n,x,y,z,w,depth){box(n,C.wood,x,y,z,w,.08,depth);[-1,1].forEach(function(a){box(n,C.dark,x+a*(w/2-.08),y-.15,z,.09,.3,depth*.72);});}
  function keyboard(n,x,y,z,w){box(n,C.ink,x,y+.038,z,w,.064,.24,0,0,0,'computer');for(var i=0;i<5;i++)box(n,C.steel,x-w*.38+i*w*.19,y+.077,z,w*.13,.015,.11,0,0,0,'computer');}
  function produce(n,x,y,z,tones){box(n,C.dark,x,y+.04,z,.60,.09,.36);box(n,C.light,x,y+.12,z+.15,.60,.14,.055);for(var j=0;j<6;j++)gem(n,tones[j%tones.length],x-.20+(j%3)*.20,y+.17,z-.08+Math.floor(j/3)*.14,.15,.15,.15);}
  function terminal(n,x,y,z,s){s=s||1;box(n,C.steel,x,y+.15*s,z,.31*s,.30*s,.31*s,0,0,0,id);box(n,C.ink,x,y+.32*s,z-.03*s,.40*s,.34*s,.13*s,-.20,0,0,id);box(n,C.teal,x,y+.33*s,z+.042*s,.33*s,.25*s,.018*s,-.20,0,0,id,.18);box(n,C.cream,x,y+.11*s,z+.19*s,.23*s,.035*s,.06*s,0,0,0,id);}
  function banner(n,x,y,z,w,h){box(n,C.gold,x,y+h/2+.03,z,w+.08,.06,.06);box(n,C.purple,x,y,z,w,h,.045);gem(n,C.cream,x,y,z+.035,w*.42,h*.32,.035,0,0,Math.PI/4);}
  function snacks(n,x,y,z){cyl(n,C.light,x,y+.023,z,.34,.046,.34);for(var i=0;i<5;i++)gem(n,i%2?C.gold:C.orange,x+(i%3-1)*.065,y+.075,z+Math.floor(i/3)*.06-.04,.09,.075,.09);}
  // Architectural composition: these wall-mounted beams establish depth without
  // touching the authored floor collision or camera cutaway geometry.
  if(id==='home'||id==='hangout'||id==='market'){
    var beam='cedar framing';box(beam,C.dark,0,3.68,-3.63,9.65,.22,.20);
    [-4.5,-1.36,1.35,4.49].forEach(function(x){box(beam,C.wood,x,1.83,-3.61,.18,3.49,.23);box(beam,C.light,x,1.83,-3.486,.042,3.49,.03);});
    [-1,1].forEach(function(side){box(beam,C.dark,side*3.89,3.23,-3.59,1.13,.14,.19,0,0,-side*.65);});
    box(beam,C.dark,-4.61,3.61,0,.22,.20,7.60);
  }
  function lantern(n,x,y,z){box(n,C.dark,x,y+.18,z,.31,.065,.20);box(n,C.gold,x,y,z,.22,.30,.18,0,0,0,null,.20);box(n,C.cream,x,y,z+.105,.13,.23,.024,0,0,0,null,.26);box(n,C.dark,x,y-.18,z,.31,.065,.20);}
  function runner(n,x,z,w,d,color){box(n,color,x,.065,z,w,.018,d);[-1,1].forEach(function(i){box(n,C.gold,x+i*(w/2-.07),.079,z,.04,.008,d-.10);box(n,C.gold,x,.079,z+i*(d/2-.07),w-.10,.008,.04);});}
  function wallStall(n,x,z,side){var ix=x-side*.16;box(n,C.wood,x,.36,z,.40,.72,2.18);box(n,C.light,ix,.75,z,.32,.085,2.25);for(var i=0;i<3;i++){box(n,C.dark,x,.20,z-.70+i*.70,.42,.26,.56);box(n,C.light,ix,.39,z-.70+i*.70,.05,.05,.51);}
    for(var j=0;j<8;j++)box('market stall awning',j%2?C.cream:C.red,x-side*.06,2.21,z-.98+j*.28,.55,.09,.28,0,0,side*.17);
    for(var j=0;j<3;j++)for(var k=0;k<3;k++)gem(n,[C.red,C.orange,C.green][(j+k)%3],ix,.85+(j%2)*.03,z-.85+j*.65+k*.18,.13,.16,.17);}
  function sideKiosk(n,x,z,side){box(n,C.steel,x,.48,z,.37,.95,.64);box(n,C.dark,x-side*.055,.99,z,.25,.46,.69,0,0,-side*.17,id);box(n,C.teal,x-side*.188,1.0,z,.027,.34,.53,0,0,-side*.17,id,.18);box(n,C.gold,x,.08,z,.37,.065,.65);}
  if(id==='home'){
    lantern('cabin wall lantern',3.79,1.54,-3.47);
    plaque('mountain wall art',-2.82,1.56,-3.64,1.12,.65);
    cyl('stove flue',0x3c383c,0,2.56,-3.55,.22,1.94,.22);cyl('stove flue',0x29272a,0,1.8,-3.55,.30,.10,.30);plant('hearth plant',.44,1.68,-3.32,.62);
    // Textured quilt and footboard remain within original bed collision envelope.
    for(var i=0;i<5;i++)box('quilt seams',0x3c9998,-2.9,.42,-1.28+i*.43,2.31,.016,.025);
    for(var i=0;i<3;i++)box('quilt seams',0x3c9998,-3.68+i*.78,.42,-.41,.025,.016,2.00);
    box('bed footboard',C.wood,-2.9,.34,.80,2.47,.53,.11,0,0,0,'bed');gem('bed crest',C.cream,-2.9,.38,.868,.39,.22,.035,0,0,Math.PI/4,'bed');
    keyboard('workstation keyboard',2.15,.69,-2.50,.69);mug('workstation mug',2.86,.69,-2.58,C.cream,.86);box('mouse',C.steel,2.65,.733,-2.49,.13,.07,.18,0,0,0,'computer');
    if(tier>=2){
      // Lodge and Retreat have broad stone hearths within the stove footprint.
      for(var row=0;row<4;row++)for(var side of [-1,1])box('lodge stone hearth',C.stone,side*.58,.20+row*.34,-3.03,.24,.30,.10);
      box('lodge hearth mantle',C.light,0,1.66,-3.02,1.46,.12,.39);box('lodge stone hearth',C.stone,0,1.47,-2.88,1.40,.22,.12);
      for(var side of [-1,1]){box('lodge mantle candles',C.cream,side*.52,1.81,-2.99,.09,.18,.09);gem('lodge mantle candles',C.gold,side*.52,1.94,-2.99,.065,.11,.065);}
      runner('lodge patterned rug',.12,.7,3.34,3.04,C.red);for(var j=0;j<4;j++)gem('lodge rug motifs',C.gold,.12,.081,-.34+j*.67,.36,.013,.28,0,0,0);
      box('lodge side monitor',C.ink,1.09,.98,-3.05,.62,.40,.11,0,.17,0,'computer');box('lodge side monitor',C.teal,1.09,.99,-2.983,.50,.30,.025,0,.17,0,'computer',.13);box('lodge side monitor',C.dark,1.09,.75,-3.04,.29,.10,.19,0,0,0,'computer');shelf('lodge books and logs',-.84,2.15,-3.54,.76,.42);for(var i=0;i<3;i++)book('lodge books and logs',-1.08+i*.19,2.2,-3.53,[C.gold,C.teal,C.red][i],.15,.19,.23);cyl('lodge wood basket',C.wood,.98,.2,-3.55,.35,.40,.35);for(var i=0;i<3;i++)cyl('lodge wood basket',C.light,.87+i*.11,.42,-3.55,.10,.35,.10,0,0,.15);}
    if(tier>=3){
      // Taller window reads as chalet glazing in the cutaway, still below wall top.
      box('retreat tall window',C.dark,2.36,2.76,-3.61,2.23,1.91,.13);box('retreat tall window',0x619ecb,2.36,2.76,-3.53,2.02,1.70,.04,0,0,0,null,.13);box('retreat tall window',C.cream,2.36,2.76,-3.49,.08,1.70,.03);box('retreat tall window',C.cream,2.36,2.76,-3.49,2.02,.08,.03);
      runner('retreat woven rug',.12,.7,3.34,3.04,C.cream);lantern('retreat accent lighting',-4.45,1.58,-2.9);
      box('retreat side monitor',C.ink,3.20,.98,-3.08,.57,.40,.11,0,-.17,0,'computer');box('retreat side monitor',C.teal,3.20,.99,-3.013,.47,.30,.025,0,-.17,0,'computer',.13);plaque('retreat trophies',3.98,2.65,-3.61,.62,.62,C.ink);plaque('retreat trophies',3.98,1.88,-3.61,.62,.62,C.ink);}
  }else if(id==='market'){
    wallStall('market perimeter stall',-4.64,1.47,-1);wallStall('market perimeter stall',4.64,-.15,1);lantern('market stall lantern',-4.33,1.90,1.55);lantern('market stall lantern',4.33,1.90,-.15);runner('market patterned runner',0,1.17,1.14,3.75,C.red);
    // Existing counter ends support visible produce and packages; no new floor obstruction.
    produce('market produce',-2.93,.695,-1.28,[C.red,C.gold]);produce('market produce',2.97,.695,-1.28,[C.orange,C.green]);
    for(var j=0;j<2;j++){box('market crates',C.wood,2.03+j*.45,.80,-1.57,.37,.21,.37);box('market crates',C.light,2.03+j*.45,.915,-1.57,.27,.03,.29);}
    book('market ledger',-.51,.69,-1.17,C.teal,.42,.055,.26);terminal('market terminal',-1.95,.69,-1.34,.72);
    box('market chart',C.dark,0,2.55,-3.63,2.18,.78,.08);box('market chart',C.ink,0,2.55,-3.57,2.01,.64,.04);
    for(var j=0;j<14;j++){var yy=2.38+((j*7)%6)*.055+j*.006,col=j%3?0x65d8ac:0xe46d67;box('market chart',col,-.91+j*.14,yy,-3.535,.055,.12+((j+1)%3)*.04,.02);box('market chart',col,-.91+j*.14,yy,-3.518,.016,.23,.015);}
    // Striped wall-side canopy, only over existing high shelves.
    for(var j=0;j<8;j++)box('market stall awning',j%2?C.cream:C.red,-4.49,2.29,-.41+j*.22,.47,.095,.22,0,0,.12);
    box('market balance scale',C.gold,3.0,.76,-1.60,.26,.12,.18);cyl('market balance scale',C.gold,3.0,.96,-1.60,.05,.40,.05);box('market balance scale',C.gold,3.0,1.15,-1.60,.45,.04,.04);[-.20,.20].forEach(function(x){cyl('market balance scale',C.gold,3.0+x,1.02,-1.60,.026,.22,.026);cyl('market balance scale',C.gold,3.0+x,.90,-1.60,.19,.04,.19);});
    for(var j=0;j<2;j++){var sy=1.18+j*.62;box('market wall shelves',C.wood,-4.54,sy,.3,.40,.075,1.58);for(var k=0;k<4;k++)gem('market wall shelves',[C.orange,C.red,C.gold,C.green][k],-4.54,sy+.14,-.20+k*.34,.23,.22,.23);}
  }else if(id==='bank'){
    // Fluted stone uprights and low floor kiosks hug perimeter outside playable bounds.
    [-4.47,4.47].forEach(function(x){cyl('bank fluted pillars',C.stone,x,1.68,-3.43,.32,3.14,.32);for(var j=0;j<6;j++){var a=Math.PI*2*j/6;cyl('bank fluted pillars',C.cream,x+Math.cos(a)*.148,1.68,-3.43+Math.sin(a)*.148,.054,3.05,.054);}box('bank pillar capitals',C.cream,x,3.32,-3.43,.52,.14,.49);box('bank pillar capitals',C.cream,x,.105,-3.43,.52,.16,.49);});
    sideKiosk('bank perimeter kiosks',-4.62,2.35,-1);sideKiosk('bank perimeter kiosks',4.62,2.35,1);
    // Rear vault door and safe boxes are visual fixtures, not custody operations.
    cyl('vault door',C.dark,3.82,1.55,-3.62,1.75,.17,1.75,Math.PI/2);cyl('vault door',C.gold,3.82,1.55,-3.505,1.59,.065,1.59,Math.PI/2);cyl('vault door',C.blue,3.82,1.55,-3.461,1.45,.055,1.45,Math.PI/2);
    for(var j=0;j<8;j++){var a=j*Math.PI/4;cyl('vault bolts',C.gold,3.82+Math.cos(a)*.52,1.55+Math.sin(a)*.52,-3.407,.073,.038,.073,Math.PI/2);}
    cyl('vault handwheel',C.gold,3.82,1.55,-3.38,.24,.10,.24,Math.PI/2);for(var j=0;j<4;j++)box('vault handwheel',C.gold,3.82,1.55,-3.33,.45,.045,.06,0,0,j*Math.PI/4);
    for(var row=0;row<3;row++)for(var col=0;col<4;col++){var z=-.45+col*.37,y=1.18+row*.36;box('safe deposit cabinet',C.wood,-4.62,y,z,.23,.34,.34);box('safe deposit cabinet',C.gold,-4.485,y,z,.052,.28,.28);box('safe deposit cabinet',C.dark,-4.448,y,z,.025,.06,.11);}
    terminal('bank self-service terminal',-2.65,.69,-1.33,.78);terminal('bank self-service terminal',2.72,.69,-1.33,.78);book('bank counter ledger',.15,.69,-1.07,C.blue,.45,.065,.27);plant('bank counter plant',-3.19,.69,-1.25,.75);
    cyl('bank gold emblem',C.gold,0,.41,-.594,.37,.058,.37,Math.PI/2);gem('bank gold emblem',C.cream,0,.41,-.55,.24,.17,.027,0,0,Math.PI/4);
    box('bank runner',C.blue,0,.034,1.14,1.05,.019,3.82);[-.55,.55].forEach(function(x){box('bank runner',C.gold,x,.046,1.14,.05,.009,3.82);});
  }else if(id==='hangout'&&floor===1){
    // Side-wall changing curtain and boutique-specific silhouette.
    box('boutique fitting curtain',C.gold,-4.64,2.18,1.82,.20,.08,1.34);for(var i=0;i<8;i++)box('boutique fitting curtain',i%2?C.purple:0x9a71bf,-4.60+(i%2)*.04,1.27,1.26+i*.16,.12,1.72,.18);
    for(var i=0;i<5;i++){var x=-3.75+i*.65,col=[C.red,C.teal,C.purple,C.gold,C.blue][i];box('boutique coat silhouettes',col,x,1.62,-2.51,.30,.52,.15,0,0,0,'shop');[-1,1].forEach(function(side){box('boutique coat silhouettes',col,x+side*.20,1.66,-2.50,.16,.35,.15,0,0,side*.24,'shop');});box('boutique coat silhouettes',C.cream,x,1.83,-2.411,.14,.08,.025,0,0,0,'shop');}
    // Café rear display sits against wall, outside floor walk boundary.
    box('cafe pastry counter',C.wood,2.10,.40,-3.55,1.78,.80,.48);box('cafe pastry counter',C.light,2.10,.84,-3.50,1.85,.08,.50);for(var i=0;i<4;i++)gem('cafe pastry counter',i%2?C.gold:C.orange,1.47+i*.40,.96,-3.40,.22,.15,.18);box('cafe pastry counter',0x789da8,2.10,1.08,-3.61,1.78,.06,.42);
    lantern('cafe wall lantern',1.32,1.72,-3.47);runner('boutique purple runner',.12,1.13,1.24,2.9,C.purple);
    for(var i=0;i<4;i++){box('folded wardrobe stock',[C.purple,C.teal,C.cream,C.red][i],-3.75+i*.72,1.17,-2.43,.47,.11,.46,0,0,0,'shop');box('folded wardrobe stock',[C.gold,C.cream,C.blue,C.purple][i],-3.75+i*.72,1.29,-2.43,.42,.11,.43,0,0,0,'shop');}
    box('clothing rail',C.dark,-2.47,2.06,-2.67,3.1,.065,.07);for(var i=0;i<5;i++)box('clothing rail',C.light,-3.75+i*.65,1.99,-2.67,.036,.14,.04);
    box('boutique mirror',C.gold,-4.61,1.65,.18,.13,1.35,.66);box('boutique mirror',0xb2d4df,-4.525,1.65,.18,.025,1.22,.53);
    box('cafe menu',C.dark,0,2.38,-3.64,1.16,.65,.08);for(var i=0;i<4;i++)box('cafe menu',C.cream,-.24,2.58-i*.125,-3.585,.68-(i%2)*.09,.026,.018);
    mug('cafe china',2.38,.69,-2.0,C.cream);mug('cafe china',-.50,.69,1.65,C.cream,.85);snacks('cafe pastry',1.88,.69,-2.06);snacks('cafe pastry',-.09,.69,1.58);
  }else if(id==='hangout'&&floor===2){
    // Distinct gym/lounge/arcade zones use actual physical furniture positions.
    runner('football lounge gold-trim rug',.23,.20,3.40,2.95,C.purple);
    // Bronze trophies mounted above the existing lounge screen edge.
    for(var i=0;i<2;i++){var x=i?2.25:-1.93;box('football trophy shelf',C.wood,x,2.74,-3.38,.50,.07,.36);cyl('football trophy shelf',C.gold,x,2.85,-3.36,.27,.17,.27);cyl('football trophy shelf',C.gold,x,3.0,-3.36,.12,.18,.12);gem('football trophy shelf',C.gold,x,3.12,-3.36,.28,.25,.28);}
    box('treadmill console',C.teal,-3.2,1.44,-2.36,.86,.24,.04,0,0,0,'gym',.12);for(var i=0;i<3;i++)box('treadmill console',C.cream,-3.49+i*.23,1.43,-2.326,.13,.035,.02,0,0,0,'gym');
    // Flush recovery mat within the already verified clear gym station.
    box('recovery mat',C.purple,-2.22,.044,.61,.76,.023,1.37);box('recovery mat',0xa579c5,-2.22,.058,.61,.67,.008,1.25);
    for(var row=0;row<2;row++){var yy=.77+row*.37;box('weight wall rack',C.steel,-4.56,yy,1.52,.36,.07,1.55);for(var i=0;i<4;i++){var z=.98+i*.35;cyl('rack dumbbells',C.steel,-4.55,yy+.12,z,.06,.28,.06,Math.PI/2);[-.13,.13].forEach(function(off){cyl('rack dumbbells',C.ink,-4.55,yy+.12,z+off,.19,.08,.19,Math.PI/2);});}}
    shelf('recovery shelf',-3.45,1.84,-3.53,1.44,.36);for(var i=0;i<3;i++)cyl('rolled towels',C.cream,-3.86+i*.29,1.95,-3.48,.15,.25,.15,0,0,Math.PI/2);cyl('water bottle',0x5386b8,-2.94,2.0,-3.49,.13,.24,.13);cyl('water bottle cap',C.cream,-2.94,2.14,-3.49,.12,.04,.12);
    // Screen-side speakers and pennants, snack table and actual arcade cabinet controls.
    [-1.57,2.02].forEach(function(x){box('lounge speakers',C.ink,x,1.94,-3.39,.30,.76,.23);for(var j=0;j<2;j++)cyl('lounge speakers',C.steel,x,1.76+j*.32,-3.242,.17,.045,.17,Math.PI/2);});
    banner('football pennants',-1.86,3.15,-3.59,.52,.61);banner('football pennants',2.15,3.15,-3.59,.52,.61);snacks('match snacks',.14,.69,-.90);mug('match snacks',.65,.69,-.80,C.cream,.82);
    for(var i=0;i<2;i++){var x=3+i*.95;box('arcade marquee',C.gold,x,1.58,-2.463,.53,.13,.045,0,0,0,'games',.12);box('arcade control deck',i?C.purple:C.teal,x,.84,-2.43,.60,.12,.29,-.1,0,0,'games');cyl('arcade joystick',C.dark,x-.17,1.0,-2.32,.04,.18,.04,0,0,0,'games');gem('arcade joystick',C.red,x-.17,1.105,-2.32,.10,.10,.10,0,0,0,'games');for(var j=0;j<3;j++)cyl('arcade buttons',[C.red,C.gold,C.cream][j],x+.02+j*.10,.925,-2.31,.07,.04,.07,0,0,0,'games');}
    // Gambling/card table, wheel and wagering visuals were superseded by release rules.
    mug('arcade table snack',3.28,.69,.81,C.cream,.82);snacks('arcade table snack',3.64,.69,.81);
  }
  // Instancing per shape, palette, and existing interaction action keeps rich details cheap.
  var geos={box:()=>new T.BoxGeometry(1,1,1),cyl:()=>new T.CylinderGeometry(.5,.5,1,8),gem:()=>new T.IcosahedronGeometry(.5,0)};
  Object.values(buckets).forEach(function(b){var mat=new T.MeshStandardMaterial({color:b.color,flatShading:true,roughness:.85,emissive:b.glow?b.color:0,emissiveIntensity:b.glow});var mesh=new T.InstancedMesh(geos[b.type](),mat,b.transforms.length);b.transforms.forEach(function(m,i){mesh.setMatrixAt(i,m);});mesh.instanceMatrix.needsUpdate=true;if(b.section)mesh.userData.directSection=b.section;mesh.name='Approved '+b.type+' details';mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);});
  r.userData.roomPropInventory={families:inventory,instances:Object.values(inventory).reduce((a,b)=>a+b,0),batches:group.children.length};return r.userData.roomPropInventory;
}
var api={add:add};root.YetiRoomProps=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
