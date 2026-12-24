/* Yeti Radio: player-selected local files or explicitly approved bundled tracks.
 * No account, streaming integration, remote media, generated audio, uploads,
 * telemetry, storage, save state, economy or external dependencies. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.YetiRadio=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const STATIONS=Object.freeze([
    Object.freeze({id:'alpine',name:'Alpine Chill',description:'A quiet mountain station.'}),
    Object.freeze({id:'hustle',name:'Hustle FM',description:'For days at the desk.'}),
    Object.freeze({id:'after-dark',name:'After Dark',description:'For evenings in the valley.'}),
    Object.freeze({id:'local',name:'My Music',description:'Play audio you choose from this device.'})
  ]);
  const EXT=/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm|aiff|aif)$/i;
  const SAFE_ASSET=/^assets\/radio\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;
  const MAX_FILES=20;
  const MAX_BYTES=100*1024*1024;
  const cleanLabel=(value)=>String(value||'Untitled audio').slice(0,180);
  const volume=(value,fallback=70)=>Number.isFinite(Number(value))?Math.min(100,Math.max(0,Number(value))):fallback;
  function approvedTracks(manifest){
    const result=new Map(STATIONS.map(s=>[s.id,[]]));
    // Integration must supply a reviewed manifest explicitly; default is empty.
    if(!manifest||manifest.approved!==true||!Array.isArray(manifest.tracks))return result;
    manifest.tracks.slice(0,100).forEach(t=>{
      if(!t||!result.has(t.station)||t.station==='local'||t.approved!==true||
         typeof t.src!=='string'||!SAFE_ASSET.test(t.src)||typeof t.rights!=='string'||!t.rights.trim())return;
      result.get(t.station).push({title:cleanLabel(t.title),src:t.src,kind:'bundled'});
    });
    return result;
  }
  function validFile(f){
    if(!f||typeof f.name!=='string'||!Number.isFinite(f.size)||f.size<=0||f.size>MAX_BYTES)return false;
    const mime=String(f.type||'').toLowerCase();
    return mime.startsWith('audio/')||((!mime||mime==='application/octet-stream')&&EXT.test(f.name));
  }
  function createEngine(options={}){
    const tracks=approvedTracks(options.manifest);
    const mediaFactory=options.createMedia||(()=>new Audio());
    const createURL=options.createURL||(f=>URL.createObjectURL(f));
    const revokeURL=options.revokeURL||(u=>URL.revokeObjectURL(u));
    const listeners=new Set();
    let station='alpine',index=0,media=null,objectURL=null,mediaOff=[],token=0,releaseHold=null,detachMedia=null;
    let status='unavailable',error='',localFiles=[],radioVolume=volume(options.volume),globalVolume=100,muted=!!options.muted,globalMuted=false,destroyed=false;
    const playlist=()=>station==='local'?localFiles:tracks.get(station)||[];
    const current=()=>playlist()[index]||null;
    const getState=()=>({
      station,index,count:playlist().length,track:current()?.title||null,
      status,error,volume:radioVolume,muted,globalMuted,globalVolume,
      stations:STATIONS.map(s=>({...s,count:s.id==='local'?localFiles.length:tracks.get(s.id).length}))
    });
    function emit(){const state=getState();listeners.forEach(fn=>{try{fn(state);}catch(e){/* listener cannot disrupt cleanup */}});}
    function setStatus(next,message=''){status=next;error=message;emit();}
    function unhold(){const release=releaseHold;releaseHold=null;if(release)try{release();}catch(e){}}
    function hold(){
      if(releaseHold||!options.acquireMusicHold)return;
      const release=options.acquireMusicHold();
      if(typeof release==='function')releaseHold=release;
    }
    function disposeMedia(){
      // Ignore outstanding asynchronous play and media events on the old source.
      token++;
      const old=media;media=null;
      mediaOff.forEach(off=>{try{off();}catch(e){}});mediaOff=[];
      if(old){try{old.pause();}catch(e){} try{old.removeAttribute('src');old.load();}catch(e){}}
      const detach=detachMedia;detachMedia=null;if(detach)try{detach();}catch(e){}
      if(objectURL){const oldURL=objectURL;objectURL=null;try{revokeURL(oldURL);}catch(e){}}
      unhold();
    }
    function applyLevel(){
      if(media){media.muted=muted||globalMuted;media.volume=(radioVolume/100)*(detachMedia?1:globalVolume/100);}
    }
    function ready(){
      setStatus(current()?'ready':'unavailable');
    }
    function selectStation(id){
      if(destroyed||!tracks.has(id))return false;
      if(id===station)return true;
      disposeMedia();
      if(station==='local')localFiles=[]; // Remove local references on leaving My Music.
      station=id;index=0;ready();return true;
    }
    function setLocalFiles(files){
      if(destroyed)return {accepted:0,rejected:0};
      const selected=Array.from(files||[]);
      disposeMedia();station='local';index=0;
      localFiles=selected.filter(validFile).slice(0,MAX_FILES).map(f=>({title:cleanLabel(f.name),file:f,kind:'local'}));
      const rejected=selected.length-localFiles.length;
      setStatus(localFiles.length?'ready':'unavailable',rejected?'Some files were skipped. Select audio files under 100 MB (up to 20 tracks).':'');
      return {accepted:localFiles.length,rejected};
    }
    function mediaError(){
      disposeMedia();setStatus('error','This audio could not be played. Try another file or track.');
    }
    function makeMedia(){
      const t=current();
      if(!t)return null;
      const a=mediaFactory();media=a;
      a.preload='none';a.autoplay=false;a.loop=false;
      // Only called inside an explicit Play gesture. When provided, this
      // integration owns a single MediaElementSource routed to Music and
      // returns its detach function. Do not make a parallel speaker output.
      if(options.connectMedia){
        const detach=options.connectMedia(a);
        if(typeof detach!=='function')throw new Error('Radio music bus was not connected.');
        detachMedia=detach;
      }
      const on=(event,fn)=>{
        const wrapped=()=>{if(!destroyed&&media===a)fn();};
        a.addEventListener(event,wrapped);mediaOff.push(()=>a.removeEventListener(event,wrapped));
      };
      on('error',mediaError);
      on('ended',()=>{token++;unhold();setStatus('ended');});
      on('pause',()=>{if(status==='loading'||status==='playing'){token++;unhold();setStatus('paused');}});
      // Local files use an object URL only; no network or persistence.
      if(t.kind==='local'){objectURL=createURL(t.file);a.src=objectURL;}else a.src=t.src;
      applyLevel();return a;
    }
    async function play(userInitiated=false){
      if(destroyed||!userInitiated||!current()||status==='playing'||status==='loading')return false;
      try{
        hold();
        const a=media||makeMedia();
        if(status==='ended')a.currentTime=0;
        const myToken=++token;
        setStatus('loading');
        try{await a.play();}catch(e){
          if(myToken!==token||destroyed||media!==a)return false;
          disposeMedia();setStatus('error','Playback is unavailable. Press Play again or select another audio file.');
          return false;
        }
        if(myToken!==token||destroyed||media!==a){if(media===a&&status==='paused')try{a.pause();}catch(e){}return false;}
        setStatus('playing');return true;
      }catch(e){mediaError();return false;}
    }
    function pause(){
      if(destroyed||!media||!['loading','playing'].includes(status))return false;
      const a=media;token++;setStatus('paused');try{a.pause();}catch(e){}unhold();return true;
    }
    function skip(direction=1,userInitiated=false){
      if(destroyed||!userInitiated||playlist().length<2)return false;
      const wasPlaying=['playing','loading'].includes(status);
      disposeMedia();index=(index+(direction<0?-1:1)+playlist().length)%playlist().length;ready();
      if(wasPlaying)return play(true);
      return true;
    }
    function setVolume(value){if(destroyed)return;radioVolume=volume(value,radioVolume);applyLevel();emit();}
    function setMuted(value){if(destroyed)return;muted=!!value;applyLevel();emit();}
    function setGlobalAudio(prefs={}){
      if(destroyed)return;
      if(prefs.muted!=null)globalMuted=!!prefs.muted;
      if(prefs.music!=null)globalVolume=volume(prefs.music,globalVolume);
      applyLevel();emit();
    }
    function close(){if(destroyed)return;disposeMedia();localFiles=[];index=0;ready();}
    function destroy(){close();destroyed=true;listeners.clear();}
    function subscribe(fn){listeners.add(fn);fn(getState());return ()=>listeners.delete(fn);}
    return {getState,subscribe,selectStation,setLocalFiles,play,pause,skip,setVolume,setMuted,setGlobalAudio,close,destroy};
  }
  function mount(host,options={}){
    if(!host||!host.ownerDocument)throw new TypeError('Yeti Radio requires a host element.');
    const doc=host.ownerDocument;
    const engine=createEngine(options);
    function el(tag,className,text){
      const node=doc.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node;
    }
    function button(text,label,action){
      const node=el('button','yeti-radio-button',text);node.type='button';
      if(label)node.setAttribute('aria-label',label);node.addEventListener('click',action);return node;
    }
    const panel=el('section','yeti-radio');panel.setAttribute('aria-label','Yeti Radio');
    const header=el('header','yeti-radio-header');
    const brand=el('div','yeti-radio-brand');
    brand.append(el('div','yeti-radio-kicker','Burner phone · Audio'),el('h2','yeti-radio-title','Yeti Radio'));
    const closeButton=button('Close','Close Yeti Radio',()=>{destroy();options.onClose?.();});
    header.append(brand,closeButton);
    const stationLabel=el('label','yeti-radio-label','Station');
    const select=el('select','yeti-radio-select');
    STATIONS.forEach(s=>{const opt=el('option','',s.name);opt.value=s.id;select.append(opt);});
    stationLabel.append(select);select.addEventListener('change',()=>engine.selectStation(select.value));
    const stationDesc=el('p','yeti-radio-description');
    const localPanel=el('div','yeti-radio-local');
    const inputLabel=el('label','yeti-radio-label','Choose music files');
    const input=el('input','yeti-radio-file');input.type='file';input.multiple=true;input.accept='audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.flac,.webm,.aiff,.aif';
    inputLabel.append(input);input.addEventListener('change',()=>{engine.setLocalFiles(input.files);input.value='';});
    localPanel.append(inputLabel,el('p','yeti-radio-note','Choose audio you own or have permission to play. Your files stay on this device and are cleared when you close Radio or switch stations.'));
    const now=el('div','yeti-radio-now');now.append(el('span','yeti-radio-kicker','Now tuned'),el('strong','yeti-radio-track',''));
    const track=now.lastChild;
    const status=el('p','yeti-radio-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const controls=el('div','yeti-radio-controls');
    const previous=button('Previous',null,()=>engine.skip(-1,true));
    const play=button('Play',null,()=>['loading','playing'].includes(engine.getState().status)?engine.pause():engine.play(true));play.classList.add('yeti-radio-primary');
    const next=button('Next',null,()=>engine.skip(1,true));
    controls.append(previous,play,next);
    const volumeRow=el('div','yeti-radio-volume');
    const volumeLabel=el('label','yeti-radio-label','Radio volume ');
    const range=el('input','yeti-radio-range');range.type='range';range.min='0';range.max='100';range.step='1';range.setAttribute('aria-label','Radio volume');
    const output=el('span','yeti-radio-level');
    volumeLabel.append(output,range);range.addEventListener('input',()=>engine.setVolume(Number(range.value)));
    const mute=button('Mute',null,()=>engine.setMuted(!engine.getState().muted));
    volumeRow.append(volumeLabel,mute);
    panel.append(header,stationLabel,stationDesc,localPanel,now,status,controls,volumeRow);
    host.append(panel);
    const unsubscribe=engine.subscribe(s=>{
      select.value=s.station;
      stationDesc.textContent=STATIONS.find(x=>x.id===s.station)?.description||'';
      localPanel.hidden=s.station!=='local';
      track.textContent=s.track||'No track selected';
      const messages={unavailable:s.station==='local'?'Choose a local audio file to begin.':'Station tracks not yet available.',ready:'Ready to play.',loading:'Starting audio…',playing:'Playing',paused:'Paused',ended:'Track finished. Press Play to repeat or Next to choose another.',error:'Audio unavailable.'};
      const message=(s.error?s.error:messages[s.status])+(s.count?' · '+(s.index+1)+' of '+s.count:'')+(s.globalMuted?' · Game sound muted.':'');
      if(status.textContent!==message)status.textContent=message;
      previous.disabled=next.disabled=s.count<2;play.disabled=!s.count;
      play.textContent=['loading','playing'].includes(s.status)?'Pause':'Play';
      range.value=String(s.volume);output.textContent=s.volume+'%';
      mute.textContent=s.muted?'Unmute':'Mute';mute.setAttribute('aria-pressed',String(s.muted));
    });
    // Closing any parent modal must call destroy as well. Pausing on hidden tab
    // does not restart audio without a new user gesture.
    const onHidden=()=>{if(doc.hidden)engine.pause();};
    const onPageHide=()=>destroy();
    doc.addEventListener('visibilitychange',onHidden);
    doc.defaultView?.addEventListener('pagehide',onPageHide);
    let dead=false;
    function destroy(){
      if(dead)return;dead=true;unsubscribe();engine.destroy();input.value='';panel.remove();
      doc.removeEventListener('visibilitychange',onHidden);doc.defaultView?.removeEventListener('pagehide',onPageHide);
      options.onDestroy?.();
    }
    select.focus();
    return {engine,panel,destroy,setGlobalAudio:engine.setGlobalAudio};
  }
  return {STATIONS,approvedTracks,validFile,createEngine,mount};
});
