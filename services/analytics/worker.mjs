const TYPES=new Set(['visit','guest_open','season_start','first_gig','day2','survived','bankrupt','active_minute']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GAME='https://doncurrent1.github.io';
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const cors={'Access-Control-Allow-Origin':GAME,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'};
const resp=(body,status=200,extra={})=>new Response(body,{status,headers:{...HEADERS,...extra}});
const dayAt=t=>new Date(t).toISOString().slice(0,10);
function valid(e){return e&&Object.keys(e).length===6&&e.v===1&&UUID.test(e.id)&&UUID.test(e.browser)&&UUID.test(e.session)&&TYPES.has(e.type)&&['touch','desktop'].includes(e.device);}
function authorized(req,env){
 if(!env.DASHBOARD_SECRET||env.DASHBOARD_SECRET.length<20)return false;
 const expected='Basic '+btoa('admin:'+env.DASHBOARD_SECRET),provided=req.headers.get('Authorization')||'';
 if(expected.length!==provided.length)return false;
 let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^provided.charCodeAt(i);return diff===0;
}
async function ingest(req,env){
 if(req.headers.get('Origin')!==GAME)return resp('Forbidden',403);
 if(req.method==='OPTIONS')return resp(null,204,cors);
 if(req.method!=='POST')return resp('Method not allowed',405,cors);
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))return resp('JSON required',415,cors);
 const reader=req.body?.getReader();if(!reader)return resp('Bad request',400,cors);
 let size=0,chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return resp('Too large',413,cors)}chunks.push(value)}
 let bytes=new Uint8Array(size),offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{return resp('Bad JSON',400,cors);}
 if(!data||Object.keys(data).length!==1||!Array.isArray(data.events)||data.events.length<1||data.events.length>12||!data.events.every(valid))return resp('Invalid event',400,cors);
 const t=Date.now(),day=dayAt(t),minute=Math.floor(t/60000);
 // Never trust gameplay telemetry as financial or survival proof. Per-browser daily
 // quotas and idempotent event IDs bound accidental retries. Origin is not authentication.
 const writes=data.events.map(e=>env.DB.prepare(`INSERT OR IGNORE INTO events(id,day,browser,session,type,device,minute)
 SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM events WHERE day=? AND browser=?)<240
 AND (? NOT IN ('active_minute') OR NOT EXISTS (SELECT 1 FROM events WHERE day=? AND session=? AND type='active_minute' AND minute=?))
 AND (? NOT IN ('visit','guest_open','first_gig','day2','survived','bankrupt') OR NOT EXISTS (SELECT 1 FROM events WHERE day=? AND session=? AND type=?))`)
 .bind(e.id,day,e.browser,e.session,e.type,e.device,minute,day,e.browser,e.type,day,e.session,minute,e.type,day,e.session,e.type));
 await env.DB.batch(writes);return resp(null,204,cors);
}
async function aggregate(req,env){
 if(req.headers.get('Origin')!==GAME)return resp('Forbidden',403);
 if(req.method==='OPTIONS')return resp(null,204,cors);
 if(req.method!=='POST')return resp('Method not allowed',405,cors);
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))return resp('JSON required',415,cors);
 const reader=req.body?.getReader();if(!reader)return resp('Bad request',400,cors);
 let size=0,chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>64){await reader.cancel();return resp('Too large',413,cors)}chunks.push(value)}
 let bytes=new Uint8Array(size),offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{return resp('Bad JSON',400,cors)}
 if(!data||Object.keys(data).length!==1||!['visit','launch'].includes(data.type))return resp('Invalid counter',400,cors);
 const visit=data.type==='visit'?1:0,launch=data.type==='launch'?1:0;
 await env.DB.prepare(`INSERT INTO aggregate_counts(day,visits,launches) VALUES(?,?,?) ON CONFLICT(day) DO UPDATE SET visits=MIN(1000000,visits+excluded.visits),launches=MIN(1000000,launches+excluded.launches)`).bind(dayAt(Date.now()),visit,launch).run();
 return resp(null,204,cors);
}
async function dashboard(env){
 const cutoff=dayAt(Date.now()-29*86400000);
 const today=dayAt(Date.now());
 const totals=await env.DB.prepare('SELECT COALESCE(sum(visits),0) visits,COALESCE(sum(launches),0) launches,COALESCE(sum(CASE WHEN day=? THEN launches END),0) today FROM aggregate_counts WHERE day>=?').bind(today,cutoff).first();
 const allDays=(await env.DB.prepare('SELECT day,visits,launches FROM aggregate_counts WHERE day>=? ORDER BY day DESC').bind(cutoff).all()).results;
 const summary=await env.DB.prepare(`SELECT count(DISTINCT browser) browsers,count(DISTINCT CASE WHEN type='guest_open' THEN browser END) players,
 count(DISTINCT CASE WHEN type='visit' THEN session END) visits,
 count(DISTINCT CASE WHEN type='guest_open' AND day=? THEN browser END) today,
 count(DISTINCT CASE WHEN type='guest_open' AND device='touch' THEN browser END) touch,
 count(DISTINCT CASE WHEN type='guest_open' AND device='desktop' THEN browser END) desktop,
 count(DISTINCT CASE WHEN type='guest_open' THEN session END) sessions,
 count(DISTINCT CASE WHEN type='first_gig' THEN browser END) paid,
 count(DISTINCT CASE WHEN type='day2' THEN browser END) day2,
 count(DISTINCT CASE WHEN type='survived' THEN browser END) survived,
 count(DISTINCT CASE WHEN type='bankrupt' THEN browser END) bankrupt,
 sum(CASE WHEN type='active_minute' THEN 1 ELSE 0 END) minutes
 FROM events WHERE day>=?`).bind(today,cutoff).first();
 const returns=await env.DB.prepare(`SELECT count(*) AS n FROM (SELECT browser FROM events WHERE day>=? AND type='guest_open' GROUP BY browser HAVING count(DISTINCT day)>1)`).bind(cutoff).first();
 const daily=(await env.DB.prepare(`SELECT day,count(DISTINCT browser) browsers,count(DISTINCT CASE WHEN type='guest_open' THEN browser END) players,count(DISTINCT CASE WHEN type='first_gig' THEN browser END) paid FROM events WHERE day>=? GROUP BY day ORDER BY day DESC`).bind(cutoff).all()).results;
 const fmt=n=>String(Math.max(0,Number(n)||0));const aggregateCards=[['Anonymous page visits',totals.visits],['Anonymous game launches',totals.launches],['Game launches today',totals.today]].map(([title,value])=>`<article><small>${title}</small><b>${fmt(value)}</b></article>`).join('');const cards=[['Measured opt-in browsers',summary.browsers],['Opt-in visits',summary.visits],['Opt-in guest browsers',summary.players],['Opt-in active today',summary.today],['Play sessions',summary.sessions],['Returning browsers',returns.n],['Touch players',summary.touch],['Desktop players',summary.desktop],['Avg active min/session',summary.sessions?Math.round((summary.minutes||0)/summary.sessions):0],['First paid gig',summary.paid],['Reached Day 2',summary.day2],['Survived',summary.survived],['Bankrupt',summary.bankrupt],['Active minutes',summary.minutes]].map(([title,value])=>`<article><small>${title}</small><b>${fmt(value)}</b></article>`).join('');
 const aggregateRows=allDays.map(r=>`<tr><td>${/^\d{4}-\d{2}-\d{2}$/.test(r.day)?r.day:''}</td><td>${fmt(r.visits)}</td><td>${fmt(r.launches)}</td></tr>`).join('');
 const rows=daily.map(r=>`<tr><td>${/^\d{4}-\d{2}-\d{2}$/.test(r.day)?r.day:''}</td><td>${fmt(r.browsers)}</td><td>${fmt(r.players)}</td><td>${fmt(r.paid)}</td></tr>`).join('');
 return resp(`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Yeti Hustle · Player Analytics</title><style>*{box-sizing:border-box}body{background:#071d23;color:#e8faf8;font:15px system-ui;margin:0;padding:24px}main{max-width:920px;margin:auto}header{border-bottom:1px solid #264a50;padding-bottom:18px;margin-bottom:22px}h1{font-size:clamp(24px,5vw,38px);margin:5px 0}small,p{color:#96c4c5}em{color:#ffcf71;font-style:normal}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}article{padding:20px;border:1px solid #2f5a60;border-radius:18px;background:#12383e}b{display:block;font-size:34px;margin-top:10px;color:#ffca6b}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;margin-top:12px}th,td{text-align:left;padding:10px;border-bottom:1px solid #2f5a60}a{color:#ffca6b}footer{opacity:.8;margin-top:24px}</style><main><header><em>PRIVATE · YETI HUSTLE</em><h1>Player Analytics</h1><p>Last 30 days · measured activity · <a href="/">Refresh</a></p></header><h2>Anonymous aggregate counters</h2><section>${aggregateCards}</section><p>Approximate page visits and game starts, not unique people. No browser identifier, cookie or individual record in these counters. Privacy opt-outs, blockers and offline play reduce coverage.</p><table><thead><tr><th>UTC day</th><th>Visits</th><th>Launches</th></tr></thead><tbody>${aggregateRows||'<tr><td colspan=3>No counts yet.</td></tr>'}</tbody></table><h2>Detailed opt-in analytics</h2><section>${cards}</section><h2>Opt-in daily activity</h2><table><thead><tr><th>UTC day</th><th>Browsers</th><th>Players</th><th>First gig</th></tr></thead><tbody>${rows||'<tr><td colspan=4>No events yet.</td></tr>'}</tbody></table><footer>Counts are measured browsers, not unique people. Cross-device users and rotating identifiers may be counted separately. Client-reported events are not security proofs. No names, wallets, recovery codes or save records stored. Active rows scheduled for 30-day removal; Free D1 recovery history may retain previous versions for up to seven more days. Counters and events are client-reported and may be inaccurate.</footer></main></html>`,200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  try{
   if(path==='/events')return await ingest(req,env);
   if(path==='/counts')return await aggregate(req,env);
   if(path==='/'&&req.method==='GET'){
    if(!authorized(req,env))return resp('Private dashboard',401,{'WWW-Authenticate':'Basic realm="Yeti Analytics", charset="UTF-8"'});
    return await dashboard(env);
   }
   return resp('Not found',404);
  }catch{return resp('Temporarily unavailable',503,['/events','/counts'].includes(path)&&req.headers.get('Origin')===GAME?cors:{});}
 },
 async scheduled(event,env){const cutoff=dayAt(Date.now()-29*86400000);await env.DB.batch([env.DB.prepare('DELETE FROM events WHERE day < ?').bind(cutoff),env.DB.prepare('DELETE FROM aggregate_counts WHERE day < ?').bind(cutoff)]);}
};
