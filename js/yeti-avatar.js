/* Original cosmetic guest avatar profiles. No NFT/ownership/wallet, game state,
   economics or new external assets. Profiles stay local, keyed by season ID. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.YetiAvatar=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const KEY='yeti-guest-avatar-v1', MAX_PROFILES=5;
 const PALETTES=Object.freeze([
  {id:'classic',name:'Classic Alpine',description:'Signature white fur, blue face and orange scarf.',blue:0xf5f1fa,dark:0x6475aa,lav:0x7588bb,tuftLight:0xf6f3fc,tuftShade:0xe5e0ef,fringe:0xece8f7},
  {id:'glacier',name:'Glacier Mist',description:'Pale glacier-blue fur and deep blue paws.',blue:0xb8dce8,dark:0x496a99,lav:0x779ebf,tuftLight:0xd5ecf1,tuftShade:0x9abaca,fringe:0xc6e2ec},
  {id:'dusk',name:'Lilac Dusk',description:'Soft lavender fur and violet-blue features.',blue:0xc6b2e1,dark:0x686295,lav:0x9282ba,tuftLight:0xe1d0f0,tuftShade:0xad98ca,fringe:0xd5c0eb},
  {id:'cocoa',name:'Cocoa Snow',description:'Warm snow-cream fur with cocoa shadows and blue features.',blue:0xe5d0b9,dark:0x68779c,lav:0x8196b8,tuftLight:0xf6e6cf,tuftShade:0xc4ab94,fringe:0xeedcc6},
  {id:'mint',name:'Pine Frost',description:'Frosted mint fur with cool teal-blue paws.',blue:0xb4d6c8,dark:0x507986,lav:0x77a4ac,tuftLight:0xd4e8db,tuftShade:0x91b8ac,fringe:0xc5dfd1}
 ].map(Object.freeze));
 const defaultProfile=()=>({palette:'classic',name:''});
 const palette=id=>PALETTES.find(p=>p.id===id)||PALETTES[0];
 function name(value){
  const cleaned=String(value||'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/[^\p{L}\p{M}\p{N}\s'’\-]/gu,'').trim().replace(/\s+/g,' ');
  return Array.from(cleaned).slice(0,20).join('');
 }
 function normalize(value){return {palette:palette(value?.palette).id,name:name(value?.name)};}
 function validId(id){return typeof id==='string'&&id.length>0&&id.length<=100&&/^[a-zA-Z0-9_-]+$/.test(id);}
 function records(storage){
  try{const data=JSON.parse(storage?.getItem(KEY)||'[]');if(!Array.isArray(data))return [];return data.filter(x=>x&&validId(x.runId)).slice(0,MAX_PROFILES).map(x=>({runId:x.runId,...normalize(x)}));}catch(_){return [];}
 }
 function read(storage,runId){return normalize(records(storage).find(x=>x.runId===runId));}
 function write(storage,runId,profile){
  if(!validId(runId)||!storage)return false;
  try{const next=[{runId,...normalize(profile)},...records(storage).filter(x=>x.runId!==runId)].slice(0,MAX_PROFILES);const raw=JSON.stringify(next);storage.setItem(KEY,raw);return storage.getItem(KEY)===raw;}catch(_){return false;}
 }
 const captured=new WeakMap();
 const keys=['blue','dark','lav','tuftLight','tuftShade','fringe'];
 function applyPalette(group,profile){
  if(!group||typeof group.traverse!=='function')return 0;
  let tagged=captured.get(group);
  if(!tagged){tagged=[];const seen=new Set();group.traverse(o=>{
    for(const material of Array.isArray(o.material)?o.material:[o.material]){
      if(!material?.color||seen.has(material))continue;seen.add(material);
      const key=keys.find(k=>material.color.getHex()===PALETTES[0][k]);
      if(key)tagged.push([material,key]);
    }
  });captured.set(group,tagged);}
  const p=palette(profile?.palette);tagged.forEach(([mat,key])=>mat.color.setHex(p[key]));return tagged.length;
 }
 function mount(host,options={}){
  const doc=host.ownerDocument,initial=normalize(options.profile),panel=doc.createElement('section');panel.className='yavatar';panel.setAttribute('aria-label','Create your Yeti');
  function el(tag,cls,text,parent){const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;(parent||panel).append(e);return e;}
  function btn(text,cls,parent){const e=el('button',cls,text,parent);e.type='button';return e;}
  let current=initial,armed=false,dead=false;
  const header=el('header','yavatar-head');el('span','yavatar-kicker','ALPINE VALLEY · GUEST SETUP',header);el('h2','', 'Create your Yeti',header);
  const intro=el('p','yavatar-copy','Choose an original look and an optional name. Every starter has the same gameplay.');
  const preview=el('div','yavatar-preview');
  const canvas=el('canvas','yavatar-canvas',null,preview);canvas.width=240;canvas.height=240;canvas.setAttribute('aria-label','Preview of your selected Yeti appearance');
  const portrait=el('img','yavatar-portrait',null,preview);portrait.src='assets/design/concept-c-approved-entry.webp';portrait.alt='Approved Classic Alpine Concept C Yeti';portrait.width=160;portrait.height=160;
  const swatches=el('div','yavatar-swatches',null,preview);swatches.setAttribute('aria-label','Selected appearance colors');
  const previewNote=el('p','yavatar-previewnote',null,preview);
  const list=el('div','yavatar-options');list.setAttribute('role','group');list.setAttribute('aria-label','Choose original appearance');
  const buttons=PALETTES.map(p=>{const b=btn(p.name,'yavatar-option',list);b.dataset.palette=p.id;const dot=el('i','yavatar-dot',null,b);dot.style.backgroundColor='#'+p.blue.toString(16).padStart(6,'0');dot.setAttribute('aria-hidden','true');b.addEventListener('click',()=>{current.palette=p.id;armed=false;render(true);});return b;});
  const description=el('p','yavatar-copy');
  const label=el('label','yavatar-name','Yeti name (optional)');const input=el('input','',null,label);input.type='text';input.maxLength=40;input.autocomplete='off';input.placeholder='Lofi';input.value=current.name;
  input.addEventListener('input',()=>{armed=false;confirm.hidden=true;start.textContent='Start season';});
  el('p','yavatar-note','Free cosmetic choices only. Stored locally for this season; no wallet or collectible ownership. Name and appearance stay on this browser.');
  const confirm=el('p','yavatar-warning');confirm.hidden=true;confirm.setAttribute('role','status');
  const actions=el('div','yavatar-actions');const cancel=btn('Back','yavatar-secondary',actions),start=btn('Start season','yavatar-primary',actions);
  function render(withPreview){
    const p=palette(current.palette);
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.palette===p.id)));
    description.textContent=p.description;
    confirm.hidden=true;start.textContent='Start season';
    if(withPreview){
      let rendered=false;try{rendered=!!options.renderPreview?.(canvas,p);}catch(_){}
      canvas.hidden=!rendered;
      portrait.hidden=rendered||p.id!=='classic';
      swatches.hidden=rendered||p.id==='classic';
      swatches.replaceChildren();
      for(const k of ['blue','lav','dark']){const e=el('i','yavatar-chip',null,swatches);e.style.backgroundColor='#'+p[k].toString(16).padStart(6,'0');}
      const orange=el('i','yavatar-chip',null,swatches);orange.style.backgroundColor='#e95c21';
      previewNote.textContent=rendered?'Actual in-game model preview':p.id==='classic'?'Approved canonical reference · 3D preview unavailable':'Selected palette · 3D preview unavailable';
    }
  }
  function destroy(){if(dead)return;dead=true;panel.remove();}
  cancel.onclick=()=>{destroy();options.onCancel?.();};
  start.onclick=()=>{
    const n=name(input.value);input.value=n;
    if(options.hasSavedRun&&!armed){armed=true;confirm.hidden=false;confirm.textContent='Starting a new season replaces your existing season save. Confirm only if you want to start over.';start.textContent='Confirm new season';return;}
    const result=normalize({palette:current.palette,name:n});destroy();options.onStart?.(result);
  };
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();cancel.click();return;}
    if(e.key!=='Tab')return;
    const controls=Array.from(panel.querySelectorAll('button,input')).filter(x=>!x.disabled&&x.getClientRects().length);
    if(controls.length&&((e.shiftKey&&doc.activeElement===controls[0])||(!e.shiftKey&&doc.activeElement===controls[controls.length-1]))){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus({preventScroll:true});}
  });
  host.append(panel);render(true);buttons.find(b=>b.dataset.palette===current.palette)?.focus({preventScroll:true});
  return {panel,destroy};
 }
 return {KEY,PALETTES,defaultProfile,palette,name,normalize,read,write,applyPalette,mount};
});
