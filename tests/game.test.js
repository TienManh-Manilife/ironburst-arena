import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,normalizeInput} from '../server/game.js';
import {createServer,snapshotPayload} from '../server/index.js';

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
 for(let i=0;i<260&&!target.deaths;i++){g.input(a.token,{fire:true,angle:0});g.step();}
 assert.ok(target.deaths>=1);assert.ok(r.score.blue>=1);
 g.input(a.token,{});for(let i=0;i<220;i++)g.step();assert.equal(target.hp,target.maxHp);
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

import {TANKS,MODES,MAX_BOTS} from '../public/config.js';
import {findPath} from '../server/game.js';

test('bot counts and difficulties are server validated for every mode',()=>{
 const g=new Game();
 for(const mode of Object.keys(MODES)){
  const s=g.join({mode,botCount:99,difficulty:'hard'}),r=g.session(s.token).room;
  assert.equal(r.botCount,MAX_BOTS);
  assert.equal([...r.tanks.values()].filter(t=>t.bot).length,MAX_BOTS);
  assert.equal(r.difficulty,'hard');
  g.leave(s.token);
 }
 const s=g.join({mode:'solo',botCount:0,difficulty:'invalid'});const r=g.session(s.token).room;
 assert.equal(r.botCount,1);assert.equal(r.difficulty,'normal');
 assert.equal(g.roomsList().length,0);
});
test('mixed teams with configurable bots start a PvP match and balance population',()=>{
 const g=new Game(),a=g.join({mode:'pvp',botCount:4}),b=g.join({code:a.code});
 const r=g.session(a.token).room,all=[...r.tanks.values()];
 assert.equal(r.phase,'playing');assert.equal(all.filter(t=>t.team==='blue').length,3);assert.equal(all.filter(t=>t.team==='red').length,3);
 assert.equal(g.roomsList()[0].botCount,4);
});
test('each class has three server-authoritative abilities and cooldowns',()=>{
 for(const type of Object.keys(TANKS)){
  const g=new Game(),a=g.join({mode:'pvp',type}),b=g.join({code:a.code});
  const {room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
  Object.assign(t,{x:265,y:220,angle:0});Object.assign(enemy,{x:370,y:220});
  assert.equal(g.cast(r,t,0),true);assert.equal(g.cast(r,t,0),false);
  assert.equal(t.skillCd[0],TANKS[type].skills[0].cd);
  assert.equal(g.cast(r,t,1),true);assert.equal(g.cast(r,t,1),false);
  assert.equal(t.skillCd[1],TANKS[type].skills[1].cd);
  if(type==='striker'){assert.equal(r.bullets.length,3);assert.ok(t.boost>0)}
  if(type==='bulwark'){assert.equal(t.shield,55);assert.equal(enemy.hp,enemy.maxHp-13)}
  if(type==='scout'){assert.equal(r.mines.length,1);assert.ok(t.x>265)}
  if(type==='warden'){assert.equal(r.bullets[0].kind,'frost')}
  assert.equal(g.cast(r,t,2),true);assert.equal(g.cast(r,t,2),false);assert.equal(t.skillCd[2],TANKS[type].skills[2].cd);assert.equal(t.skillCd.length,3);
 }
});
test('Bastion absorbs damage and Repair Field heals damaged allies',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'bulwark'}),b=g.join({code:a.code});
 const {room:r,t}=g.session(a.token),attacker=g.session(b.token).t;Object.assign(attacker,{x:600,y:500});
 g.cast(r,t,0);g.damage(r,t,30,attacker);assert.equal(t.hp,t.maxHp);assert.equal(t.shield,25);
 g.damage(r,t,40,attacker);assert.equal(t.hp,t.maxHp-15);assert.equal(t.shield,0);
 const h=new Game(),s=h.join({mode:'pve',type:'warden',botCount:1}),s2=h.join({code:s.code});
 const ward=h.session(s.token).t,friend=h.session(s2.token).t,room=h.session(s.token).room;
 Object.assign(ward,{x:100,y:100,hp:50});Object.assign(friend,{x:165,y:95,hp:60});
 h.cast(room,ward,0);assert.equal(ward.hp,90);assert.equal(friend.hp,90);
});
test('Siege protects core until a lane is breached, protects inner towers, wins by core destruction and resets',()=>{
 const g=new Game(),a=g.join({mode:'siege',botCount:0}),b=g.join({code:a.code});
 const {room:r,t}=g.session(a.token),enemyTeam=g.session(b.token).t.team;
 const core=r.structures.find(s=>s.team===enemyTeam&&s.kind==='core'),towers=r.structures.filter(s=>s.team===enemyTeam&&s.kind==='tower');
 assert.equal(towers.length,6);assert.equal(core.hp,3600);
 g.damage(r,core,500,t);assert.equal(core.hp,3600);
 const inner=towers.find(s=>s.lane==='mid'&&s.tier==='inner'),outer=towers.find(s=>s.lane==='mid'&&s.tier==='outer');
 Object.assign(t,{x:inner.x+100,y:inner.y});g.damage(r,inner,2000,t);assert.equal(inner.hp,1800);
 Object.assign(t,{x:outer.x+100,y:outer.y});g.damage(r,outer,2000,t);assert.equal(outer.hp,0);
 Object.assign(t,{x:inner.x+100,y:inner.y});g.damage(r,inner,2000,t);assert.equal(inner.hp,0);
 g.damage(r,core,4000,t);assert.equal(core.hp,0);assert.equal(r.winner,t.team);assert.equal(r.phase,'finished');
 assert.ok(towers.some(s=>s.hp>0));g.rematch(a.token);assert.ok(r.structures.every(s=>s.hp===s.maxHp));assert.equal(r.minions.length,30);
});
test('Siege turret fires at opposing tank in range',()=>{
 const g=new Game(),a=g.join({mode:'siege',botCount:0}),b=g.join({code:a.code}),r=g.session(a.token).room;
 const tower=r.structures.find(s=>s.id==='blue-top-outer'),enemy=g.session(b.token).t;
 Object.assign(enemy,{x:tower.x+100,y:tower.y});r.minions=[];g.updateStructures(r,1/30);
 assert.ok(r.bullets.some(b=>b.owner===tower.id&&b.kind==='tower'));
});
test('A* routes around an authored wall on the larger map',()=>{
 const g=new Game(),s=g.join({mode:'solo',botCount:1}),r=g.session(s.token).room;
 const path=findPath(r,{x:500,y:760},{x:900,y:760},16);
 assert.ok(path.length>10);assert.ok(path.some(p=>p.y<505||p.y>1015));assert.ok(Math.hypot(path.at(-1).x-900,path.at(-1).y-760)<45);
});
test('LAN room discovery and all client modules are served by HTTP',async()=>{
 const {server,shutdown}=createServer();await new Promise(r=>server.listen(0,'0.0.0.0',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  for(const path of ['/','/app.js','/balance.js','/config.js','/camera.js','/render.js','/audio.js','/style.css']){const r=await fetch(base+path);assert.equal(r.status,200);assert.ok((await r.text()).length>100)}
  const join=await (await fetch(base+'/api/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'siege',botCount:6,difficulty:'hard'})})).json();
  const list=await (await fetch(base+'/api/rooms')).json();assert.equal(list.rooms[0].code,join.code);
  assert.equal(list.rooms[0].difficulty,'hard');assert.equal(list.rooms[0].botCount,6);assert.ok(!Object.hasOwn(list.rooms[0],'token'));
 }finally{shutdown();server.closeAllConnections()}
});

import {ARENAS,DIFFICULTIES,LANES,WAVE_SIZE,WAVE_INTERVAL,JUNGLE_RESPAWN} from '../public/config.js';
import {cameraFor,screenToWorld,worldToScreen} from '../public/camera.js';
test('four bot difficulties include elite Chinese wizard and differentiated aim, skills',t=>{
 const g=new Game(),a=g.join({mode:'solo',botCount:1,difficulty:'master'}),{room:r,t:human}=g.session(a.token),bot=[...r.tanks.values()].find(x=>x.bot);
 assert.equal(r.difficulty,'master');assert.equal(Object.keys(DIFFICULTIES).length,4);
 Object.assign(bot,{x:280,y:150,angle:0,type:'striker'});Object.assign(human,{x:620,y:150,vx:0,vy:0});
 t.mock.method(Math,'random',()=>.6);
 for(const difficulty of ['easy','normal','hard','master']){
   r.difficulty=difficulty;bot.botThink=0;bot.skillThink=[0,0,0];bot.skillCd=[0,0,0];
   const i=g.botInput(r,bot,1/30);assert.ok(Math.abs(i.angle)<1);
   if(difficulty==='easy'){assert.ok(Math.abs(i.angle)>=.24);assert.equal(i.q,false);assert.equal(i.e,false);assert.equal(i.r,false)}
   if(difficulty==='normal')assert.equal(i.q,false);
   if(difficulty==='hard')assert.ok(Math.abs(i.angle)<.05);
   if(difficulty==='master'){assert.ok(Math.abs(i.angle)<.01);assert.equal(i.q,true);assert.equal(i.e,true);assert.equal(i.r,true)}
 }
 assert.ok(DIFFICULTIES.easy.aimError>DIFFICULTIES.normal.aimError&&DIFFICULTIES.normal.aimError>DIFFICULTIES.hard.aimError&&DIFFICULTIES.hard.aimError>DIFFICULTIES.master.aimError);
 assert.ok(DIFFICULTIES.normal.skillChance<DIFFICULTIES.hard.skillChance&&DIFFICULTIES.master.skillChance===1);
});
test('four legacy basic attacks and damaging skills remain unchanged',()=>{
 assert.deepEqual(Object.values(TANKS).slice(0,4).map(t=>t.damage),Object.keys(TANKS).slice(0,4).map(type=>BALANCE.tanks[type].basic?.damage??BALANCE.tankCommon.basic.damage));
 for(const [type,skillKey]of [['striker','q'],['warden','e']]){
   const g=new Game(),a=g.join({mode:'pvp',type}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);
   Object.assign(t,{x:210,y:180,angle:0});g.cast(r,t,type==='striker'?0:1);
   assert.ok(r.bullets.length>0);assert.ok(r.bullets.every(b=>b.damage===BALANCE.tanks[type][skillKey].damage))
 }
 const g=new Game(),a=g.join({mode:'pvp',type:'scout'}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 Object.assign(t,{x:300,y:150,angle:0});Object.assign(enemy,{x:345,y:150});g.cast(r,t,1);r.mines[0].arm=0;g.step();
 assert.equal(enemy.hp,enemy.maxHp-BALANCE.tanks.scout.e.damage);
});
test('map expansion, camera clamping and exact world/pointer conversion',()=>{
 assert.equal(ARENAS.foundry.width,2400);assert.equal(ARENAS.foundry.height,1520);assert.equal(ARENAS.bastion.width,3200);assert.equal(ARENAS.bastion.height,2400);
 const camera=cameraFor('bastion',{x:1600,y:1200});assert.deepEqual(screenToWorld(camera,600,380),{x:1600,y:1200});
 assert.deepEqual(worldToScreen(camera,1800,1350),{x:800,y:530});
 assert.equal(cameraFor('bastion',{x:3190,y:2390}).x,2000);assert.equal(cameraFor('bastion',{x:3190,y:2390}).y,1640);
 const p=cameraFor('bastion',null,true);assert.ok(p.scale<1);const back=screenToWorld(p,...Object.values(worldToScreen(p,200,300)));assert.ok(Math.abs(back.x-200)<1e-9&&Math.abs(back.y-300)<1e-9);
});
test('Siege spawns exactly five minions per team and lane, moves and respawns waves',()=>{
 const g=new Game(),s=g.join({mode:'siege',botCount:1}),r=g.session(s.token).room;
 assert.equal(r.minions.length,30);assert.equal(r.wave,1);
 for(const team of ['blue','red'])for(const lane of Object.keys(LANES))assert.equal(r.minions.filter(m=>m.team===team&&m.lane===lane).length,WAVE_SIZE);
 const m=r.minions[0],x=m.x,y=m.y;g.updateUnits(r,1/30);assert.ok(Math.hypot(m.x-x,m.y-y)>0);
 r.waveTimer=.01;g.updateUnits(r,1/30);assert.equal(r.wave,2);assert.equal(r.minions.length,60);assert.equal(r.waveTimer,WAVE_INTERVAL);
 const snap=g.snapshot(r);assert.equal(snap.world.width,3200);assert.equal(snap.minions.length,60);assert.ok(!('path' in snap.minions[0]));
});
test('neutral camps can be attacked and respawn without awarding tank elimination',()=>{
 const g=new Game(),s=g.join({mode:'siege',botCount:1}),{room:r,t}=g.session(s.token);
 const n=r.neutrals[0];assert.equal(r.neutrals.length,8);Object.assign(t,{x:1000,y:1000});
 g.damage(r,n,n.maxHp,t);assert.equal(n.hp,0);assert.equal(n.respawn,JUNGLE_RESPAWN);assert.equal(r.score.blue,0);
 n.respawn=.01;g.updateUnits(r,1/30);assert.equal(n.hp,n.maxHp);
});
test('Siege towers target enemy minions before tanks in range',()=>{
 const g=new Game(),a=g.join({mode:'siege',botCount:0}),b=g.join({code:a.code}),r=g.session(a.token).room;
 const tower=r.structures.find(s=>s.id==='blue-top-outer'),enemy=g.session(b.token).t;
 Object.assign(enemy,{x:tower.x+100,y:tower.y});const m=r.minions.find(m=>m.team==='red');Object.assign(m,{x:tower.x,y:tower.y+130});r.minions=[m];g.updateStructures(r,1/30);
 const shot=r.bullets.find(b=>b.owner===tower.id);assert.ok(shot);assert.ok(Math.abs(shot.vy-348)<1e-6);assert.ok(Math.abs(shot.vx)<1);
});

import {tankRange,attackRange,TOWER_RANGE,TANK_RANGE_FACTOR} from '../public/config.js';
test('all tank shells and projectile skills travel precisely 70% of old center range',()=>{
 for(const type of Object.keys(TANKS)){
  const g=new Game(),a=g.join({mode:'pvp',type}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);
  Object.assign(t,{x:100,y:80});Object.assign(g.session(b.token).t,{x:2000,y:1200});r.walls=[];
  for(const [speed,life,kind] of [[670,1.1,'shell'],[730,1.1,'plasma'],[860,1.15,'frost']]){
   r.bullets=[];g.fire(r,t,0,{speed,life,kind});const bullet=r.bullets[0],limit=(t.radius+11+speed*life)*.7;
   assert.ok(Math.abs(bullet.x-t.x+bullet.travel-limit)<1e-8);
   for(let i=0;i<60&&r.bullets.length;i++)g.step();
   assert.ok(Math.abs(bullet.x-t.x-limit)<1e-6);assert.equal(r.bullets.length,0);
  }
  assert.equal(attackRange(t),tankRange(type));
 }
 assert.equal(TANK_RANGE_FACTOR,.7);
});
test('tower immunity uses tank shot origin, accepts boundary and minions, protects against mines',()=>{
 const g=new Game(),a=g.join({mode:'siege',botCount:0,type:'scout'}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);
 const tower=r.structures.find(s=>s.team!==t.team&&s.tier==='outer');
 const hp=tower.hp;Object.assign(t,{x:tower.x-TOWER_RANGE-1,y:tower.y});
 r.walls=[];g.fire(r,t,0);const outside=r.bullets[0];t.x=tower.x-100;
 g.damage(r,tower,20,outside);assert.equal(tower.hp,hp);assert.equal(r.effects.at(-1).kind,'immune');
 g.damage(r,tower,20,{...outside,kind:'mine'});assert.equal(tower.hp,hp);
 t.x=tower.x-TOWER_RANGE;g.fire(r,t,0);const inside=r.bullets[1];t.x=tower.x-500;
 g.damage(r,tower,20,inside);assert.equal(tower.hp,hp-20);
 g.damage(r,tower,10,{kind:'minion',team:t.team,x:t.x,y:t.y});assert.equal(tower.hp,hp-30);
 g.damage(r,tower,13,t);assert.equal(tower.hp,hp-30);
});
test('shared range configuration covers every attacking entity and widescreen camera roundtrips',()=>{
 assert.deepEqual(['tower','core','minion','neutral','mine'].map(kind=>attackRange({kind})),[295,320,195,165,80]);
 for(const [w,h]of [[1900,760],[400,760],[5000,760]]){
  const c=cameraFor('bastion',{x:1600,y:1200},false,w,h);
  assert.ok(c.width<=3200&&c.height<=2400);
  assert.ok(Math.abs(c.width*c.scale-w)<1e-8);
  const p=screenToWorld(c,...Object.values(worldToScreen(c,1700,1300)));
  assert.ok(Math.abs(p.x-1700)<1e-8&&Math.abs(p.y-1300)<1e-8);
 }
});

test('tower immunity is enforced in actual projectile collision, not just direct calls',()=>{
 for(const offset of [TOWER_RANGE+40,TOWER_RANGE-40]){
  const g=new Game(),a=g.join({mode:'siege',botCount:0}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);
  const tower=r.structures.find(s=>s.team!==t.team&&s.tier==='outer'),enemy=g.session(b.token).t;
  Object.assign(t,{x:tower.x-offset,y:tower.y});Object.assign(enemy,{x:100,y:100});
  r.walls=[];r.minions=[];r.neutrals=[];r.waveTimer=100;
  const hp=tower.hp;g.fire(r,t,0);
  for(let i=0;i<20;i++)g.step();
  assert.equal(tower.hp,offset>TOWER_RANGE?hp:hp-TANKS[t.type].damage);
 }
});

test('renderer draws nearby tower and own firing range only, toggle suppresses both',async()=>{
 const {renderFrame}=await import('../public/render.js');
 const g=new Game(),a=g.join({mode:'siege',botCount:1}),{room:r,t}=g.session(a.token);
 const tower=r.structures.find(s=>s.team===t.team&&s.tier==='outer');
 Object.assign(t,{x:tower.x+100,y:tower.y});
 // Lightweight canvas recording context; validates drawing logic, not pixels.
 const arcs=[],gradient={addColorStop(){}};
 const ctx=new Proxy({arc(x,y,r){arcs.push(r)},createLinearGradient(){return gradient}},{
  get(target,key){return key in target?target[key]:()=>{}}
 });
 const prior=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>ctx})};
 try{
  const state=g.snapshot(r);state.minions[0].x=t.x+80;state.minions[0].y=t.y;state.neutrals[0].x=t.x+100;state.neutrals[0].y=t.y;
  renderFrame(ctx,state,null,1,t.id,r.arena,t.type,true,1600,760);
  assert.ok(arcs.includes(295));for(const v of [tankRange(t.type),195,165,320])assert.ok(!arcs.includes(v),'unexpected idle range '+v);
  state.tanks.find(o=>o.id===t.id).rangeFlash=.8;arcs.length=0;
  renderFrame(ctx,state,null,1,t.id,r.arena,t.type,true,1600,760);
  assert.ok(arcs.includes(tankRange(t.type)));assert.ok(arcs.includes(295));for(const v of [195,165,320])assert.ok(!arcs.includes(v));
  state.tanks.find(o=>o.id===t.id).x=1600;state.tanks.find(o=>o.id===t.id).y=1200;arcs.length=0;
  renderFrame(ctx,state,null,1,t.id,r.arena,t.type,true,1600,760);assert.ok(!arcs.includes(295));
  arcs.length=0;renderFrame(ctx,state,null,1,t.id,r.arena,t.type,false,1600,760);
  for(const v of [tankRange(t.type),295,195,165])assert.ok(!arcs.includes(v),'unexpected range '+v);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior}
});

test('v0.6 speed is 60 percent on tanks, minions and every projectile without changing travel budget',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'striker'}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);
 const enemy=g.session(b.token).t;r.walls=[];Object.assign(t,{x:400,y:400});Object.assign(enemy,{x:1200,y:900});
 assert.deepEqual(Object.values(TANKS).map(t=>t.speed),Object.keys(TANKS).map(type=>BALANCE.tanks[type].speed*BALANCE.tankCommon.movementSpeedMultiplier));
 g.input(a.token,{x:1});g.step(.1);assert.ok(Math.abs(t.x-(400+TANKS.striker.speed*.1))<1e-6);
 g.fire(r,t,0);const shot=r.bullets[0];assert.equal(shot.vx,TANKS.striker.basic.projectileSpeed*BALANCE.global.projectileSpeedFactor);assert.ok(Math.abs(shot.travel-(tankRange(t.type)-t.radius-11))<1e-8);
 const s=g.join({mode:'siege',botCount:1}),room=g.session(s.token).room,m=room.minions[0];room.minions=[m];room.tanks.clear();room.structures=[];room.neutrals=[];const x=m.x,y=m.y;
 g.updateUnits(room,.1);assert.ok(Math.abs(Math.hypot(m.x-x,m.y-y)-BALANCE.minion.light.speed*.1)<1e-6);
});
function transformerRoom(){
 const g=new Game(),a=g.join({mode:'pvp',type:'transformer'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 r.walls=[];Object.assign(t,{x:200,y:150,angle:0,fireCd:0});Object.assign(enemy,{x:340,y:150});return {g,a,r,t,enemy};
}
test('Transformer left click is ordinary; right-click pierces each enemy once, slows for 3s, stops at a wall',()=>{
 const {g,a,r,t,enemy}=transformerRoom(),second=g.addTank(r,'second','bulwark','red'),behind=g.addTank(r,'behind','bulwark','red');
 Object.assign(second,{x:440,y:150});Object.assign(behind,{x:620,y:150});r.walls=[{x:520,y:90,w:30,h:120}];
 g.input(a.token,{fire:true,angle:0});g.step();assert.equal(r.bullets[0].kind,'shell');assert.equal(r.bullets[0].piercing,false);r.bullets=[];
 g.input(a.token,{r:true,angle:0});g.step();assert.equal(r.bullets[0].kind,'piercing');assert.equal(t.skillCd[2],6);
 g.input(a.token,{});for(let i=0;i<24;i++)g.step();
 assert.equal(enemy.hp,enemy.maxHp-15);assert.equal(second.hp,second.maxHp-15);assert.equal(behind.hp,behind.maxHp);assert.ok(enemy.pulseSlow>2&&enemy.pulseSlow<=3);assert.equal(r.bullets.length,0);
 const before=enemy.x;g.input([...g.sessions.entries()].find(([_,s])=>s.t===enemy)[0],{x:1});g.step(.1);assert.ok(Math.abs(enemy.x-before-6.75)<1e-6);
});
test('Transformer E is single target, stops movement/skills during stun and expires',()=>{
 const {g,r,t,enemy}=transformerRoom(),second=g.addTank(r,'second','bulwark','red');Object.assign(second,{x:450,y:150});
 g.cast(r,t,1);for(let i=0;i<12;i++)g.step();
 assert.equal(enemy.hp,enemy.maxHp-20);assert.equal(second.hp,second.maxHp);assert.ok(enemy.stun>0&&enemy.stun<=1.5);
 const token=[...g.sessions.entries()].find(([_,s])=>s.t===enemy)[0],x=enemy.x;
 g.input(token,{x:1,q:true,fire:true});g.step(.1);assert.equal(enemy.x,x);assert.equal(enemy.skillCd[0],0);
 assert.equal(g.cast(r,enemy,0),false);
 for(let i=0;i<40;i++)g.step();assert.equal(enemy.stun,0);
});
test('Transformer Q clamps cursor exactly and applies circular AoE with server authority',()=>{
 const {g,r,t,enemy}=transformerRoom(),friend=g.addTank(r,'friend','striker','blue'),second=g.addTank(r,'second','bulwark','red'),far=g.addTank(r,'far','bulwark','red');
 Object.assign(enemy,{x:400,y:150});Object.assign(second,{x:400,y:225});Object.assign(far,{x:400,y:370});Object.assign(friend,{x:420,y:150});
 assert.ok(g.cast(r,t,0,{aimX:400,aimY:150}));assert.equal(enemy.hp,enemy.maxHp-30);assert.equal(second.hp,second.maxHp-30);assert.equal(far.hp,far.maxHp);assert.equal(friend.hp,friend.maxHp);
 const e=r.effects.find(e=>e.kind==='orbital');assert.equal(e.x,400);assert.equal(e.y,150);
 t.skillCd[0]=0;assert.ok(g.cast(r,t,0,{aimX:5000,aimY:150}));const last=r.effects.filter(e=>e.kind==='orbital').at(-1);assert.ok(Math.abs(last.x-t.x-tankRange(t.type))<1e-8);assert.equal(last.y,150);
});
test('new legacy right-click skills have real gameplay effects',()=>{
 for(const type of ['striker','bulwark','scout','warden']){
  const g=new Game(),a=g.join({mode:'pvp',type}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
  r.walls=[];Object.assign(t,{x:200,y:150,angle:0});Object.assign(enemy,{x:400,y:150});
  const ally=g.addTank(r,'ally','striker',t.team);Object.assign(ally,{x:200,y:220});
  assert.ok(g.cast(r,t,2));
  if(type==='striker')assert.equal(r.bullets.filter(b=>b.kind==='missile').length,2);
  if(type==='bulwark'){g.damage(r,t,20,enemy);assert.equal(t.hp,t.maxHp-15)}
  if(type==='scout'){assert.equal(t.cloak,4);g.fire(r,t,0);assert.equal(t.cloak,0)}
  if(type==='warden'){assert.equal(ally.shield,25);assert.equal(t.shield,25)}
 }
});

import {BALANCE} from '../public/balance.js';
import {mkdtemp, mkdir, copyFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

test('editing only balance.js changes authoritative combat, hitboxes, unit stats and UI descriptions',async()=>{
 const root=await mkdtemp(join(tmpdir(),'ironburst-balance-'));
 try{
  await mkdir(join(root,'public'));await mkdir(join(root,'server'));
  await writeFile(join(root,'package.json'),'{"type":"module"}');
  for(const file of ['public/config.js','server/game.js'])await copyFile(new URL('../'+file,import.meta.url),join(root,file));
  const cfg=structuredClone(BALANCE),tr=cfg.tanks.transformer;
  Object.assign(cfg.tankCommon,{hitboxRadiusMultiplier:1.5,fireCooldownMultiplier:.5,movementSpeedMultiplier:2,respawn:9});
  Object.assign(tr,{hp:233,speed:80,radius:20});
  Object.assign(tr.basic,{damage:17,cooldown:.8,range:300,projectileSpeed:600});
  Object.assign(tr.q,{damage:51,radius:60,castRange:180,cooldown:2});
  Object.assign(tr.e,{damage:43,stunDuration:2,range:400});
  Object.assign(tr.rmb,{damage:24,slowDuration:5,slowMultiplier:.5,range:420});
  Object.assign(cfg.tower,{outerHp:999,innerHp:1111,radius:31,range:200,damage:31,cooldown:1.5});
  Object.assign(cfg.core,{hp:4444,radius:70});
  Object.assign(cfg.minion.light,{hp:89,radius:12,speed:44,damage:21,cooldown:2});
  Object.assign(cfg.minion,{waveSize:3,range:123});
  Object.assign(cfg.neutral,{hp:333,radius:24,range:210,damage:19,cooldown:2,respawn:12});
  await writeFile(join(root,'public/balance.js'),'export const BALANCE='+JSON.stringify(cfg)+';');
  const {Game:CustomGame}=await import(pathToFileURL(join(root,'server/game.js')).href);
  const {TANKS:types,attackRange:range}=await import(pathToFileURL(join(root,'public/config.js')).href);
  const g=new CustomGame(),a=g.join({mode:'pvp',type:'transformer'}),b=g.join({code:a.code,type:'transformer'});
  const {room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
  assert.equal(t.hp,233);assert.equal(t.radius,30);assert.equal(types.transformer.speed,160);
  assert.equal(types.transformer.cooldown,.4);assert.match(types.transformer.skills[0].desc,/51 sát thương/);
  assert.match(types.transformer.skills[2].desc,/50% trong 5 giây/);
  r.walls=[];Object.assign(t,{x:400,y:400,angle:0,fireCd:0});Object.assign(enemy,{x:580,y:430});
  g.input(a.token,{x:1,fire:true,angle:0});g.step(.1);
  assert.equal(t.x,416);assert.equal(t.fireCd,.4);
  const shot=r.bullets[0];assert.equal(shot.damage,17);assert.equal(shot.vx,360);assert.equal(range(t),300);
  g.input(a.token,{});for(let i=0;i<20;i++)g.step();
  assert.equal(enemy.hp,233-17); // center offset 30: hits enlarged hitbox, misses old hitbox
  assert.ok(g.cast(r,t,0,{aimX:2000,aimY:400}));assert.equal(t.skillCd[0],2);
  const orbital=r.effects.find(e=>e.kind==='orbital');assert.equal(orbital.x,t.x+180);assert.equal(orbital.size,60);
  assert.equal(enemy.hp,233-17-51);
  g.cast(r,t,1);assert.equal(r.bullets.at(-1).damage,43);assert.equal(r.bullets.at(-1).stun,2);
  g.cast(r,t,2);assert.equal(r.bullets.at(-1).damage,24);assert.equal(r.bullets.at(-1).pulseSlow,5);
  g.damage(r,enemy,1000,t);assert.equal(enemy.respawn,10.5);
  const s=g.join({mode:'siege',botCount:1}),room=g.session(s.token).room;
  const tower=room.structures.find(s=>s.tier==='outer'),inner=room.structures.find(s=>s.tier==='inner'),core=room.structures.find(s=>s.kind==='core'),m=room.minions[0],n=room.neutrals[0];
  assert.deepEqual([tower.hp,inner.hp,core.hp,tower.radius,core.radius,range(tower)],[999,1111,4444,31,70,200]);
  assert.deepEqual([room.minions.length,m.hp,m.radius,range(m),n.hp,n.radius,range(n)],[18,89,12,123,333,24,210]);
  const pilot=g.session(s.token).t;room.minions=[];room.walls=[];room.structures=[tower];room.neutrals=[];
  tower.team=pilot.team==='blue'?'red':'blue';Object.assign(pilot,{x:tower.x+210,y:tower.y});
  g.updateStructures(room,.1);assert.equal(room.bullets.length,0);g.damage(room,tower,20,pilot);assert.equal(tower.hp,999);
  pilot.x=tower.x+180;g.updateStructures(room,.1);assert.equal(room.bullets.at(-1).damage,31);assert.equal(tower.fireCd,1.5);
  room.structures=[];room.neutrals=[n];room.bullets=[];Object.assign(pilot,{x:n.x+190,y:n.y});g.updateUnits(room,.1);
  assert.equal(room.bullets.at(-1).damage,19);assert.equal(n.fireCd,2);g.damage(room,n,1000,pilot);assert.equal(n.respawn,12);
 }finally{await rm(root,{recursive:true,force:true})}
});


test('Sniper skills provide charged long-range fire, scope and a collision-safe backstep',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'sniper'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token);
 Object.assign(t,{x:520,y:450,angle:0});const x=t.x;
 assert.equal(g.cast(r,t,0),true);assert.equal(r.bullets.at(-1).kind,'charged');assert.equal(r.bullets.at(-1).damage,BALANCE.tanks.sniper.q.damage);assert.equal(r.bullets.at(-1).piercing,true);
 assert.equal(g.cast(r,t,1),true);assert.equal(t.scope,BALANCE.tanks.sniper.e.duration);
 assert.equal(g.cast(r,t,2),true);assert.ok(t.x<x);assert.equal(t.skillCd[2],BALANCE.tanks.sniper.rmb.cooldown);
});
test('Summoner deploys capped attack drones, repair drones and overloads attack drones',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'summoner'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 Object.assign(t,{x:500,y:450});Object.assign(enemy,{x:700,y:450,hp:80});
 assert.equal(g.cast(r,t,0),true);assert.equal(r.drones.length,1);assert.equal(r.drones[0].mode,'attack');
 t.skillCd[0]=0;g.cast(r,t,0);assert.equal(r.drones.length,2);t.skillCd[0]=0;g.cast(r,t,0);assert.equal(r.drones.length,2);
 assert.equal(g.cast(r,t,1),true);assert.equal(r.drones.length,3);assert.ok(r.drones.some(d=>d.mode==='repair'));
 t.skillCd[2]=0;assert.equal(g.cast(r,t,2),true);assert.ok(r.drones.filter(d=>d.mode==='attack').every(d=>d.overload===4));
 const repair=r.drones.find(d=>d.mode==='repair');Object.assign(repair,{x:t.x,y:t.y,fireCd:0});t.hp-=20;g.updateSpecialUnits(r,.1);assert.ok(t.hp>t.maxHp-20);
 Object.assign(r.drones[0],{x:enemy.x-10,y:enemy.y,fireCd:0});g.updateSpecialUnits(r,.1);assert.ok(r.bullets.some(b=>b.kind==='drone'));
});
test('Sentinel protects nearby allies, links the weakest ally and repulses nearby enemies',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'sentinel'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 const ally=g.addTank(r,'ally','warden','blue');r.walls=[];
 Object.assign(t,{x:400,y:400,angle:0});Object.assign(ally,{x:430,y:455,hp:55});Object.assign(enemy,{x:510,y:400});
 assert.equal(g.cast(r,t,0),true);assert.equal(t.shield,BALANCE.tanks.sentinel.q.shield);assert.equal(ally.shield,BALANCE.tanks.sentinel.q.shield);
 ally.shield=0;ally.shieldTime=0;t.skillCd[1]=0;assert.equal(g.cast(r,t,1),true);assert.equal(ally.guard,BALANCE.tanks.sentinel.e.duration);assert.equal(ally.guardReduction,BALANCE.tanks.sentinel.e.damageReduction);
 const before=ally.hp;g.damage(r,ally,20,enemy);assert.equal(ally.hp,before-20*(1-BALANCE.tanks.sentinel.e.damageReduction));
 t.skillCd[2]=0;const enemyX=enemy.x,enemyHp=enemy.hp;assert.equal(g.cast(r,t,2),true);assert.ok(enemy.x>enemyX);assert.equal(enemy.hp,enemyHp-BALANCE.tanks.sentinel.rmb.damage);
 assert.equal(g.cast(r,t,2),false);
});
test('Trickster lunge pierces targets along its path and applies a shared 3s stealth timer',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'trickster'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 r.walls=[];Object.assign(t,{x:400,y:450,angle:0});Object.assign(enemy,{x:465,y:450});
 const second=g.addTank(r,'second','bulwark','red');Object.assign(second,{x:510,y:450});
 assert.equal(g.cast(r,t,0),true);assert.ok(t.x>400);assert.equal(enemy.hp,enemy.maxHp-BALANCE.tanks.trickster.q.damage);assert.equal(second.hp,second.maxHp-BALANCE.tanks.trickster.q.damage);assert.equal(t.cloak,BALANCE.tanks.trickster.q.stealthDuration);
 t.cloak=2.2;t.skillCd[1]=0;assert.equal(g.cast(r,t,1),true);assert.equal(t.cloak,BALANCE.tanks.trickster.e.stealthDuration);assert.equal(r.decoys.length,1);assert.equal(r.decoys[0].life,BALANCE.tanks.trickster.e.duration);
 t.cloak=1.1;t.skillCd[0]=0;assert.equal(g.cast(r,t,0),true);assert.equal(t.cloak,BALANCE.tanks.trickster.q.stealthDuration);
 assert.equal(g.cast(r,t,2),true);assert.equal(t.phase,BALANCE.tanks.trickster.rmb.duration);
 const own=g.snapshot(r,t.id),opponent=g.snapshot(r,enemy.id);assert.ok(own.tanks.some(o=>o.id===t.id));assert.ok(!opponent.tanks.some(o=>o.id===t.id));
 assert.equal(own.decoys.length,1);const hp=t.hp;g.damage(r,t,50,enemy);assert.equal(t.hp,hp);
});

