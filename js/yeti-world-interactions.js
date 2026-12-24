/* Authored prop interaction metadata for the existing 3D cutaways.
 * No new collision grid, movement, costs, rewards or saves. The game supplies
 * actual roomWalk, callbacks and local pose controller; this module validates
 * physical approaches and refuses stale room/arrival actions. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiWorldInteractions=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function target(id,label,box,approaches,action){return {id,label,box,approaches,action};}
  // box = local x/z centre, x/z extent, height range; box sits on existing geometry.
  // Prefer explicit actual mesh tags when supplied; these bounds handle existing
  // material-batched meshes which intentionally lack per-prop names.
  function targets(room,tier=0){
    if(!room||!room.userData)return [];
    const id=room.userData.id,floor=Number(room.userData.floor)||1,rs=[];
    if(id==='home'){
      rs.push(target('home-warm','Warm up by the hearth',[0,-3.15,.85,.55,.20,1.75],[[0,-2.0],[.5,-2.0],[-.5,-2.0]],'warm'));
      if(tier>=2)rs.push(target('home-read','Read a book',[-1.08,-3.42,.42,.25,2.2,3.2],[[-1.0,-2.5],[-.5,-2.5],[0,-2.0]],'read'));
      if(tier<2)rs.push(target('home-plant','Look at your plant',[.41,-3.17,.3,.3,1.12,2.0],[[1,-2],[.5,-2],[0,-2]],'plant'));
      else rs.push(target('home-plant','Look at your plant',[3.89,-3.10,.42,.42,.1,1.0],[[3.75,-1.5],[3.5,-1.0],[4, -.5]],'plant'));
    }
    if(id==='hangout'&&floor===1){
      rs.push(target('hub-warm','Warm up by the fireplace',[.15,-3.14,.92,.55,.20,1.75],[[0,-1.9],[.5,-1.8],[-.5,-1.9]],'warm'));
      rs.push(target('hub-cafe','Speak to the café attendant',[2.42,-2.43,1.3,.58,.25,1.5],[[2.4,-.70],[3.0,-.75],[1.6,-.65],[2.5,0]],'cafe'));
      rs.push(target('hub-plant','Admire the planter',[-4.38,2.85,.45,.45,.15,1.12],[[-3.5,2.5],[-3.5,3.0]],'plant'));
      rs.push(target('hub-upstairs','Go upstairs',[4.73,-2.07,.44,1.34,.1,1.75],[[3.5,-1.0]],'stairsUp'));
    }
    if(id==='hangout'&&floor===2)rs.push(target('hub-downstairs','Go downstairs',[4.73,1.23,.44,1.34,.1,1.75],[[3.7,3.0]],'stairsDown'));
    return rs;
  }
  function roomLocalPoint(room,p){
    return {x:(p.x-room.position.x)/(room.userData.sx||1),z:(p.z-room.position.z)/(room.userData.sz||1),y:p.y-(room.position.y||0)};
  }
  function contains(t,p){
    const [x,z,w,d,lo,hi]=t.box;
    return Math.abs(p.x-x)<=w&&Math.abs(p.z-z)<=d&&p.y>=lo&&p.y<=hi;
  }
  function pick(room,tier,hit){
    if(!hit||!hit.point||!room)return null;
    // Existing direct-section and seat actions always keep priority.
    if(hit.object?.userData?.seat||hit.object?.userData?.directSection)return null;
    const p=roomLocalPoint(room,hit.point);
    if(![p.x,p.y,p.z].every(Number.isFinite))return null;
    return targets(room,tier).filter(t=>contains(t,p)).sort((a,b)=>distanceInBox(a,p)-distanceInBox(b,p))[0]||null;
    function distanceInBox(t,p){const [x,z,w,d,lo,hi]=t.box;return Math.hypot((p.x-x)/w,(p.z-z)/d,(p.y-(lo+hi)/2)/((hi-lo)/2));}
  }
  function approaches(target,free,position){
    if(!target||typeof free!=='function')return [];
    const p=position||{x:0,z:0};
    return target.approaches.filter(a=>free(a[0],a[1])).sort((a,b)=>Math.hypot(a[0]-p.x,a[1]-p.z)-Math.hypot(b[0]-p.x,b[1]-p.z));
  }
  function nearest(room,tier,position,free,maxDistance=1.15){
    if(!position)return null;
    let best=null,bd=maxDistance;
    targets(room,tier).forEach(t=>approaches(t,free,position).forEach(p=>{
      const d=Math.hypot(p[0]-position.x,p[1]-position.z);
      if(d<bd){best={target:t,approach:p,distance:d};bd=d;}
    }));
    return best;
  }
  function create(opts){
    if(!opts||!['getRoom','getPosition','isFree','walk','act'].every(k=>typeof opts[k]==='function'))throw new Error('Existing room interaction callbacks required.');
    let revision=0;
    function cancel(){revision++;}
    function currentTargets(){return targets(opts.getRoom(),opts.getTier?.()||0);}
    function near(){const room=opts.getRoom();return nearest(room,opts.getTier?.()||0,opts.getPosition(),opts.isFree);}
    function start(value){
      const room=opts.getRoom(),spec=currentTargets().find(v=>v.id===(typeof value==='string'?value:value?.id));
      if(!room||!spec||opts.blocked?.())return false;
      const rev=++revision,choices=approaches(spec,opts.isFree,opts.getPosition());
      for(const p of choices){
        const started=opts.walk(p[0],p[1],()=>{
          const now=opts.getPosition();
          if(revision!==rev||opts.getRoom()!==room||opts.blocked?.()||!now)return;
          if(Math.hypot(now.x-p[0],now.z-p[1])>.8){opts.toast?.('Could not reach that object. Try from another side.');return;}
          // Call once only, after actual arrival, and never auto-pay.
          revision++;opts.act(spec,room,p);
        });
        if(started!==false)return true;
      }
      opts.toast?.('That approach is blocked. Try from another side.');return false;
    }
    return {start,cancel,near,targets:currentTargets,pick(hit){return pick(opts.getRoom(),opts.getTier?.()||0,hit);}};
  }
  const reading=[
    ['Notes from Alpine Valley','Slow mornings make room for good decisions. A friend, a warm hearth and a plan for tomorrow can turn a cold evening around.'],
    ['A Yeti’s field guide','Follow the paths and cross by the bridge. Read the gig requirements before you accept, and remember to leave room for the nightly bill.'],
    ['The little snow journal','A fresh footprint does not have to mean a race. Pause, notice the valley, and return to the day when you are ready.']
  ];
  function bookFor(day){return reading[(Math.max(1,Number(day)||1)-1)%reading.length].slice();}
  // Cosmetic pose overrides applied after the normal idle animation, never on
  // moving, working, sleeping, exercising, or seated computer interactions.
  function applyPose(parts,kind,t=0,reduced=false){
    if(!parts||!['warm','read','plant','talk','greet','cheer','worried','tired','confused'].includes(kind))return false;
    const left=parts.armL?.rotation,right=parts.armR?.rotation,head=parts.head?.rotation;
    const oscillate=(speed,amp)=>reduced?0:Math.sin(t*speed)*amp;
    if(kind==='warm'){if(left){left.x=-.72;left.z=-.20;}if(right){right.x=-.72;right.z=.20;}if(head)head.x=.12;}
    else if(kind==='read'){if(left){left.x=-.85;left.z=-.26;}if(right){right.x=-.85;right.z=.26;}if(head)head.x=.29;}
    else if(kind==='plant'){if(head){head.x=.16;head.z=.10;}if(right)right.x=-.28;}
    else if(kind==='talk'||kind==='greet'){if(right)right.x=-.65+oscillate(7,.35);if(head)head.z=oscillate(3,.045);}
    else if(kind==='cheer'){if(left)left.x=-2.08+oscillate(8,.22);if(right)right.x=-2.08-oscillate(8,.22);if(head)head.x=-.15;}
    else if(kind==='worried'){if(head)head.z=.115;if(right)right.x=-.92;}
    else if(kind==='tired'){if(head)head.x=.24;if(left)left.x=-.12;if(right)right.x=-.12;}
    else if(kind==='confused'){if(head)head.z=.18;if(right){right.x=-1.1;right.z=.65;}}
    return true;
  }
  const books=new WeakMap();
  // One original geometric book held at the rig's torso center; created only
  // on first reading and reused. This is a visual prop, not an inventory item.
  function readingProp(THREE,parts,visible){
    if(!THREE||!parts?.torso)return null;
    let book=books.get(parts.torso);
    if(!book&&!visible)return null;
    if(!book){
      book=new THREE.Group();book.name='Context reading book';
      const add=(x,y,z,w,h,d,color,rotation=0)=>{
        const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.84,flatShading:true}));
        m.position.set(x,y,z);m.rotation.z=rotation;m.castShadow=false;m.receiveShadow=false;book.add(m);
      };
      add(0,0,0,1.38,.69,.075,0x287f82);
      add(-.34,0,.055,.62,.61,.038,0xf5e5ca,.035);add(.34,0,.055,.62,.61,.038,0xf5e5ca,-.035);
      add(0,0,.084,.045,.62,.014,0x9b744f);
      for(let i=0;i<3;i++)for(const side of [-1,1])add(side*.34,-.15+i*.14,.084,.47,.018,.012,0xad8f69);
      book.position.set(0,.55,.95);book.rotation.x=-.47;parts.torso.add(book);books.set(parts.torso,book);
    }
    book.visible=!!visible;return book;
  }
  function applyExpression(parts,kind){
    if(!parts?.eyes||!['cheer','worried','tired','confused','warm'].includes(kind))return false;
    parts.eyes.forEach((e,i)=>{
      if(!e?.scale||!e?.rotation)return;
      // Respect an already-closed blink and the existing blue facial mask.
      const y=kind==='cheer'?.6:kind==='tired'?.46:kind==='worried'?1.12:kind==='confused'?(i===0?.75:1.03):.88;
      e.scale.y=Math.min(e.scale.y,y);e.rotation.z=kind==='worried'?(i===0?.09:-.09):kind==='confused'?(i===0?-.09:.09):0;
    });return true;
  }
  // Restore only axes that this helper modifies and that the base animation
  // doesn't overwrite each frame. Caller restores before base updates.
  function resetPose(parts){if(!parts)return;if(parts.head?.rotation)parts.head.rotation.x=0;if(parts.armL?.rotation)parts.armL.rotation.z=-.27;if(parts.armR?.rotation)parts.armR.rotation.z=.27;if(parts.eyes)parts.eyes.forEach(e=>{if(e?.rotation)e.rotation.z=0;});}
  return {targets,roomLocalPoint,pick,approaches,nearest,create,bookFor,applyPose,applyExpression,readingProp,resetPose};
});
