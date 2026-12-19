import { randomUUID, randomBytes } from 'node:crypto';

export const WIDTH = 1200, HEIGHT = 760, TICK_RATE = 30, MAX_PLAYERS = 10;
export const MATCH_RULES = {
  solo:{duration:180,blue:10,red:8},
  pve:{duration:240,blue:20,red:15},
  pvp:{duration:300,blue:15,red:15}
};
export const WALLS = [
  {x:130,y:120,w:112,h:76},{x:958,y:120,w:112,h:76},
  {x:130,y:564,w:112,h:76},{x:958,y:564,w:112,h:76},
  {x:320,y:260,w:82,h:240},{x:798,y:260,w:82,h:240},
  {x:510,y:70,w:180,h:70},{x:510,y:620,w:180,h:70},
  {x:550,y:335,w:100,h:90}
];
const CLASSES = {
  striker:{hp:100,speed:205,damage:24,cooldown:.37,radius:18},
  bulwark:{hp:150,speed:145,damage:31,cooldown:.58,radius:22},
  scout:{hp:75,speed:265,damage:16,cooldown:.24,radius:16}
};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const num=(v,d=0)=>Number.isFinite(v)?v:d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const neutral=()=>({x:0,y:0,angle:0,fire:false,dash:false});
const rectHit=(x,y,r,w)=>Math.hypot(x-clamp(x,w.x,w.x+w.w),y-clamp(y,w.y,w.y+w.h))<r;
const solid=(x,y,r)=>x<r+20||x>WIDTH-r-20||y<r+20||y>HEIGHT-r-20||WALLS.some(w=>rectHit(x,y,r,w));
const spawnSlots=[[75,380],[1125,380],[76,76],[1124,76],[76,684],[1124,684],[600,210],[600,550],[440,380],[760,380]];
function spawn(room, team, radius) {
  // Prefer authored spawn points, then seek a free position on the same side.
  // This also covers the 10-human co-op case and packed respawn situations.
  const side=x=>team==='blue'?x<600:team==='red'?x>=600:true;
  const free=(x,y)=>side(x)&&!solid(x,y,radius)&&![...room.tanks.values()].some(t=>t.hp>0&&Math.hypot(t.x-x,t.y-y)<radius+t.radius+8);
  const safe=spawnSlots.filter(([x,y])=>free(x,y));
  if(safe.length){const [x,y]=safe[Math.floor(Math.random()*safe.length)];return {x,y}}
  const candidates=[];
  for(let y=55;y<HEIGHT-50;y+=55)for(let x=55;x<WIDTH-50;x+=55)if(free(x,y))candidates.push({x,y});
  if(candidates.length)return candidates[Math.floor(Math.random()*candidates.length)];
  return null;
}
export function safeName(v){return typeof v==='string'?v.trim().slice(0,20)||'Pilot':'Pilot'}
export function normalizeInput(v={}) {
  if(!v||typeof v!=='object')return neutral();
  let x=clamp(num(v.x),-1,1),y=clamp(num(v.y),-1,1);
  const n=Math.hypot(x,y); if(n>1){x/=n;y/=n}
  return {x,y,angle:num(v.angle)%(Math.PI*2),fire:v.fire===true,dash:v.dash===true};
}
export class Game {
  constructor(){this.rooms=new Map();this.sessions=new Map()}
  createRoom(mode='solo') {
    if(!['solo','pve','pvp'].includes(mode)) throw Error('Invalid mode');
    let code; do{code=randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(this.rooms.has(code));
    const room={code,mode,tanks:new Map(),bullets:[],effects:[],score:{blue:0,red:0},tick:0,created:Date.now(),ownerId:null,phase:'waiting',remaining:MATCH_RULES[mode].duration,winner:null,round:0};
    this.rooms.set(code,room);
    if(mode!=='pvp')for(let i=0;i<(mode==='solo'?3:5);i++)this.addTank(room,'Drone '+(i+1),'scout','red',true);
    return room;
  }
  addTank(room,name,type,team,bot=false) {
    if(!Object.hasOwn(CLASSES,type))type='striker';
    const def=CLASSES[type], id=randomUUID(), position=spawn(room,team,def.radius);
    if(!position)throw Error('No free spawn position');
    const t={id,name:safeName(name),type,team,bot,...position,angle:team==='blue'?0:Math.PI,body:team==='blue'?0:Math.PI,
      hp:def.hp,maxHp:def.hp,radius:def.radius,kills:0,deaths:0,fireCd:0,dashCd:0,dashTime:0,respawn:0,input:neutral(),lastInput:Date.now(),lastSeen:Date.now(),botTurn:0};
    room.tanks.set(id,t);return t;
  }
  join({code,mode='solo',name,type='striker'}={}) {
    if(code!==undefined&&code!==null&&typeof code!=='string')throw Error('Invalid room code');
    const room=code?this.rooms.get(code.toUpperCase().trim()):this.createRoom(mode);
    if(!room)throw Error('Room not found');
    const humans=[...room.tanks.values()].filter(t=>!t.bot);
    if((room.mode==='solo'&&humans.length)||humans.length>=MAX_PLAYERS)throw Error('Room is full');
    let team='blue';
    if(room.mode==='pvp'&&humans.filter(t=>t.team==='blue').length>humans.filter(t=>t.team==='red').length)team='red';
    const t=this.addTank(room,name,type,team),token=randomUUID();
    this.sessions.set(token,{room,t});
    if(!room.ownerId)room.ownerId=t.id;
    if(room.phase==='waiting'&&this.canStart(room))this.startRound(room);
    return {token,id:t.id,code:room.code,mode:room.mode};
  }
  session(token){return this.sessions.get(token)}
  input(token,input){const s=this.session(token);if(!s)return false;s.t.input=normalizeInput(input);s.t.lastInput=s.t.lastSeen=Date.now();return true}
  humans(room){return [...room.tanks.values()].filter(t=>!t.bot)}
  canStart(room){const humans=this.humans(room);return room.mode==='pvp'?humans.some(t=>t.team==='blue')&&humans.some(t=>t.team==='red'):humans.length>0}
  startRound(room){
    room.phase='playing';room.remaining=MATCH_RULES[room.mode].duration;room.winner=null;room.round++;
    room.score={blue:0,red:0};room.bullets=[];room.effects=[];
    const tanks=[...room.tanks.values()];
    for(const t of tanks)t.hp=0;
    for(const t of tanks){
      const position=spawn(room,t.team,t.radius);
      if(position)Object.assign(t,position);
      Object.assign(t,{hp:position?t.maxHp:0,respawn:position?0:1,angle:t.team==='blue'?0:Math.PI,body:t.team==='blue'?0:Math.PI,kills:0,deaths:0,fireCd:.4,dashCd:0,dashTime:0,input:neutral(),botTurn:0});
    }
  }
  finishRound(room,winner){
    room.phase='finished';room.winner=winner;room.bullets=[];
    for(const t of room.tanks.values())t.input=neutral();
  }
  rematch(token){
    const s=this.session(token);if(!s)throw Error('Invalid session');
    if(s.room.ownerId!==s.t.id)throw Error('Only the room host can start a new round');
    if(s.room.phase!=='finished')throw Error('Round is not finished');
    if(!this.canStart(s.room))throw Error('Waiting for an opponent');
    this.startRound(s.room);return true;
  }
  leave(token){
    const s=this.session(token);if(!s)return false;
    const {room,t}=s;room.tanks.delete(t.id);this.sessions.delete(token);
    const humans=this.humans(room);
    if(!humans.length){this.rooms.delete(room.code);return true}
    if(room.ownerId===t.id)room.ownerId=humans[0].id;
    if(room.mode==='pvp'&&room.phase==='playing'&&!this.canStart(room)){
      room.phase='waiting';room.winner=null;room.bullets=[];room.effects=[];
      for(const tank of humans)tank.input=neutral();
    }
    return true;
  }
  botInput(room,t,dt) {
    const targets=[...room.tanks.values()].filter(x=>x.team!==t.team&&x.hp>0).sort((a,b)=>dist(t,a)-dist(t,b));
    if(!targets.length)return neutral();
    const a=targets[0],angle=Math.atan2(a.y-t.y,a.x-t.x),d=dist(t,a);
    t.botTurn+=dt;
    const strafe=Math.sin(t.botTurn*1.2+(t.id.charCodeAt(0)%5));
    let x=(d>220?Math.cos(angle):d<130?-Math.cos(angle):0)-Math.sin(angle)*strafe*.7;
    let y=(d>220?Math.sin(angle):d<130?-Math.sin(angle):0)+Math.cos(angle)*strafe*.7;
    if(solid(t.x+x*52,t.y+y*52,t.radius)){x=Math.cos(angle+Math.PI/2);y=Math.sin(angle+Math.PI/2);if(solid(t.x+x*52,t.y+y*52,t.radius)){x=-x;y=-y}}
    return normalizeInput({x,y,angle,fire:d<490,dash:false});
  }
  step(dt=1/TICK_RATE,now=Date.now()) {
    for(const [token,s] of this.sessions)if(now-s.t.lastSeen>45000)this.leave(token);
    for(const room of this.rooms.values()){
      room.tick++;
      room.effects=room.effects.filter(e=>(e.life-=dt)>0);
      if(room.phase!=='playing')continue;
      room.remaining=Math.max(0,room.remaining-dt);
      for(const t of room.tanks.values()){
        const def=CLASSES[t.type];
        if(t.hp<=0){t.respawn-=dt;if(t.respawn<=0){const position=spawn(room,t.team,t.radius);if(position){Object.assign(t,position);t.hp=t.maxHp;t.input=neutral();t.dashTime=0;t.fireCd=.5;}else t.respawn=.5}continue}
        const i=t.bot?this.botInput(room,t,dt):now-t.lastInput>350?{...neutral(),angle:t.angle}:t.input;
        t.fireCd=Math.max(0,t.fireCd-dt); t.dashCd=Math.max(0,t.dashCd-dt); t.dashTime=Math.max(0,t.dashTime-dt);
        if(i.dash&&t.dashCd===0&&(i.x||i.y)){t.dashCd=5;t.dashTime=.16;room.effects.push({x:t.x,y:t.y,kind:'dash',life:.25})}
        const speed=def.speed*(t.dashTime>0?2.6:1),allow=(x,y)=>!solid(x,y,t.radius)&&![...room.tanks.values()].some(o=>o.id!==t.id&&o.hp>0&&Math.hypot(x-o.x,y-o.y)<t.radius+o.radius-2);
        if(i.x||i.y){t.body=Math.atan2(i.y,i.x);const x=t.x+i.x*speed*dt,y=t.y+i.y*speed*dt;if(allow(x,t.y))t.x=x;if(allow(t.x,y))t.y=y}
        t.angle=i.angle;
        if(i.fire&&t.fireCd===0&&room.bullets.length<300){
          const x=t.x+Math.cos(t.angle)*(t.radius+14),y=t.y+Math.sin(t.angle)*(t.radius+14);
          if(!solid(x,y,3))room.bullets.push({id:randomUUID(),owner:t.id,team:t.team,x,y,vx:Math.cos(t.angle)*650,vy:Math.sin(t.angle)*650,life:1.1,damage:def.damage});
          t.fireCd=def.cooldown;
        }
      }
      const remain=[];
      for(const b of room.bullets){
        b.life-=dt;if(b.life<=0)continue;
        let hit=false;
        // Substep to avoid tunneling through thin obstacles and tanks.
        const steps=Math.ceil(Math.hypot(b.vx,b.vy)*dt/8);
        for(let j=0;j<steps&&!hit;j++){
          b.x+=b.vx*dt/steps;b.y+=b.vy*dt/steps;
          if(solid(b.x,b.y,3)){hit=true;break}
          const target=[...room.tanks.values()].find(t=>t.team!==b.team&&t.hp>0&&dist(t,b)<t.radius+4);
          if(target){hit=true;target.hp=Math.max(0,target.hp-b.damage);
            if(target.hp===0){target.deaths++;target.respawn=3;room.score[b.team]++;const owner=room.tanks.get(b.owner);if(owner)owner.kills++;room.effects.push({x:target.x,y:target.y,kind:'explosion',life:.55})}}
        }
        if(hit)room.effects.push({x:b.x,y:b.y,kind:'impact',life:.18});else remain.push(b);
      }
      room.bullets=remain;
      const rules=MATCH_RULES[room.mode];
      if(room.score.blue>=rules.blue||room.score.red>=rules.red||room.remaining<=0){
        const blueProgress=room.score.blue/rules.blue,redProgress=room.score.red/rules.red;
        this.finishRound(room,blueProgress===redProgress?'draw':blueProgress>redProgress?'blue':'red');
      }
    }
  }
  snapshot(room) {
    return {code:room.code,mode:room.mode,tick:room.tick,score:room.score,ownerId:room.ownerId,phase:room.phase,remaining:room.remaining,winner:room.winner,round:room.round,rules:MATCH_RULES[room.mode],
      tanks:[...room.tanks.values()].map(({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius})=>({id,name,type,team,bot,x,y,angle,body,hp,maxHp,kills,deaths,respawn,dashCd,radius})),
      bullets:room.bullets.map(({id,x,y,team,vx,vy})=>({id,x,y,team,vx,vy})),effects:room.effects,world:{width:WIDTH,height:HEIGHT,walls:WALLS}};
  }
}