test('Berserker Breakthrough pierces enemies along its path and respects walls',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'berserker'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 r.walls=[];Object.assign(t,{x:400,y:450,angle:0});Object.assign(enemy,{x:455,y:450});
 const second=g.addTank(r,'second','bulwark','red');Object.assign(second,{x:515,y:450});
 assert.equal(g.cast(r,t,0),true);assert.ok(t.x>400);
 assert.equal(enemy.hp,enemy.maxHp-BALANCE.tanks.berserker.q.damage);
 assert.equal(second.hp,second.maxHp-BALANCE.tanks.berserker.q.damage);
 t.skillCd[0]=0;t.x=400;t.y=600;enemy.x=500;enemy.y=600;second.x=550;second.y=600;
 r.walls=[{x:445,y:550,w:12,h:100}];const hp=enemy.hp;
 assert.equal(g.cast(r,t,0),true);assert.equal(enemy.hp,hp);
});
test('Berserker Adrenaline buffs movement and basic damage; Ground Slam damages and slows nearby enemies',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'berserker'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 r.walls=[];Object.assign(t,{x:400,y:400,angle:0});Object.assign(enemy,{x:500,y:400});
 assert.equal(g.cast(r,t,1),true);assert.equal(t.rage,BALANCE.tanks.berserker.e.duration);
 const x=t.x;g.input(a.token,{x:1,angle:0});g.step(.1);
 assert.ok(t.x-x>TANKS.berserker.speed*.1);
 t.fireCd=0;g.input(a.token,{fire:true,angle:0});g.step();assert.ok(r.bullets.some(b=>b.kind==='rage'&&b.damage===BALANCE.tanks.berserker.basic.damage*BALANCE.tanks.berserker.e.damageMultiplier));
 t.skillCd[2]=0;const hp=enemy.hp;assert.equal(g.cast(r,t,2),true);
 assert.equal(enemy.hp,hp-BALANCE.tanks.berserker.rmb.damage);assert.ok(enemy.slow>0);
});


