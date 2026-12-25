/* Full 3D approved Home tiers (Master pp32–34), Market (p36), Bank (p37).
   Replaces rather than overlays legacy cutaway; room-local canonical coordinates. */
(function(root){'use strict';
function build(o){
 var T=o.THREE,r=o.room,id=o.id||r.userData.id,tier=Number(o.homeTier)||0;
 if(!['home','market','bank'].includes(id))return false;if(r.userData.composition)return true;
 var C={cedar:0xb57542,beam:0xc58d54,dark:0x784827,shadow:0x533422,cream:0xf6e4c3,ivory:0xe2d2be,stone:0xb9a9a0,stoneDark:0x94857f,gold:0xe5ad44,light:0xffcf72,teal:0x267d86,tealLight:0x3ea0a4,red:0xda6c56,purple:0x7160a2,blue:0x304a82,indigo:0x233445,glass:0x79b6d9,snow:0xe2e5fa,green:0x588b41,leaf:0x81ac49,metal:0x69777c,black:0x343238};
 var grp=new T.Group();grp.name='Approved composed '+id;r.add(grp);var buckets=new Map(),inventory={},seats=r.userData.seats||(r.userData.seats=[]),obs=r.userData.obstacles||(r.userData.obstacles=[]);
 var mats={},geos={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,10),ico:new T.IcosahedronGeometry(.5,0),cone:new T.ConeGeometry(.5,1,5)};
 function piece(n,type,c,x,y,z,w,h,d,rx,ry,rz,section,em,seat,approach){
   inventory[n]=(inventory[n]||0)+1;var walkSurface=['loft cedar decking','loft stairs'].includes(n);var key=[type,c,section||'',em||0,walkSurface?'walk':'',seat?seat.local.join(','):'',approach?approach.join(','):''].join('|');var b=buckets.get(key);if(!b){b={type,c,section,em:em||0,seat,approach,walkSurface,ms:[]};buckets.set(key,b);}
   b.ms.push(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry||0,rz||0)),new T.Vector3(w,h,d)));
 }
 function b(n,c,x,y,z,w,h,d,rx,ry,rz,section,em,seat,approach){piece(n,'box',c,x,y,z,w,h,d,rx,ry,rz,section,em,seat,approach);}
 function cylinder(n,c,x,y,z,w,h,d,rx,ry,rz,section,em,seat){piece(n,'cyl',c,x,y,z,w,h,d,rx,ry,rz,section,em,seat);}
 function ico(n,c,x,y,z,w,h,d,rx,ry,rz,section,em){piece(n,'ico',c,x,y,z,w,h,d,rx,ry,rz,section,em);}
 function cone(n,c,x,y,z,w,h,d,rx,ry,rz,section,em){piece(n,'cone',c,x,y,z,w,h,d,rx,ry,rz,section,em);}
 function obstruction(x,z,w,d){obs.push([x,z,w,d]);}
 function sign(txt,x,y,z,w,h,bankSign,yaw){if(!o.signPlane)return;var m=o.signPlane(txt,bankSign?'#263d68':'#57371e','#fff2d6',w,h);m.position.set(x,y,z);m.rotation.y=yaw||0;grp.add(m);inventory['readable service signs']=(inventory['readable service signs']||0)+1;}
 function waitingSeat(x,z,side){
   // Inward-facing available waiting chair; physical clearance and same seat API.
   var width=.80,seat={local:[x,z],height:.40,yaw:-side*Math.PI/2};seats.push(seat);obstruction(x,z,width,width);
   b('bank waiting chair',C.dark,x,.34,z,width,.12,width,0,0,0,null,0,seat);
   b('bank waiting chair',C.blue,x+side*.35,.57,z,.16,.47,width,0,0,0,null,0,seat); // back follows outside wall
   // Shift back towards the wall without changing player-facing center.
   [-1,1].forEach(q=>{b('bank waiting chair',C.beam,x,.47,z+q*.35,width,.12,.11);b('bank chair feet',C.dark,x+q*.24,.15,z+.26,.09,.30,.10);});
 }
 function warm(x,y,z){var l=new T.PointLight(0xffb95e,1.45,4.8);l.position.set(x,y,z);grp.add(l);}
 function lantern(n,x,y,z){b(n,C.dark,x,y+.22,z,.30,.075,.27);b(n,C.light,x,y,z,.22,.34,.19,0,0,0,null,.52);[-1,1].forEach(v=>b(n,C.gold,x+v*.13,y,z,.032,.38,.24));b(n,C.dark,x,y-.22,z,.32,.065,.27);warm(x,y,z+.3);}
 function lamp(x,y,z){cylinder('counter lamps',C.gold,x,y+.055,z,.25,.11,.25);cylinder('counter lamps',C.gold,x,y+.22,z,.06,.29,.06);cone('counter lamps',C.light,x,y+.45,z,.40,.22,.40,Math.PI,0,0,null,.32);warm(x,y+.37,z);}
 function windowBack(x,y,w,h){b('glazing trim',C.dark,x,y,-3.70,w+.17,h+.17,.19);b('glazing',C.glass,x,y,-3.59,w,h,.035,0,0,0,null,.07); // geometric distant mountain silhouette, not painted background
   for(var j=0;j<3;j++)cone('window mountain silhouette',j%2?C.snow:0xa7b8d9,x-w*.30+j*w*.30,y-h*.23,-3.555,w*.32,h*.47,.021,0,0,0);
   b('glazing mullions',C.beam,x,y,-3.50,.095,h,.10);b('glazing mullions',C.beam,x,y,-3.50,w,.09,.10);b('sill',C.beam,x,y-h/2-.06,-3.49,w+.22,.12,.28);}
 function cottageWindow(x,y,w,h){
   // Layered faceted snowy peaks and foreground evergreens behind real glazing bars.
   b('cottage window warm frame',C.dark,x,y,-3.70,w+.22,h+.22,.19);b('cottage window warm frame',C.beam,x,y,-3.593,w+.10,h+.10,.03);b('cottage window sky',0x91c0df,x,y,-3.566,w,h,.024,0,0,0,null,.08);
   for(var i=0;i<4;i++){var xx=x-w*.36+i*w*.24,hh=h*(.41+(i%3)*.10),yy=y-h*.29;cone('cottage distant alpine peaks',i%2?0x9bafd2:0x718cb9,xx,yy+hh*.12,-3.544,w*.34,hh,.018);cone('cottage snowy peak caps',C.snow,xx,yy+hh*.40,-3.523,w*.13,hh*.31,.018);}
   for(var i=0;i<5;i++){var xx=x-w*.42+i*w*.21,hh=h*(.18+i%3*.046);cone('cottage forest scenery',i%2?0x437363:0x547f77,xx,y-h*.39,-3.504,w*.15,hh,.016);}
   b('cottage window warm frame',C.dark,x,y,-3.476,.105,h,.065);b('cottage window warm frame',C.dark,x,y,-3.476,w,.09,.065);b('cottage window sill',C.beam,x,y-h/2-.06,-3.45,w+.24,.12,.28);
 }
 function angledMonitor(x,y,z,w,h,yaw){var co=Math.cos(yaw),sn=Math.sin(yaw);function p(c,u,v,depth,ww,hh,dd,em){b('angled lodge screens',c,x+u*co+depth*sn,y+v,z-u*sn+depth*co,ww,hh,dd,0,yaw,0,'computer',em||0);}
   p(C.black,0,0,0,w+.10,h+.10,.12);p(C.indigo,0,0,.075,w,h,.025,.13);for(var j=0;j<9;j++){var u=-w*.41+j*w*.10,v=-h*.18+((j*5)%4)*h*.10,c=j%3?0x58d5aa:0xe56d63;p(c,u,v,.095,w*.036,h*.21,.019);p(c,u,v,.11,w*.009,h*.33,.013);}b('monitor stand',C.black,x,y-.28,z,.30,.14,.22,0,yaw,0,'computer');}
 function rug(n,x,z,w,d,col){b(n,col,x,.025,z,w,.035,d);[-1,1].forEach(s=>{b(n,C.gold,x+s*(w/2-.12),.048,z,.055,.012,d-.15);b(n,C.gold,x,.048,z+s*(d/2-.10),w-.15,.012,.055);});for(var i=0;i<4;i++)ico(n,C.gold,x,.052,z-d*.32+i*d*.21,.32,.012,.25);}
 function mug(x,y,z){cylinder('mug',C.cream,x,y+.085,z,.16,.17,.16);cylinder('mug',C.dark,x,y+.174,z,.13,.016,.13);cylinder('mug',C.cream,x+.09,y+.10,z,.085,.04,.085,Math.PI/2);}
 function plant(x,y,z,s){s=s||1;cylinder('wood planters',C.wood||C.dark,x,y+.16*s,z,.37*s,.32*s,.37*s);for(var i=0;i<6;i++){var a=i*Math.PI/3;ico('broad leaves',i%2?C.green:C.leaf,x+Math.cos(a)*.14*s,y+.43*s,z+Math.sin(a)*.14*s,.17*s,.43*s,.13*s,Math.sin(a)*.52,0,-Math.cos(a)*.52);}}
 function plaque(x,y,z,w,h,award){b('framed art',C.beam,x,y,z,w+.10,h+.10,.09);b('framed art',award?C.dark:C.cream,x,y,z+.062,w,h,.025);if(award){cylinder('awards',C.gold,x,y,z+.095,h*.48,.04,h*.48,Math.PI/2);ico('awards',C.light,x,y,z+.125,h*.25,h*.25,.04,0,0,.31);}else{cone('mountain picture',C.dark,x-w*.20,y-h*.10,z+.084,w*.34,h*.48,.035);cone('mountain picture',C.beam,x+w*.14,y-h*.05,z+.086,w*.39,h*.67,.035);}}
 function book(x,y,z,w,h,c){b('bound books',c,x,y+h/2,z,w,h,.25);b('bound books',C.cream,x,y+h/2,z+.132,w*.79,h*.82,.014);}
 function chart(n,x,y,z,w,h,section){b(n,C.black,x,y,z,w+.10,h+.10,.13,0,0,0,section);b(n,C.indigo,x,y,z+.085,w,h,.035,0,0,0,section,.10);for(var i=0;i<10;i++){var xx=x-w*.42+i*w*.091,yy=y-h*.20+((i*7)%5)*h*.075+i*h*.016,c=i%3?0x58d5aa:0xe56d63;b(n,c,xx,yy,z+.112,w*.035,h*.19,.015,0,0,0,section);b(n,c,xx,yy,z+.126,w*.009,h*.32,.012,0,0,0,section);}}
 function bankScreen(x,y,z,w,h){
   // Teller workstations read as account statements, not Market candlestick charts.
   b('bank account terminal',C.black,x,y,z,w+.10,h+.10,.13,0,0,0,'bank');
   b('bank account terminal',C.indigo,x,y,z+.085,w,h,.035,0,0,0,'bank',.10);
   b('bank account terminal header',C.teal,x,y+h*.32,z+.113,w*.84,h*.18,.018,0,0,0,'bank');
   for(var j=0;j<3;j++){
     var yy=y+h*.13-j*h*.22;
     b('bank account terminal rows',C.cream,x-w*.17,yy,z+.114,w*.44,h*.06,.016,0,0,0,'bank');
     b('bank account terminal rows',j%2?C.gold:C.glass,x+w*.28,yy,z+.114,w*.17,h*.06,.016,0,0,0,'bank');
   }
 }
 function table(n,x,z,w,d,h,section){h=h||.68;obstruction(x,z,w,d);b(n,C.beam,x,h-.05,z,w,.10,d,0,0,0,section);b(n,C.dark,x,h-.13,z,w-.10,.12,d-.09);[-1,1].forEach(a=>[-1,1].forEach(v=>b(n,C.dark,x+a*(w/2-.12),(h-.12)/2,z+v*(d/2-.10),.13,h-.12,.13)));}
 function chair(x,z,col,section,seatYaw){var spec={local:[x,z],height:.40,yaw:seatYaw==null?Math.PI:seatYaw};seats.push(spec);obstruction(x,z,1.04,1.04);if(tier<2&&id==='home'){cylinder('wood stool',C.beam,x,.33,z,1.01,.14,1.00,0,0,0,section,0,spec);[-1,1].forEach(a=>[-1,1].forEach(v=>b('wood stool',C.dark,x+a*.28,.15,z+v*.28,.13,.30,.13,0,0,a*.10,section,0,spec)));}else{b('cushioned chair',col,x,.34,z,1.04,.12,1.04,0,0,0,section,0,spec);b('cushioned chair',col,x,.62,z+.42,1.03,.48,.16,0,0,0,section,0,spec);b('cushioned chair',C.cream,x,.65,z+.322,.65,.28,.035);[-1,1].forEach(a=>{b('cushioned chair',col,x+a*.49,.47,z,.12,.29,.80);b('cushioned chair',C.dark,x+a*.34,.15,z,.12,.30,.78);});}}
 // Open front/right cutaway with structural low stone foundation and coherent wall planes.
 var bank=id==='bank',home=id==='home',floorTone=bank?C.ivory:C.cedar;
 b('continuous floor',floorTone,0,-.13,0,10,.26,8);for(var j=0;j<(bank?9:16);j++){var step=bank?1.11:.625;var xx=-5+step*.5+j*step;b('floor boards',bank?0xcbbbad:[0xc2834d,0xb77643,0xc58b52][j%3],xx,.002,0,step-.025,.012,7.91);}
 if(bank){for(var i=0;i<9;i++)b('tile grout',C.stoneDark,0,.011,-3.55+i*.88,9.93,.007,.018);}
 var wallHeight=home&&tier<2?2.9:3.4; b('back wall',C.cedar,0,wallHeight/2,-3.88,10,wallHeight,.24);b('side wall',C.cedar,-4.88,wallHeight/2,0,.24,wallHeight,8);
 for(var j=0;j<Math.floor((wallHeight-.18)/.27);j++){b('cedar grain',C.dark,0,.28+j*.27,-3.745,9.78,.022,.037);b('cedar grain',C.dark,-4.744,.28+j*.27,0,.037,.022,7.87);}
 for(var j=0;j<10;j++){var x=-4.5+j; if(x<-1||x>1.5)b('stone foundation blocks',j%2?C.stone:C.ivory,x,.14,3.86,.96,.28,.23);b('stone foundation blocks',j%2?C.stone:C.ivory,4.88,.14,-3.55+j*.79,.23,.28,.76);}
 for(var side of [-1,1])b('door threshold',C.beam,.5+side*.72,.045,3.54,.18,.09,.70);b('door threshold',C.beam,.5,.025,3.54,1.5,.05,.70);
 if(bank){[-4.4,-1.40,1.40,4.4].forEach(x=>{cylinder('fluted bank columns',C.ivory,x,1.69,-3.52,.33,3.12,.33);for(var j=0;j<8;j++){var a=j*Math.PI/4;cylinder('fluted bank columns',C.cream,x+Math.cos(a)*.15,1.69,-3.52+Math.sin(a)*.15,.043,3.0,.043);}b('fluted bank columns',C.ivory,x,3.29,-3.52,.55,.18,.51);b('fluted bank columns',C.stone,x,.14,-3.52,.55,.19,.51);});b('bank cornice',C.ivory,0,3.37,-3.61,9.8,.24,.28);}
 else {[-4.55,-1.4,1.4,4.55].forEach(x=>{b('cedar posts',C.dark,x,wallHeight/2,-3.61,.22,wallHeight-.03,.26);b('cedar posts',C.beam,x,wallHeight/2,-3.45,.07,wallHeight-.04,.06);});b('cedar beam',C.dark,0,wallHeight-.09,-3.58,9.82,.22,.30);b('cedar beam',C.dark,-4.62,wallHeight-.14,0,.28,.22,7.7);}
 if(home){
   // Actual bed, computer and approach coordinates are the established player state machine.
   if(tier<2){cottageWindow(2.17,2.04,2.05,1.17);}else if(tier===2){cottageWindow(-2.65,2.28,2.34,1.43);cottageWindow(2.48,2.43,2.40,1.46);}else{windowBack(-2.65,2.45,2.1,1.42);windowBack(2.55,2.38,2.55,1.85);}
   lantern('cabin lantern',-4.27,1.55,-3.43);lantern('cabin lantern',4.24,1.60,-3.43);
   // Main visible A-frame gable framing along cutaway rear plane, open front for camera.
   // A true peaked cedar cutaway silhouette, not two rectangular walls or a screenshot.
   var rise=tier>=3?1.55:tier>=2?1.12:.86,edge=wallHeight,roofW=4.94,roofLen=Math.hypot(roofW,rise),angle=Math.atan2(rise,roofW);
   var shape=new T.Shape();shape.moveTo(-roofW,edge);shape.lineTo(0,edge+rise);shape.lineTo(roofW,edge);shape.closePath();var gable=new T.Mesh(new T.ExtrudeGeometry(shape,{steps:1,depth:.22,bevelEnabled:false}),new T.MeshStandardMaterial({color:C.cedar,roughness:.80,flatShading:true}));gable.position.z=-3.88;grp.add(gable);inventory['peaked rear gable']=1;
   for(var i=1;i<=Math.ceil(rise/.22);i++){var yy=edge+i*.18,ww=(1-(yy-edge)/rise)*roofW*2;if(ww>.06)b('gable grain',C.dark,0,yy,-3.638,ww,.018,.025);}
   [-1,1].forEach(side=>{b('gable rafters',C.dark,side*roofW/2,edge+rise/2,-3.54,roofLen+.15,.26,.30,0,0,-side*angle);b('gable warm trim',C.beam,side*roofW/2,edge+rise/2+.055,-3.34,roofLen+.12,.12,.12,0,0,-side*angle);b('roof snow cap',C.snow,side*roofW/2,edge+rise/2+.18,-3.72,roofLen+.18,.11,.55,0,0,-side*angle);});
   if(tier<2){plaque(-2.67,1.86,-3.49,1.08,.68,false);plant(.41,1.15,-3.17,.60);}
   if(tier>=2){plant(-4.35,tier>=3?1.44:0,-2.95,.75);plant(3.89,.0,-3.10,.82);}
   if(tier>=3){windowBack(1.4,3.43,1.85,1.35);b('tall window mullion',C.beam,1.40,3.44,-3.48,.10,1.62,.12);lantern('loft lantern',-3.88,2.50,-3.43);lamp(3.82,.0,2.62);}
   else if(tier>=2){b('warm gable window',C.gold,0,edge+rise*.40,-3.60,.58,.42,.06,0,0,0,null,.48);b('window mullion',C.beam,0,edge+rise*.40,-3.55,.045,.43,.035);}

   var bx=-2.9,bz=tier>=3?-1.30:-.90,by=tier>=3?1.44:0,bw=tier>=3?1.95:2.05,bd=tier>=3?2.25:2.75;
   if(tier>=3){
     // Reachable raised sleeping platform with physical guardrails and a single
     // contiguous stair lane. No movement between ground/loft except these stairs.
     var lx=-4.66,rx=-1.48,front=.70,back=-3.60;
     b('loft elevated platform',C.dark,(lx+rx)/2,1.34,(front+back)/2,rx-lx,.20,front-back);
     b('loft cedar decking',C.beam,(lx+rx)/2,1.438,(front+back)/2,rx-lx,.025,front-back);
     for(var i=0;i<8;i++)b('loft cedar joints',C.dark,lx+.2+i*.39,1.456,(front+back)/2,.018,.01,front-back);
     // Stair treads climb towards -Z. Floor engine samples smooth height; the
     // visual step rise is .18 (<.24 maximum per path sample).
     for(var i=0;i<8;i++){var z=2.70-(i+.5)*.25,h=(i+1)*.18;b('loft stairs',C.cedar,-2.9,h/2,z,1.52,h,.25);b('loft stair nosings',C.beam,-2.9,h-.04,z+.10,1.57,.075,.05);}
     for(var side of [-1,1]){var x=-2.9+side*.83;obstruction(x,1.70,.14,2.05);for(var i=0;i<5;i++){var z=2.67-i*.46,h=(2.7-z)*.72;b('stair guard posts',C.dark,x,h+.32,z,.12,.64,.12);}b('stair handrail',C.beam,x,1.39,1.70,.14,.13,2.46,-.624,0,0);}
     // Right platform edge + front guard rail except stair entry.
     obstruction(rx,-1.42,.16,4.24);b('loft right rail',C.beam,rx,2.05,-1.42,.13,.13,4.24);for(var i=0;i<8;i++)b('loft balusters',C.dark,rx,1.75,-3.49+i*.57,.10,.64,.10);
     for(var strip of [[-4.20,.95],[-1.82,.68]]){obstruction(strip[0],front,strip[1],.15);b('loft front rail',C.beam,strip[0],2.05,front,strip[1],.13,.13);for(var i=0;i<3;i++)b('loft front balusters',C.dark,strip[0]+(i-1)*strip[1]*.35,1.75,front,.10,.64,.10);}
     r.userData.floorHeight=function(x,z){if(x>=lx&&x<=rx&&z<=front&&z>=back)return 1.44;if(x>=-3.66&&x<=-2.14&&z>=front&&z<=2.70)return Math.min(1.44,Math.max(0,(2.70-z)*.72));return 0;};
     r.userData.bed={approach:[-2.9,.5],position:[-2.9,by+.48,-.25],yaw:0};
   }else{r.userData.bed={approach:[-2.9,1.65],position:[-2.9,.48,.32],yaw:0};}
   obstruction(bx,bz,bw,bd);b('bed frame',C.dark,bx,by+.12,bz,bw,.24,bd,0,0,0,'bed');b('mattress',C.ivory,bx,by+.29,bz,bw-.17,.17,bd-.10,0,0,0,'bed');b('quilt',C.teal,bx,by+.405,bz+.27,bw-.19,.075,bd-.76,0,0,0,'bed');
   for(var i=0;i<5;i++){b('quilt stitched channels',C.tealLight,bx,by+.45,bz-.59+i*(bd-.9)/5,bw-.24,.014,.024,0,0,0,'bed');}for(var i=0;i<3;i++)b('quilt stitched channels',C.tealLight,bx-.58+i*.58,by+.45,bz+.27,.022,.014,bd-.81,0,0,0,'bed');b('pillow',C.cream,bx,by+.43,bz-bd/2+.4,bw-.47,.18,.55,0,0,0,'bed');b('headboard',C.beam,bx,by+.44,bz-bd/2+.06,bw,.68,.15,0,0,0,'bed');b('footboard',C.beam,bx,by+.34,bz+bd/2-.04,bw,.55,.14,0,0,0,'bed');cone('bed carved mountain',C.cream,bx,by+.42,bz+bd/2+.05,.57,.27,.036,0,0,0,'bed');
   if(tier<3){for(var ix=0;ix<7;ix++)for(var iz=0;iz<4;iz++){var x=bx-(bw-.25)/2+ix*(bw-.25)/6,z=bz+.28-(bd-.85)/2+iz*(bd-.85)/3;b('quilt tufted stitch diamonds',0x4b9ca1,x,by+.453,z,.044,.019,.044,0,Math.PI/4,0,'bed');}
      b('bed carved mountain dark inset',C.dark,bx,by+.36,bz+bd/2+.050,bw*.66,.33,.025,0,0,0,'bed');for(var i=0;i<3;i++){cone('bed mountain emblem',C.cream,bx+(i-1)*.24,by+.39+(i===1?.05:0),bz+bd/2+.071,.28,.22+(i===1?.11:0),.025,0,0,0,'bed');}}
   // Home upgrade-specific hearth and desk are visibly different, not extra overlays.
   obstruction(0,-3.35,1.48,.77);var hearthCol=tier>=2?C.stone:C.black;
   if(tier<2){b('compact cast iron stove',C.black,0,.61,-3.40,1.12,1.06,.67);b('compact cast iron stove',0x4f4b50,0,1.15,-3.40,1.20,.14,.70);b('compact stove fire door',0x615e62,0,.65,-3.04,.83,.73,.07);b('fire recess',C.black,0,.65,-2.993,.67,.56,.035);b('stove door latch',C.gold,.39,.66,-2.938,.13,.04,.055);[-1,1].forEach(a=>[-1,1].forEach(v=>b('cast iron stove feet',C.black,a*.44,.10,-3.4+v*.23,.12,.20,.12)));}else{b('hearth stove body',hearthCol,0,.73,-3.34,1.42,1.42,.76);b('fire recess',C.black,0,.62,-2.94,.98,.82,.075);}
   if(tier>=2){for(var q=0;q<4;q++)for(var side of [-1,1])b('stone fireplace courses',q%2?C.stone:C.ivory,side*.57,.19+q*.31,-3.02,.23,.28,.19);b('stone fireplace lintel',C.stone,0,1.42,-3.03,1.43,.21,.28);b('mantle',C.beam,0,1.57,-3.20,1.48,.14,.61);for(var side of [-1,1]){b('mantle candles',C.cream,side*.55,1.71,-3.12,.10,.20,.10);ico('mantle flame',C.light,side*.55,1.86,-3.12,.08,.14,.08,0,0,0,null,.8);}plaque(0,2.06,-3.51,1.03,.55,false);}
   else{cylinder('cast iron stovepipe',C.black,0,2.02,-3.42,.28,1.69,.28);cylinder('cast iron stovepipe',C.black,0,1.40,-3.42,.36,.12,.36);}
   if(tier===2){for(var j=0;j<3;j++)for(var side of [-1,1])b('large lodge hearth masonry',j%2?C.stone:C.ivory,side*(.64+(j%2)*.025),.27+j*.40,-3.075,.20,.37,.14);b('large lodge hearth masonry',C.stone,0,.14,-3.06,1.51,.22,.20);b('lodge carved mantle edge',C.dark,0,1.59,-2.875,1.48,.08,.04);}
   for(var i=0;i<3;i++){cylinder('firewood logs',C.dark,(i-1)*.26,.31,-2.84,.13,.40,.13,0,0,(i-1)*.65);cone('hearth flames',i%2?C.light:0xff8e42,(i-1)*.24,.60,-2.83,.32,.54+(i%2)*.15,.17,0,0,(i-1)*.22,null,.86);}warm(0,.65,-2.60);
   table('work desk',2.1,-2.8,tier<2?2.28:2.7,tier<2?1.05:1.2,.69,'computer');if(tier>=2){b('desk cabinet',C.cedar,3.05,.31,-2.80,.67,.59,.94,0,0,0,'computer');for(var j=0;j<3;j++)b('drawer brass pulls',C.gold,3.05,.17+j*.19,-2.305,.24,.045,.035,0,0,0,'computer');}
   var monitors=tier>=3?3:tier>=2?2:1,w=monitors===1?1.52:monitors===2?1.03:.72;
   if(tier<2){ // Compact hinged laptop as the approved Starter's computer.
     b('starter laptop base',C.black,2.12,.72,-2.71,1.11,.05,.76,0,-.09,0,'computer');b('starter laptop keyboard',C.metal,2.10,.754,-2.59,.86,.018,.30,0,-.09,0,'computer');
     var tilt=-.28;b('starter laptop screen frame',C.black,2.13,1.05,-3.01,1.12,.63,.08,tilt,-.09,0,'computer');b('starter laptop screen glass',C.indigo,2.13,1.06,-2.958,1.00,.51,.025,tilt,-.09,0,'computer',.12);for(var j=0;j<8;j++)b('starter laptop screen chart',j%3?0x58d5aa:0xe56d63,1.75+j*.10,1.01+(j%3)*.045,-2.91-(j%3)*.012,.037,.115,.019,tilt,-.09,0,'computer');
   }else if(tier===2){angledMonitor(1.52,1.04,-3.01,1.04,.54,.13);angledMonitor(2.67,1.04,-3.01,1.04,.54,-.13);}else for(var i=0;i<monitors;i++){var x=2.1+(i-(monitors-1)/2)*(w+.12);chart('workstation screens',x,1.03,-3.02,w,.51,'computer');b('monitor stand',C.black,x,.78,-3.02,.32,.16,.24,0,0,0,'computer');}
   if(tier>=2){b('keyboard',C.black,2.12,.728,-2.48,.68,.055,.25,0,0,0,'computer');for(var j=0;j<6;j++)b('keyboard',C.metal,1.84+j*.11,.76,-2.48,.074,.013,.13,0,0,0,'computer');}mug(2.85,.70,-2.5);lamp(tier<2?3.05:3.2,.69,-2.92);chair(2.1,-1.5,tier>=3?0xb3694f:C.dark,'computer');
   if(tier>=2){var logX=tier>=3?.96:-1.03,logZ=-3.42;b('hearth log cubby',C.dark,logX,.36,logZ,.64,.68,.44);for(var q=0;q<3;q++)for(var j=0;j<2;j++){cylinder('stacked hearth logs',C.cedar,logX-.14+j*.27,.17+q*.18,logZ+.13,.19,.35,.19,Math.PI/2);cylinder('endgrain log caps',C.cream,logX-.14+j*.27,.17+q*.18,logZ+.315,.155,.026,.155,Math.PI/2);}}
   if(tier>=2){rug('lodge woven rug',.05,.79,3.18,3.00,tier>=3?C.cream:C.red);b('wall bookshelf',C.dark,-1.08,2.65,-3.54,.67,.76,.36);for(var y of [2.35,2.67]){b('wall bookshelf',C.beam,-1.08,y,-3.43,.70,.08,.40);for(var j=0;j<3;j++)book(-1.29+j*.19,y+.05,-3.40,.15,.22,[C.red,C.gold,C.teal][j]);}}
   else plaque(-3.97,1.46,-3.48,.67,.49,false);
   // Approved cozy furnishing details, inside existing wall/furniture envelopes.
   if(tier<2){ // Atlas p32: compact leaded window, carved frame and bedside wood accents.
     for(var x of [-3.67,-2.13])b('starter bed brass corner details',C.gold,x,.44,.49,.07,.14,.04);
     b('starter framed window sill trim',C.beam,2.17,1.38,-3.44,2.20,.07,.24);
     for(var j=0;j<3;j++)b('starter wall plank corner joinery',C.beam,-4.722,.26+j*.37,-2.85,.055,.10,.40);
   }else{
     // Trailing greenery in the reference hugs the hearth-side wall, not the aisle.
     var vx=-1.20,vy=tier>=3?3.12:2.62;
     cylinder('hearth hanging planter',C.cedar,vx,vy,-3.40,.38,.28,.38);
     cylinder('hearth hanging planter',C.dark,vx,vy+.15,-3.40,.40,.065,.40);
     for(var j=0;j<7;j++)ico('hearth trailing greenery',j%2?C.green:C.leaf,vx+.12*Math.sin(j*1.4),vy+.12-j*.13,-3.19,.20,.26,.13,0,0,.36*Math.sin(j));
     // Small brass fireplace grate and log endgrain, within existing recess.
     for(var j=0;j<4;j++)b('hearth iron grate',C.black,-.36+j*.24,.36,-2.73,.045,.26,.045);
     b('hearth iron grate',C.black,0,.25,-2.73,.84,.05,.05);
     if(tier>=3){
       // Alpine Retreat has a warm loft reading display and cushions; preserve loft guard/bed.
       b('retreat loft shelving',C.dark,-3.92,2.74,-3.45,.76,.88,.26);
       for(var j=0;j<2;j++){b('retreat loft shelving',C.beam,-3.92,2.43+j*.39,-3.32,.76,.07,.38);
         for(var k=0;k<4;k++)book(-4.18+k*.17,2.47+j*.39,-3.28,.14,.23,[C.red,C.gold,C.teal,C.green][k]);}
       // A woven throw on the existing sofa, along the arm and back, never walk space.
       b('retreat woven throw',C.cream,3.84,.70,1.76,.20,.05,.48);
       b('retreat woven throw',C.cream,3.72,.58,1.76,.035,.19,.48);
       for(var j=0;j<3;j++)b('retreat throw stripes',C.gold,3.698,.58,1.59+j*.16,.014,.17,.028);
     }
   }
   if(tier===2){
     // Richer Lodge bench/stash along wall, held outside the walking grid.
     b('lodge log chest',C.dark,-4.60,.30,1.20,.42,.60,1.15);b('lodge log chest lid',C.beam,-4.60,.64,1.20,.43,.12,1.17);for(var z of [.80,1.59])b('lodge chest brass strapping',C.gold,-4.371,.34,z,.025,.57,.06);b('lodge chest lock',C.gold,-4.357,.40,1.20,.025,.14,.12);
     for(var i=0;i<3;i++){ico('lodge woven rug motif',C.gold,.05,.057,.12+i*.60,.67,.014,.45);ico('lodge woven rug motif',0xf3cf83,.05,.066,.12+i*.60,.36,.011,.24);[-1,1].forEach(side=>b('lodge woven rug motif',C.gold,.05+side*.8,.06,.12+i*.60,.33,.013,.038,0,side*.58,0));}
     for(var z of [-.66,2.23])for(var i=0;i<9;i++)b('lodge rug fringes',C.cream,-1.24+i*.32,.036,z,.09,.018,.14);
     cylinder('lodge bookshelf trophy base',C.dark,-1.08,3.08,-3.43,.28,.085,.28);cylinder('lodge bookshelf trophy stem',C.gold,-1.08,3.19,-3.43,.08,.17,.08);cone('lodge bookshelf trophy cup',C.gold,-1.08,3.34,-3.43,.28,.21,.28,Math.PI);
     lantern('lodge hearth lantern',-1.65,1.75,-3.38);lantern('lodge workstation lantern',3.45,1.74,-3.40);
   }
   if(tier>=3){plaque(4.05,2.88,-3.42,.63,.57,true);plaque(4.05,2.05,-3.42,.63,.57,true); // Playable sofa at ground-floor right, maintaining centre aisle.
      var sofa={local:[3.5,1.25],height:.40,yaw:-Math.PI/2};seats.push(sofa);obstruction(3.5,1.25,1.04,1.75);b('retreat lounge seat',C.dark,3.5,.18,1.25,1.04,.36,1.75,0,0,0,null,0,sofa);b('retreat lounge cushion',0xb66f50,3.5,.35,1.25,1.00,.10,1.70,0,0,0,null,0,sofa);b('retreat lounge back',0xb66f50,3.93,.64,1.25,.18,.57,1.74,0,0,0,null,0,sofa);[-1,1].forEach(s=>b('retreat lounge arm',C.cedar,3.5,.49,1.25+s*.81,.95,.26,.14,0,0,0,null,0,sofa));b('retreat sofa pillow',C.cream,3.69,.56,.82,.35,.31,.35,0,0,.15);}
 }else{
   // Atlas pp36–37: distinctive rear cutaway roofline / emblem defines each hall.
   // This is actual geometry behind the counter and never a navigation obstacle.
   var rise=bank?.58:1.12,edge=3.40,roofW=4.92,roofLen=Math.hypot(roofW,rise),angle=Math.atan2(rise,roofW);
   var prof=new T.Shape();prof.moveTo(-roofW,edge);prof.lineTo(0,edge+rise);prof.lineTo(roofW,edge);prof.closePath();
   var gable=new T.Mesh(new T.ExtrudeGeometry(prof,{steps:1,depth:.22,bevelEnabled:false}),new T.MeshStandardMaterial({color:C.cedar,roughness:.84,flatShading:true}));
   gable.position.z=-3.88;grp.add(gable);inventory['commercial rear gable']=1;
   [-1,1].forEach(side=>{b('commercial roof fascia',bank?C.ivory:C.dark,side*roofW/2,edge+rise/2,-3.51,roofLen+.1,.19,.29,0,0,-side*angle);});
   if(bank){
     // The gold mountain crest visibly identifies Alpine Reserve/Frosty Finance Bank.
     cylinder('bank pediment gold crest',C.gold,0,3.57,-3.38,.53,.09,.53,Math.PI/2);
     cylinder('bank pediment crest inset',C.dark,0,3.57,-3.316,.43,.045,.43,Math.PI/2);
     cone('bank pediment mountain sign',C.gold,0,3.57,-3.285,.29,.23,.028);
   }else{
     // Market's focal chart beneath glazed triangular alpine window, not a bank look-alike.
     for(var j=-1;j<=1;j++)b('market illuminated gable panes',C.glass,j*.42,3.68,-3.58,.35,j===0?.49:.29,.04,0,0,0,null,.12);
     b('market gable mullion',C.beam,0,3.80,-3.49,.08,.70,.08);
   }
   // Commercial rooms share only the approved central teller interaction coordinates.
   var col=bank?C.ivory:C.cedar;windowBack(-2.72,2.45,1.70,1.30);if(!bank)windowBack(2.72,2.45,1.70,1.30);
   obstruction(0,-1.28,7.0,1.15);b('staff counter',col,0,.30,-1.28,7.0,.60,1.15,0,0,0,id);b('counter cap stone',bank?C.beam:C.dark,0,.655,-1.28,7.12,.11,1.29,0,0,0,id);b('counter plinth',bank?C.stone:C.dark,0,.105,-1.28,7.08,.18,1.18);for(var i=0;i<5;i++)b('counter inset panels',bank?C.cream:C.beam,-2.8+i*1.4,.34,-.683,1.25,.33,.073,0,0,0,id);
   // Staff platform aligns to NPC feet. Side lane remains wide for visitor itineraries.
   for(var x of [-2.25,0,2.25])b('teller platform',C.dark,x,.12,-2.18,1.25,.24,.64);for(var x of [-2.25,0,2.25]){table('staff workstation',x,-2.9,1.82,.78,.69,id);if(bank)bankScreen(x,1.01,-3.02,.83,.45);else chart('staff terminals',x,1.01,-3.02,.83,.45,id);}
   lamp(-2.91,.71,-1.29);lamp(2.91,.71,-1.29);
   cylinder('counter gold medallion',C.gold,0,.35,-.607,.31,.06,.31,Math.PI/2);cone('counter medallion mountain',C.cream,0,.35,-.562,.20,.15,.026);
   rug(bank?'bank blue-and-gold runner':'market warm patterned runner',0,1.21,1.16,3.72,bank?C.blue:C.red);
   for(var lane of [-2.25,0,2.25]){for(var q of [.65,1.35]){b('service queue floor marker',bank?C.gold:C.teal,lane,.026,q,.66,.012,.045);}}
   if(bank){
     sign('TELLER • SERVICES',0,2.39,-3.39,2.6,.36,true);
     sign('WAITING AREA',-4.57,1.54,.86,1.6,.30,true,Math.PI/2);
     sign('WAITING AREA',4.57,1.54,.86,1.6,.30,true,-Math.PI/2);
     // Physical statement slips, marked counter pads and two optional waiting chairs.
     for(var side of [-1,1]){
       waitingSeat(side*3.86,.87,side);
       sign('SELF-SERVICE',side*4.53,1.48,2.41,1.27,.30,true,-side*Math.PI/2);
       b('bank statement tray',C.dark,side*1.85,.724,-1.37,.39,.035,.31);
       b('bank printed statement',C.cream,side*1.85,.751,-1.37,.31,.012,.24);
       for(var j=0;j<4;j++)b('bank printed statement lines',C.stoneDark,side*1.85,.760,-1.45+j*.048,.23,.004,.013);
     }
   }else{
     sign('TRADING DESK',0,1.86,-3.40,2.24,.34,false);
     sign('PRODUCE',-4.49,2.54,.26,1.18,.30,false,Math.PI/2);
     sign('SUPPLIES',4.49,2.54,.26,1.20,.30,false,-Math.PI/2);
     sign('CHECKOUT',1.34,.35,-.568,1.38,.24,false);
     // Wooden checkout tray with bags and receipt, actual counter surfaces only.
     b('market paper bag',C.cream,-1.55,.88,-1.40,.27,.36,.20,0,0,0,id);
     b('market paper bag',C.dark,-1.55,1.09,-1.40,.18,.06,.11,0,0,0,id);
     b('market receipt tray',C.dark,.92,.733,-1.05,.42,.05,.26,0,0,0,id);
     b('market receipt slip',C.cream,.92,.765,-1.05,.30,.012,.19,0,0,0,id);
     // Counter-mounted staff trading terminal, aligned with the existing raised
     // clerk position [1.15,-2.18]. Face/chart is on staff side, tiny keyboard
     // within arm reach. Uses existing section hit target; adds no collision.
     for(var lane of [-2.25,0,2.25]){
     b('market staff keyboard',C.black,lane,.737,-1.855,.44,.040,.19,0,0,0,id);
     for(var row=0;row<2;row++)for(var k=0;k<7;k++)b('market staff keyboard keys',C.metal,lane-.18+k*.059,.764,-1.900+row*.075,.046,.012,.051,0,0,0,id);
     b('market staff monitor stand',C.black,lane,.781,-1.52,.18,.14,.15,0,0,0,id);
     b('market staff monitor frame',C.black,lane,.994,-1.49,.55,.34,.085,0,0,0,id);
     b('market staff monitor display',C.indigo,lane,.994,-1.541,.48,.28,.02,0,0,0,id,.10);
     for(var j=0;j<5;j++)b('market staff mini chart',j%2?0x58d5aa:0xe56d63,lane-.17+j*.08,.962+(j%3)*.04,-1.556,.035,.086,.012,0,0,0,id);
     }

   }
   if(bank){
     // Hero gold-rim vault and safe deposit boxes, visual props only.
     var vx=3.65,vy=1.68; b('vault masonry backing',C.stone,vx,vy,-3.61,2.06,2.26,.23);cylinder('vault outer ring',C.gold,vx,vy,-3.41,1.97,.16,1.97,Math.PI/2);cylinder('vault steel plate',C.blue,vx,vy,-3.30,1.78,.08,1.78,Math.PI/2);
     for(var i=0;i<10;i++){var a=i*Math.PI/5;cylinder('vault bolts',C.gold,vx+Math.cos(a)*.75,vy+Math.sin(a)*.75,-3.237,.09,.05,.09,Math.PI/2);}cylinder('vault handle centre',C.gold,vx,vy,-3.165,.29,.10,.29,Math.PI/2);for(var i=0;i<4;i++)b('vault handle spokes',C.gold,vx,vy,-3.115,.76,.075,.060,0,0,i*Math.PI/4);
     for(var row=0;row<4;row++)for(var j=0;j<5;j++){var zz=-2.70+j*.47,yy=.94+row*.38;b('safe deposit cabinets',C.dark,-4.59,yy,zz,.30,.36,.45);b('safe deposit brass fronts',C.gold,-4.412,yy,zz,.045,.29,.38);b('safe deposit pulls',C.dark,-4.38,yy,zz,.025,.06,.13);}
   }else{
     chart('market large focal price board',0,2.64,-3.47,2.34,.94,null);
     // Fully built grocer wall stalls, distinct striped awnings, visible produce and crates.
     for(var side of [-1,1]){var x=side*4.56,z=.26; b('market side stall cabinet',C.dark,x,.34,z,.48,.68,2.75);b('market side stall counter',C.beam,x-side*.08,.73,z,.55,.09,2.80);for(var j=0;j<9;j++)b('market striped awning',j%2?C.cream:C.red,x-side*.02,2.23,z-1.18+j*.295,.56,.13,.30,0,0,side*.23);for(var j=0;j<4;j++){b('market fruit tray',C.beam,x-side*.10,.86,z-1.03+j*.67,.30,.15,.57);for(var k=0;k<3;k++)ico('market produce',[C.red,C.gold,C.green][(j+k)%3],x-side*.10,.99,z-1.17+j*.67+k*.16,.16,.17,.16);}for(var j=0;j<4;j++){b('market lower crates',C.beam,x-side*.14,.27,z-1.03+j*.67,.23,.38,.53);b('market lower crate trim',C.dark,x-side*.27,.27,z-1.03+j*.67,.025,.07,.49);}}
   }
   // Two distinct self-service fixtures hug room perimeters, never occupy NPC lanes.
   for(var side of [-1,1]){var x=side*4.60,z=2.41,approach=[side*3.63,z];b('customer kiosk bases',bank?C.stone:C.dark,x,.43,z,.37,.86,.65,0,0,0,id,0,null,approach);b('customer kiosk terminals',C.metal,x-side*.07,.90,z,.33,.29,.65,0,0,side*.15,id,0,null,approach);b('customer kiosk display',C.teal,x-side*.247,.92,z,.027,.22,.52,0,0,side*.15,id,.24,null,approach);b('customer kiosk gold trim',C.gold,x,.08,z,.38,.05,.69,0,0,0,id,0,null,approach);}
   lantern('commercial lantern',-4.15,1.82,-3.36);lantern('commercial lantern',4.15,1.82,-3.36);plant(-3.28,.71,-1.26,.69);plant(3.28,.71,-1.26,.69);
 }
 // Material/action batching keeps the composed rooms practical on mobile.
 for(var data of buckets.values()){var material=new T.MeshStandardMaterial({color:data.c,roughness:.86,flatShading:true,emissive:data.em?data.c:0,emissiveIntensity:data.em});var mesh=new T.InstancedMesh(geos[data.type].clone(),material,data.ms.length);data.ms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;if(data.section)mesh.userData.directSection=data.section;if(data.seat)mesh.userData.seat=data.seat;if(data.approach)mesh.userData.approach=data.approach;if(data.walkSurface)mesh.userData.walkSurface=true;mesh.castShadow=false;mesh.receiveShadow=true;grp.add(mesh);}
 Object.values(geos).forEach(g=>g.dispose());r.userData.composition={name:home?(tier>=3?'Alpine Retreat':tier>=2?'Hustler’s Lodge':'Starter Cabin'):bank?'Alpine Reserve':'Hybrid Alpine Exchange',families:inventory,batches:buckets.size,instances:Object.values(inventory).reduce((a,b)=>a+b,0)};r.userData.roomPropInventory=r.userData.composition;return true;
}
var api={build};root.YetiRoomHomeCommercial=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
