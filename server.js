import {assets} from './assets.js';
import {configuredRanker} from './semantic.js';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,extname} from 'node:path';
import {Market,RequestError} from './market.js';
import {discover} from './catalog.js';
import {listCodex} from './inventory.js';
import {loadOffice,combine} from './portable.js';
import {demoProvider,probe} from './providers.js';

const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.webp':'image/webp'};
const mapHash=createHash('sha256').update('{"imports":{"three":"/vendor/three.module.js","three/addons/":"/addons/"}}').digest('base64');
async function payload(req) {
  if(req.headers['x-market']!=='1'||req.headers['content-type']?.split(';')[0]!=='application/json') throw new RequestError('Expected a market request.',403);
  const chunks=[];let n=0;
  for await(const chunk of req) {
    if((n+=chunk.length)>64000) throw new RequestError('Request too large.',413);
    chunks.push(chunk);
  }
  try {
    const b=JSON.parse(Buffer.concat(chunks).toString());
    if(b && typeof b==='object' && !Array.isArray(b)) return b;
  } catch {}
  throw new RequestError('Expected a JSON object.');
}
function send(res,data,code=200) {
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
export function httpMarket(market){
  return createServer(async(req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'sha256-"+mapHash+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Cache-Control','no-store');
    try{
      const host='127.0.0.1:'+req.socket.localPort;
      if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host) ||
        (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))) throw new RequestError('Local access only.',403);
      const url=req.url.split('?')[0];
      if(req.method==='GET') {
        if(url==='/api/state') return send(res,market.state());
        if(url==='/favicon.ico') {res.writeHead(204);return res.end()}
        if(Object.hasOwn(assets,url)) {
          const file=assets[url],body=readFileSync(join(root,file));
          res.writeHead(200,{'Content-Type':types[extname(file)]});
          return res.end(body);
        }
      } else if(req.method==='POST' && url.startsWith('/api/')) {
        const b=await payload(req);
        if(url==='/api/preview') return send(res,await market.preview(b));
        if(url==='/api/tasks') return send(res,market.create(b));
        if(url==='/api/agents') return send(res,market.addAgent(b));
        let m=url.match(/^\/api\/agents\/([\w-]+)\/remove$/);
        if(m) return send(res,market.removeAgent(m[1]));
        m=url.match(/^\/api\/tasks\/([\w-]+)\/(approve|answer|cancel|retry)$/);
        if(m) return send(res,market.action(m[1],m[2],b));
      }
      throw new RequestError('Not found.',404);
    } catch(e) {
      if(e instanceof RequestError) return send(res,{error:e.message},e.code);
      console.error('Request failed:',e.code||e.name);
      send(res,{error:'Local server error. Check storage and the server log.'},500);
    }
  });
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const demo=process.argv.includes('--demo'),port=demo?4318:4317;
  const dir=join(root,'data');
  mkdirSync(dir,{recursive:true});
  async function providers(){
    const [codex,claude]=await Promise.all(['codex','claude'].map(demo?demoProvider:probe));
    return {codex,claude};
  }
  const saved=loadOffice(root);
  let listed;
  async function inventory(){
    const next=await listCodex();
    if(next)listed=next;
    else if(!listed)console.warn('Codex inventory unavailable. Using local folders.');
    return combine(discover(undefined,listed),saved,listed);
  }
  const [catalog,connections]=await Promise.all([inventory(),providers()]);
  const options={filename:join(dir,demo?'demo.sqlite':'market.sqlite'),demo,catalog,providers:connections};
  // Acquire the listening socket before opening the task database. A second launch cannot interrupt live work.
  let market;
  const ranker=configuredRanker();
  const server=httpMarket({state:()=>market.state(),preview:b=>market.recommend(b,ranker),create:b=>market.create(b),
    addAgent:b=>market.addAgent(b),removeAgent:id=>market.removeAgent(id),action:(...args)=>market.action(...args)});
  server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port already in use. Check the running market.':err.message);process.exitCode=1});
  server.listen(port,'127.0.0.1',()=>{
    market=new Market(options);
    ranker?.prepare(market.eligible());
    console.log((demo?'Offline demo':'Agent Market')+' at http://127.0.0.1:'+port);
    if(process.argv.includes('--open') && process.platform==='win32') {
      const opener=spawn('rtk',['proxy','explorer.exe','http://127.0.0.1:'+port],{windowsHide:true,stdio:'ignore'});
      opener.on('error',()=>console.warn('Open the local URL in your browser.'));
    }
    let last=Date.now(),lastCatalog=last,refreshing=false;
    server.on('request',(req)=>{
      if(req.url!=='/api/state'||refreshing||Date.now()-last<30000) return;
      last=Date.now();refreshing=true;
      const refresh=last-lastCatalog>=300000;
      Promise.all([providers(),refresh?inventory():null]).then(([p,c])=>{
        market.providers=p;
        if(c){market.catalog=c;lastCatalog=last}
      }).catch(()=>console.warn('Discovery failed.')).finally(()=>refreshing=false);
    });
    for(const sig of ['SIGINT','SIGTERM']) process.once(sig,()=>{server.close();market.close();process.exit()});
  });
}