test('Mortar Heavy Shell and Target Marker land at the aimed point with AoE damage; Recoil Drive retreats',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'mortar'}),b=g.join({code:a.code,type:'bulwark'}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;
 r.walls=[];Object.assign(t,{x:300,y:300,angle:0});Object.assign(enemy,{x:500,y:300});
 const q=BALANCE.tanks.mortar.q;
 assert.equal(g.cast(r,t,0,{aimX:500,aimY:300}),true);assert.equal(r.shells.length,1);
 const shellFlight=r.shells[0].total;for(let i=0;i<Math.ceil(shellFlight*30)+1;i++)g.step(1/30);
 assert.equal(enemy.hp,enemy.maxHp-q.damage);assert.equal(r.shells.length,0);
 t.skillCd[1]=0;enemy.hp=enemy.maxHp;assert.equal(g.cast(r,t,1,{aimX:500,aimY:300}),true);
 for(let i=0;i<Math.ceil(BALANCE.tanks.mortar.e.flightTime*30)+1;i++)g.step(1/30);
 assert.equal(enemy.hp,enemy.maxHp-BALANCE.tanks.mortar.e.damage);assert.ok(enemy.slow>0);
 t.skillCd[2]=0;const before=t.x;assert.equal(g.cast(r,t,2),true);assert.ok(t.x<before);
});


