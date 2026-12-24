/* Yeti Hustle product foundations. Immutable, optional namespace for future
   customization. No wallet, prices, rewards, storage writes or automatic grants.
   Production S.outfits / S.equipped and all economy fields remain independent. */
(function(root){'use strict';
const VERSION=1, KEY='productCustomization', LIMIT=16;
const freeze=o=>Object.freeze(o);
const DECOR=freeze({
  'cedar-side-table':freeze({name:'Cedar side table',category:'furniture',w:.66,d:.58,h:.48,model:'table'}),
  'alpine-plant':freeze({name:'Alpine potted plant',category:'plants',w:.52,d:.52,h:.78,model:'plant'}),
  'bookcase-low':freeze({name:'Low bookcase',category:'furniture',w:.87,d:.38,h:.83,model:'bookshelf'}),
  'amber-floor-lamp':freeze({name:'Amber floor lamp',category:'lighting',w:.42,d:.42,h:1.12,model:'lamp'}),
  'festive-evergreen':freeze({name:'Festive evergreen',category:'seasonal',w:.80,d:.80,h:1.36,model:'tree'})
});
const SEASONS=freeze(['none','winter-holiday']);
const WARDROBE=freeze({
  'courier-satchel':freeze({name:'Courier satchel',slot:'accessory',concept:'Courier'}),
  'creator-headphones':freeze({name:'Creator headphones',slot:'head',concept:'Creator'}),
  'trainer-headband':freeze({name:'Trainer headband',slot:'head',concept:'Trainer'}),
  'trainer-wristbands':freeze({name:'Trainer wristbands',slot:'accessory',concept:'Trainer'}),
  'fisher-bucket-hat':freeze({name:'Fisher bucket hat',slot:'head',concept:'Fisher'}),
  'supporter-jersey':freeze({name:'Supporter jersey',slot:'body',concept:'Supporter'}),
  'night-shift-beanie':freeze({name:'Night Shift beanie',slot:'head',concept:'Night Shift'}),
  'survivor-goggles':freeze({name:'Survivor goggles',slot:'head',concept:'Survivor'}),
  'survivor-coat':freeze({name:'Survivor coat',slot:'body',concept:'Survivor'}),
  'survivor-boots':freeze({name:'Survivor boots',slot:'feet',concept:'Survivor'})
});
const SLOTS=freeze(['head','body','feet','accessory']);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const idOk=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id);
const validCoordinate=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=8&&Math.abs(v*4-Math.round(v*4))<1e-9;
const turnOk=n=>Number.isInteger(n)&&n>=0&&n<4;
const fail=(reason,detail)=>({ok:false,reason,detail});
const pass=state=>({ok:true,state});
function empty(){return {version:VERSION,ownedDecor:[],placements:[],season:'none',ownedWardrobe:[],wardrobe:{}};}
function ownList(value,catalog){
  if(!Array.isArray(value)||value.length>LIMIT||value.some(id=>typeof id!=='string'||!has(catalog,id))||new Set(value).size!==value.length)return null;
  return value.slice();
}
function validate(raw){
  if(!plain(raw))return fail('invalid-state');
  if(raw.version!==VERSION)return fail('unsupported-version',raw.version);
  const ownedDecor=ownList(raw.ownedDecor,DECOR),ownedWardrobe=ownList(raw.ownedWardrobe,WARDROBE);
  if(!ownedDecor||!ownedWardrobe||!SEASONS.includes(raw.season)||!plain(raw.wardrobe)||!Array.isArray(raw.placements)||raw.placements.length>LIMIT)return fail('invalid-state');
  let ids=new Set(),items=new Set(),placements=[],wardrobe={};
  for(const p of raw.placements){
    if(!plain(p)||!idOk(p.id)||ids.has(p.id)||items.has(p.item)||!ownedDecor.includes(p.item)||!validCoordinate(p.x)||!validCoordinate(p.z)||!turnOk(p.turn))return fail('invalid-placement');
    ids.add(p.id);items.add(p.item);placements.push({id:p.id,item:p.item,x:p.x,z:p.z,turn:p.turn});
  }
  for(const slot of Object.keys(raw.wardrobe)){
    const id=raw.wardrobe[slot];
    if(!SLOTS.includes(slot)||!ownedWardrobe.includes(id)||!has(WARDROBE,id)||WARDROBE[id].slot!==slot)return fail('invalid-wardrobe');
    wardrobe[slot]=id;
  }
  return pass({version:VERSION,ownedDecor,placements,season:raw.season,ownedWardrobe,wardrobe});
}
function readNamespace(save){
  if(!plain(save))return fail('invalid-save');
  if(!has(save,KEY))return {...pass(empty()),missing:true};
  // Deliberately fail closed for malformed/future versions. Host may keep old
  // game working, but must not overwrite an unknown namespace with defaults.
  return validate(save[KEY]);
}
function withNamespace(save,next){
  const prior=readNamespace(save),checked=validate(next);
  if(!prior.ok)return prior;
  if(!checked.ok)return checked;
  return {ok:true,save:{...save,[KEY]:checked.state}};
}
function serialize(state){const checked=validate(state);return checked.ok?{ok:true,json:JSON.stringify(checked.state)}:checked;}
function deserialize(text){if(typeof text!=='string'||text.length>32768)return fail('invalid-json');try{return validate(JSON.parse(text));}catch(_){return fail('invalid-json');}}
/* Only call from a confirmed host entitlement/purchase flow. This module does
   not decide whether an item is earned or affordable and never debits/refunds. */
function acceptEntitlement(state,kind,id){
  const checked=validate(state);if(!checked.ok)return checked;
  const s=checked.state,list=kind==='decor'?s.ownedDecor:kind==='wardrobe'?s.ownedWardrobe:null,catalog=kind==='decor'?DECOR:kind==='wardrobe'?WARDROBE:null;
  if(!list||typeof id!=='string'||!has(catalog,id))return fail('unknown-item');
  if(list.includes(id))return pass(s);
  if(list.length>=LIMIT)return fail('inventory-full');
  list.push(id);return pass(s);
}
function setSeason(state,season){
  const checked=validate(state);if(!checked.ok)return checked;
  if(!SEASONS.includes(season))return fail('unknown-season');
  checked.state.season=season;return pass(checked.state);
}
function equip(state,slot,id){
  const checked=validate(state);if(!checked.ok)return checked;const s=checked.state;
  if(!SLOTS.includes(slot))return fail('unknown-slot');
  if(id==null){delete s.wardrobe[slot];return pass(s);}
  if(!s.ownedWardrobe.includes(id)||!has(WARDROBE,id)||WARDROBE[id].slot!==slot)return fail('unowned-or-incompatible');
  s.wardrobe[slot]=id;return pass(s);
}
const api=freeze({VERSION,KEY,LIMIT,DECOR,SEASONS,WARDROBE,SLOTS,empty,validate,readNamespace,withNamespace,serialize,deserialize,acceptEntitlement,setSeason,equip,idOk,validCoordinate,turnOk});
root.YetiProductContent=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
