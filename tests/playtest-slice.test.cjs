const fs=require('fs'),assert=require('assert');
const s=fs.readFileSync(__dirname+'/../index.html','utf8');
for(const k of ['activeJob','memeGallery','memeCaptionChoice','Desk routes','shadyLockUntilDay','sleepingDay','1600','900','Preview earned','S.day === ev.day']) assert(s.includes(k),k);
console.log('playtest-slice: all assertions passed');