test('SSE snapshot payload is serialized once per room and team while preserving Trickster visibility',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'striker'}),b=g.join({code:a.code,type:'trickster'}),c=g.join({code:a.code,type:'bulwark'});
 const room=g.session(a.token).room,blue=g.session(a.token).t,red=g.session(b.token).t,blueMate=g.session(c.token).t;
 assert.equal(blue.team,blueMate.team);assert.notEqual(blue.team,red.team);
 red.cloak=3;
 const calls=[],wrapped={snapshot(r,id){calls.push(id);return g.snapshot(r,id)}},cache=new Map();
 const bluePayload=snapshotPayload(wrapped,room,blue.id,cache);
 const blueMatePayload=snapshotPayload(wrapped,room,blueMate.id,cache);
 const redPayload=snapshotPayload(wrapped,room,red.id,cache);
 assert.equal(bluePayload,blueMatePayload);
 assert.equal(calls.length,2);
 const blueView=JSON.parse(bluePayload),redView=JSON.parse(redPayload);
 assert.ok(!blueView.tanks.some(t=>t.id===red.id));
 assert.ok(redView.tanks.some(t=>t.id===red.id));
});


test('damage hitboxes are 20% larger while snapshots and rendering radii stay unchanged',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'striker'}),b=g.join({code:a.code,type:'bulwark'});
 const {room:r,t}=g.session(a.token),target=g.session(b.token).t;
 r.walls=[];r.structures=[];
 Object.assign(target,{x:500,y:400});Object.assign(t,{x:300,y:target.y+target.radius*1.1+3,angle:0});
 const visualRadius=target.radius,expectedHp=target.hp;
 assert.equal(g.fire(r,t,0,{damage:7,speed:760,radius:3,range:500}),true);
 for(let i=0;i<30&&target.hp===expectedHp;i++)g.step(1/30);
 assert.equal(target.hp,expectedHp-7,'a shot grazing the enlarged 20% hitbox should connect');
 assert.equal(target.radius,visualRadius,'the authoritative visual radius must remain unchanged');
 assert.equal(g.snapshot(r,t.id).tanks.find(x=>x.id===target.id).radius,visualRadius,'snapshot radius must remain unchanged for rendering');
});


