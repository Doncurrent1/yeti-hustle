/* Yeti Hustle 1.2 camera, framing and door-transition helpers.
   Pure math is exported for Node tests; runtime helpers attach to window. */
(function (root) {
  "use strict";

  var WORLD_BOUND = 24;
  var SNOW_MARGIN = 2;
  var DEADZONE_X = 0.8;
  var DEADZONE_Z = 0.5;
  var LOOKAHEAD_SCALE = 0.18;
  var LOOKAHEAD_CAP = 1.2;
  var OUTDOOR_LAMBDA = 5;
  var ROOM_LAMBDA = 7;
  var LEAD_LAMBDA = 3;
  var EDGE_LAMBDA = 3.2;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function expAlpha(dt, lambda) {
    return 1 - Math.exp(-Math.max(0, dt) * lambda);
  }

  function damp(current, target, dt, lambda) {
    return current + (target - current) * expAlpha(dt, lambda);
  }

  function damp2(cur, target, dt, lambda) {
    return { x: damp(cur.x, target.x, dt, lambda), z: damp(cur.z, target.z, dt, lambda) };
  }

  function applyDeadzone(camX, camZ, yetiX, yetiZ, rx, rz) {
    rx = rx == null ? DEADZONE_X : rx;
    rz = rz == null ? DEADZONE_Z : rz;
    var dx = yetiX - camX, dz = yetiZ - camZ;
    var nx = dx / rx, nz = dz / rz;
    var mag = Math.hypot(nx, nz);
    if (mag <= 1) return { x: camX, z: camZ, inside: true };
    var pull = (mag - 1) / mag;
    return { x: camX + dx * pull, z: camZ + dz * pull, inside: false };
  }

  function lookAhead(vx, vz, scale, cap) {
    scale = scale == null ? LOOKAHEAD_SCALE : scale;
    cap = cap == null ? LOOKAHEAD_CAP : cap;
    var x = vx * scale, z = vz * scale;
    var mag = Math.hypot(x, z);
    if (mag > cap && mag > 0) { x *= cap / mag; z *= cap / mag; }
    return { x: x, z: z };
  }

  function viewHeight(aspect, cameraZoom) {
    var base;
    if (aspect >= 1.35) base = 23;
    else if (aspect >= 1) base = 21.5;
    else if (aspect <= 0.5) base = 31;
    else base = 30;
    return base * (cameraZoom || 1);
  }

  function groundHalfExtent(viewH, aspect) {
    var viewW = viewH * aspect;
    return Math.max(viewW, viewH) * 0.46;
  }

  function frustumLimits(viewH, aspect, bound, margin) {
    bound = bound == null ? WORLD_BOUND : bound;
    margin = margin == null ? SNOW_MARGIN : margin;
    var half = groundHalfExtent(viewH, aspect);
    var limit = Math.max(1.5, bound + margin - half);
    return { min: -limit, max: limit, half: half };
  }

  function softClampTarget(desired, min, max) {
    return clamp(desired, min, max);
  }

  function safeRect(viewport, hudBox, barBox) {
    var top = hudBox ? hudBox.bottom : 0;
    var bottom = barBox && barBox.top > 0 ? barBox.top : viewport.height;
    if (bottom - top < 80) {
      top = Math.min(top, viewport.height * 0.18);
      bottom = Math.max(bottom, viewport.height * 0.78);
    }
    return {
      left: 0,
      right: viewport.width,
      top: top,
      bottom: bottom,
      width: viewport.width,
      height: Math.max(80, bottom - top)
    };
  }

  function desiredYetiScreen(safe) {
    return {
      x: safe.left + safe.width * 0.5,
      y: safe.top + safe.height * 0.55
    };
  }

  function projectNdcToScreen(ndcX, ndcY, width, height) {
    return { x: (ndcX * 0.5 + 0.5) * width, y: (-ndcY * 0.5 + 0.5) * height };
  }

  function chevronForDestination(screen, viewport, safe, pad) {
    pad = pad == null ? 28 : pad;
    var left = pad, right = viewport.width - pad;
    var top = (safe ? safe.top : 0) + pad;
    var bottom = (safe ? safe.bottom : viewport.height) - pad;
    var onScreen = screen.x >= left && screen.x <= right && screen.y >= top && screen.y <= bottom;
    if (onScreen) return { visible: false, x: screen.x, y: screen.y, angle: 0 };
    var cx = clamp(screen.x, left, right);
    var cy = clamp(screen.y, top, bottom);
    var angle = Math.atan2(screen.y - cy, screen.x - cx);
    return { visible: true, x: cx, y: cy, angle: angle };
  }

  // Allocate fixed-size, non-overlapping touch targets along the safe viewport perimeter.
  // Stable IDs and nearest free slot selection prevent coincident corner targets.
  function layoutDestinationChevrons(destinations, viewport, safe, opts) {
    opts = opts || {};
    var size = opts.size || 48, gap = opts.gap == null ? 8 : opts.gap;
    var pad = size / 2 + 4, step = size + gap;
    var left = pad, right = viewport.width - pad;
    var top = (safe ? safe.top : 0) + pad;
    var bottom = (safe ? safe.bottom : viewport.height) - pad;
    var slots = [];
    function axis(lo, hi) {
      if (hi < lo) return [];
      var count = Math.max(1, Math.floor((hi-lo)/step) + 1);
      if (count === 1) return [(lo+hi)/2];
      return Array.from({length: count}, function (_, i) { return lo+(hi-lo)*i/(count-1); });
    }
    axis(top,bottom).forEach(function(y) { slots.push({x:left,y:y},{x:right,y:y}); });
    // Corners belong to the vertical edges so adjacent edge slots cannot overlap.
    axis(left+step,right-step).forEach(function(x) { slots.push({x:x,y:top},{x:x,y:bottom}); });
    var chosen = [];
    var results = destinations.map(function(dest) {
      var target = chevronForDestination(dest,viewport,safe,pad);
      return {id:dest.id,visible:target.visible,x:target.x,y:target.y,angle:target.angle,dest:dest};
    });
    results.filter(function(v){return v.visible;}).sort(function(a,b){return String(a.id).localeCompare(String(b.id));}).forEach(function(v) {
      var best = null, bestDist = Infinity;
      slots.forEach(function(slot) {
        if (chosen.some(function(other){return Math.abs(other.x-slot.x)<step-0.01 && Math.abs(other.y-slot.y)<step-0.01;})) return;
        var d = (slot.x-v.x)*(slot.x-v.x) + (slot.y-v.y)*(slot.y-v.y);
        if (d < bestDist) { bestDist=d; best=slot; }
      });
      if (!best) { v.visible=false; return; } // Never present an overlapping or untappable marker.
      chosen.push(best); v.x=best.x; v.y=best.y;
      v.angle=Math.atan2(v.dest.y-v.y,v.dest.x-v.x);
    });
    results.forEach(function(v){delete v.dest;});
    return results;
  }

  function destinationIcon(id) {
    var paths = {
      home: '<path d="M3 10.5 12 3l9 7.5M5 9v12h5v-6h4v6h5V9"/>',
      gigs: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M9 5V3h6v2M8 10h8M8 14h5"/>',
      bank: '<path d="M3 9 12 4l9 5M3 10h18M5 12v6M9 12v6M15 12v6M19 12v6M3 20h18"/>',
      market: '<path d="M3 10h18l-2-5H5l-2 5zM5 10v11h14V10M10 21v-6h4v6M3 10c0 2 4 2 4 0 0 2 5 2 5 0 0 2 5 2 5 0 0 2 4 2 4 0"/>',
      hangout: '<path d="M7 7h10M5 9h14l-1 12H6L5 9zM9 9V6a3 3 0 0 1 6 0v3M9 14h6"/>',
      stadium: '<rect x="3" y="8" width="18" height="11" rx="2"/><path d="M7 8V5m10 3V5M3 13h18M12 8v11"/>',
      square: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 6 8 12h2l-3 5h10l-3-5h2z"/>'
    };
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[id]||paths.home)+'</svg>';
  }

  // A group can contain shared/textured/transparent or multi-material meshes. Fade only
  // private clones, retaining all original opacity values and restoring exact references.
  function setOccluderOpacity(rec, opacity) {
    opacity = clamp(opacity,0,1);
    if (opacity >= .995) {
      (rec._fadeMeshes||[]).forEach(function(m){m.mesh.material=m.original;m.clones.forEach(function(c){if(c && c !== m.original && c.dispose)c.dispose();});});
      rec._fadeMeshes=null;
      return;
    }
    if (!rec._fadeMeshes) {
      rec._fadeMeshes=[];
      rec.group.traverse(function(mesh){
        if (!mesh.isMesh || !mesh.material) return;
        var original=mesh.material, mats=Array.isArray(original)?original:[original];
        if (mats.some(function(m){return !m||!m.clone;})) return;
        var clones=mats.map(function(m){return m.clone();});
        mesh.material=Array.isArray(original)?clones:clones[0];
        rec._fadeMeshes.push({mesh:mesh,original:original,clones:clones,base:mats});
      });
    }
    rec._fadeMeshes.forEach(function(m){m.clones.forEach(function(c,i){
      var base=m.base[i], originalOpacity=base.opacity==null?1:base.opacity;
      if(!c.transparent){c.transparent=true;c.needsUpdate=true;}
      c.opacity=originalOpacity*opacity; c.depthWrite=false;
    });});
  }

  // Test conservative canopy bounds on the finite camera-to-player segment. Forest
  // batches retain GPU instancing; only the individual obstructing tree is split.
  function occludedTreeIndices(origin,dest,positions) {
    var dx=dest.x-origin.x,dy=dest.y-origin.y,dz=dest.z-origin.z;
    var lengthSq=dx*dx+dy*dy+dz*dz;
    if(lengthSq<.00001)return [];
    var indices=[];
    (positions||[]).forEach(function(p,i){
      var ox=p.x-origin.x,oy=p.y-origin.y,oz=p.z-origin.z;
      var t=(ox*dx+oy*dy+oz*dz)/lengthSq;
      if(t<=0||t>=.985)return;
      var sx=ox-dx*t,sy=oy-dy*t,sz=oz-dz*t;
      var radius=p.r||.5;
      if(sx*sx+sy*sy+sz*sz<radius*radius)indices.push(i);
    });
    return indices;
  }

  function setTreeOccluderOpacity(rec,opacity,batches,THREE) {
    opacity=clamp(opacity,0,1);
    if(opacity>=.995) {
      (rec._treeParts||[]).forEach(function(p){
        p.batch.setMatrixAt(rec.index,p.matrix);p.batch.instanceMatrix.needsUpdate=true;
        p.batch.remove(p.ghost);p.ghost.material.dispose();
      });
      rec._treeParts=null;return;
    }
    if(!rec._treeParts) {
      rec._treeParts=[];
      (batches||[]).forEach(function(batch){
        if(!batch||rec.index>=batch.count||!batch.material||Array.isArray(batch.material))return;
        var matrix=new THREE.Matrix4();batch.getMatrixAt(rec.index,matrix);
        var ghost=new THREE.Mesh(batch.geometry,batch.material.clone());
        ghost.matrix.copy(matrix);ghost.matrixAutoUpdate=false;ghost.receiveShadow=batch.receiveShadow;
        // The ghost is a child, so its local matrix is the original instance matrix.
        batch.add(ghost);batch.setMatrixAt(rec.index,new THREE.Matrix4().makeScale(0,0,0));
        batch.instanceMatrix.needsUpdate=true;
        rec._treeParts.push({batch:batch,matrix:matrix,ghost:ghost});
      });
    }
    rec._treeParts.forEach(function(p){
      var m=p.ghost.material;if(!m.transparent){m.transparent=true;m.needsUpdate=true;}
      m.opacity=(p.batch.material.opacity==null?1:p.batch.material.opacity)*opacity;m.depthWrite=false;
    });
  }

  function approachBias(yeti, loc, radiusPad) {
    if (!loc) return { active: false, zoom: 1, x: yeti.x, z: yeti.z };
    var dx = yeti.x - loc.door[0], dz = yeti.z - loc.door[1];
    var dist = Math.hypot(dx, dz);
    var reach = (loc.r || 2.4) + (radiusPad == null ? 2 : radiusPad);
    if (dist > reach) return { active: false, zoom: 1, x: yeti.x, z: yeti.z };
    var t = 1 - dist / reach;
    return {
      active: true,
      zoom: 1 + 0.12 * t,
      x: yeti.x + (loc.door[0] - yeti.x) * 0.3 * t,
      z: yeti.z + (loc.door[1] - yeti.z) * 0.3 * t
    };
  }

  // Context changes only projection. The selected camera mode remains the baseline.
  function contextualZoomTarget(opts) {
    var portrait=!!opts.portrait,mode=opts.mode||1,room=opts.room||null;
    var px=portrait?(mode<.9?53:mode>1.1?33:47):(mode<.9?74:mode>1.1?32:50);
    if(room){px=portrait?(mode<.9?58:mode>1.1?42:54):(mode<.9?95:mode>1.1?48:82);
      // The wider public rooms need slightly more context than the compact cabin.
      if(room==='market')px*=.98;else if(room==='bank')px*=.97;else if(room==='hangout')px*=.94;
    }
    if(opts.stableTravel||opts.reducedMotion||mode>1.1)return px; // Explicit overview stays broad; reduced motion has no automatic zoom.
    // Travel pulls back smoothly; stationarity restores selected view. Use persistent intent at path waypoints.
    if(opts.moving)px*=room?.87:.84;
    else if(opts.approach&&!room)px*=Math.min(1.06,opts.approach.zoom||1);
    else if(room&&opts.interacting)px*=1.04;
    return px;
  }
  function doorTiming(reducedMotion) {
    if (reducedMotion) return { fade: 0.12, hold: 0.04, total: 0.28 };
    return { fade: 0.18, hold: 0.12, total: 0.48 };
  }

  function createState() {
    return {
      velX: 0, velZ: 0,
      leadX: 0, leadZ: 0,
      lastX: null, lastZ: null,
      occlusionAt: 0,
      faded: {},
      introT: 0,
      introActive: false,
      approachZoom: 1,
      frameBiasX: 0,
      frameBiasZ: 0
    };
  }

  function updateFollow(state, opts) {
    var dt = Math.min(0.08, Math.max(0.001, opts.dt || 0.016));
    var yetiX = opts.yetiX, yetiZ = opts.yetiZ;
    if (state.lastX == null) { state.lastX = yetiX; state.lastZ = yetiZ; }
    var rawVx = (yetiX - state.lastX) / dt;
    var rawVz = (yetiZ - state.lastZ) / dt;
    state.velX = damp(state.velX, rawVx, dt, 8);
    state.velZ = damp(state.velZ, rawVz, dt, 8);
    state.lastX = yetiX; state.lastZ = yetiZ;

    var reduced = !!opts.reducedMotion;
    var indoors = !!opts.indoors;
    var lead = { x: 0, z: 0 };
    if (!reduced && !indoors) lead = lookAhead(state.velX, state.velZ);
    state.leadX = reduced || indoors ? 0 : damp(state.leadX, lead.x, dt, LEAD_LAMBDA);
    state.leadZ = reduced || indoors ? 0 : damp(state.leadZ, lead.z, dt, LEAD_LAMBDA);

    var targetX = yetiX + state.leadX;
    var targetZ = yetiZ + state.leadZ;
    if (opts.approach && opts.approach.active && !reduced) {
      targetX = opts.approach.x + state.leadX * 0.35;
      targetZ = opts.approach.z + state.leadZ * 0.35;
    }

    var dead = applyDeadzone(opts.camX, opts.camZ, targetX, targetZ);
    var followX = dead.inside ? opts.camX : dead.x;
    var followZ = dead.inside ? opts.camZ : dead.z;

    var lambda = indoors ? ROOM_LAMBDA : OUTDOOR_LAMBDA;
    var nextX = damp(opts.camX, followX, dt, lambda);
    var nextZ = damp(opts.camZ, followZ, dt, lambda);

    if (!indoors) {
      var limits = frustumLimits(opts.viewH || 23, opts.aspect || 1, opts.worldBound);
      var clampedX = softClampTarget(nextX, limits.min, limits.max);
      var clampedZ = softClampTarget(nextZ, limits.min, limits.max);
      nextX = damp(nextX, clampedX, dt, EDGE_LAMBDA);
      nextZ = damp(nextZ, clampedZ, dt, EDGE_LAMBDA);
    }

    return { x: nextX, z: nextZ, leadX: state.leadX, leadZ: state.leadZ, insideDeadzone: dead.inside };
  }

  var api = {
    WORLD_BOUND: WORLD_BOUND,
    SNOW_MARGIN: SNOW_MARGIN,
    DEADZONE_X: DEADZONE_X,
    DEADZONE_Z: DEADZONE_Z,
    LOOKAHEAD_CAP: LOOKAHEAD_CAP,
    expAlpha: expAlpha,
    damp: damp,
    damp2: damp2,
    applyDeadzone: applyDeadzone,
    lookAhead: lookAhead,
    viewHeight: viewHeight,
    groundHalfExtent: groundHalfExtent,
    frustumLimits: frustumLimits,
    softClampTarget: softClampTarget,
    safeRect: safeRect,
    desiredYetiScreen: desiredYetiScreen,
    projectNdcToScreen: projectNdcToScreen,
    chevronForDestination: chevronForDestination,
    layoutDestinationChevrons: layoutDestinationChevrons,
    destinationIcon: destinationIcon,
    setOccluderOpacity: setOccluderOpacity,
    occludedTreeIndices: occludedTreeIndices,
    setTreeOccluderOpacity: setTreeOccluderOpacity,
    approachBias: approachBias,
    doorTiming: doorTiming,
    contextualZoomTarget: contextualZoomTarget,
    createState: createState,
    updateFollow: updateFollow
  };

  root.YetiCamera = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
