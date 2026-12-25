import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Game,TICK_RATE } from './game.js';
const PUBLIC=new URL('../public/',import.meta.url);
const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/balance.js':['balance.js','text/javascript; charset=utf-8'],'/config.js':['config.js','text/javascript; charset=utf-8'],'/camera.js':['camera.js','text/javascript; charset=utf-8'],'/render.js':['render.js','text/javascript; charset=utf-8'],'/audio.js':['audio.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
const allowedOrigins=new Set(['https://tienmanh-manilife.github.io',...(process.env.CORS_ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean)]);
function applyCors(req,res){
  const origin=req.headers.origin;
  if(!origin)return true;
  if(!allowedOrigins.has(origin))return false;
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age','600');
  return true;
}
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
async function body(req){
  let text='';for await(const chunk of req){text+=chunk;if(text.length>4096)throw Error('Request too large')}
  const data=JSON.parse(text||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid JSON');return data;
}
export function snapshotPayload(game,room,viewerId,cache){
  const viewer=room.tanks.get(viewerId),team=viewer?.team??'';
  let teams=cache.get(room);
  if(!teams){teams=new Map();cache.set(room,teams)}
  let payload=teams.get(team);
  if(payload===undefined){payload=JSON.stringify(game.snapshot(room,viewerId));teams.set(team,payload)}
  return payload;
}
export function createServer(){
  const game=new Game(),streams=new Map();
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(!applyCors(req,res))return json(res,403,{error:'Origin not allowed'});
      if(req.method==='OPTIONS'){
        if(!req.headers.origin)return json(res,400,{error:'Origin required'});
        return res.writeHead(204).end();
      }
      res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
      if(req.method==='GET'&&url.pathname==='/health')return json(res,200,{ok:true,rooms:game.rooms.size,version:'0.7.0'});
      if(req.method==='GET'&&url.pathname==='/api/rooms')return json(res,200,{rooms:game.roomsList()});
      if(req.method==='GET'&&Object.hasOwn(assets,url.pathname)){const [file,mime]=assets[url.pathname];res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache'});return res.end(await readFile(new URL(file,PUBLIC)))}
      if(req.method==='POST'&&url.pathname==='/api/join'){
        const data=await body(req);
        if(!data.code&&game.rooms.size>=100)return json(res,503,{error:'Server busy'});
        return json(res,200,game.join(data))
      }
      const token=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):req.method==='GET'?url.searchParams.get('token'):null;
      const session=game.session(token);
      if(req.method==='GET'&&url.pathname==='/api/events'){
        if(!session)return json(res,401,{error:'Invalid session'});
        if(streams.has(token))streams.get(token).end();
        session.t.lastSeen=Date.now();
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
        res.write('retry: 1000\n\n');streams.set(token,res);
        res.on('close',()=>{if(streams.get(token)===res)streams.delete(token)});
        return;
      }
      if(req.method==='POST'&&url.pathname==='/api/input'){if(!session)return json(res,401,{error:'Invalid session'});game.input(token,await body(req));return json(res,200,{ok:true})}
      if(req.method==='POST'&&url.pathname==='/api/shop/buy'){if(!session)return json(res,401,{error:'Invalid session'});return json(res,200,game.buyItem(token,(await body(req)).itemId))}
      if(req.method==='POST'&&url.pathname==='/api/rematch'){
        if(!session)return json(res,401,{error:'Invalid session'});
        game.rematch(token);return json(res,200,{ok:true});
      }
      if(req.method==='POST'&&url.pathname==='/api/leave'){game.leave(token);streams.get(token)?.end();streams.delete(token);return json(res,200,{ok:true})}
      json(res,404,{error:'Not found'});
    }catch(e){if(!res.headersSent)json(res,400,{error:e.message||'Bad request'});else res.end()}
  });
  const tick=setInterval(()=>{
    game.step();
    const snapshotCache=new Map();
    for(const [token,res]of streams){
      const s=game.session(token);
      if(!s){res.end();streams.delete(token);continue}
      if(res.destroyed||res.writableLength>256000){res.destroy();streams.delete(token);continue}
      if(s.room.tick%2!==0)continue;
      res.write('data: '+snapshotPayload(game,s.room,s.t.id,snapshotCache)+'\n\n');
    }
  },1000/TICK_RATE).unref();
  server.on('close',()=>clearInterval(tick));
  return {server,game,shutdown:()=>{clearInterval(tick);for(const s of streams.values())s.end();server.close()}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {server,shutdown}=createServer();const port=Number(process.env.PORT||8080);
  server.listen(port,'0.0.0.0',()=>console.log('Ironburst Arena: http://localhost:'+port));
  process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
}