test('match progression starts fresh, rewards enemy minions and scales level stats',()=>{
 const g=new Game(),a=g.join({mode:'solo',minorSkill:'shield'}),{room:r,t}=g.session(a.token);
 assert.equal(t.gold,0);assert.equal(t.level,0);assert.equal(t.xp,0);assert.equal(t.minorSkill,'shield');
 t.x=600;t.y=500;t.xp=t.xpToNext-8;const baseHp=TANKS[t.type].hp;const minion={id:'reward-minion',kind:'minion',team:'red',hp:1,maxHp:1,radius:10,x:800,y:400};
 g.damage(r,minion,5,t);
 assert.equal(t.gold,BALANCE.progression.rewards.minion.gold);assert.equal(t.level,1);assert.equal(t.maxHp,baseHp*1.05);assert.equal(t.hp,t.maxHp);
 const enemy=g.addTank(r,'Enemy','bulwark','red');Object.assign(enemy,{x:800,y:500});const before=enemy.hp;
 t.level=2;g.damage(r,enemy,10,t);assert.equal(enemy.hp,before-10*(1+2*BALANCE.progression.damagePerLevel));
});

test('universal minor skills heal, speed up, dash and retain a refreshable shield',()=>{
 const g=new Game(),a=g.join({mode:'solo'}),{room:r,t}=g.session(a.token);t.x=650;t.y=500;
 t.minorSkill='heal';t.hp-=40;assert.equal(g.useMinorSkill(r,t),true);assert.equal(t.hp,Math.min(t.maxHp,t.maxHp-10));assert.equal(t.minorCd,20);assert.equal(g.useMinorSkill(r,t),false);
 t.minorCd=0;t.minorSkill='speed';assert.equal(g.useMinorSkill(r,t),true);assert.equal(t.minorSpeed,3);
 t.minorCd=0;t.minorSkill='dash';t.angle=0;const x=t.x;assert.equal(g.useMinorSkill(r,t),true);assert.ok(t.x>x);
 t.minorCd=0;t.minorSkill='shield';assert.equal(g.useMinorSkill(r,t),true);assert.equal(t.shield,30);g.step(.1);assert.equal(t.shield,30,'minor shield must not expire on the next tick');
 t.minorCd=0;g.useMinorSkill(r,t);assert.equal(t.shield,30,'reusing the skill refreshes an unbroken shield to 30');
 const enemy={id:'enemy-source',team:'red'};g.damage(r,t,40,enemy);assert.equal(t.shield,0);assert.equal(t.permanentShield,false);
});

