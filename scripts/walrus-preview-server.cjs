// Local staging server only. Never bind publicly: no production auth or quotas.
const http=require('node:http'),path=require('node:path'),fs=require('node:fs'),W=require('../js/yeti-walrus-backup');
const dir=path.resolve(__dirname,'../dist'),pending=[],MAX=16;
let timer=null,flushing=false,closed=false;
function json(res,status,value){if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}}
async function flush(){timer=null;if(flushing||!pending.length||closed)return;flushing=true;const batch=pending.splice(0,MAX);
 try{const result=await W.storeBatch(batch.map(x=>x.item),{epochs:53});for(const job of batch){const patch=result.patches.find(p=>p.identifier===job.item.identifier);json(job.res,200,{patch:patch.patch,quiltId:result.quiltId,expiry:result.expiry});}}
 catch(e){batch.forEach(job=>json(job.res,503,{error:'Testnet publisher could not confirm this backup. Your local save is safe.'}));}
 finally{flushing=false;if(pending.length&&!closed)timer=setTimeout(flush,1000);}
}
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='POST'&&url.pathname==='/api/walrus/backup'){
  if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return json(res,403,{error:'Cross-origin upload refused.'});
  if(!req.headers['content-type']?.startsWith('application/json'))return json(res,415,{error:'JSON required.'});
  if(pending.length>=MAX)return json(res,429,{error:'Backup queue busy.'});
  let body='';try{for await(const chunk of req){body+=chunk;if(body.length>710000){json(res,413,{error:'Backup too large.'});return;}}
   const data=JSON.parse(body);if(!/^save-[A-Za-z0-9_-]{22}$/.test(data.identifier)||typeof data.cipher!=='string'||!/^[A-Za-z0-9_-]+$/.test(data.cipher))throw Error();
   const bytes=Uint8Array.from(Buffer.from(data.cipher,'base64url'));if(bytes.length<29||bytes.length>512*1024+28||pending.some(j=>j.item.identifier===data.identifier))throw Error();
   pending.push({item:{identifier:data.identifier,bytes},res});if(!timer&&!flushing)timer=setTimeout(flush,4000);return;
  }catch(e){return json(res,400,{error:'Invalid encrypted backup.'});}
 }
 if(req.method==='GET'&&url.pathname.startsWith('/api/walrus/patch/')){
  const id=url.pathname.split('/').at(-1);if(!/^[A-Za-z0-9_-]{48,150}$/.test(id))return json(res,400,{error:'Invalid patch.'});
  try{const bytes=await W.retrieve(id);res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch(e){json(res,404,{error:'Backup unavailable.'});}return;
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'Unsupported method.'});
 try{let file=path.resolve(dir,'.'+decodeURIComponent(url.pathname));if(file===dir)file=path.join(dir,'index.html');if(!file.startsWith(dir+path.sep))throw Error();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch(_){json(res,404,{error:'Not found.'});}
});
server.listen(Number(process.env.PORT||8765),'127.0.0.1',()=>console.log('Local Testnet preview: http://127.0.0.1:'+server.address().port+'/?walrusPreview=1&walrusBridge=1'));
process.on('SIGINT',()=>{closed=true;clearTimeout(timer);server.close();});
