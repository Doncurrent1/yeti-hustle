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

  function doorTiming(reducedMotion) {
    if (reducedMotion) return { fade: 0.12, hold: 0.04, total: 0.28 };
    return { fade: 0.18, hold: 0.35, total: 0.53 };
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
    state.leadX = damp(state.leadX, lead.x, dt, LEAD_LAMBDA);
    state.leadZ = damp(state.leadZ, lead.z, dt, LEAD_LAMBDA);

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
      var limits = frustumLimits(opts.viewH || 23, opts.aspect || 1);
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
    approachBias: approachBias,
    doorTiming: doorTiming,
    createState: createState,
    updateFollow: updateFollow
  };

  root.YetiCamera = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