test('recall channels for five seconds, teleports to spawn and cancels on movement or damage',()=>{
 const g=new Game(),a=g.join({mode:'solo'}),{room:r,t}=g.session(a.token);const origin={x:t.x,y:t.y};
 g.input(a.token,{recall:true});g.step();assert.ok(t.recall>0);g.input(a.token,{});
 for(let i=0;i<152;i++)g.step();assert.equal(t.recall,0);assert.ok(Math.hypot(t.x-origin.x,t.y-origin.y)>1);const zone=r.healingZones.find(z=>z.team===t.team);assert.ok(Math.hypot(t.x-zone.x,t.y-zone.y)<=zone.radius-t.radius,'recall lands fully inside the allied healing zone');
 g.input(a.token,{recall:true});g.step();assert.ok(t.recall>0);g.input(a.token,{x:1});g.step();assert.equal(t.recall,0,'movement cancels channel');
 g.input(a.token,{recall:true});g.step();assert.ok(t.recall>0);g.damage(r,t,1,{id:'enemy',team:'red'});assert.equal(t.recall,0,'taking damage cancels channel');
});


test('Siege minion waves spawn 50 percent less frequently',()=>{
 const g=new Game(),a=g.join({mode:'siege',botCount:0}),b=g.join({code:a.code}),{room:r}=g.session(a.token);
 assert.equal(r.wave,1);assert.equal(r.waveTimer,36);
 g.updateUnits(r,35.9);assert.equal(r.wave,1);
 g.updateUnits(r,.11);assert.equal(r.wave,2);
 assert.equal(r.waveTimer,36);
});
test('tank respawn delay scales by deaths and respawns inside allied healing zone',()=>{
 const g=new Game(),a=g.join({mode:'pvp'}),b=g.join({code:a.code});
 const {room:r,t}=g.session(a.token),enemy=g.session(b.token).t,enemyZone=r.healingZones.find(z=>z.team===enemy.team);
 enemy.x=enemyZone.x+enemyZone.radius+100;enemy.y=enemyZone.y;
 g.damage(r,t,999,enemy);assert.equal(t.deaths,1);assert.equal(t.respawn,4.5);
 t.hp=1;g.damage(r,t,999,enemy);assert.equal(t.deaths,2);assert.equal(t.respawn,6);
 t.respawn=1/30;g.step();assert.equal(t.hp,t.maxHp);
 const zone=r.healingZones.find(z=>z.team===t.team);
 assert.ok(Math.hypot(t.x-zone.x,t.y-zone.y)<=zone.radius-t.radius,'respawn lands fully inside the allied healing zone');
});

