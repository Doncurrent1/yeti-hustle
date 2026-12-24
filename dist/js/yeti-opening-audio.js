/* Owner-approved opening remix: playback of an existing project recording.
   No new music synthesis; the existing town engine takes over at the end. */
(function () {
  "use strict";
  var started = false, active = null;
  function finish(session) {
    if (active !== session) return;
    active = null;
    clearTimeout(session.timeout); clearInterval(session.guard);
    session.media.onended = null; session.media.onerror = null;
    try { session.media.pause(); } catch (_) {}
    try { session.source.disconnect(); session.gain.disconnect(); } catch (_) {}
    session.release();
  }
  function begin(event) {
    if (started || document.hidden) return;
    var title = document.getElementById("title");
    if (!title || title.classList.contains("hidden") || title.dataset.startup !== "ready") return;
    var target = event.target;
    if (!target || !target.closest || (!title.contains(target) && !target.closest(".avatarCard"))) return;
    var audio = window.YetiAudio;
    if (!audio || !audio.unlock() || !audio.context() || !audio.graph()) return;
    if (audio.isMuted() || audio.getPrefs().music === 0) { started = true; return; }
    started = true;
    var session;
    try {
      var ctx = audio.context();
      var media = new Audio("assets/audio/opening-remix.m4a");
      media.preload = "auto";
      var source = ctx.createMediaElementSource(media);
      var gain = ctx.createGain();
      // The approved recording is already mastered; compensate the existing
      // music bus's -14 dB trim, retaining its volume, master mute and limiter.
      gain.gain.value = Math.pow(10, 14 / 20);
      source.connect(gain); gain.connect(audio.graph().musicIn);
      var release = audio.acquireRadioMusicHold();
      session = active = {media:media, source:source, gain:gain, release:release};
      media.onended = media.onerror = function () { finish(session); };
      session.timeout = setTimeout(function () { finish(session); }, 20000);
      session.guard = setInterval(function () {
        if (document.hidden || audio.isMuted() || audio.getPrefs().music === 0 ||
            audio.lifecycle().radioMusicHolds > 1) finish(session);
      }, 200);
      var playback = media.play();
      Promise.resolve(playback).catch(function () { finish(session); });
    } catch (_) {
      if (session) finish(session);
    }
  }
  document.addEventListener("click", begin, true);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && active) finish(active);
  });
  window.addEventListener("pagehide", function () { if (active) finish(active); });
})();
