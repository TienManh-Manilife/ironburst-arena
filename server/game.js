import {randomUUID,randomBytes} from 'node:crypto';
import {WIDTH,HEIGHT,TICK_RATE,MAX_PLAYERS,MAX_BOTS,TANKS,MODES,DIFFICULTIES,ARENAS,SPAWNS,arenaFor,structuresFor} from '../public/config.js';
export {WIDTH,HEIGHT,TICK_RATE,MAX_PLAYERS};
export const MATCH_RULES=MODES,WALLS=ARENAS.foundry.walls;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),num=(v,d=0)=>Number.isFinite(v)?v:d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), angleTo=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const opposite=team=>team==='blue'?'red':'blue', teamMode=m=>m==='pvp'||m==='siege';
const neutral=(angle=0)=>({x:0,y:0,angle,fire:false,dash:false,q:false,e:false});
const rectHit=(x,y,r,w)=>Math.hypot(x-clamp(x,w.x,w.x+w.w),y-clamp(y,w.y,w.y+w.h))<=r;
function wallHit(room,x,y,r){return x<r+20||x>WIDTH-r-20||y<r+20||y>HEIGHT-r-20||room.walls.some(w=>rectHit(x,y,r,w))}
function worldHit(room,x,y,r){return wallHit(room,x,y,r)||room.structures.some(s=>s.hp>0&&Math.hypot(x-s.x,y-s.y)<r+s.radius)}
function lineOfSight(room,a,b,r=2){
  const n=Math.max(1,Math.ceil(dist(a,b)/18));
  for(let i=1;i<n;i++)if(wallHit(room,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,r))return false;
  return true;
}
function spawn(room,team,radius){
 const side=x=>team==='blue'?x<600:x>=600;
 const free=(x,y)=>side(x)&&!worldHit(room,x,y,radius)&&![...room.tanks.values()].some(t=>t.hp>0&&Math.hypot(t.x-x,t.y-y)<radius+t.radius+8);
 const safe=SPAWNS.filter(([x,y])=>free(x,y));
 if(safe.length){const [x,y]=safe[Math.floor(Math.random()*safe.length)];return {x,y}}
 const candidates=[];
 for(let y=55;y<HEIGHT-50;y+=55)for(let x=55;x<WIDTH-50;x+=55)if(free(x,y))candidates.push({x,y});
 return candidates.length?candidates[Math.floor(Math.random()*candidates.length)]:null;
}
const CELL=40, NX=Math.floor(WIDTH/CELL), NY=Math.floor(HEIGHT/CELL);
const cellPoint=i=>({x:(i%NX+.5)*CELL,y:(Math.floor(i/NX)+.5)*CELL});
const nodeOf=(x,y)=>clamp(Math.floor(y/CELL),0,NY-1)*NX+clamp(Math.floor(x/CELL),0,NX-1);
// A* on a coarse navigation grid, including static geometry. Recomputed on a bot's reaction cadence, not every tick.
export function findPath(room,from,to,radius){
 const start=nodeOf(from.x,from.y),goal=nodeOf(to.x,to.y);
 const isFree=i=>{const p=cellPoint(i);return !worldHit(room,p.x,p.y,radius+2)};
 const heuristic=i=>Math.hypot(i%NX-goal%NX,Math.floor(i/NX)-Math.floor(goal/NX));
 const queue=[start],g=new Map([[start,0]]),parent=new Map(),closed=new Set();
 let best=start,loops=0;
 while(queue.length&&loops++<700){
   queue.sort((a,b)=>(g.get(a)+heuristic(a))-(g.get(b)+heuristic(b)));
   const i=queue.shift();if(closed.has(i))continue;closed.add(i);
   if(heuristic(i)<heuristic(best))best=i;
   if(i===goal)break;
   const x=i%NX,y=Math.floor(i/NX);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const xx=x+dx,yy=y+dy;if(xx<0||xx>=NX||yy<0||yy>=NY)continue;
     const next=yy*NX+xx;if(closed.has(next)||!isFree(next))continue;
     const cost=g.get(i)+1;if(cost<(g.get(next)??Infinity)){g.set(next,cost);parent.set(next,i);queue.push(next)}
   }
 }
 if(best===start)return [];
 const path=[];for(let n=best;n!==start;n=parent.get(n)){path.push(cellPoint(n));if(!parent.has(n))return []}
 return path.reverse();
}
export function safeName(v){return typeof v==='string'?v.trim().slice(0,20)||'Pilot':'Pilot'}
export function normalizeInput(v={}){
 if(!v||typeof v!=='object')return neutral();
 let x=clamp(num(v.x),-1,1),y=clamp(num(v.y),-1,1);
 const n=Math.hypot(x,y);if(n>1){x/=n;y/=n}
 return {x,y,angle:num(v.angle)%(Math.PI*2),fire:v.fire===true,dash:v.dash===true,q:v.q===true,e:v.e===true};
}
function normalizeRoomSettings(mode,count,difficulty){
 const defaultBots=MODES[mode].defaultBots;
 const botCount=clamp(Number.isFinite(count)?Math.floor(count):defaultBots,teamMode(mode)?0:1,MAX_BOTS);
 return {botCount,difficulty:Object.hasOwn(DIFFICULTIES,difficulty)?difficulty:'normal'};
}
export class Game{
 constructor(){this.rooms=new Map();this.sessions=new Map();this.eventId=0}
 createRoom(mode='solo',botCount,difficulty){
  if(!Object.hasOwn(MODES,mode))throw Error('Invalid mode');
  let code;do{code=randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(this.rooms.has(code));
  const arena=arenaFor(mode),settings=normalizeRoomSettings(mode,botCount,difficulty);
  const room={code,mode,...settings,arena,walls:ARENAS[arena].walls,structures:structuresFor(mode),tanks:new Map(),bullets:[],mines:[],effects:[],score:{blue:0,red:0},tick:0,ownerId:null,phase:'waiting',remaining:MODES[mode].duration,winner:null,round:0};
  this.rooms.set(code,room);
  const types=Object.keys(TANKS);
  for(let i=0;i<room.botCount;i++)this.addTank(room,'BOT '+(i+1),types[i%types.length],teamMode(mode)?(i%2?'blue':'red'):'red',true);
  return room;
 }
 addTank(room,name,type,team,bot=false){
  if(!Object.hasOwn(TANKS,type))type='striker';
  const def=TANKS[type],position=spawn(room,team,def.radius);if(!position)throw Error('No free spawn position');
  const t={id:randomUUID(),name:safeName(name),type,team,bot,...position,hp:def.hp,maxHp:def.hp,radius:def.radius,angle:team==='blue'?0:Math.PI,body:team==='blue'?0:Math.PI,
   kills:0,deaths:0,fireCd:0,dashCd:0,dashTime:0,skillCd:[0,0],shield:0,shieldTime:0,boost:0,slow:0,respawn:0,input:neutral(),lastInput:Date.now(),lastSeen:Date.now(),botTurn:0,botThink:0,path:[],pathIndex:0,botIntent:neutral(),vx:0,vy:0};
  room.tanks.set(t.id,t);return t;
 }
 humans(room){return [...room.tanks.values()].filter(t=>!t.bot)}
 canStart(room){return teamMode(room.mode)?this.humans(room).length>0&&[...room.tanks.values()].some(t=>t.team==='blue')&&[...room.tanks.values()].some(t=>t.team==='red'):this.humans(room).length>0}
 join({code,mode='solo',name,type='striker',botCount,difficulty}={}){
  if(code!=null&&typeof code!=='string')throw Error('Invalid room code');
  const room=code?this.rooms.get(code.toUpperCase().trim()):this.createRoom(mode,botCount,difficulty);
  if(!room)throw Error('Room not found');
  const humans=this.humans(room);if((room.mode==='solo'&&humans.length)||humans.length>=MAX_PLAYERS)throw Error('Room is full');
  const all=[...room.tanks.values()];let team='blue';
  if(teamMode(room.mode)){
    const blue=all.filter(t=>t.team==='blue').length,red=all.length-blue;
    if(blue>red)team='red';
    else if(blue===red&&humans.filter(t=>t.team==='blue').length>humans.filter(t=>t.team==='red').length)team='red';
  }
  const t=this.addTank(room,name,type,team),token=randomUUID();this.sessions.set(token,{room,t});
  if(!room.ownerId)room.ownerId=t.id;
  if(room.phase==='waiting'&&this.canStart(room))this.startRound(room);
  return {token,id:t.id,code:room.code,mode:room.mode};
 }
 session(token){return this.sessions.get(token)}
 input(token,input){const s=this.session(token);if(!s)return false;s.t.input=normalizeInput(input);s.t.lastInput=s.t.lastSeen=Date.now();return true}
 roomsList(){return [...this.rooms.values()].filter(r=>r.mode!=='solo'&&this.humans(r).length<MAX_PLAYERS).map(r=>({code:r.code,mode:r.mode,humans:this.humans(r).length,maxPlayers:MAX_PLAYERS,botCount:r.botCount,difficulty:r.difficulty,phase:r.phase}));}
 resetTank(room,t){
   const position=spawn(room,t.team,t.radius);if(position)Object.assign(t,position);
   Object.assign(t,{hp:position?t.maxHp:0,respawn:position?0:1,angle:t.team==='blue'?0:Math.PI,body:t.team==='blue'?0:Math.PI,fireCd:.4,dashCd:0,dashTime:0,skillCd:[0,0],shield:0,shieldTime:0,boost:0,slow:0,input:neutral(),botTurn:0,botThink:0,path:[],pathIndex:0,botIntent:neutral(),vx:0,vy:0});
 }
 startRound(room){
  Object.assign(room,{phase:'playing',remaining:MODES[room.mode].duration,winner:null,score:{blue:0,red:0},bullets:[],mines:[],effects:[],structures:structuresFor(room.mode)});room.round++;
  const all=[...room.tanks.values()];for(const t of all)t.hp=0;
  for(const t of all){this.resetTank(room,t);t.kills=t.deaths=0}
 }
 finishRound(room,winner){room.phase='finished';room.winner=winner;room.bullets=[];room.mines=[];for(const t of room.tanks.values())t.input=neutral(t.angle)}
 rematch(token){const s=this.session(token);if(!s)throw Error('Invalid session');if(s.room.ownerId!==s.t.id)throw Error('Only the room host can start a new round');if(s.room.phase!=='finished')throw Error('Round is not finished');if(!this.canStart(s.room))throw Error('Waiting for an opponent');this.startRound(s.room);return true}
 leave(token){
  const s=this.session(token);if(!s)return false;const {room,t}=s;room.tanks.delete(t.id);this.sessions.delete(token);
  const humans=this.humans(room);if(!humans.length){this.rooms.delete(room.code);return true}
  if(room.ownerId===t.id)room.ownerId=humans[0].id;
  if(teamMode(room.mode)&&room.phase==='playing'&&!this.canStart(room)){room.phase='waiting';room.winner=null;room.bullets=[];room.mines=[];room.effects=[]}
  return true;
 }
 effect(room,kind,x,y,team,life=.35,extra={}){room.effects.push({id:++this.eventId,kind,x,y,team,life,total:life,...extra});if(room.effects.length>250)room.effects.shift()}
 move(room,t,dx,dy){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8)),x0=t.x,y0=t.y;
  const allow=(x,y)=>!worldHit(room,x,y,t.radius)&&![...room.tanks.values()].some(o=>o.id!==t.id&&o.hp>0&&Math.hypot(x-o.x,y-o.y)<t.radius+o.radius-2);
  for(let k=0;k<n;k++){const x=t.x+dx/n,y=t.y+dy/n;if(allow(x,t.y))t.x=x;if(allow(t.x,y))t.y=y}return Math.hypot(t.x-x0,t.y-y0);
 }
 fire(room,t,angle,{damage=TANKS[t.type]?.damage??12,speed=670,life=1.1,radius=3,kind='shell',slow=0}={}){
  if(room.bullets.length>=400)return false;
  const x=t.x+Math.cos(angle)*(t.radius+radius+8),y=t.y+Math.sin(angle)*(t.radius+radius+8);
  if(wallHit(room,x,y,radius))return false;
  room.bullets.push({id:randomUUID(),owner:t.id,team:t.team,x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life,damage,radius,kind,slow});this.effect(room,'shot',x,y,t.team,.15,{angle,projectile:kind});return true;
 }
 damage(room,target,amount,source,slow=0){
  if(target.hp<=0||target.team===source.team)return;
  if(target.kind==='core'&&room.structures.some(s=>s.team===target.team&&s.kind==='tower'&&s.hp>0)){this.effect(room,'shield',target.x,target.y,target.team,.3);return}
  let value=amount;
  if(!target.kind&&target.shield>0){const used=Math.min(target.shield,value);target.shield-=used;value-=used;this.effect(room,'shield',target.x,target.y,target.team,.2)}
  target.hp=Math.max(0,target.hp-value);
  if(!target.kind&&slow)target.slow=Math.max(target.slow,slow);
  this.effect(room,'hit',target.x,target.y,source.team,.23,{damage:value});
  if(target.hp===0){
    this.effect(room,'explosion',target.x,target.y,target.team,.7,{size:target.kind?1.8:1});
    if(target.kind){if(target.kind==='core')this.finishRound(room,source.team);return}
    target.deaths++;target.respawn=3;room.score[source.team]++;const owner=room.tanks.get(source.owner??source.id);if(owner)owner.kills++;
  }
 }
 cast(room,t,index){
  if(t.hp<=0||t.skillCd[index]>0)return false;const def=TANKS[t.type],team=t.team;
  t.skillCd[index]=def.skills[index].cd;
  if(t.type==='striker'){
    if(index===0){for(const a of [-.20,0,.20])this.fire(room,t,t.angle+a,{damage:15,speed:730,kind:'plasma'});this.effect(room,'salvo',t.x,t.y,team,.38)}
    else{t.boost=3;this.effect(room,'boost',t.x,t.y,team,.8)}
  }else if(t.type==='bulwark'){
    if(index===0){t.shield=55;t.shieldTime=4;this.effect(room,'shield',t.x,t.y,team,.6)}
    else{this.effect(room,'shock',t.x,t.y,team,.5,{size:120});for(const o of room.tanks.values())if(o.team!==team&&dist(t,o)<120&&lineOfSight(room,t,o))this.damage(room,o,26,t,1.4)}
  }else if(t.type==='scout'){
    if(index===0){this.effect(room,'dash',t.x,t.y,team,.48);this.move(room,t,Math.cos(t.angle)*135,Math.sin(t.angle)*135);this.effect(room,'dash',t.x,t.y,team,.48)}
    else if(room.mines.length<64){room.mines.push({id:randomUUID(),owner:t.id,team,x:t.x,y:t.y,life:12,arm:.6,radius:50});this.effect(room,'mine',t.x,t.y,team,.4)}
  }else if(t.type==='warden'){
    if(index===0){this.effect(room,'heal',t.x,t.y,team,.65,{size:145});for(const o of room.tanks.values())if(o.team===team&&o.hp>0&&dist(o,t)<=145)o.hp=Math.min(o.maxHp,o.hp+27)}
    else this.fire(room,t,t.angle,{damage:31,speed:860,kind:'frost',slow:2,life:1.15});
  }
  return true;
 }
 botInput(room,t,dt){
  const cfg=DIFFICULTIES[room.difficulty];t.botThink-=dt;t.botTurn+=dt;
  if(t.botThink<=0){
    t.botThink=cfg.reaction;
    const enemies=[...room.tanks.values()].filter(o=>o.team!==t.team&&o.hp>0).sort((a,b)=>dist(t,a)-dist(t,b));
    const structures=room.structures.filter(o=>o.team!==t.team&&o.hp>0&&!(o.kind==='core'&&room.structures.some(s=>s.team===o.team&&s.kind==='tower'&&s.hp>0))).sort((a,b)=>dist(t,a)-dist(t,b));
    const near=enemies.find(o=>dist(o,t)<cfg.range&&lineOfSight(room,t,o));
    const target=near??(room.mode==='siege'&&structures.length?structures[0]:enemies[0]);
    if(!target){t.botIntent=neutral(t.angle);t.path=[];return t.botIntent}
    const d=dist(t,target),visible=lineOfSight(room,t,target),aim=angleTo(t,{x:target.x+(room.difficulty==='hard'?(target.vx||0)*Math.min(.45,d/670):0),y:target.y+(room.difficulty==='hard'?(target.vy||0)*Math.min(.45,d/670):0)})+(Math.random()-.5)*cfg.aimError;
    t.path=visible?[]:findPath(room,t,target,t.radius);t.pathIndex=0;
    const damaged=t.hp<t.maxHp*.65,skill=cfg.skill&&visible;
    t.botIntent={target,aim,fire:visible&&d<cfg.range,q:skill&&(t.type==='warden'?damaged:t.type==='bulwark'?d<230:t.type==='scout'?d>210:d<430),e:skill&&(t.type==='bulwark'?d<115:t.type==='scout'?d<125:d<430)};
  }
  const i=t.botIntent,target=i.target;if(!target||target.hp<=0)return neutral(t.angle);
  const a=angleTo(t,target),d=dist(t,target),wp=t.path[t.pathIndex];
  if(wp&&dist(t,wp)<24)t.pathIndex++;
  const next=t.path[t.pathIndex];let x,y;
  if(next){const b=angleTo(t,next);x=Math.cos(b);y=Math.sin(b)}
  else{const desired=target.kind?170:205;const approach=d>desired+35?1:d<desired-50?-.75:0;const strafe=Math.sin(t.botTurn*1.7+(t.id.charCodeAt(0)%7))*cfg.strafe;x=Math.cos(a)*approach-Math.sin(a)*strafe;y=Math.sin(a)*approach+Math.cos(a)*strafe;
   if(worldHit(room,t.x+x*42,t.y+y*42,t.radius)){x=-Math.sin(a);y=Math.cos(a);if(worldHit(room,t.x+x*42,t.y+y*42,t.radius)){x=-x;y=-y}}
  }
  return normalizeInput({x,y,angle:i.aim,fire:i.fire,q:i.q,e:i.e,dash:room.difficulty==='hard'&&d>350&&!!next});
 }
 updateStructures(room,dt){
  for(const s of room.structures){
   if(!s.hp)continue;s.fireCd=Math.max(0,s.fireCd-dt);
   if(s.fireCd>0)continue;
   const target=[...room.tanks.values()].filter(t=>t.team!==s.team&&t.hp>0&&dist(t,s)<(s.kind==='core'?195:235)&&lineOfSight(room,s,t)).sort((a,b)=>dist(a,s)-dist(b,s))[0];
   if(target){this.fire(room,s,angleTo(s,target),{damage:s.kind==='core'?17:15,speed:560,radius:4,kind:'tower',life:.72});s.fireCd=1.05}
  }
 }
 step(dt=1/TICK_RATE,now=Date.now()){
  for(const [token,s]of this.sessions)if(now-s.t.lastSeen>45000)this.leave(token);
  for(const room of this.rooms.values()){
   room.tick++;room.effects=room.effects.filter(e=>(e.life-=dt)>0);if(room.phase!=='playing')continue;
   room.remaining=Math.max(0,room.remaining-dt);
   for(const t of room.tanks.values()){
    const def=TANKS[t.type];if(t.hp<=0){t.respawn-=dt;if(t.respawn<=0)this.resetTank(room,t);continue}
    const i=t.bot?this.botInput(room,t,dt):now-t.lastInput>350?neutral(t.angle):t.input;
    for(const key of ['fireCd','dashCd','dashTime','shieldTime','boost','slow'])t[key]=Math.max(0,t[key]-dt);
    if(t.shieldTime===0)t.shield=0;t.skillCd=t.skillCd.map(cd=>Math.max(0,cd-dt));t.angle=i.angle;
    if(i.q)this.cast(room,t,0);if(i.e)this.cast(room,t,1);
    if(i.dash&&t.dashCd===0&&(i.x||i.y)){t.dashCd=5;t.dashTime=.16;this.effect(room,'dash',t.x,t.y,t.team,.3)}
    const speed=def.speed*(t.dashTime?2.6:1)*(t.boost?1.15:1)*(t.slow?.6:1),ox=t.x,oy=t.y;
    if(i.x||i.y){t.body=Math.atan2(i.y,i.x);this.move(room,t,i.x*speed*dt,i.y*speed*dt)}
    t.vx=(t.x-ox)/dt;t.vy=(t.y-oy)/dt;
    if(i.fire&&t.fireCd===0){this.fire(room,t,t.angle);t.fireCd=def.cooldown*(t.boost?.6:1)}
   }
   this.updateStructures(room,dt);
   const remaining=[];
   for(const b of room.bullets){
    if(room.phase!=='playing')break;b.life-=dt;if(b.life<=0)continue;
    let hit=false;const steps=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*dt/8));
    for(let j=0;j<steps&&!hit;j++){
     b.x+=b.vx*dt/steps;b.y+=b.vy*dt/steps;
     if(wallHit(room,b.x,b.y,b.radius)){hit=true;break}
     const target=[...room.structures,...room.tanks.values()].find(t=>t.team!==b.team&&t.hp>0&&dist(t,b)<t.radius+b.radius);
     if(target){hit=true;this.damage(room,target,b.damage,b,b.slow)}
    }
    if(hit)this.effect(room,'impact',b.x,b.y,b.team,.2);else remaining.push(b);
   }
   room.bullets=room.phase==='playing'?remaining:[];
   room.mines=room.mines.filter(m=>{
     m.life-=dt;m.arm-=dt;if(m.life<=0||room.phase!=='playing')return false;
     const target=[...room.tanks.values()].find(t=>t.hp>0&&t.team!==m.team&&dist(t,m)<m.radius);
     if(m.arm<=0&&target){this.effect(room,'shock',m.x,m.y,m.team,.45,{size:68});for(const t of room.tanks.values())if(t.team!==m.team&&dist(m,t)<68)this.damage(room,t,32,m,1);return false}
     return true;
   });
   if(room.phase!=='playing')continue;
   const rules=MODES[room.mode];
   if(room.mode==='siege'){
    if(room.remaining<=0){
     const hp=team=>room.structures.filter(s=>s.team===team).reduce((sum,s)=>sum+s.hp,0);
     const b=hp('blue'),r=hp('red');this.finishRound(room,b===r?(room.score.blue===room.score.red?'draw':room.score.blue>room.score.red?'blue':'red'):b>r?'blue':'red');
    }
   }else if(room.remaining<=0||room.score.blue>=rules.blue||room.score.red>=rules.red){
    const b=room.score.blue/rules.blue,r=room.score.red/rules.red;this.finishRound(room,b===r?'draw':b>r?'blue':'red');
   }
  }
 }
 snapshot(room){
  return {code:room.code,mode:room.mode,botCount:room.botCount,difficulty:room.difficulty,arena:room.arena,tick:room.tick,score:room.score,ownerId:room.ownerId,phase:room.phase,remaining:room.remaining,winner:room.winner,round:room.round,rules:MODES[room.mode],
   tanks:[...room.tanks.values()].map(({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius,skillCd,shield,boost,slow})=>({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius,skillCd,shield,boost,slow})),
   bullets:room.bullets.map(({id,x,y,team,vx,vy,radius,kind})=>({id,x,y,team,vx,vy,radius,kind})),structures:room.structures,mines:room.mines.map(({id,x,y,team,arm})=>({id,x,y,team,arm})),effects:room.effects,world:{width:WIDTH,height:HEIGHT,walls:room.walls}};
 }
}