test('healing zones heal continuously to full with a ten-second cooldown from activation',()=>{
 const g=new Game(),a=g.join({mode:'solo'}),{room:r,t}=g.session(a.token),zone=r.healingZones.find(z=>z.team===t.team);
 t.x=zone.x;t.y=zone.y;t.hp=t.maxHp-50;r.clock=1;g.updateHealing(r,1);assert.equal(t.hp,t.maxHp-30);assert.equal(t.healReadyAt,11);
 r.clock=2;g.updateHealing(r,1);assert.equal(t.hp,t.maxHp-10,'healing continues after the first second');
 r.clock=2.5;g.updateHealing(r,.5);assert.equal(t.hp,t.maxHp,'healing stops automatically at full HP');
 t.hp=t.maxHp-10;r.clock=10.9;g.updateHealing(r,.1);assert.equal(t.hp,t.maxHp-10,'cooldown is measured from the initial activation');
 r.clock=11;g.updateHealing(r,.5);assert.equal(t.hp,t.maxHp,'a new activation is allowed at ten seconds');
 t.hp=t.maxHp;r.clock=22;const ready=t.healReadyAt;g.updateHealing(r,1);assert.equal(t.healReadyAt,ready,'full-health units do not activate or consume a healing cooldown');
 const enemy=g.addTank(r,'Enemy','bulwark','red');enemy.hp=enemy.maxHp;g.damage(r,enemy,20,t);assert.equal(enemy.hp,enemy.maxHp,'attacks from inside the healing zone are suppressed');
 t.x=zone.x+zone.radius+30;g.damage(r,enemy,20,t);assert.equal(enemy.hp,enemy.maxHp-20,'attacks work after leaving the zone');
});


