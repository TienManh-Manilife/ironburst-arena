import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,normalizeInput} from '../server/game.js';
import {createServer} from '../server/index.js';

test('normalizes diagonal input and untrusted fields',()=>{
 const i=normalizeInput({x:99,y:99,fire:'true',angle:NaN});
 assert.ok(Math.abs(Math.hypot(i.x,i.y)-1)<1e-9);
 assert.equal(i.fire,false);assert.equal(i.angle,0);
 assert.equal(normalizeInput(null).x,0);
});
test('solo starts with three bots and refuses another human',()=>{
 const g=new Game(),s=g.join({mode:'solo',name:'NTM'}),r=g.session(s.token).room;
 assert.equal([...r.tanks.values()].filter(t=>t.bot).length,3);
 assert.throws(()=>g.join({code:s.code}),/full/);
});
test('co-op room shares blue team and has five opponents',()=>{
 const g=new Game(),a=g.join({mode:'pve'}),b=g.join({code:a.code});
 const r=g.session(a.token).room;
 assert.equal(g.session(b.token).t.team,'blue');assert.equal(r.tanks.size,7);
});
test('PvP teams balance and last player closes room',()=>{
 const g=new Game(),a=g.join({mode:'pvp'}),b=g.join({code:a.code});
 assert.equal(g.session(a.token).t.team,'blue');assert.equal(g.session(b.token).t.team,'red');
 g.leave(a.token);g.leave(b.token);assert.equal(g.rooms.size,0);
});
test('server simulates movement, collision, shots, damage and respawn',()=>{
 const g=new Game(),a=g.join({mode:'pvp'}),b=g.join({code:a.code});
 const {room:r,t}=g.session(a.token),target=g.session(b.token).t;
 Object.assign(t,{x:260,y:220,angle:0});Object.assign(target,{x:450,y:220});
 g.input(a.token,{x:1,angle:0});g.step();assert.ok(t.x>260);
 t.x=260;t.y=220;target.x=450;target.y=220;
 g.input(a.token,{fire:true,angle:0});
 for(let i=0;i<100;i++){g.input(a.token,{fire:true,angle:0});g.step();}
 assert.ok(target.deaths>=1);assert.ok(r.score.blue>=1);
 g.input(a.token,{});for(let i=0;i<100;i++)g.step();assert.equal(target.hp,target.maxHp);
 t.x=25;t.y=380;g.input(a.token,{x:-1});g.step();assert.ok(t.x>=25);
});
test('actual HTTP server serves client, room, stream, input and leave',async()=>{
 const {server,shutdown}=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const post=async(path,data,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 const abort=new AbortController();
 try{
   assert.equal((await (await fetch(base+'/health')).json()).ok,true);
   assert.match(await (await fetch(base)).text(),/IRONBURST/);
   assert.equal((await post('/api/input',{})).status,401);
   const a=await (await post('/api/join',{mode:'pvp',name:'Pilot 1'})).json();
   const b=await (await post('/api/join',{code:a.code,name:'Pilot 2'})).json();
   const response=await fetch(base+'/api/events?token='+a.token,{signal:abort.signal});
   assert.match(response.headers.get('content-type'),/text\/event-stream/);
   const reader=response.body.getReader();let received='';
   while(!received.includes('"Pilot 2"')){const {value,done}=await reader.read();if(done)break;received+=new TextDecoder().decode(value)}
   assert.match(received,/"Pilot 2"/);
   assert.equal((await post('/api/input',{x:1,fire:true},a.token)).status,200);
   await reader.cancel();assert.equal((await post('/api/leave',{},b.token)).status,200);
   assert.equal((await post('/api/leave',{},a.token)).status,200);
 }finally{abort.abort();shutdown();server.closeAllConnections()}
});

test('PvP waits for both teams and host can replay a finished round',()=>{
 const g=new Game(),a=g.join({mode:'pvp'}),r=g.session(a.token).room;
 assert.equal(r.phase,'waiting');g.step();assert.equal(r.remaining,300);
 const b=g.join({code:a.code});assert.equal(r.phase,'playing');assert.equal(r.round,1);
 r.score.blue=15;g.step();assert.equal(r.phase,'finished');assert.equal(r.winner,'blue');
 assert.throws(()=>g.rematch(b.token),/host/);g.rematch(a.token);
 assert.equal(r.phase,'playing');assert.equal(r.round,2);assert.deepEqual(r.score,{blue:0,red:0});
 g.leave(b.token);assert.equal(r.phase,'waiting');
 g.join({code:a.code});assert.equal(r.phase,'playing');assert.equal(r.round,3);
});
test('PvE completes on timeout, ties correctly and transfers host',()=>{
 const g=new Game(),a=g.join({mode:'pve'}),b=g.join({code:a.code});const r=g.session(a.token).room;
 g.leave(a.token);assert.equal(r.ownerId,b.id);
 r.remaining=.01;r.score={blue:4,red:3};g.step();
 assert.equal(r.phase,'finished');assert.equal(r.winner,'draw');
 g.rematch(b.token);assert.equal(r.remaining,240);assert.equal(r.winner,null);
});
test('ten PvE humans can join without overlapping spawns',()=>{
 const g=new Game(),a=g.join({mode:'pve'}),r=g.session(a.token).room;
 for(let i=1;i<10;i++)g.join({code:a.code});
 const tanks=[...r.tanks.values()];
 assert.equal(tanks.length,15);
 for(let i=0;i<tanks.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(tanks[i].x-tanks[j].x,tanks[i].y-tanks[j].y)>=tanks[i].radius+tanks[j].radius);
 assert.throws(()=>g.join({code:a.code}),/full/);
});
test('expired last client frees room and session',()=>{
 const g=new Game(),a=g.join({mode:'solo'}),{t}=g.session(a.token);
 g.step(1/30,t.lastSeen+46000);
 assert.equal(g.rooms.size,0);assert.equal(g.sessions.size,0);
});
