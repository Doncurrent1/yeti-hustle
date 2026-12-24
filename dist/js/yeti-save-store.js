/* Yeti Hustle local guest snapshot store. No economy, gameplay or migration rules.
 * Existing v1 migration is performed by the caller; validated v2 staged writes
 * survive a failed primary write. Storage is injectable for fault regression. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.YetiSaveStore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var DAY_MIN = 1, DAY_MAX = 30;
  function revision(state) {
    return state && Number.isSafeInteger(state.saveRevision) && state.saveRevision >= 0 ? state.saveRevision : 0;
  }
  function validPrimary(state) {
    // Preserve the game's pre-existing migration path, including v1/v2
    // records that predate newer fields. New stages are validated strictly.
    return !!state && !Array.isArray(state) && typeof state === "object" &&
      Number.isInteger(state.day) && state.day >= DAY_MIN && state.day <= DAY_MAX;
  }
  function validStage(state) {
    return validPrimary(state) && state.version === 2 && revision(state) > 0 &&
      typeof state.runId === "string" && state.runId.length > 0 &&
      Number.isFinite(state.wallet) && Number.isFinite(state.savings) &&
      Number.isInteger(state.energy) && state.energy >= 0 && state.energy <= 100 &&
      Array.isArray(state.receipts) && Array.isArray(state.gigs) &&
      Array.isArray(state.usedEvents) && Array.isArray(state.badges) &&
      !!state.settlements && typeof state.settlements === "object" && !Array.isArray(state.settlements) &&
      !!state.stats && typeof state.stats === "object";
  }
  function parse(raw) { try { return typeof raw === "string" ? JSON.parse(raw) : null; } catch (_) { return null; } }
  function create(storageOrGetter, key) {
    var stagedKey = key + ".tmp", lastRevision = 0;
    function storage() { return typeof storageOrGetter === "function" ? storageOrGetter() : storageOrGetter; }
    function readPair() {
      try {
        var s = storage();
        var primaryRaw = s.getItem(key), stagedRaw = s.getItem(stagedKey);
        return { storage:s, primaryRaw:primaryRaw, stagedRaw:stagedRaw,
          primary:parse(primaryRaw), staged:parse(stagedRaw), error:false };
      } catch (_) { return { error:true, primary:null, staged:null }; }
    }
    function remember(pair) {
      lastRevision = Math.max(lastRevision, validPrimary(pair.primary) ? revision(pair.primary) : 0,
        validStage(pair.staged) ? revision(pair.staged) : 0);
      return lastRevision;
    }
    function status(state, source, committed, recoverable, reason) {
      return { state:state || null, source:source || null, committed:!!committed,
        recoverable:!!recoverable, ok:!!(committed || recoverable), reason:reason || null,
        revision:revision(state) };
    }
    function writeVerified(s, k, raw) {
      s.setItem(k, raw);
      if (s.getItem(k) !== raw) throw new Error("Snapshot write did not verify");
    }
    function removeOwnStage(s, raw) {
      // Do not erase another tab's stage if it changes between writes.
      try { if (s.getItem(stagedKey) === raw) s.removeItem(stagedKey); } catch (_) {}
    }
    function save(state) {
      var pair = readPair();
      if (pair.error) return status(state, null, false, false, "storage-read-failed");
      var next = Math.max(remember(pair), revision(state)) + 1;
      if (!Number.isSafeInteger(next)) return status(state, null, false, false, "revision-exhausted");
      if (!state || typeof state !== "object") return status(null, null, false, false, "invalid-state");
      state.saveRevision = next;
      lastRevision = next;
      var raw;
      try {
        raw = JSON.stringify(state);
        if (!validStage(parse(raw))) return status(state, null, false, false, "invalid-state");
        writeVerified(pair.storage, stagedKey, raw);
      } catch (_) { return status(state, null, false, false, "stage-write-failed"); }
      try {
        writeVerified(pair.storage, key, raw);
      } catch (_) {
        // Only claim a recoverable save if the complete same staged bytes
        // still exist. If verification itself fails, don't claim durability.
        try {
          if (pair.storage.getItem(stagedKey) === raw) return status(state, "staged", false, true, "primary-write-failed");
        } catch (_) {}
        return status(state, null, false, false, "snapshot-unverified");
      }
      removeOwnStage(pair.storage, raw);
      return status(state, "primary", true, false, null);
    }
    function load() {
      var pair = readPair();
      if (pair.error) return status(null, null, false, false, "storage-read-failed");
      remember(pair);
      var p = validPrimary(pair.primary) ? pair.primary : null;
      var t = validStage(pair.staged) ? pair.staged : null;
      // A verified newer stage means the previous game's primary replacement
      // was interrupted. Unversioned, invalid, stale or equal-revision temp
      // records cannot displace the last good primary.
      if (t && (!p || revision(t) > revision(p))) {
        try {
          writeVerified(pair.storage, key, pair.stagedRaw);
          removeOwnStage(pair.storage, pair.stagedRaw);
          return status(t, "recovered-stage", true, false, null);
        } catch (_) {
          try {
            if (pair.storage.getItem(stagedKey) === pair.stagedRaw)
              return status(t, "staged", false, true, "primary-write-failed");
          } catch (_) {}
          // The parsed staged record is still available in memory, but its
          // durability cannot be verified at this point.
          return status(t, "staged", false, false, "snapshot-unverified");
        }
      }
      if (p) return status(p, "primary", true, false, null);
      // Existing loadSave() may now try the game’s legacy v1 backup keys.
      return status(null, null, false, false, null);
    }
    return { save:save, load:load };
  }
  return { create:create, validPrimary:validPrimary, validStage:validStage };
});
