/* Local guest-preserving chain status gate; absolutely no live transport,
 * no OAuth, no keys, no transaction submission and no remote proof claim.
 * Filling config is necessary but cannot establish live integration. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.YetiChainReadiness=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const NETWORK='testnet';
// Existing Move draft only. No new badge or skill-attestation rule.
const MAPPED=Object.freeze({firstSave:1,scamDodger:2,social:3,survivor:4,gigWorker:5});
const LEGACY_ONLY=Object.freeze([{id:6,label:'Genesis',reason:'No matching local earned badge'}]);
function string(v){return typeof v==='string'&&v.trim().length>0;}
function objectId(v){return typeof v==='string'&&/^0x[0-9a-fA-F]{64}$/.test(v)&&!/^(?:0x)0{64}$/.test(v);}
function googleClient(v){return typeof v==='string'&&/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(v);}
function diagnostics(config){
 const c=config||{},missing=[];
 if(c.network!==NETWORK)missing.push('Sui testnet network');
 if(!googleClient(c.googleClientId))missing.push('Google OAuth web client ID');
 if(!string(c.enokiApiKey))missing.push('Enoki testnet public API key');
 if(!objectId(c.badgePackageId))missing.push('Published testnet badge package ID');
 if(!objectId(c.badgeRegistryId))missing.push('Shared testnet Registry object ID');
 if(objectId(c.badgePackageId)&&objectId(c.badgeRegistryId)&&c.badgePackageId.toLowerCase()===c.badgeRegistryId.toLowerCase())missing.push('Distinct Registry object ID');
 // A static config must never contain backend/private signer credentials.
 for(const field of ['privateKey','enokiPrivateKey','googleClientSecret','clientSecret','jwt','salt','mnemonic','seedPhrase'])if(c[field]!==undefined)missing.push('Remove private credentials from browser configuration');
 return Object.freeze({network:NETWORK,configured:missing.length===0,missing:Object.freeze([...new Set(missing)]),guestAvailable:true,loginLive:false,mintLive:false,walrusLive:false,requiresTransport:true,message:'On-chain login and minting are not active in this build. Guest play is available; earned badges are local previews.'});
}
function preview(id,earned){return Object.freeze({localId:id,earned:earned===true,proposedMoveId:MAPPED[id]??null,claimEnabled:false,reason:!earned?'Local badge not earned':MAPPED[id]?'Draft souvenir mapping only; publication and transport unverified':'No matching type in existing Move draft'});}
return Object.freeze({NETWORK,MAPPED,LEGACY_ONLY,diagnostics,preview});
});
