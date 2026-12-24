/* Optional home decor adapter using existing Three.js and canonical room-local
   scale. Mount only after the host has frozen movement and approved the state.
   Does not read localStorage, debit Cash, change energy or award reputation. */
(function(root){'use strict';
const Content=root.YetiProductContent||(typeof module!=='undefined'&&module.exports?require('./yeti-product-content.js'):null);
const Model=root.YetiDecorModel||(typeof module!=='undefined'&&module.exports?require('./yeti-decor-model.js'):null);
const mounts=new WeakMap();
const C={cedar:0xb57542,beam:0xc58d54,dark:0x784827,cream:0xf6e4c3,gold:0xe5ad44,amber:0xffcf72,teal:0x267d86,red:0xda6c56,green:0x426c4c,leaf:0x6d9a62,ice:0x8bc7cf,purple:0x7160a2};
function createBuilder(T,group,preview=false){
  const mats=new Map(),buckets=new Map(),geos={
    box:new T.BoxGeometry(1,1,1),
    cyl:new T.CylinderGeometry(.5,.5,1,10),
    cone:new T.ConeGeometry(.5,1,6),
    ico:new T.IcosahedronGeometry(.5,0)
  };
  function piece(type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,em=0){
    const key=color+':'+em;
    let m=mats.get(key);
    if(!m){m=new T.MeshStandardMaterial({color,roughness:.86,flatShading:true,emissive:em?color:0,emissiveIntensity:em,transparent:preview,opacity:preview?.65:1,depthWrite:!preview});mats.set(key,m);}
    const batchKey=type+':'+key;
    let batch=buckets.get(batchKey);if(!batch){batch={type,material:m,matrices:[]};buckets.set(batchKey,batch);}
    batch.matrices.push(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(w,h,d)));
  }
  function finalize(){
    for(const batch of buckets.values()){
      const mesh=new T.InstancedMesh(geos[batch.type],batch.material,batch.matrices.length);
      batch.matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=!preview;mesh.computeBoundingBox?.();mesh.computeBoundingSphere?.();group.add(mesh);
    }
  }
  const box=(...a)=>piece('box',...a),cyl=(...a)=>piece('cyl',...a),cone=(...a)=>piece('cone',...a),ico=(...a)=>piece('ico',...a);
  function dispose(){Object.values(geos).forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}
  return {box,cyl,cone,ico,finalize,dispose};
}
function buildProp(T,p,preview=false){
  const item=Content.DECOR[p.item];if(!item)return null;
  const group=new T.Group();
  group.name=(preview?'Decor preview: ':'Decor: ')+item.name;group.position.set(p.x,0,p.z);group.rotation.y=p.turn*Math.PI/2;
  group.userData.decorInstance=p.id;group.userData.decorItem=p.item;group.userData.decorPreview=preview;
  const b=createBuilder(T,group,preview),{box,cyl,cone,ico}=b;
  if(item.model==='table'){
    box(C.beam,0,.43,0,.66,.10,.58);
    box(C.dark,0,.36,0,.58,.07,.50);
    for(const x of [-.24,.24])for(const z of [-.20,.20])box(C.dark,x,.19,z,.10,.38,.10);
    box(C.cedar,0,.20,0,.44,.19,.40);box(C.gold,0,.23,.209,.17,.035,.026);
  }else if(item.model==='plant'){
    cyl(C.cedar,0,.14,0,.42,.28,.42);
    cyl(C.dark,0,.281,0,.39,.022,.39);
    cyl(C.dark,0,.42,0,.055,.30,.055);
    for(let i=0;i<6;i++){const a=i*Math.PI/3;ico(i%2?C.green:C.leaf,Math.cos(a)*.12,.53+(i%2)*.06,Math.sin(a)*.12,.24,.34,.16,Math.sin(a)*.48,0,-Math.cos(a)*.48);}
  }else if(item.model==='bookshelf'){
    box(C.dark,0,.40,-.14,.87,.80,.09);
    for(const x of [-.39,.39])box(C.cedar,x,.415,0,.09,.83,.38);
    for(const y of [.07,.39,.78])box(C.beam,0,y,0,.80,.075,.38);
    for(let i=0;i<5;i++){const h=.18+.035*(i%3);box([C.teal,C.red,C.gold,C.purple,C.cream][i],-.27+i*.13,.107+h/2,.04,.12,h,.20);}
    for(let i=0;i<4;i++){const h=.22+.027*(i%2);box([C.cream,C.red,C.teal,C.gold][i],-.24+i*.15,.43+h/2,.02,.125,h,.21);}
  }else if(item.model==='lamp'){
    cyl(C.dark,0,.05,0,.42,.10,.42);
    cyl(C.gold,0,.43,0,.065,.78,.065);
    cone(C.amber,0,.92,0,.40,.32,.40,Math.PI,0,0,.25);
    cyl(C.cream,0,.79,0,.28,.025,.28,0,0,0,.35);
  }else if(item.model==='tree'){
    cyl(C.dark,0,.13,0,.48,.26,.48);
    cyl(C.cedar,0,.33,0,.11,.36,.11);
    for(const [y,w,h] of [[.48,.80,.58],[.75,.61,.56],[1.03,.40,.46]])cone(C.green,0,y,0,w,h,w);
    for(let i=0;i<8;i++){const a=i*Math.PI*.25;let top=i%2,r=top?.22:.28;ico([C.red,C.gold,C.ice][i%3],Math.cos(a)*r,top?.79:.54,Math.sin(a)*r,.105,.105,.105,0,0,0,.14);}
    ico(C.gold,0,1.32,0,.13,.13,.09,0,0,0,.25);
  }
  b.finalize();return {group,dispose:b.dispose};
}
function buildSeason(T,room,season){
  if(season!=='winter-holiday')return null;
  const group=new T.Group();group.name='Optional winter holiday string lights';group.userData.decorCosmetic=true;
  // Attached beneath the existing rear wall beam. No new floor obstacle, point
  // light, shader, music or timer; small, bounded meshes and emissive bulbs.
  const elevated=room.userData.composition?.name!=='Starter Cabin';
  const y=elevated?3.25:2.72,z=-3.34,b=createBuilder(T,group),{box,ico}=b;
  for(let i=0;i<7;i++){const x=-1.56+i*.52,ym=y-.07*(1-Math.abs(i-3)/3);box(C.green,x,ym,z,.50,.035,.045,0,0,(i-3)*.026);ico(i%2?C.amber:C.red,x,ym-.06,z+.035,.095,.14,.095,0,0,0,.38);}
  b.finalize();return {group,dispose:b.dispose};
}
function detach(room){
  const prior=mounts.get(room);if(!prior)return false;
  for(const child of prior.children){room.remove(child.group);child.dispose();}
  // Remove only this mount's obstacle array identities. Preserve authored props
  // and any new occupancy records from other systems.
  const obstacles=room.userData.obstacles;
  if(Array.isArray(obstacles))for(const f of prior.obstacles){const i=obstacles.indexOf(f);if(i>=0)obstacles.splice(i,1);}
  mounts.delete(room);return true;
}
function layoutForEdit(room,options){
  // Never temporarily remove currently mounted obstacles from the real room
  // while validating a proposal; strip this module's rows only from a view.
  const existing=mounts.get(room);
  const data=room?.userData;if(!data||!Array.isArray(data.obstacles))return {ok:false,reason:'invalid-home-layout'};
  const ignore=existing?.obstacles||[];
  const shadow={userData:{...data,obstacles:(data.obstacles||[]).filter(r=>!ignore.includes(r))}};
  return Model.layoutFromRoom(shadow,options);
}
function mount({THREE:T,room,state,options={}}){
  if(!T||!room||typeof room.add!=='function'||typeof room.remove!=='function')return {ok:false,reason:'invalid-renderer'};
  const layout=layoutForEdit(room,options);if(!layout.ok)return layout;
  const plan=Model.planForRoom(state,layout.layout);if(!plan.ok)return plan;
  // Build replacement fully before detaching previous preview/mount. If a tier
  // invalidates a saved placement it remains suspended, never silently deleted.
  let children=[];
  try{
    for(const p of plan.state.placements)children.push(buildProp(T,p));
    const season=buildSeason(T,room,plan.state.season);if(season)children.push(season);
  }catch(e){for(const child of children)child.dispose();return {ok:false,reason:'render-failed',detail:String(e.message||e)};}
  detach(room);
  const added=plan.obstacles.map(r=>r.slice());
  for(const child of children)room.add(child.group);
  room.userData.obstacles.push(...added);
  const record={children,obstacles:added};mounts.set(room,record);
  return {ok:true,placed:plan.state.placements.map(p=>p.id),suspended:plan.suspended,meshCount:children.reduce((n,c)=>n+c.group.children.length,0),detach:()=>mounts.get(room)===record&&detach(room)};
}
function preview({THREE:T,state,layout,proposal}){
  if(!T)return {ok:false,reason:'invalid-renderer'};
  const result=Model.place(state,layout,proposal);
  if(!result.ok)return result;
  const child=buildProp(T,proposal,true);
  // Host attaches transient preview to room and removes/disposes it on
  // cancel/confirm. This function intentionally does not insert collision rows.
  return {...result,group:child.group,dispose:child.dispose};
}
const api=Object.freeze({mount,detach,layoutForEdit,preview});
root.YetiDecorRender=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