test('store upgrades stack to 15 levels, charge per purchase and reset on rematch',()=>{
 const g=new Game(),a=g.join({mode:'solo'}),{room:r,t}=g.session(a.token);g.startRound(r);t.gold=10000;
 assert.equal(g.buyItem(a.token,'edge').gold,9900);assert.equal(t.itemDamageMultiplier,1.02);assert.equal(t.itemLevels.edge,1);
 for(let i=1;i<15;i++)g.buyItem(a.token,'edge');assert.ok(Math.abs(t.itemDamageMultiplier-1.30)<1e-9);assert.equal(t.itemLevels.edge,15);
 assert.throws(()=>g.buyItem(a.token,'edge'),/cấp tối đa/);
 assert.equal(g.buyItem(a.token,'reactor').gold,8380);assert.equal(t.maxHp,TANKS[t.type].hp+10);
 assert.equal(t.itemLevels.reactor,1);assert.deepEqual(g.snapshot(r,t.id).tanks.find(x=>x.id===t.id).itemLevels,t.itemLevels);
 g.finishRound(r,'blue');g.rematch(a.token);assert.deepEqual(t.items,[]);assert.deepEqual(t.itemLevels,{edge:0,plating:0,boots:0,reactor:0});assert.equal(t.itemDamageMultiplier,1);assert.equal(t.itemDamageReduction,0);assert.equal(t.itemSpeedMultiplier,1);assert.equal(t.gold,0);
});
test('store defense and mobility upgrades apply 2 percent per level',()=>{
 const g=new Game(),a=g.join({mode:'pvp'}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token),enemy=g.session(b.token).t;g.startRound(r);t.gold=500;
 g.buyItem(a.token,'plating');g.buyItem(a.token,'plating');g.buyItem(a.token,'boots');assert.equal(t.itemDamageReduction,.04);assert.equal(t.itemSpeedMultiplier,1.02);
 const hp=t.hp;g.damage(r,t,20,{id:'attacker',team:enemy.team});assert.equal(t.hp,hp-19.2);
});
test('Mortar shell snapshots expose a persistent warning radius for skill telegraph',()=>{
 const g=new Game(),a=g.join({mode:'pvp',type:'mortar'}),b=g.join({code:a.code}),{room:r,t}=g.session(a.token);g.startRound(r);r.walls=[];
 assert.equal(g.cast(r,t,0,{aimX:t.x+100,aimY:t.y}),true);const shell=g.snapshot(r,t.id).shells[0];assert.ok(shell.radius>0);assert.ok(shell.life>0);assert.ok(shell.total>0);
});
