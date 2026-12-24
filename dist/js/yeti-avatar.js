/* Original cosmetic guest avatar profiles and metadata-only Mystic
   recreation references. No ownership/wallet, economics, or NFT artwork. */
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
 // Approximate fur palettes; not free originals or exact NFT art.
 const MYSTIC_PALETTES=Object.freeze([
  {id:'rose',name:'Rose Frost',description:'Fuchsia-inspired fur with deep blue-violet features.',blue:0xd57fa7,dark:0x73527f,lav:0xa878a6,tuftLight:0xf2b0ce,tuftShade:0xad5d89,fringe:0xe79bb9},
  {id:'ember',name:'Ember Snow',description:'Warm orange-inspired fur with cool blue features.',blue:0xe19a5f,dark:0x586f90,lav:0x8496b6,tuftLight:0xf6c18a,tuftShade:0xbc7040,fringe:0xefad76},
  {id:'gray',name:'Slate Frost',description:'Soft gray-inspired fur with blue-gray features.',blue:0x99a4b1,dark:0x53657a,lav:0x8294ae,tuftLight:0xc3cdd8,tuftShade:0x778594,fringe:0xb6c1cf}
 ].map(Object.freeze));
 const allPalettes=[...PALETTES,...MYSTIC_PALETTES];
 const defaultProfile=()=>({palette:'classic',name:''});
 const palette=id=>allPalettes.find(p=>p.id===id)||PALETTES[0];
 function mysticReference(value){
  const id=value?.id,label=value?.name,match=typeof label==='string'&&/^Mystic Yeti #(\d{1,4})$/.exec(label);
  if(typeof id!=='string'||!/^0x[0-9a-f]{64}$/.test(id)||!match||Number(match[1])<1||Number(match[1])>5555||label!=='Mystic Yeti #'+Number(match[1]))return null;
  const out={id,name:label,mapped:value.mapped===true},style={};
  if(['blue','pink','purple'].includes(value.style?.face))style.face=value.style.face;
  if(value.style?.jersey==='sport')style.jersey='sport';
  if(Object.keys(style).length)out.style=style;
  if(typeof value.snapshotAt==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.snapshotAt)&&Number.isFinite(Date.parse(value.snapshotAt)))out.snapshotAt=value.snapshotAt;
  if(value.frozen===true)out.frozen=true;
  return out;
 }
 function snapshotDate(value){return new Date(value).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).replace(',','');}
 function name(value){
  const cleaned=String(value||'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/[^\p{L}\p{M}\p{N}\s'’\-]/gu,'').trim().replace(/\s+/g,' ');
  return Array.from(cleaned).slice(0,20).join('');
 }
 function normalize(value){
  const source=mysticReference(value?.mystic),known=allPalettes.some(p=>p.id===value?.palette);
  let selected=palette(value?.palette).id;
  if(!source&&MYSTIC_PALETTES.some(p=>p.id===selected))selected='classic';
  if(source&&(!source.mapped||!known)){selected='classic';source.mapped=false;}
  const out={palette:selected,name:name(value?.name)};
  if(source)out.mystic=source;
  return out;
 }
 function displayLabel(value){
  const p=normalize(value),look=palette(p.palette).name;
  return p.mystic?p.mystic.name+' · '+look+' playable recreation'+(p.mystic.snapshotAt?' · verified snapshot '+snapshotDate(p.mystic.snapshotAt):'')+' (not ownership)':look;
 }
 function effectivePalette(value){
  const p=normalize(value),base=palette(p.palette),face=p.mystic?.style?.face;
  return face?{...base,lav:face==='pink'?0xc68ea8:face==='purple'?0x9a82c8:0x7899c4}:base;
 }
 // Re-use the existing resident-style sport jersey silhouette on the original
 // torso bone, WITHOUT brand artwork, paid wardrobe entitlement or collider.
 // It is a separate cosmetic group; a paid chain takes precedence visually.
 function attachMysticStyle(THREE,parts,profile){
  if(!THREE||!parts?.torso)return null;
  const old=parts.mysticJersey;
  if(old){old.parent?.remove(old);old.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});delete parts.mysticJersey;}
  if(normalize(profile).mystic?.style?.jersey!=='sport')return null;
  const group=new THREE.Group();group.name='Original sport jersey recreation';group.userData.mysticCosmetic=true;parts.torso.add(group);
  const mesh=(g,c,x,y,z)=>{const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c,roughness:.82,flatShading:true}));m.position.set(x,y,z);m.castShadow=true;group.add(m);return m;};
  // Lowered resident-style vest-shaped shirt: preserve orange scarf ring
  // and drape rather than covering the neckline. Plain, unbranded details.
  mesh(new THREE.IcosahedronGeometry(1,1),0x547b9d,0,.47,.13).scale.set(.82,.72,.65);
  mesh(new THREE.BoxGeometry(.58,.11,.07),0xe9eee7,0,.17,.77);
  mesh(new THREE.BoxGeometry(.24,.25,.06),0xe9eee7,.33,.54,.73);
  parts.mysticJersey=group;updateMysticVisibility(parts);return group;
 }
 function updateMysticVisibility(parts){if(parts?.mysticJersey)parts.mysticJersey.visible=!parts.outfits?.chain?.visible;}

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
  const p=effectivePalette(profile);tagged.forEach(([mat,key])=>mat.color.setHex(p[key]));return tagged.length;
 }
 function mount(host,options={}){
  const doc=host.ownerDocument,initial=normalize(options.profile),panel=doc.createElement('section');panel.className='yavatar';panel.setAttribute('aria-label','Create your Yeti');
  function el(tag,cls,text,parent){const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;(parent||panel).append(e);return e;}
  function btn(text,cls,parent){const e=el('button',cls,text,parent);e.type='button';return e;}
  let current=initial,armed=false,dead=false;
  const header=el('header','yavatar-head');el('span','yavatar-kicker','ALPINE VALLEY · GUEST SETUP',header);el('h2','', 'Create your Yeti',header);
  const intro=el('p','yavatar-copy','Choose an original look or a Mystic metadata recreation, and an optional name. Every starter has the same gameplay.');
  const preview=el('div','yavatar-preview');
  const canvas=el('canvas','yavatar-canvas',null,preview);canvas.width=240;canvas.height=240;canvas.setAttribute('aria-label','Preview of your selected Yeti appearance');
  const portrait=el('img','yavatar-portrait',null,preview);portrait.src='assets/design/concept-c-approved-entry.webp';portrait.alt='Approved Classic Alpine Concept C Yeti';portrait.width=160;portrait.height=160;
  const swatches=el('div','yavatar-swatches',null,preview);swatches.setAttribute('aria-label','Selected appearance colors');
  const previewNote=el('p','yavatar-previewnote',null,preview);
  const description=el('p','yavatar-copy');
  const sourceLabel=el('p','yavatar-source');sourceLabel.hidden=true;sourceLabel.setAttribute('role','status');sourceLabel.tabIndex=-1;
  const sourceId=el('small','yavatar-source-id');sourceId.hidden=true;
  const hasCatalog=!!globalThis.YetiMysticCatalog?.mount;
  const tabs=el('div','yavatar-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Appearance source');tabs.hidden=!hasCatalog;
  const origTab=btn('Original looks','yavatar-tab',tabs),mysticTab=btn('Mystic collection','yavatar-tab',tabs);
  origTab.id='yavatar-original-tab';mysticTab.id='yavatar-mystic-tab';
  origTab.setAttribute('role','tab');mysticTab.setAttribute('role','tab');
  origTab.setAttribute('aria-controls','yavatar-original-panel');mysticTab.setAttribute('aria-controls','yavatar-mystic-panel');
  const originals=el('section','yavatar-original-panel');originals.id='yavatar-original-panel';originals.setAttribute('role','tabpanel');originals.setAttribute('aria-labelledby',origTab.id);
  const catalogHost=el('section','yavatar-mystic-panel');catalogHost.id='yavatar-mystic-panel';catalogHost.setAttribute('role','tabpanel');catalogHost.setAttribute('aria-labelledby',mysticTab.id);catalogHost.hidden=true;
  const list=el('div','yavatar-options',null,originals);list.setAttribute('role','group');list.setAttribute('aria-label','Choose original appearance');
  const buttons=PALETTES.map(p=>{const b=btn(p.name,'yavatar-option',list);b.dataset.palette=p.id;const dot=el('i','yavatar-dot',null,b);dot.style.backgroundColor='#'+p.blue.toString(16).padStart(6,'0');dot.setAttribute('aria-hidden','true');b.addEventListener('click',()=>{if(current.palette!==p.id||current.mystic)options.onSelection?.();current.palette=p.id;delete current.mystic;armed=false;render(true);});return b;});
  let catalog=null;
  function showTab(which){
    const mystic=which==='mystic'&&hasCatalog;originals.hidden=mystic;catalogHost.hidden=!mystic;
    origTab.setAttribute('aria-selected',String(!mystic));mysticTab.setAttribute('aria-selected',String(mystic));
    origTab.tabIndex=mystic?-1:0;mysticTab.tabIndex=mystic?0:-1;
    if(mystic&&!catalog){
      catalog=globalThis.YetiMysticCatalog.mount(catalogHost,{onSelect:({palette:choice,source})=>{
        const ref=mysticReference(source);if(!ref||dead)return;
        const next=normalize({palette:choice,name:current.name,mystic:ref});
        options.onSelection?.();current.palette=next.palette;current.mystic=next.mystic;armed=false;render(true);if(catalog?.panel)catalog.panel.open=false;sourceLabel.focus();
      }});
      // Opening the Mystic tab is the first explicit metadata request. No
      // network while the original creator is opened or kept on Originals.
      if(typeof catalog.open==='function')catalog.open();else if(catalog.panel)catalog.panel.open=true;
    }
  }
  origTab.onclick=()=>{if(origTab.getAttribute('aria-selected')!=='true')options.onSelection?.();showTab('original');};mysticTab.onclick=()=>{if(mysticTab.getAttribute('aria-selected')!=='true')options.onSelection?.();showTab('mystic');};
  tabs.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const target=e.key==='Home'?origTab:e.key==='End'?mysticTab:doc.activeElement===origTab?mysticTab:origTab;target.click();target.focus();}});
  showTab('original');
  const label=el('label','yavatar-name','Yeti name (optional)');const input=el('input','',null,label);input.type='text';input.maxLength=40;input.autocomplete='off';input.placeholder='Lofi';input.value=current.name;
  input.addEventListener('input',()=>{armed=false;confirm.hidden=true;start.textContent='Start season';});
  el('p','yavatar-note','Free cosmetic choices only. Stored locally for this season; no wallet or collectible ownership. Name and appearance stay on this browser.');
  const confirm=el('p','yavatar-warning');confirm.hidden=true;confirm.setAttribute('role','status');
  const actions=el('div','yavatar-actions');const cancel=btn('Back','yavatar-secondary',actions),start=btn('Start season','yavatar-primary',actions);
  function render(withPreview){
    const p=palette(current.palette);
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(!current.mystic&&b.dataset.palette===p.id)));
    description.textContent=p.description;
    sourceLabel.hidden=sourceId.hidden=!current.mystic;
    sourceLabel.textContent=current.mystic?current.mystic.name+(current.mystic.frozen?' · Frozen':'')+' · '+(current.mystic.mapped?'Approximate fur palette':'Unsupported fur: Classic Alpine fallback')+(current.mystic.style?.face?' · '+current.mystic.style.face+' face-pad color':'')+(current.mystic.style?.jersey?' · original unbranded sport jersey':'')+(current.mystic.snapshotAt?' · verified metadata snapshot '+snapshotDate(current.mystic.snapshotAt)+', not live ownership':'')+' · playable recreation, not ownership. All unlisted traits remain metadata only.':'';
    sourceId.textContent=current.mystic?current.mystic.id:'';
    confirm.hidden=true;start.textContent='Start season';
    if(withPreview){
      let rendered=false;try{rendered=!!options.renderPreview?.(canvas,p,normalize(current));}catch(_){}
      canvas.hidden=!rendered;
      portrait.hidden=rendered||p.id!=='classic';
      swatches.hidden=rendered||p.id==='classic';
      swatches.replaceChildren();
      for(const k of ['blue','lav','dark']){const e=el('i','yavatar-chip',null,swatches);e.style.backgroundColor='#'+effectivePalette(current)[k].toString(16).padStart(6,'0');}
      const orange=el('i','yavatar-chip',null,swatches);orange.style.backgroundColor='#e95c21';
      previewNote.textContent=rendered?'Actual in-game model preview':p.id==='classic'?'Approved canonical reference · 3D preview unavailable':'Selected palette · 3D preview unavailable';
    }
  }
  function destroy(){if(dead)return;dead=true;catalog?.destroy();panel.remove();}
  cancel.onclick=()=>{destroy();options.onCancel?.();};
  start.onclick=()=>{
    const n=name(input.value);input.value=n;
    if(options.hasSavedRun&&!armed){armed=true;confirm.hidden=false;confirm.textContent='Starting a new season replaces your existing season save. Confirm only if you want to start over.';start.textContent='Confirm new season';return;}
    const result=normalize({palette:current.palette,name:n,mystic:current.mystic});destroy();options.onStart?.(result);
  };
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();cancel.click();return;}
    if(e.key!=='Tab')return;
    const controls=Array.from(panel.querySelectorAll('button,input,select,summary,a[href],[tabindex]')).filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length);
    if(controls.length&&((e.shiftKey&&doc.activeElement===controls[0])||(!e.shiftKey&&doc.activeElement===controls[controls.length-1]))){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus({preventScroll:true});}
  });
  host.append(panel);render(true);buttons.find(b=>b.dataset.palette===current.palette)?.focus({preventScroll:true});
  return {panel,destroy};
 }
 return {KEY,PALETTES,MYSTIC_PALETTES,defaultProfile,palette,name,mysticReference,normalize,displayLabel,effectivePalette,attachMysticStyle,updateMysticVisibility,read,write,applyPalette,mount};
});
