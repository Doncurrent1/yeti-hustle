# Yeti Hustle audio credits

All game audio in the 1.2 camera and sound upgrade is original and generated at runtime with the Web Audio API. No copyrighted reference audio is present in the repository or the playable build.

## Sources

| Asset | Source | Author | License | Notes |
| --- | --- | --- | --- | --- |
| Interactive Alpine lo-fi soundtrack (drums, keys, bass, texture) | Procedural Web Audio synthesis in `js/yeti-audio.js` | Yeti Hustle project | Original work, project-owned | 82 BPM, original chord loop. Not sampled or transcribed from any reference track. |
| Weather and valley ambience (wind, rain, snow, freezing, indoor muffling) | Procedural filtered noise beds in `js/yeti-audio.js` | Yeti Hustle project | Original work, project-owned | Crossfaded at runtime. |
| Gameplay and UI sound cues | Procedural oscillators and noise bursts in `js/yeti-audio.js` | Yeti Hustle project | Original work, project-owned | Includes footsteps, doors, cash, receipts, phone, settlement and season stingers. |
| Official hackathon Lofi track hook | Not bundled | n/a | Use only if a later official track and license are supplied | `window.YETI_AUDIO_CONFIG.officialTrackUrl` can swap the main theme later. Empty by default. |

## Confirmation

- Zero third-party audio files are shipped.
- Zero Nozomi World or other reference-video audio is reused, sampled, or closely imitated.
- No paid APIs or external music generators are required.
- If a CC0 or otherwise redistributable file is added later, record its URL, author, license and download date in this file before release.
