/* Shared collision-safe outdoor routing. Geometry-derived water restrictions; no economy or action effects. */
(function(root,factory){var api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.YetiOutdoorRoutes=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){"use strict";
 function point(p){return Array.isArray(p)?{x:p[0],z:p[1]}:{x:Number(p.x),z:Number(p.z)};}
 function dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
 function segmentDistance(x,z,a,b){var dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz,q=d?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/d)):0;return Math.hypot(x-a.x-q*dx,z-a.z-q*dz);}
 function create(opts){
  var bound=opts.bound||18,step=opts.step||.45,n=Math.floor(bound*2/step)+1,shore=opts.riverHalfWidth||.95,river=(opts.riverSamples||[]).map(point),bridges=opts.bridges||[],lake=opts.lake||{x:12,z:-7,rx:3.7,rz:2.775},dock=opts.dock||{x:12,z:-4.45,minZ:-6.83,maxZ:-4.27,halfWidth:.70};
  var grid=null,locs=()=>((typeof opts.locations==='function'?opts.locations():opts.locations)||[]).filter(l=>!l.openArea),obstacles=opts.obstacles||[];
  function bridgeAt(x,z){return bridges.some(b=>{var dx=x-b.x,dz=z-b.z,c=Math.cos(b.angle||0),s=Math.sin(b.angle||0);return Math.abs(c*dx-s*dz)<=2.05&&Math.abs(s*dx+c*dz)<=.70;});}
  function dockAt(x,z){return Math.abs(x-dock.x)<=dock.halfWidth&&z>=dock.minZ&&z<=dock.maxZ;}
  function waterFree(x,z){if(bridgeAt(x,z)||dockAt(x,z))return true;
   if(Math.pow((x-lake.x)/(lake.rx+.16),2)+Math.pow((z-lake.z)/(lake.rz+.16),2)<1)return false;
   for(var i=1;i<river.length;i++){var a=river[i-1],b=river[i];if(x<Math.min(a.x,b.x)-shore-.18||x>Math.max(a.x,b.x)+shore+.18||z<Math.min(a.z,b.z)-shore-.18||z>Math.max(a.z,b.z)+shore+.18)continue;if(segmentDistance(x,z,a,b)<shore+.16)return false;}return true;}
  function free(x,z){if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>bound+.001||Math.abs(z)>bound+.001||!waterFree(x,z))return false;
   if(obstacles.some(o=>{var dx=x-o.x,dz=z-o.z;if(o.w&&o.d){var c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0);return Math.abs(c*dx-s*dz)<o.w/2+.18&&Math.abs(s*dx+c*dz)<o.d/2+.18;}return Math.hypot(dx,dz)<(o.r||.2)+.18;}))return false;
   return !locs().some(l=>{var f=l.footprint,dx=x-l.pos[0],dz=z-l.pos[1];if(!f)return Math.hypot(dx,dz)<(l.r||2)+.23;var c=Math.cos(f.yaw||0),s=Math.sin(f.yaw||0);return Math.abs(c*dx-s*dz)<f.w/2+.23&&Math.abs(s*dx+c*dz)<f.d/2+.23;});}
  // A long route sampled every .15 units could miss a tiny building corner,
  // while a shorter movement timestep detects it and cancels. Use continuous
  // segment-vs-solid checks for BOTH planning and movement. Water/bridge masks
  // are sampled more densely, since bridge and shoreline shape are not one solid.
  function rectHit(a,b,x,z,w,d,yaw,pad){
   var c=Math.cos(yaw||0),s=Math.sin(yaw||0),ax=c*(a.x-x)-s*(a.z-z),az=s*(a.x-x)+c*(a.z-z),bx=c*(b.x-x)-s*(b.z-z),bz=s*(b.x-x)+c*(b.z-z);
   var lo=0,hi=1,axes=[[ax,bx-ax,w/2+pad-1e-9],[az,bz-az,d/2+pad-1e-9]];
   for(var v of axes){var from=v[0],delta=v[1],half=v[2];if(Math.abs(delta)<1e-12){if(Math.abs(from)>=half)return false;continue;}var t0=(-half-from)/delta,t1=(half-from)/delta;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>=hi)return false;}return lo<hi;
  }
  function solidSegment(a,b){
   for(var o of obstacles){if(o.w&&o.d){if(rectHit(a,b,o.x,o.z,o.w,o.d,o.yaw,.18))return false;}else if(segmentDistance(o.x,o.z,a,b)<(o.r||.2)+.18-1e-9)return false;}
   for(var l of locs()){var f=l.footprint;if(f){if(rectHit(a,b,l.pos[0],l.pos[1],f.w,f.d,f.yaw,.23))return false;}else if(segmentDistance(l.pos[0],l.pos[1],a,b)<(l.r||2)+.23-1e-9)return false;}
   return true;
  }
  function clear(a,b,onlyWater){
   if(![a.x,a.z,b.x,b.z].every(Number.isFinite))return false;
   if(!onlyWater){if(Math.max(Math.abs(a.x),Math.abs(a.z),Math.abs(b.x),Math.abs(b.z))>bound+.001||!solidSegment(a,b))return false;}
   var len=dist(a,b),steps=Math.max(1,Math.ceil(len/.04));for(var i=0;i<=steps;i++){var t=i/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;if(!waterFree(x,z))return false;}return true;
  }
  function coords(i){return {x:-bound+(i%n)*step,z:-bound+Math.floor(i/n)*step};}
  function makeGrid(){if(grid)return;grid=new Uint8Array(n*n);for(var i=0;i<grid.length;i++){var p=coords(i);grid[i]=free(p.x,p.z)?1:0;}}
  function nearestNode(p,requireLine){var ix=Math.round((p.x+bound)/step),iz=Math.round((p.z+bound)/step),best=-1,bestD=Infinity;
   for(var dz=-4;dz<=4;dz++)for(var dx=-4;dx<=4;dx++){var x=ix+dx,z=iz+dz;if(x<0||x>=n||z<0||z>=n)continue;var id=z*n+x;if(!grid[id])continue;var q=coords(id),d=dist(p,q);if(d<bestD&&(!requireLine||clear(p,q,false))){best=id;bestD=d;}}
   return best;}
  function plan(start,goal,snapGoal){var a=point(start),b=point(goal);if(!free(a.x,a.z))return null;if(!free(b.x,b.z)&&!snapGoal)return null;if(free(b.x,b.z)&&clear(a,b,false))return [b];
   makeGrid();var source=nearestNode(a,true),target=nearestNode(b,free(b.x,b.z));if(source<0||target<0)return null;
   var prev=new Int32Array(grid.length);prev.fill(-2);prev[source]=-1;var q=new Int32Array(grid.length),head=0,tail=0;q[tail++]=source;
   var dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
   while(head<tail&&prev[target]===-2){var id=q[head++],x=id%n,z=Math.floor(id/n),at=coords(id);
    for(var d of dirs){var nx=x+d[0],nz=z+d[1];if(nx<0||nx>=n||nz<0||nz>=n)continue;var next=nz*n+nx;if(!grid[next]||prev[next]!==-2)continue;
     if(d[0]&&d[1]&&(!grid[z*n+nx]||!grid[nz*n+x]))continue;if(!clear(at,coords(next),false))continue;prev[next]=id;q[tail++]=next;}
   }
   if(prev[target]===-2)return null;var raw=[];for(var id=target;id>=0;id=prev[id])raw.unshift(coords(id));
   if(free(b.x,b.z)&&clear(raw[raw.length-1],b,false))raw.push(b);
   // Greedy smoothing traverses only checked dry land or actual bridge/dock deck.
   var result=[],at=a,i=0;while(i<raw.length){var j=raw.length-1;while(j>i&&!clear(at,raw[j],false))j--;if(!clear(at,raw[j],false))return null;if(dist(at,raw[j])>.035)result.push(raw[j]);at=raw[j];i=j+1;}return result.length?result:[at];
  }
  function route(start,points,snapGoal){var at=point(start),out=[];for(var i=0;i<points.length;i++){var p=plan(at,points[i],i<points.length-1||!!snapGoal);if(!p||!p.length)return null;p.forEach(v=>out.push(v));at=p[p.length-1];}return out;}
  return {free,waterFree,waterSegment:(a,b)=>clear(point(a),point(b),true),clearSegment:(a,b)=>clear(point(a),point(b),false),plan,route,bridgeAt,dockAt,invalidate:()=>{grid=null;}};
 }
 return {create,segmentDistance};
});
