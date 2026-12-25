import {randomUUID,randomBytes} from 'node:crypto';
import {WIDTH,HEIGHT,TICK_RATE,MAX_PLAYERS,MAX_BOTS,TANKS,MODES,DIFFICULTIES,ARENAS,arenaFor,structuresFor,LANES,WAVE_INTERVAL,WAVE_SIZE,MAX_MINIONS,JUNGLE_RESPAWN,neutralFor,coreProtected,tankRange,attackRange,SPEED_FACTOR,SHOT_RANGE_FLASH,BALANCE} from '../public/config.js';
export {WIDTH,HEIGHT,TICK_RATE,MAX_PLAYERS};
export const MATCH_RULES=MODES,WALLS=ARENAS.foundry.walls;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),num=(v,d=0)=>Number.isFinite(v)?v:d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), angleTo=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
// Damage collision radius is intentionally separate from the visual/movement radius.
const hurtRadius=o=>Math.max(0,(o.radius||0)*1.2);
const damageReach=(a,b,range)=>dist(a,b)<=range+Math.max(0,hurtRadius(b)-(b.radius||0));
const opposite=team=>team==='blue'?'red':'blue', teamMode=m=>m==='pvp'||m==='siege';
const MINOR_SKILLS=new Set(['heal','speed','dash','shield']);
function zoneFor(room,team){return room.healingZones?.find(z=>z.team===team)}
function insideZone(room,team,x,y){const z=zoneFor(room,team);return !!z&&Math.hypot(x-z.x,y-z.y)<=z.radius}
const neutral=(angle=0)=>({x:0,y:0,angle,fire:false,dash:false,q:false,e:false,r:false});
const rectHit=(x,y,r,w)=>Math.hypot(x-clamp(x,w.x,w.x+w.w),y-clamp(y,w.y,w.y+w.h))<=r;
function wallHit(room,x,y,r){return x<r+20||x>room.width-r-20||y<r+20||y>room.height-r-20||room.walls.some(w=>rectHit(x,y,r,w))}
function worldHit(room,x,y,r){return wallHit(room,x,y,r)||room.structures.some(s=>s.hp>0&&Math.hypot(x-s.x,y-s.y)<r+s.radius)}
function lineOfSight(room,a,b,r=2){
  const n=Math.max(1,Math.ceil(dist(a,b)/18));
  for(let i=1;i<n;i++)if(wallHit(room,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,r))return false;
  return true;
}
function spawn(room,team,radius){
 const map=ARENAS[room.arena],base=map.bases[team];
 // Spawn near allied base rather than scattering players across the larger battlefield.
 const free=(x,y)=>!worldHit(room,x,y,radius)&&![...room.tanks.values()].some(t=>t.hp>0&&Math.hypot(t.x-x,t.y-y)<radius+t.radius+8);
 const candidates=[];
 for(let ring=room.mode==='siege'?110:60;ring<=390;ring+=54){
   for(let angle=0;angle<Math.PI*2;angle+=.40){
     const x=base[0]+Math.cos(angle)*ring,y=base[1]+Math.sin(angle)*ring;
     if(free(x,y))candidates.push({x,y});
   }
   if(candidates.length>=16)break;
 }
 return candidates.length?candidates[Math.floor(Math.random()*candidates.length)]:null;
}
function spawnInHealingZone(room,team,radius){
 const zone=zoneFor(room,team);
 if(!zone)return spawn(room,team,radius);
 const safe=[],free=[];
 for(let ring=12;ring<=zone.radius-radius-4;ring+=12){
  for(let angle=0;angle<Math.PI*2;angle+=.25){
   const x=zone.x+Math.cos(angle)*ring,y=zone.y+Math.sin(angle)*ring;
   if(Math.hypot(x-zone.x,y-zone.y)>zone.radius-radius||worldHit(room,x,y,radius))continue;
   const p={x,y};safe.push(p);
   if(![...room.tanks.values()].some(t=>t.hp>0&&Math.hypot(t.x-x,t.y-y)<radius+t.radius+8))free.push(p);
  }
 }
 const choices=free.length?free:safe;
 return choices.length?choices[Math.floor(Math.random()*choices.length)]:{x:zone.x,y:zone.y};
}
const CELL=55;
// A* with a binary heap and bounded expansion; room-dependent dimensions.
export function findPath(room,from,to,radius){
 const nx=Math.ceil(room.width/CELL),ny=Math.ceil(room.height/CELL),total=nx*ny;
 const point=i=>({x:(i%nx+.5)*CELL,y:(Math.floor(i/nx)+.5)*CELL});
 const node=(x,y)=>clamp(Math.floor(y/CELL),0,ny-1)*nx+clamp(Math.floor(x/CELL),0,nx-1);
 const start=node(from.x,from.y),goal=node(to.x,to.y),gx=goal%nx,gy=Math.floor(goal/nx);
 const heuristic=i=>Math.abs(i%nx-gx)+Math.abs(Math.floor(i/nx)-gy);
 const g=new Float64Array(total);g.fill(Infinity);g[start]=0;
 const parents=new Int32Array(total);parents.fill(-1);
 const closed=new Uint8Array(total),heap=[];
 function push(i,priority){let n=heap.length;heap.push([i,priority]);while(n>0){let p=(n-1)>>1;if(heap[p][1]<=priority)break;heap[n]=heap[p];n=p}heap[n]=[i,priority]}
 function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let k=i*2+1;if(k+1<heap.length&&heap[k+1][1]<heap[k][1])k++;if(heap[k][1]>=last[1])break;heap[i]=heap[k];i=k}heap[i]=last}return top[0]}
 push(start,heuristic(start));let best=start,loops=0;
 while(heap.length&&loops++<5000){
   const i=pop();if(closed[i])continue;closed[i]=1;
   if(heuristic(i)<heuristic(best))best=i;if(i===goal||heuristic(i)<=1&&worldHit(room,to.x,to.y,radius))break;
   const x=i%nx,y=Math.floor(i/nx);
   for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
     const xx=x+dx,yy=y+dy;if(xx<0||xx>=nx||yy<0||yy>=ny)continue;
     const next=yy*nx+xx,p=point(next);if(closed[next]||worldHit(room,p.x,p.y,radius+3))continue;
     const cost=g[i]+1;if(cost<g[next]){g[next]=cost;parents[next]=i;push(next,cost+heuristic(next))}
   }
 }
 if(best===start)return [];
 const path=[];for(let n=best;n!==start;n=parents[n]){if(n<0)return [];path.push(point(n))}
 return path.reverse();
}
function availableStructure(room,s){return s.hp>0&&!(s.kind==='core'&&coreProtected(room.structures,s.team))&&!(s.tier==='inner'&&room.structures.some(o=>o.team===s.team&&o.lane===s.lane&&o.tier==='outer'&&o.hp>0))}
function enemiesOf(room,t){return [...room.tanks.values(),...room.minions,...room.neutrals,...room.structures].filter(o=>o.hp>0&&o.team!==t.team&&o.id!==t.id)}
function angleLead(t,target,lead,speed=TANKS[t.type].basic.projectileSpeed*SPEED_FACTOR){
 const dx=target.x-t.x,dy=target.y-t.y,vx=(target.vx||0)*lead,vy=(target.vy||0)*lead;
 const a=vx*vx+vy*vy-speed*speed,b=2*(dx*vx+dy*vy),c=dx*dx+dy*dy;
 const disc=b*b-4*a*c;let time=Math.hypot(dx,dy)/speed;
 if(Math.abs(a)>1e-6&&disc>=0){const roots=[(-b-Math.sqrt(disc))/(2*a),(-b+Math.sqrt(disc))/(2*a)].filter(x=>x>0);if(roots.length)time=Math.min(...roots)}
 time=Math.min(.95/SPEED_FACTOR,time);
 return Math.atan2(dy+vy*time,dx+vx*time)
}
export function safeName(v){return typeof v==='string'?v.trim().slice(0,20)||'Pilot':'Pilot'}
export function normalizeInput(v={}){
 if(!v||typeof v!=='object')return neutral();
 let x=clamp(num(v.x),-1,1),y=clamp(num(v.y),-1,1);
 const n=Math.hypot(x,y);if(n>1){x/=n;y/=n}
 return {x,y,angle:num(v.angle)%(Math.PI*2),fire:v.fire===true,dash:v.dash===true,q:v.q===true,e:v.e===true,r:v.r===true,recall:v.recall===true,minor:v.minor===true,aimX:Number.isFinite(v.aimX)?v.aimX:null,aimY:Number.isFinite(v.aimY)?v.aimY:null};
}
const STORE_MAX_LEVEL=15;
const STORE_ITEMS=Object.freeze({
 edge:{name:'Plasma Edge',cost:100,damage:0.02,description:'+2% sát thương mỗi cấp'},
 plating:{name:'Aegis Plating',cost:100,reduction:0.02,description:'Giảm 2% sát thương nhận vào mỗi cấp'},
 boots:{name:'Vector Boots',cost:80,speed:0.02,description:'+2% tốc độ di chuyển mỗi cấp'},
 reactor:{name:'Core Reactor',cost:120,hp:10,description:'+10 HP tối đa và hiện tại mỗi cấp'},
});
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
  const room={code,mode,...settings,arena,width:ARENAS[arena].width,height:ARENAS[arena].height,walls:ARENAS[arena].walls,clock:0,healingZones:Object.entries(ARENAS[arena].bases).map(([team,[x,y]])=>({team,x:clamp(x+(team==='blue'?-76:76),BALANCE.progression.healZoneRadius+20,ARENAS[arena].width-BALANCE.progression.healZoneRadius-20),y:clamp(y,BALANCE.progression.healZoneRadius+20,ARENAS[arena].height-BALANCE.progression.healZoneRadius-20),radius:BALANCE.progression.healZoneRadius})),structures:structuresFor(mode),minions:[],neutrals:neutralFor(mode),drones:[],decoys:[],shells:[],wave:0,waveTimer:0,tanks:new Map(),bullets:[],mines:[],effects:[],score:{blue:0,red:0},tick:0,ownerId:null,phase:'waiting',remaining:MODES[mode].duration,winner:null,round:0};
  this.rooms.set(code,room);
  const types=Object.keys(TANKS);
  for(let i=0;i<room.botCount;i++)this.addTank(room,'BOT '+(i+1),types[i%types.length],teamMode(mode)?(i%2?'blue':'red'):'red',true);
  return room;
 }
 addTank(room,name,type,team,bot=false){
  if(!Object.hasOwn(TANKS,type))type='striker';
  const def=TANKS[type],position=spawn(room,team,def.radius);if(!position)throw Error('No free spawn position');
  const t={id:randomUUID(),name:safeName(name),type,team,bot,...position,hp:def.hp,maxHp:def.hp,radius:def.radius,minorSkill:'heal',minorCd:0,minorSpeed:0,permanentShield:false,shield:0,gold:0,xp:0,level:0,xpToNext:BALANCE.progression.xpBase,recall:0,recallTotal:0,healReadyAt:0,healUntil:0,angle:team==='blue'?0:Math.PI,body:team==='blue'?0:Math.PI,
   items:[],itemLevels:{edge:0,plating:0,boots:0,reactor:0},itemDamageMultiplier:1,itemDamageReduction:0,itemSpeedMultiplier:1,kills:0,deaths:0,fireCd:0,dashCd:0,dashTime:0,skillCd:[0,0,0],shield:0,shieldTime:0,guard:0,guardReduction:0,boost:0,rage:0,slow:0,pulseSlow:0,stun:0,armor:0,cloak:0,rangeFlash:0,scope:0,phase:0,overload:0,respawn:0,input:neutral(),lastInput:Date.now(),lastSeen:Date.now(),botTurn:0,botThink:0,path:[],pathIndex:0,pathTimer:0,pathTarget:null,skillThink:[0,0,0],botIntent:neutral(),vx:0,vy:0};
  room.tanks.set(t.id,t);return t;
 }
 humans(room){return [...room.tanks.values()].filter(t=>!t.bot)}
 canStart(room){return teamMode(room.mode)?this.humans(room).length>0&&[...room.tanks.values()].some(t=>t.team==='blue')&&[...room.tanks.values()].some(t=>t.team==='red'):this.humans(room).length>0}
 join({code,mode='solo',name,type='striker',minorSkill='heal',botCount,difficulty}={}){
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
  const t=this.addTank(room,name,type,team);t.minorSkill=MINOR_SKILLS.has(minorSkill)?minorSkill:'heal';const token=randomUUID();this.sessions.set(token,{room,t});
  if(!room.ownerId)room.ownerId=t.id;
  if(room.phase==='waiting'&&this.canStart(room))this.startRound(room);
  return {token,id:t.id,code:room.code,mode:room.mode};
 }
 session(token){return this.sessions.get(token)}
 buyItem(token,itemId){
  const s=this.session(token);if(!s)throw Error('Phiên chơi không hợp lệ');const {room,t}=s,item=STORE_ITEMS[itemId];
  if(!item)throw Error('Trang bị không tồn tại');if(room.phase!=='playing')throw Error('Chỉ có thể mua khi trận đang diễn ra');if(t.hp<=0)throw Error('Bạn cần hồi sinh trước khi mua');
  const level=t.itemLevels?.[itemId]||0;if(level>=STORE_MAX_LEVEL)throw Error('Trang bị đã đạt cấp tối đa');if(t.gold<item.cost)throw Error('Không đủ vàng');
  t.gold-=item.cost;t.itemLevels??={edge:0,plating:0,boots:0,reactor:0};t.itemLevels[itemId]=level+1;if(!t.items.includes(itemId))t.items.push(itemId);
  if(item.damage)t.itemDamageMultiplier+=item.damage;
  if(item.reduction)t.itemDamageReduction=Math.min(.30,t.itemDamageReduction+item.reduction);
  if(item.speed)t.itemSpeedMultiplier+=item.speed;
  if(item.hp){t.maxHp+=item.hp;t.hp=Math.min(t.maxHp,t.hp+item.hp)}
  return {ok:true,gold:t.gold,items:[...t.items],itemLevels:{...t.itemLevels}};
 }
 input(token,input){const s=this.session(token);if(!s)return false;s.t.input=normalizeInput(input);s.t.lastInput=s.t.lastSeen=Date.now();return true}
 roomsList(){return [...this.rooms.values()].filter(r=>r.mode!=='solo'&&this.humans(r).length<MAX_PLAYERS).map(r=>({code:r.code,mode:r.mode,humans:this.humans(r).length,maxPlayers:MAX_PLAYERS,botCount:r.botCount,difficulty:r.difficulty,phase:r.phase}));}
 resetTank(room,t){
   const position=spawnInHealingZone(room,t.team,t.radius);if(position)Object.assign(t,position);
   Object.assign(t,{hp:position?t.maxHp:0,respawn:position?0:1,recall:0,recallTotal:0,minorCd:0,minorSpeed:0,permanentShield:false,shield:0,shieldTime:0,healUntil:0,healActive:false,angle:t.team==='blue'?0:Math.PI,body:t.team==='blue'?0:Math.PI,fireCd:BALANCE.global.respawnFireDelay,dashCd:0,dashTime:0,skillCd:[0,0,0],shield:0,shieldTime:0,guard:0,guardReduction:0,boost:0,rage:0,slow:0,pulseSlow:0,stun:0,armor:0,cloak:0,rangeFlash:0,scope:0,phase:0,overload:0,input:neutral(),botTurn:0,botThink:0,path:[],pathIndex:0,pathTimer:0,pathTarget:null,skillThink:[0,0,0],botIntent:neutral(),vx:0,vy:0});
 }
 startRound(room){
  Object.assign(room,{phase:'playing',remaining:MODES[room.mode].duration,winner:null,score:{blue:0,red:0},bullets:[],mines:[],effects:[],structures:structuresFor(room.mode),minions:[],neutrals:neutralFor(room.mode),drones:[],decoys:[],shells:[],wave:0,waveTimer:0});room.round++;
  const all=[...room.tanks.values()];for(const t of all)t.hp=0;
  for(const t of all){t.level=0;t.xp=0;t.gold=0;t.items=[];t.itemLevels={edge:0,plating:0,boots:0,reactor:0};t.itemDamageMultiplier=1;t.itemDamageReduction=0;t.itemSpeedMultiplier=1;t.xpToNext=BALANCE.progression.xpBase;t.maxHp=TANKS[t.type].hp;t.minorCd=0;t.minorSpeed=0;t.minorSkill=MINOR_SKILLS.has(t.minorSkill)?t.minorSkill:'heal';t.healReadyAt=0;t.healUntil=0;this.resetTank(room,t);t.kills=t.deaths=0}
  if(room.mode==='siege')this.spawnWave(room)
 }
 finishRound(room,winner){room.phase='finished';room.winner=winner;room.bullets=[];room.mines=[];room.drones=[];room.decoys=[];room.shells=[];for(const t of room.tanks.values())t.input=neutral(t.angle)}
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
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8)),x0=t.x,y0=t.y,stepX=dx/n,stepY=dy/n;
  const allow=(x,y)=>{
   if(worldHit(room,x,y,t.radius))return false;
   for(const o of room.tanks.values()){
    if(o.id===t.id||o.hp<=0)continue;
    const rr=t.radius+o.radius-2,ox=x-o.x,oy=y-o.y;
    if(ox*ox+oy*oy<rr*rr)return false;
   }
   return true;
  };
  for(let k=0;k<n;k++){const x=t.x+stepX,y=t.y+stepY;if(allow(x,t.y))t.x=x;if(allow(t.x,y))t.y=y}
  const moved=Math.hypot(t.x-x0,t.y-y0);if(moved>0&&t.recall>0){t.recall=0;this.effect(room,'recall-cancel',t.x,t.y,t.team,.35)}return moved;
 }
 fire(room,t,angle,options={}){
  if(room.bullets.length>=1000)return false;
  const tankSource=!t.kind;if(tankSource&&insideZone(room,t.team,t.x,t.y))return false;
  const basic=TANKS[t.type]?.basic??BALANCE.tankCommon.basic;
  const {damage=basic.damage,speed=basic.projectileSpeed,radius=basic.projectileRadius,life=1.1,kind='shell',slow=0,pulseSlow=0,stun=0,piercing=false}=options;
  const muzzle=t.radius+radius+BALANCE.global.muzzleOffset;
  const maxTravel=tankSource?Math.max(0,(options.range??(('speed'in options||'life'in options||'radius'in options)?tankRange(t.type,speed,life,radius):basic.range))-muzzle):(options.projectileTravel??speed*life);
  if(!(maxTravel>0&&speed>0&&SPEED_FACTOR>0))return false;
  const x=t.x+Math.cos(angle)*muzzle,y=t.y+Math.sin(angle)*muzzle;
  if(!lineOfSight(room,t,{x,y},radius)||wallHit(room,x,y,radius))return false;
  // Range is independent of speed. Lifetime follows the configured distance.
  room.bullets.push({id:randomUUID(),owner:t.id,team:t.team,x,y,tankSource,originX:t.x,originY:t.y,travel:maxTravel,vx:Math.cos(angle)*speed*SPEED_FACTOR,vy:Math.sin(angle)*speed*SPEED_FACTOR,life:maxTravel/(speed*SPEED_FACTOR)+1e-6,damage,radius,kind,slow,pulseSlow,stun,piercing,hitIds:new Set()});if(tankSource){t.rangeFlash=SHOT_RANGE_FLASH;if(t.type==='scout')t.cloak=0}this.effect(room,'shot',x,y,t.team,.15,{angle,projectile:kind});return true;
 }
 fireSkill(room,t,angle,skill,kind,extra={}){
  return this.fire(room,t,angle,{damage:skill.damage,speed:skill.projectileSpeed,radius:skill.projectileRadius,range:skill.range,kind,...extra});
 }
 fireUnit(room,t,angle,def,kind){
  return this.fire(room,t,angle,{damage:def.damage,speed:def.projectileSpeed,radius:def.projectileRadius,projectileTravel:def.projectileTravel,kind});
 }
 damage(room,target,amount,source,slow=0){
  if(target.hp<=0||target.team===source.team)return;
  const owner=room.tanks.get(source.owner??source.id),sourceX=Number.isFinite(source.originX)?source.originX:owner?.x??source.x,sourceY=Number.isFinite(source.originY)?source.originY:owner?.y??source.y;
  if((owner||source.tankSource)&&insideZone(room,source.team,sourceX,sourceY))return;
  if(!target.kind&&target.recall>0)target.recall=0;
  if(target.phase>0){this.effect(room,'phase',target.x,target.y,target.team,.22);return}
  if(target.kind==='decoy'){target.hp=Math.max(0,target.hp-amount);this.effect(room,'hit',target.x,target.y,source.team,.2,{damage:amount});return}
  if((target.kind==='core'||target.kind==='tower')&&!availableStructure(room,target)){this.effect(room,'shield',target.x,target.y,target.team,.3);return}
  const fromTank=source.tankSource??(!source.kind&&TANKS[source.type]!=null);
  if(target.kind==='tower'&&BALANCE.tower.immuneOutsideRange&&fromTank&&Math.hypot((source.originX??source.x)-target.x,(source.originY??source.y)-target.y)>attackRange(target)){
    this.effect(room,'immune',target.x,target.y,target.team,.55);return;
  }
  if(owner&&!owner.bot&&source.team===owner.team)amount*=1+owner.level*BALANCE.progression.damagePerLevel;
  if(owner&&!owner.bot&&source.team===owner.team)amount*=owner.itemDamageMultiplier||1;
  let multiplier=!target.kind&&target.armor>0?BALANCE.tanks.bulwark.rmb.damageMultiplier:1;if(!target.kind&&target.itemDamageReduction)multiplier*=1-target.itemDamageReduction;if(!target.kind&&target.guard>0)multiplier*=1-(target.guardReduction||0);let value=amount*multiplier;
  if(!target.kind&&target.shield>0){const used=Math.min(target.shield,value);target.shield-=used;if(target.shield<=0)target.permanentShield=false;value-=used;this.effect(room,'shield',target.x,target.y,target.team,.2)}
  target.hp=Math.max(0,target.hp-value);
  if(!target.kind&&slow)target.slow=Math.max(target.slow,slow);
  if(source.pulseSlow&&target.kind!=='tower'&&target.kind!=='core')target.pulseSlow=Math.max(target.pulseSlow||0,source.pulseSlow);
  if(source.stun){target.stun=Math.max(target.stun||0,source.stun);this.effect(room,'stun',target.x,target.y,target.team,.4)}

  this.effect(room,'hit',target.x,target.y,source.team,.23,{damage:value});
  if(target.hp===0){
    this.effect(room,'explosion',target.x,target.y,target.team,.7,{size:target.kind?1.8:1});
    if(target.kind){if(target.kind==='core')this.finishRound(room,source.team);else if(target.kind==='neutral')target.respawn=JUNGLE_RESPAWN;this.rewardKill(room,target,owner);return}
    target.deaths++;target.respawn=TANKS[target.type].respawn+BALANCE.progression.respawnPerDeath*target.deaths;if(source.team==='blue'||source.team==='red')room.score[source.team]++;const killer=owner??room.tanks.get(source.owner??source.id);if(killer)killer.kills++;if(killer&&!killer.bot&&killer.team!==target.team)this.rewardKill(room,target,killer);
  }
 }
 cast(room,t,index,aim=t.input){
  if(t.hp<=0||t.stun>0||!Number.isInteger(index)||index<0||index>2||(t.skillCd[index]||0)>0)return false;
  const def=TANKS[t.type],team=t.team,skill=def.skills[index];
  if(t.type==='scout'&&index===1)t.cloak=0;
  t.skillCd[index]=skill.cd;
  if(index===2){
    if(t.type==='striker'){for(const a of skill.angles)this.fireSkill(room,t,t.angle+a,skill,'missile')}
    else if(t.type==='bulwark'){t.armor=skill.duration;this.effect(room,'shield',t.x,t.y,team,.6)}
    else if(t.type==='scout'){t.cloak=skill.duration;this.effect(room,'cloak',t.x,t.y,team,.4)}
    else if(t.type==='warden'){for(const o of room.tanks.values())if(o.team===team&&o.hp>0&&dist(o,t)<=skill.radius){o.shield=Math.max(o.shield,skill.shield);o.shieldTime=Math.max(o.shieldTime,skill.duration);this.effect(room,'shield',o.x,o.y,team,.4)}}
    else if(t.type==='transformer')this.fireSkill(room,t,t.angle,skill,'piercing',{pulseSlow:skill.slowDuration,piercing:skill.piercing});
    else if(t.type==='sniper'){this.effect(room,'blink',t.x,t.y,team,.35);this.move(room,t,-Math.cos(t.angle)*skill.distance,-Math.sin(t.angle)*skill.distance);this.effect(room,'blink',t.x,t.y,team,.35)}
    else if(t.type==='summoner'){for(const d of room.drones)if(d.owner===t.id&&d.mode==='attack')d.overload=skill.duration;this.effect(room,'overload',t.x,t.y,team,.5)}
    else if(t.type==='trickster'){t.phase=skill.duration;this.effect(room,'phase',t.x,t.y,team,.5)}
    else if(t.type==='sentinel'){this.effect(room,'shock',t.x,t.y,team,.5,{size:skill.radius});for(const o of enemiesOf(room,t))if(damageReach(t,o,skill.radius)&&lineOfSight(room,t,o)){const a=Math.atan2(o.y-t.y,o.x-t.x);this.move(room,o,Math.cos(a)*skill.knockback,Math.sin(a)*skill.knockback);this.damage(room,o,skill.damage,t)}}
    else if(t.type==='berserker'){this.effect(room,'shock',t.x,t.y,team,.5,{size:skill.radius});for(const o of enemiesOf(room,t))if(damageReach(t,o,skill.radius)&&lineOfSight(room,t,o))this.damage(room,o,skill.damage,t,skill.slowDuration)}
    else if(t.type==='mortar'){this.effect(room,'dash',t.x,t.y,team,.35);this.move(room,t,-Math.cos(t.angle)*skill.distance,-Math.sin(t.angle)*skill.distance);this.effect(room,'dash',t.x,t.y,team,.35)}
    return true;
  }
  if(t.type==='sniper'){
    if(index===0)this.fireSkill(room,t,t.angle,skill,'charged',{piercing:true});
    else if(index===1){t.scope=skill.duration;this.effect(room,'scope',t.x,t.y,team,.5)}
    else{this.effect(room,'blink',t.x,t.y,team,.35);this.move(room,t,-Math.cos(t.angle)*skill.distance,-Math.sin(t.angle)*skill.distance);this.effect(room,'blink',t.x,t.y,team,.35)}
  }else if(t.type==='summoner'){
    if(index===0){const active=room.drones.filter(d=>d.owner===t.id&&d.mode==='attack');if(active.length<skill.maxActive)room.drones.push({id:randomUUID(),kind:'drone',type:'summoner',mode:'attack',owner:t.id,team,x:t.x,y:t.y,life:skill.lifetime,fireCd:.15,angle:Math.random()*Math.PI*2,damage:skill.damage,speed:skill.projectileSpeed,radius:skill.projectileRadius,range:skill.range,fireCooldown:skill.fireCooldown,overload:0})}
    else if(index===1){if(!room.drones.some(d=>d.owner===t.id&&d.mode==='repair'))room.drones.push({id:randomUUID(),kind:'drone',type:'summoner',mode:'repair',owner:t.id,team,x:t.x,y:t.y,life:skill.lifetime,fireCd:0,angle:Math.random()*Math.PI*2,heal:skill.heal,radius:skill.radius})}
    else{for(const d of room.drones)if(d.owner===t.id&&d.mode==='attack')d.overload=skill.duration;this.effect(room,'overload',t.x,t.y,team,.5)}
  }else if(t.type==='trickster'){
    if(index===0){
      this.effect(room,'blink',t.x,t.y,team,.25);
      const originX=t.x,originY=t.y,dx=Math.cos(t.angle)*skill.distance,dy=Math.sin(t.angle)*skill.distance,steps=Math.max(1,Math.ceil(skill.distance/8)),hitIds=new Set();
      for(let step=0;step<steps;step++){
        const ax=t.x,ay=t.y,bx=ax+dx/steps,by=ay+dy/steps;
        // Lunge passes through tanks (piercing), but still stops at walls and structures.
        if(worldHit(room,bx,by,t.radius))break;
        t.x=bx;t.y=by;
        for(const target of enemiesOf(room,t)){
          if(hitIds.has(target.id)||target.hp<=0)continue;
          const sx=bx-ax,sy=by-ay,len2=sx*sx+sy*sy,u=len2?clamp(((target.x-ax)*sx+(target.y-ay)*sy)/len2,0,1):0;
          if(Math.hypot(target.x-(ax+u*sx),target.y-(ay+u*sy))<=t.radius+hurtRadius(target)){hitIds.add(target.id);this.damage(room,target,skill.damage,{id:t.id,owner:t.id,team:t.team,tankSource:true,originX,originY})}
        }
      }
      t.cloak=skill.stealthDuration;
    }
    else if(index===1){const x=t.x-Math.cos(t.angle)*34,y=t.y-Math.sin(t.angle)*34;room.decoys.push({id:randomUUID(),kind:'decoy',owner:t.id,team,x,y,angle:t.angle,hp:skill.hp,maxHp:skill.hp,life:skill.duration,radius:t.radius});t.cloak=skill.stealthDuration;this.effect(room,'decoy',x,y,team,.5)}
    else{t.phase=skill.duration;this.effect(room,'phase',t.x,t.y,team,.5)}
  }else if(t.type==='transformer'){
    if(index===1)this.fireSkill(room,t,t.angle,skill,'energy',{stun:skill.stunDuration});
    else{
      const range=skill.castRange??tankRange(t.type),dx=Number.isFinite(aim?.aimX)?clamp(aim.aimX,-1e6,1e6)-t.x:Math.cos(t.angle)*range,dy=Number.isFinite(aim?.aimY)?clamp(aim.aimY,-1e6,1e6)-t.y:Math.sin(t.angle)*range;
      const factor=Math.min(1,range/(Math.hypot(dx,dy)||1)),x=clamp(t.x+dx*factor,0,room.width),y=clamp(t.y+dy*factor,0,room.height);
      t.rangeFlash=SHOT_RANGE_FLASH;t.cloak=0;
      this.effect(room,'orbital',x,y,team,.65,{size:skill.radius});
      for(const o of enemiesOf(room,t)){if(room.phase!=='playing')break;if(damageReach({x,y},o,skill.radius))this.damage(room,o,skill.damage,t)}
    }
  }else if(t.type==='striker'){
    if(index===0){for(const a of skill.angles)this.fireSkill(room,t,t.angle+a,skill,'plasma');this.effect(room,'salvo',t.x,t.y,team,.38)}
    else{t.boost=skill.duration;this.effect(room,'boost',t.x,t.y,team,.8)}
  }else if(t.type==='bulwark'){
    if(index===0){t.shield=skill.shield;t.shieldTime=skill.duration;this.effect(room,'shield',t.x,t.y,team,.6)}
    else{this.effect(room,'shock',t.x,t.y,team,.5,{size:skill.radius});for(const o of enemiesOf(room,t))if(damageReach(t,o,skill.radius)&&lineOfSight(room,t,o))this.damage(room,o,skill.damage,t,skill.slowDuration)}
  }else if(t.type==='scout'){
    if(index===0){this.effect(room,'dash',t.x,t.y,team,.48);this.move(room,t,Math.cos(t.angle)*skill.distance,Math.sin(t.angle)*skill.distance);this.effect(room,'dash',t.x,t.y,team,.48)}
    else if(room.mines.length<skill.maxActive){room.mines.push({id:randomUUID(),owner:t.id,team,x:t.x,y:t.y,tankSource:true,originX:t.x,originY:t.y,life:skill.lifetime,arm:skill.armDelay,radius:skill.triggerRadius});this.effect(room,'mine',t.x,t.y,team,.4)}
  }else if(t.type==='warden'){
    if(index===0){this.effect(room,'heal',t.x,t.y,team,.65,{size:skill.radius});for(const o of room.tanks.values())if(o.team===team&&o.hp>0&&dist(o,t)<=skill.radius)o.hp=Math.min(o.maxHp,o.hp+skill.heal)}
    else this.fireSkill(room,t,t.angle,skill,'frost',{slow:skill.slowDuration});
  }else if(t.type==='sentinel'){
    if(index===0){this.effect(room,'shield',t.x,t.y,team,.65,{size:skill.radius});for(const o of room.tanks.values())if(o.team===team&&o.hp>0&&dist(o,t)<=skill.radius){o.shield=Math.max(o.shield,skill.shield);o.shieldTime=Math.max(o.shieldTime,skill.duration)}}
    else if(index===1){const ally=[...room.tanks.values()].filter(o=>o.team===team&&o.hp>0&&dist(o,t)<=skill.range).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0]??t;ally.guard=Math.max(ally.guard||0,skill.duration);ally.guardReduction=Math.max(ally.guardReduction||0,skill.damageReduction);this.effect(room,'guardian',ally.x,ally.y,team,.6)}
    else{this.effect(room,'shock',t.x,t.y,team,.5,{size:skill.radius});for(const o of enemiesOf(room,t))if(dist(t,o)<=skill.radius&&lineOfSight(room,t,o)){const a=Math.atan2(o.y-t.y,o.x-t.x);this.move(room,o,Math.cos(a)*skill.knockback,Math.sin(a)*skill.knockback);this.damage(room,o,skill.damage,t)}}
  }else if(t.type==='mortar'){
    const range=skill.range,dx=Number.isFinite(aim?.aimX)?aim.aimX-t.x:Math.cos(t.angle)*range,dy=Number.isFinite(aim?.aimY)?aim.aimY-t.y:Math.sin(t.angle)*range;
    const factor=Math.min(1,range/(Math.hypot(dx,dy)||1)),targetX=clamp(t.x+dx*factor,20,room.width-20),targetY=clamp(t.y+dy*factor,20,room.height-20);
    if(index===0||index===1){
      const flight=index===0?skill.flightBase+Math.hypot(targetX-t.x,targetY-t.y)*skill.flightPerUnit:skill.flightTime;
      room.shells.push({id:randomUUID(),owner:t.id,team,startX:t.x,startY:t.y,x:t.x,y:t.y,targetX,targetY,life:flight,total:flight,damage:skill.damage,radius:skill.radius,slow:index===1?skill.slowDuration:0,kind:index===0?'heavy':'marker',originX:t.x,originY:t.y,height:0});
      this.effect(room,'marker',targetX,targetY,team,flight,{size:skill.radius,telegraph:true});
    }
  }else if(t.type==='berserker'){
    if(index===0){
      this.effect(room,'dash',t.x,t.y,team,.35);
      const originX=t.x,originY=t.y,dx=Math.cos(t.angle)*skill.distance,dy=Math.sin(t.angle)*skill.distance,steps=Math.max(1,Math.ceil(skill.distance/8)),hitIds=new Set();
      for(let step=0;step<steps;step++){
        const ax=t.x,ay=t.y,bx=ax+dx/steps,by=ay+dy/steps;
        if(worldHit(room,bx,by,t.radius))break;
        t.x=bx;t.y=by;
        for(const target of enemiesOf(room,t)){
          if(hitIds.has(target.id)||target.hp<=0)continue;
          const sx=bx-ax,sy=by-ay,len2=sx*sx+sy*sy,u=len2?clamp(((target.x-ax)*sx+(target.y-ay)*sy)/len2,0,1):0;
          if(Math.hypot(target.x-(ax+u*sx),target.y-(ay+u*sy))<=t.radius+hurtRadius(target)){hitIds.add(target.id);this.damage(room,target,skill.damage,{id:t.id,owner:t.id,team:t.team,tankSource:true,originX,originY})}
        }
      }
      this.effect(room,'dash',t.x,t.y,team,.35);
    }else if(index===1){t.rage=skill.duration;this.effect(room,'boost',t.x,t.y,team,.65)}
  }
  return true;
 }
 botInput(room,t,dt){
  const cfg=DIFFICULTIES[room.difficulty],elite=room.difficulty==='master';t.botThink-=dt;t.botTurn+=dt;t.pathTimer-=dt;
  t.skillThink=[0,1,2].map(i=>Math.max(0,(t.skillThink[i]||0)-dt));
  if(t.botThink<=0){
    t.botThink=cfg.reaction;
    const hostile=[...room.tanks.values(),...room.decoys].filter(o=>o.team!==t.team&&o.hp>0&&!o.cloak);
    const troops=room.minions.filter(o=>o.team!==t.team&&o.hp>0);
    const structures=room.structures.filter(o=>o.team!==t.team&&availableStructure(room,o));
    const closest=list=>[...list].sort((a,b)=>dist(t,a)-dist(t,b))[0];
    const visible=list=>list.filter(o=>dist(t,o)<cfg.range&&lineOfSight(room,t,o));
    const near=visible(hostile);
    // Elite prioritizes vulnerable threats; lower levels primarily chase the closest vehicle.
    const threat=elite?near.sort((a,b)=>(dist(t,a)+a.hp/a.maxHp*180)-(dist(t,b)+b.hp/b.maxHp*180))[0]:closest(near);
    const local=closest(visible([...troops,...structures]));
    const target=threat??local??(room.mode==='siege'?closest(structures)??closest(troops):null)??closest(hostile);
    if(!target){t.botIntent=neutral(t.angle);t.path=[];return t.botIntent}
    const d=dist(t,target),canSee=lineOfSight(room,t,target),fireRange=Math.min(cfg.range,tankRange(t.type),target.kind==='tower'&&BALANCE.tower.immuneOutsideRange?attackRange(target):Infinity);
    let error=(Math.random()-.5)*cfg.aimError;
    if(Math.abs(error)<cfg.minError)error=(error<0?-1:1)*cfg.minError;
    const aim=angleLead(t,target,cfg.lead)+error;
    const retreat=t.hp/t.maxHp<cfg.retreat&&!!threat;
    const blocked=!lineOfSight(room,t,target,t.radius+4)&&d>160;
    if(blocked&&!retreat){
      if(t.pathTimer<=0||!t.pathTarget||dist(t.pathTarget,target)>150||t.pathIndex>=t.path.length){
        t.path=findPath(room,t,target,t.radius);t.pathIndex=0;t.pathTimer=elite?.75:1.5;t.pathTarget={x:target.x,y:target.y};
      }
    }else{t.path=[];t.pathIndex=0;t.pathTarget=null}
    const warden=BALANCE.tanks.warden,needSupport=radius=>[...room.tanks.values()].some(o=>o.team===t.team&&o.hp>0&&o.hp<o.maxHp-Math.min(18,warden.q.heal)&&dist(t,o)<=radius);
    const needHeal=needSupport(warden.q.radius),needShield=needSupport(warden.rmb.radius);
    const def=TANKS[t.type],skillInRange=index=>canSee&&d<Math.min(fireRange,def.skills[index].range??def.skills[index].castRange??Infinity);
    const relevant=[
      t.type==='warden'?needHeal:t.type==='sentinel'?needSupport(BALANCE.tanks.sentinel.q.radius):t.type==='berserker'?!!threat&&d>95&&d<BALANCE.tanks.berserker.q.distance+180:t.type==='mortar'?!!threat&&d<BALANCE.tanks.mortar.q.range:t.type==='bulwark'?!!threat&&d<330:t.type==='scout'?d>155&&d<480&&!retreat:skillInRange(0),
      t.type==='sentinel'?needSupport(BALANCE.tanks.sentinel.e.range):t.type==='berserker'?!!threat&&d<390:t.type==='mortar'?!!threat&&d<BALANCE.tanks.mortar.e.range:t.type==='bulwark'?d<BALANCE.tanks.bulwark.e.radius-2:t.type==='scout'?!!threat&&d<150:skillInRange(1),
      t.type==='warden'?needShield:t.type==='sentinel'?d<BALANCE.tanks.sentinel.rmb.radius:t.type==='berserker'?d<BALANCE.tanks.berserker.rmb.radius:t.type==='mortar'?!!threat&&d<230:t.type==='bulwark'?!!threat&&d<330:t.type==='scout'?!!threat&&d<220:skillInRange(2)
    ];
    const use=[false,false,false];
    for(let i=0;i<3;i++){
      if(cfg.skill&&(t.skillCd[i]||0)<=0&&t.skillThink[i]<=0&&relevant[i]&&(canSee||t.type==='warden'&&(i===0||i===2)||t.type==='sentinel'&&(i===0||i===1))){
        use[i]=Math.random()<cfg.skillChance;t.skillThink[i]=cfg.skillInterval;
      }
    }
    t.botIntent={target,aim,fire:canSee&&d<fireRange&&Math.random()<cfg.fireChance,q:use[0],e:use[1],r:use[2],retreat};
  }
  const i=t.botIntent,target=i.target;if(!target||target.hp<=0||target.cloak>0){t.botThink=0;return neutral(t.angle)}
  const a=angleTo(t,target),d=dist(t,target),wp=t.path[t.pathIndex];
  if(wp&&dist(t,wp)<24)t.pathIndex++;
  const next=t.path[t.pathIndex];let x,y;
  if(next){const b=angleTo(t,next);x=Math.cos(b);y=Math.sin(b)}
  else{
    const nominal=elite?(target.kind==='tower'?240:target.kind==='core'?310:290):target.kind?200:room.difficulty==='easy'?125:190;
    const maxReach=Math.min(tankRange(t.type),cfg.range,target.kind==='tower'&&BALANCE.tower.immuneOutsideRange?attackRange(target):Infinity);
    const desired=Math.min(nominal,Math.max(0,maxReach-40-(target.kind==='tower'?15:0)));
    const approach=i.retreat?-1:d>desired+35?1:d<desired-50?-.72:0;
    const strafe=Math.sin(t.botTurn*1.9+(t.id.charCodeAt(0)%7))*cfg.strafe;
    x=Math.cos(a)*approach-Math.sin(a)*strafe;y=Math.sin(a)*approach+Math.cos(a)*strafe;
    if(elite){
      // Evade a projectile on a collision course and avoid unsupported tower dives.
      const incoming=room.bullets.find(b=>b.team!==t.team&&dist(t,b)<250&&((t.x-b.x)*b.vx+(t.y-b.y)*b.vy)>0&&Math.abs((t.x-b.x)*b.vy-(t.y-b.y)*b.vx)/(Math.hypot(b.vx,b.vy)||1)<t.radius+24);
      if(incoming){const n=Math.hypot(incoming.vx,incoming.vy)||1,side=(t.x-incoming.x)*incoming.vy-(t.y-incoming.y)*incoming.vx>0?1:-1;x=incoming.vy/n*side;y=-incoming.vx/n*side}
      const tower=room.structures.find(s=>s.team!==t.team&&s.hp>0&&dist(t,s)<attackRange(s)+5);
      if(tower&&tower.id!==target.id&&!room.minions.some(m=>m.team===t.team&&m.hp>0&&dist(m,tower)<attackRange(tower)+5)){const back=angleTo(t,tower);x=-Math.cos(back);y=-Math.sin(back)}
    }
    if(worldHit(room,t.x+x*45,t.y+y*45,t.radius)){x=-Math.sin(a);y=Math.cos(a);if(worldHit(room,t.x+x*45,t.y+y*45,t.radius)){x=-x;y=-y}}
  }
  return normalizeInput({x,y,angle:i.aim,fire:i.fire,q:i.q,e:i.e,r:i.r,aimX:target.x,aimY:target.y,dash:elite&&(i.retreat||d>380&&!!next)});
 }
 spawnWave(room){
  room.wave++;room.waveTimer=WAVE_INTERVAL;
  for(const team of ['blue','red'])for(const [lane,points]of Object.entries(LANES)){
    const path=team==='blue'?points:[...points].reverse(),[x,y]=path[0],[nx,ny]=path[1],a=Math.atan2(ny-y,nx-x);
    for(let j=0;j<WAVE_SIZE&&room.minions.length<MAX_MINIONS;j++){
      // Five units in each lane per team, split into a compact staggered formation.
      const forward=90+(j%3)*35,side=(Math.floor(j/3)-.5)*35,heavy=j===WAVE_SIZE-1,def=BALANCE.minion[heavy?'heavy':'light'],hp=def.hp;
      room.minions.push({id:randomUUID(),team,kind:'minion',lane,type:heavy?'heavy':'light',x:x+Math.cos(a)*forward-Math.sin(a)*side,y:y+Math.sin(a)*forward+Math.cos(a)*side,angle:a,radius:def.radius,hp,maxHp:hp,path,pathIndex:1,fireCd:j*.15,vx:0,vy:0,age:0});
    }
  }
 }
 updateUnits(room,dt){
  if(room.mode!=='siege')return;
  room.waveTimer-=dt;room.minions=room.minions.filter(m=>m.hp>0&&(m.age+=dt)<BALANCE.minion.lifetime);if(room.waveTimer<=0)this.spawnWave(room);
  const tanks=[...room.tanks.values()],minions=room.minions;
  for(const m of minions){
    m.fireCd=Math.max(0,m.fireCd-dt);m.stun=Math.max(0,(m.stun||0)-dt);m.pulseSlow=Math.max(0,(m.pulseSlow||0)-dt);if(m.stun>0){m.vx=m.vy=0;continue}
    // Preserve the existing target priority without allocating and sorting arrays per minion.
    let target=null,bestScore=Infinity;
    const consider=o=>{if(o.team===m.team||o.hp<=0)return;const d=dist(m,o),score=d+(o.kind==='minion'?0:40);if(d>=attackRange(m)+o.radius||score>=bestScore||!lineOfSight(room,m,o))return;bestScore=score;target=o};
    for(const o of minions)consider(o);for(const o of tanks)if(!o.cloak)consider(o);for(const o of room.structures)if(availableStructure(room,o))consider(o);
    const def={...BALANCE.minion,...BALANCE.minion[m.type]};
    if(target){m.angle=angleTo(m,target);m.vx=m.vy=0;if(m.fireCd===0){this.fireUnit(room,m,m.angle,def,'minion');m.fireCd=def.cooldown}continue}
    const waypoint=m.path[m.pathIndex];if(!waypoint)continue;
    const p={x:waypoint[0],y:waypoint[1]},d=dist(m,p);if(d<10){m.pathIndex++;continue}
    m.angle=angleTo(m,p);const speed=def.speed*(m.pulseSlow>0?BALANCE.tanks.transformer.rmb.slowMultiplier:1),travel=Math.min(d,speed*dt);m.vx=Math.cos(m.angle)*speed;m.vy=Math.sin(m.angle)*speed;
    m.x+=Math.cos(m.angle)*travel;m.y+=Math.sin(m.angle)*travel;
  }
  for(const n of room.neutrals){
    if(n.hp<=0){n.respawn-=dt;if(n.respawn<=0){n.hp=n.maxHp;n.x=n.homeX;n.y=n.homeY;n.fireCd=BALANCE.neutral.respawnFireDelay;n.stun=n.pulseSlow=0}continue}
    n.fireCd=Math.max(0,n.fireCd-dt);n.stun=Math.max(0,(n.stun||0)-dt);n.pulseSlow=Math.max(0,(n.pulseSlow||0)-dt);if(n.stun>0)continue;
    let target=null,bestDistance=Infinity;
    for(const t of tanks){if(t.hp<=0||t.cloak)continue;const d=dist(t,n);if(d>=attackRange(n)||d>=bestDistance||!lineOfSight(room,t,n))continue;target=t;bestDistance=d}
    if(target&&n.fireCd===0){n.angle=angleTo(n,target);this.fireUnit(room,n,n.angle,BALANCE.neutral,'neutral');n.fireCd=BALANCE.neutral.cooldown}
  }
 }
 updateShells(room,dt){
  const remaining=[];
  for(const shell of room.shells){
   shell.life=Math.max(0,shell.life-dt);
   const p=1-shell.life/shell.total;
   shell.x=shell.startX+(shell.targetX-shell.startX)*p;
   shell.y=shell.startY+(shell.targetY-shell.startY)*p;
   shell.height=Math.sin(Math.PI*p)*(shell.kind==='heavy'?92:58);
   if(shell.life>0){remaining.push(shell);continue}
   this.effect(room,'explosion',shell.targetX,shell.targetY,shell.team,.7,{size:shell.radius/48});
   const source={id:shell.owner,owner:shell.owner,team:shell.team,tankSource:true,originX:shell.originX,originY:shell.originY};
   const x=shell.targetX,y=shell.targetY;
   const hit=target=>{
    if(target.team===shell.team||target.hp<=0)return;
    const dx=target.x-x,dy=target.y-y;
    const margin=Math.max(0,hurtRadius(target)-(target.radius||0)),reach=shell.radius+margin;
    if(dx*dx+dy*dy<=reach*reach&&lineOfSight(room,{x,y},target))this.damage(room,target,shell.damage,source,shell.slow);
   };
   for(const target of room.tanks.values())hit(target);
   for(const target of room.minions)hit(target);
   for(const target of room.neutrals)hit(target);
   for(const target of room.structures)hit(target);
  }
  room.shells=remaining;
 }
 updateSpecialUnits(room,dt){
  for(const d of room.decoys)d.life-=dt;
  for(const d of room.drones){
   d.life-=dt;d.overload=Math.max(0,(d.overload||0)-dt);
   const owner=room.tanks.get(d.owner);if(!owner||owner.hp<=0){d.life=0;continue}
   d.angle=(d.angle||0)+dt*1.8;const tx=owner.x+Math.cos(d.angle)*38,ty=owner.y+Math.sin(d.angle)*38;
   d.x+=(tx-d.x)*Math.min(1,dt*5);d.y+=(ty-d.y)*Math.min(1,dt*5);
   d.fireCd-=dt;
   if(d.mode==='repair'){if(d.fireCd<=0){for(const ally of room.tanks.values())if(ally.team===d.team&&ally.hp>0&&dist(ally,d)<=d.radius)ally.hp=Math.min(ally.maxHp,ally.hp+d.heal);d.fireCd=1}}
   else if(d.fireCd<=0){
    let target=null,bestDistance=Infinity;
    for(const o of room.tanks.values()){if(o.team===d.team||o.hp<=0||o.cloak)continue;const distance=dist(o,d);if(distance>d.range||distance>=bestDistance||!lineOfSight(room,d,o))continue;target=o;bestDistance=distance}
    for(const o of room.minions){if(o.team===d.team||o.hp<=0)continue;const distance=dist(o,d);if(distance>d.range||distance>=bestDistance||!lineOfSight(room,d,o))continue;target=o;bestDistance=distance}
    if(target){const a=angleTo(d,target),ok=this.fire(room,d,a,{damage:d.damage*(d.overload>0?BALANCE.tanks.summoner.rmb.damageMultiplier:1),speed:d.speed,radius:d.radius,projectileTravel:d.range,kind:'drone'});if(ok){room.bullets.at(-1).owner=d.owner;d.fireCd=d.fireCooldown*(d.overload>0?BALANCE.tanks.summoner.rmb.fireCooldownMultiplier:1)}else d.fireCd=.2}else d.fireCd=.15;
   }
  }
  room.drones=room.drones.filter(d=>d.life>0);
 }
 updateStructures(room,dt){
  for(const s of room.structures){
   if(!s.hp)continue;s.stun=Math.max(0,(s.stun||0)-dt);if(s.stun>0)continue;s.fireCd=Math.max(0,s.fireCd-dt);if(s.fireCd>0)continue;
   const range=attackRange(s),range2=range*range;
   // Towers retain minion-first priority, selecting the nearest valid target without filter/sort allocations.
   let target=null,best=Infinity;
   for(const m of room.minions){
    if(m.team===s.team||m.hp<=0)continue;
    const dx=m.x-s.x,dy=m.y-s.y,d2=dx*dx+dy*dy;
    if(d2>=range2||d2>=best||!lineOfSight(room,s,m))continue;
    best=d2;target=m;
   }
   if(!target){
    for(const t of room.tanks.values()){
     if(t.team===s.team||t.hp<=0||t.cloak)continue;
     const dx=t.x-s.x,dy=t.y-s.y,d2=dx*dx+dy*dy;
     if(d2>=range2||d2>=best||!lineOfSight(room,s,t))continue;
     best=d2;target=t;
    }
   }
   if(target){const def=BALANCE[s.kind];this.fireUnit(room,s,angleTo(s,target),def,'tower');s.fireCd=def.cooldown}
  }
 }
 step(dt=1/TICK_RATE,now=Date.now()){
  for(const [token,s]of this.sessions)if(now-s.t.lastSeen>45000)this.leave(token);
  for(const room of this.rooms.values()){
   room.tick++;room.effects=room.effects.filter(e=>(e.life-=dt)>0);if(room.phase!=='playing')continue;
   room.clock+=dt;room.remaining=Math.max(0,room.remaining-dt);
   for(const t of room.tanks.values()){
    const def=TANKS[t.type];if(t.hp<=0){t.respawn-=dt;if(t.respawn<=0)this.resetTank(room,t);continue}
    const i=t.bot?this.botInput(room,t,dt):now-t.lastInput>350?neutral(t.angle):t.input;
    for(const key of ['fireCd','dashCd','dashTime','shieldTime','minorCd','minorSpeed','boost','rage','slow','pulseSlow','stun','armor','cloak','rangeFlash','scope','phase','overload'])t[key]=Math.max(0,t[key]-dt);t.guard=Math.max(0,(t.guard||0)-dt);if(t.guard===0)t.guardReduction=0;
    if(t.shieldTime===0&&!t.permanentShield)t.shield=0;t.skillCd=t.skillCd.map(cd=>Math.max(0,cd-dt));t.angle=i.angle;
    if(t.stun>0){t.vx=t.vy=0;t.dashTime=0;continue}
    if(t.recall>0){if(i.x||i.y){t.recall=0;this.effect(room,'recall-cancel',t.x,t.y,t.team,.35)}else{t.recall=Math.max(0,t.recall-dt);if(t.recall===0){const p=spawnInHealingZone(room,t.team,t.radius);if(p){t.x=p.x;t.y=p.y;t.vx=t.vy=0;this.effect(room,'recall-arrive',t.x,t.y,t.team,.7)}}}}
    if(i.recall&&t.recall<=0){t.recall=BALANCE.progression.recallChannel;t.recallTotal=BALANCE.progression.recallChannel;this.effect(room,'recall-start',t.x,t.y,t.team,.5)}
    if(i.minor)this.useMinorSkill(room,t);
    if(i.q)this.cast(room,t,0,i);if(i.e)this.cast(room,t,1,i);if(i.r)this.cast(room,t,2,i);
    if(i.dash&&t.dashCd===0&&(i.x||i.y)){t.dashCd=def.dash.cooldown;t.dashTime=def.dash.duration;this.effect(room,'dash',t.x,t.y,t.team,.3)}
    const speed=def.speed*(t.itemSpeedMultiplier||1)*(t.minorSpeed>0?BALANCE.progression.minorSpeedMultiplier:1)*(t.dashTime?def.dash.speedMultiplier:1)*(t.boost?BALANCE.tanks.striker.e.speedMultiplier:1)*(t.rage?BALANCE.tanks.berserker.e.speedMultiplier:1)*(t.slow?def.slowMultiplier:t.pulseSlow>0?BALANCE.tanks.transformer.rmb.slowMultiplier:1),ox=t.x,oy=t.y;
    if(i.x||i.y){t.body=Math.atan2(i.y,i.x);this.move(room,t,i.x*speed*dt,i.y*speed*dt)}
    t.vx=(t.x-ox)/dt;t.vy=(t.y-oy)/dt;
    if(i.fire&&t.fireCd===0){if(t.type==='sniper'&&t.scope>0){const sk=def.e;this.fire(room,t,t.angle,{damage:def.basic.damage*sk.damageMultiplier,range:def.basic.range*sk.rangeMultiplier,kind:'scoped'})}else if(t.type==='berserker'&&t.rage>0)this.fire(room,t,t.angle,{damage:def.basic.damage*def.e.damageMultiplier,kind:'rage'});else this.fire(room,t,t.angle);t.fireCd=def.cooldown*(t.boost?BALANCE.tanks.striker.e.fireCooldownMultiplier:1)}
   }
   this.updateShells(room,dt);this.updateSpecialUnits(room,dt);this.updateUnits(room,dt);this.updateStructures(room,dt);this.updateHealing(room,dt);
   const remaining=[],targets=[...room.structures,...room.tanks.values(),...room.minions,...room.neutrals,...room.decoys];
   for(const b of room.bullets){
    if(room.phase!=='playing')break;
    const speed=Math.hypot(b.vx,b.vy),travel=Math.min(b.travel??Infinity,speed*Math.min(dt,b.life));
    if(travel<=0)continue;
    b.life-=dt;b.travel=(b.travel??Infinity)-travel;
    let hit=false;const steps=Math.max(1,Math.ceil(travel/8));
    for(let j=0;j<steps&&!hit;j++){
     b.x+=b.vx/speed*travel/steps;b.y+=b.vy/speed*travel/steps;
     if(wallHit(room,b.x,b.y,b.radius)){hit=true;break}
     // Avoid allocating a filtered hit-array for every projectile sub-step.
     for(const target of targets){
       if(target.team===b.team||target.hp<=0||b.hitIds?.has(target.id)||(b.team==='neutral'&&target.kind)||((b.kind==='minion'||b.kind==='tower')&&target.team==='neutral'))continue;
       const rr=hurtRadius(target)+b.radius,tx=target.x-b.x,ty=target.y-b.y;if(tx*tx+ty*ty>=rr*rr)continue;
       if(room.phase!=='playing')break;b.hitIds?.add(target.id);this.damage(room,target,b.damage,b,b.slow);
       if(!b.piercing){hit=true;break}
     }
    }
    if(hit)this.effect(room,'impact',b.x,b.y,b.team,.2);else if(b.life>0&&b.travel>1e-8)remaining.push(b);
   }
   room.bullets=room.phase==='playing'?remaining:[];
   room.mines=room.mines.filter(m=>{
     m.life-=dt;m.arm-=dt;if(m.life<=0||room.phase!=='playing')return false;
     const target=targets.find(t=>t.hp>0&&t.team!==m.team&&damageReach(m,t,m.radius));
     if(m.arm<=0&&target){const skill=BALANCE.tanks.scout.e;this.effect(room,'shock',m.x,m.y,m.team,.45,{size:skill.radius});for(const t of targets)if(t.team!==m.team&&damageReach(m,t,skill.radius))this.damage(room,t,skill.damage,m,skill.slowDuration);return false}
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
 rewardKill(room,target,killer){
  if(!killer||killer.bot||!['blue','red'].includes(killer.team))return;
  const key=target.kind==='neutral'?'neutral':target.kind==='minion'?'minion':!target.kind?'player':null;
  if(!key)return;
  const reward=BALANCE.progression.rewards[key];
  killer.gold+=reward.gold;
  this.gainXp(killer,reward.xp);
 }
 gainXp(t,amount){
  const cfg=BALANCE.progression;if(t.bot||t.level>=cfg.maxLevel)return;
  t.xp+=amount;
  while(t.level<cfg.maxLevel){
   const required=cfg.xpBase+t.level*cfg.xpStep;
   if(t.xp<required)break;
   t.xp-=required;t.level++;
   const oldMax=t.maxHp;t.maxHp=TANKS[t.type].hp*(1+t.level*cfg.hpPerLevel);
   t.hp=Math.min(t.maxHp,t.hp+(t.maxHp-oldMax));
  }
  t.xpToNext=t.level>=cfg.maxLevel?0:cfg.xpBase+t.level*cfg.xpStep;
 }
 useMinorSkill(room,t){
  const cfg=BALANCE.progression;
  if(t.bot||t.hp<=0||t.stun>0||t.minorCd>0)return false;
  const skill=MINOR_SKILLS.has(t.minorSkill)?t.minorSkill:'heal';
  if(skill==='heal')t.hp=Math.min(t.maxHp,t.hp+cfg.minorHeal);
  else if(skill==='speed')t.minorSpeed=cfg.minorSpeedDuration;
  else if(skill==='dash'){this.effect(room,'dash',t.x,t.y,t.team,.35);this.move(room,t,Math.cos(t.angle)*cfg.minorDashDistance,Math.sin(t.angle)*cfg.minorDashDistance);this.effect(room,'dash',t.x,t.y,t.team,.35)}
  else if(skill==='shield'){t.shield=cfg.minorShield;t.shieldTime=0;t.permanentShield=true;this.effect(room,'shield',t.x,t.y,t.team,.5)}
  t.minorCd=cfg.minorSkillCooldown;return true;
 }
 updateHealing(room,dt){
  const cfg=BALANCE.progression;
  const heal=unit=>{
   if(unit.hp<=0||unit.hp>=unit.maxHp){unit.healActive=false;return}
   if(!insideZone(room,unit.team,unit.x,unit.y)){unit.healActive=false;return}
   // Cooldown starts on the first frame of a healing activation, not after healing completes.
   // Once activated, healing continues while the unit remains in-zone until HP is full.
   if(!unit.healActive){
    if(room.clock<(unit.healReadyAt||0))return;
    unit.healActive=true;
    unit.healReadyAt=room.clock+cfg.healZoneCooldown;
   }
   unit.hp=Math.min(unit.maxHp,unit.hp+cfg.healZoneRate*dt);
   if(unit.hp>=unit.maxHp)unit.healActive=false;
  };
  for(const t of room.tanks.values())heal(t);
  for(const m of room.minions)heal(m);
 }
 snapshot(room,viewerId=null){
  const viewer=viewerId?room.tanks.get(viewerId):null;
  return {code:room.code,mode:room.mode,botCount:room.botCount,difficulty:room.difficulty,arena:room.arena,tick:room.tick,score:room.score,ownerId:room.ownerId,phase:room.phase,remaining:room.remaining,winner:room.winner,round:room.round,rules:MODES[room.mode],
   healingZones:room.healingZones,tanks:[...room.tanks.values()].filter(t=>!(t.type==='trickster'&&t.cloak>0&&viewer&&t.team!==viewer.team)).map(({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius,skillCd,shield,boost,slow,pulseSlow,stun,armor,cloak,rangeFlash,phase,scope,overload,guard,guardReduction,rage,vx,vy,minorSkill,minorCd,minorSpeed,gold,xp,level,items,itemLevels,xpToNext,recall,recallTotal})=>({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius,skillCd,shield,boost,rage,slow,minorSkill,minorCd,minorSpeed,gold,xp,level,items,itemLevels,xpToNext,recall,recallTotal,pulseSlow,stun,armor,cloak,rangeFlash,phase,scope,overload,guard,guardReduction,vx,vy})),
   bullets:room.bullets.map(({id,x,y,team,vx,vy,radius,kind})=>({id,x,y,team,vx,vy,radius,kind})),shells:room.shells.map(({id,x,y,targetX,targetY,team,kind,height,radius,life,total})=>({id,x,y,targetX,targetY,team,kind,height,radius,life,total})),structures:room.structures,minions:room.minions.map(({id,kind,type,lane,team,x,y,angle,radius,hp,maxHp})=>({id,kind,type,lane,team,x,y,angle,radius,hp,maxHp})),neutrals:room.neutrals.map(({id,kind,team,x,y,angle,radius,hp,maxHp,respawn})=>({id,kind,team,x,y,angle,radius,hp,maxHp,respawn})),wave:room.wave,waveTimer:room.waveTimer,mines:room.mines.map(({id,x,y,team,arm})=>({id,x,y,team,arm})),drones:room.drones.map(({id,mode,owner,team,x,y,life,overload})=>({id,mode,owner,team,x,y,life,overload})),decoys:room.decoys.map(({id,owner,team,x,y,angle,hp,maxHp,radius,life})=>({id,owner,team,x,y,angle,hp,maxHp,radius,life})),effects:room.effects,world:{width:room.width,height:room.height,walls:room.walls}};
 }
}
