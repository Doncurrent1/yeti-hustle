/* Compact, opt-in reference-only panel. The host calls mount() once per Market
   DOM render; no fetch on mount, no background polling, no game state or actions. */
(function(root){'use strict';
const Data=root.YetiMarketReference||(typeof module!=='undefined'&&module.exports?require('./yeti-market-reference.js'):null);
const mounted=new WeakMap(),PAGE=6;
function make(doc,tag,cls,txt){const e=doc.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function mount(parent,{service=Data.service}={}){
  if(!parent||!parent.ownerDocument||typeof parent.appendChild!=='function')return null;
  const prior=mounted.get(parent);if(prior?.element.parentNode===parent)return prior;prior?.destroy();
  const d=parent.ownerDocument,section=make(d,'section','ymref');
  section.setAttribute('aria-label','Sui ecosystem market reference');
  const board=make(d,'details','ymref-board'),summary=make(d,'summary','ymref-summary');
  summary.append(make(d,'span','ymref-title','Sui market reference'),make(d,'span','ymref-tag','Read only'));
  board.append(summary);
  const intro=make(d,'p','ymref-intro','Live reference, simulated game trade separate. Prices are DeepBook Mainnet last reported venue trades, quoted per 1 base token. No wallet or real order.');
  const toolbar=make(d,'div','ymref-toolbar'),refresh=make(d,'button','ymref-button','Refresh reference');refresh.type='button';toolbar.append(refresh);
  const status=make(d,'p','ymref-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
  const lofi=make(d,'p','ymref-lofi');
  const list=make(d,'ul','ymref-list'),more=make(d,'button','ymref-more');more.type='button';
  const source=make(d,'p','ymref-source'),link=make(d,'a','','DeepBookV3 data source');link.href=Data.DOCS;link.target='_blank';link.rel='noopener noreferrer';source.append(link);
  board.append(intro,toolbar,status,lofi,list,more,source);section.append(board);parent.appendChild(section);
  let visible=PAGE,dead=false,state=service.getState(),busy=false,openedIds=new Set();
  function details(row){
    const li=make(d,'li','ymref-item'),inner=make(d,'details','ymref-row');inner.open=openedIds.has(row.id);
    inner.addEventListener('toggle',()=>{if(inner.open)openedIds.add(row.id);else openedIds.delete(row.id);});
    const head=make(d,'summary','ymref-pair');
    const left=make(d,'span','ymref-pair-name',row.base.symbol+' / '+row.quote.symbol);
    const suffix=row.status==='inactive'?' · inactive':row.status==='no-recent-volume'?' · no volume':'';
    const right=make(d,'span','ymref-price',row.lastPrice===null?'Unavailable'+suffix:Data.formatPrice(row.lastPrice)+' '+row.quote.symbol+suffix);
    head.append(left,right);inner.append(head);
    const labels={reported:'Last reported trade',inactive:'Inactive pool; last reported value may be old',ambiguous:'Ambiguous pool name; quote not attributed','no-recent-trade':'No reported recent trade','no-recent-volume':'Reported last trade; no reported period volume',unavailable:'Quote unavailable'};
    const note=make(d,'p','ymref-row-note',(labels[row.status]||'Quote unavailable')+(row.lastPrice!==null?' · '+row.quote.symbol+' per 1 '+row.base.symbol:''));
    const defs=make(d,'dl','ymref-identities');
    for(const [label,value] of [['Pool name',row.name],['Pool object ID',row.id],['Base asset',row.base.name+' ('+row.base.decimals+' decimals)'],['Base coin type',row.base.type],['Quote asset',row.quote.name+' ('+row.quote.decimals+' decimals)'],['Quote coin type',row.quote.type]]){
      const term=make(d,'dt','',label),val=make(d,'dd','',value);defs.append(term,val);
    }
    inner.append(note,defs);li.append(inner);return li;
  }
  function render(){
    if(dead)return;
    const focused=d.activeElement;
    const focusedId=focused?.closest?.('.ymref-row')?.dataset?.pool;
    const rows=state.rows||[];
    const when=state.fetchedAt?Data.utcTime(state.fetchedAt):null;
    const isBusy=busy||state.kind==='loading'||!!state.loading;
    refresh.disabled=isBusy;refresh.textContent=isBusy?'Checking…':'Refresh reference';
    if(isBusy)status.textContent='Checking public market data… Existing values may be stale.';
    else if(state.kind==='live')status.textContent=state.totalPools+' venue pairs · retrieved '+when+'. Trade timestamps not provided by ticker.';
    else if(state.kind==='stale')status.textContent='Stale cached reference · retrieved '+when+'. Latest update unavailable or older than 5 minutes; not a current quote.';
    else if(state.kind==='partial')status.textContent='Pool metadata only · retrieved '+when+'. Last prices unavailable.';
    else if(state.kind==='unavailable')status.textContent='Market reference unavailable. Simulated gameplay works offline.';
    else status.textContent='Open this reference to check the public indexer.';
    if(state.skippedPoolRecords&&rows.length)status.textContent+=' '+state.skippedPoolRecords+' malformed or duplicate pool records skipped.';
    lofi.hidden=!rows.length;
    lofi.textContent=state.hasLofiSymbol?'A pool uses the LOFI ticker; identity is not independently verified. Not the simulated town token.':'No LOFI symbol pair among the retrieved valid DeepBook pools. Simulated $LOFI remains separate.';
    while(list.firstChild)list.firstChild.remove();
    for(const row of rows.slice(0,visible)){const li=details(row);li.firstChild.dataset.pool=row.id;list.append(li);}
    list.hidden=!rows.length;
    more.hidden=rows.length<=visible;more.textContent='Show '+Math.min(PAGE,Math.max(0,rows.length-visible))+' more ('+Math.min(visible,rows.length)+' of '+rows.length+')';
    if(focusedId){for(const row of list.querySelectorAll('.ymref-row'))if(row.dataset.pool===focusedId){row.querySelector('summary')?.focus({preventScroll:true});break;}}
    if(focused===more&&more.hidden)refresh.focus({preventScroll:true});
  }
  async function load(){
    if(dead||busy||!section.isConnected)return;busy=true;state=service.getState();render();
    try{state=await service.refresh();}catch(_){state={kind:'unavailable',rows:[],fetchedAt:null};}
    if(dead||!section.isConnected){busy=false;return;}
    busy=false;render();
  }
  board.addEventListener('toggle',()=>{if(board.open)load();});
  refresh.addEventListener('click',load);more.addEventListener('click',()=>{state=service.getState();visible+=PAGE;render();});
  const api={element:section,destroy(){if(dead)return;dead=true;section.remove();if(mounted.get(parent)===api)mounted.delete(parent);}};
  mounted.set(parent,api);render();return api;
}
const api=Object.freeze({mount});root.YetiMarketReferenceUI=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
