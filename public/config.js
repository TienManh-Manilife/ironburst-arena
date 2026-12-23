// WIDTH and HEIGHT are logical camera dimensions; arenas have independent world dimensions.
export const WIDTH=1200, HEIGHT=760, TICK_RATE=30, MAX_PLAYERS=10, MAX_BOTS=10;
import {BALANCE} from './balance.js';
export {BALANCE};
export const SPEED_FACTOR=BALANCE.global.projectileSpeedFactor, TOWER_REVEAL_MARGIN=BALANCE.global.towerRevealMargin, SHOT_RANGE_FLASH=BALANCE.global.shotRangeFlash;
export const TANK_RANGE_FACTOR=BALANCE.global.legacyTankRangeFactor, TOWER_RANGE=BALANCE.tower.range, CORE_RANGE=BALANCE.core.range, MINION_RANGE=BALANCE.minion.range, NEUTRAL_RANGE=BALANCE.neutral.range;
const pct=x=>Math.round(x*100);
const skill=(name,icon,def,desc)=>({...def,name,icon,cd:def.cooldown,desc});
const meta={
  striker:{name:'Striker',role:'Assault',color:'#e4a35e',skills:({q,e,rmb})=>[
    skill('Arc Salvo','✦',q,`${q.angles.length} đường đạn tỏa, ${q.damage} sát thương mỗi viên.`),
    skill('Overdrive','⚡',e,`Giảm ${pct(1-e.fireCooldownMultiplier)}% thời gian giữa hai phát bắn, tăng tốc chạy ${pct(e.speedMultiplier-1)}% trong ${e.duration} giây.`),
    skill('Twin Missile','»',rmb,`Bắn ${rmb.angles.length} tên lửa theo hướng ngắm, ${rmb.damage} sát thương mỗi viên.`)]},
  bulwark:{name:'Bulwark',role:'Defense',color:'#90b1ca',skills:({q,e,rmb})=>[
    skill('Bastion','⬡',q,`Lá chắn hấp thụ ${q.shield} sát thương trong ${q.duration} giây.`),
    skill('Shock Ring','◉',e,`Vòng xung kích bán kính ${e.radius}, gây ${e.damage} sát thương và làm chậm ${e.slowDuration} giây.`),
    skill('Reinforced Armor','⬢',rmb,`Giảm ${pct(1-rmb.damageMultiplier)}% sát thương nhận vào trong ${rmb.duration} giây.`)]},
  scout:{name:'Scout',role:'Flanker',color:'#74d4ae',skills:({q,e,rmb})=>[
    skill('Phase Lunge','➤',q,`Lướt ${q.distance} đơn vị theo hướng ngắm; bị chặn bởi vật cản.`),
    skill('Trip Mine','✧',e,`Đặt mìn năng lượng, bán kính nổ ${e.radius}, gây ${e.damage} sát thương.`),
    skill('Cloaking','◌',rmb,`Ẩn khỏi tầm nhìn địch trong ${rmb.duration} giây; tấn công sẽ phá tàng hình.`)]},
  warden:{name:'Warden',role:'Support',color:'#b19bfa',skills:({q,e,rmb})=>[
    skill('Repair Field','✚',q,`Hồi ${q.heal} HP cho bản thân và đồng đội trong bán kính ${q.radius}.`),
    skill('Frost Lance','❄',e,`Đạn ${e.damage} sát thương, làm chậm mục tiêu trong ${e.slowDuration} giây.`),
    skill('Team Shield','◇',rmb,`Tạo khiên ${rmb.shield} HP cho bản thân và đồng đội trong ${rmb.radius} đơn vị, kéo dài ${rmb.duration} giây.`)]},
  transformer:{name:'Transformer',role:'Control',color:'#60c7e8',skills:({q,e,rmb})=>[
    skill('Orbital Strike','☄',q,`Tia năng lượng tại vị trí chuột, tầm ${q.castRange??'bắn thường'}, bán kính ${q.radius}, ${q.damage} sát thương.`),
    skill('Energy Cannon','◆',e,`Đạn đơn mục tiêu ${e.damage} sát thương, choáng ${e.stunDuration} giây.`),
    skill('Piercing Pulse','⇢',rmb,`Đạn ${rmb.piercing?'xuyên địch':'đơn mục tiêu'}, ${rmb.damage} sát thương mỗi mục tiêu, làm chậm ${pct(1-rmb.slowMultiplier)}% trong ${rmb.slowDuration} giây; bị chặn bởi vật cản.`)]},

  sniper:{name:'Sniper',role:'Long-range DPS',color:'#e8a0a0',skills:({q,e,rmb})=>[
    skill('Charged Shot','◎',q,`Tích lực và bắn xuyên, gây ${q.damage} sát thương.`),
    skill('Recon Scope','⌖',e,`Tăng ${pct((e.damageMultiplier-1))}% sát thương và ${pct((e.rangeMultiplier-1))}% tầm bắn trong ${e.duration}s.`),
    skill('Backstep','↙',rmb,`Lùi nhanh ${rmb.distance} đơn vị theo hướng ngược lại.`)]},
  summoner:{name:'Summoner',role:'Drone Commander',color:'#9b9cf5',skills:({q,e,rmb})=>[
    skill('Deploy Drone','◈',q,`Triệu hồi drone tấn công tự động trong ${q.lifetime}s; tối đa ${q.maxActive}.`),
    skill('Repair Drone','✚',e,`Drone hồi ${e.heal} HP mỗi giây cho đồng minh trong bán kính ${e.radius}.`),
    skill('Overload','⚡',rmb,`Tăng sát thương drone ${pct(rmb.damageMultiplier-1)}% và tốc độ bắn trong ${rmb.duration}s.`)]},
  trickster:{name:'Trickster',role:'Mobility & Deception',color:'#c18cf2',skills:({q,e,rmb})=>[
    skill('Shadow Lunge','✧',q,`Lướt ${q.distance} đơn vị, gây ${q.damage} sát thương xuyên trên đường đi, sau đó tàng hình ${q.stealthDuration}s.`),
    skill('Decoy','◇',e,`Tạo phân thân ${e.hp} HP tồn tại ${e.duration}s và tàng hình ${e.stealthDuration}s.`),
    skill('Phase Shift','◌',rmb,`Miễn nhiễm sát thương trong ${rmb.duration}s.`)]},
  sentinel:{name:'Sentinel',role:'Defensive Support',color:'#72dce8',skills:({q,e,rmb})=>[
    skill('Aegis Field','⬡',q,`Cấp lá chắn ${q.shield} HP cho đồng minh trong bán kính ${q.radius}, kéo dài ${q.duration}s.`),
    skill('Guardian Link','◇',e,`Bảo hộ đồng minh yếu máu nhất trong ${e.range} đơn vị, giảm ${pct(e.damageReduction)}% sát thương trong ${e.duration}s.`),
    skill('Repulse Pulse','◉',rmb,`Gây ${rmb.damage} sát thương và đẩy lùi kẻ địch trong bán kính ${rmb.radius}.`)]},
  berserker:{name:'Berserker',role:'Bruiser',color:'#ef875d',skills:({q,e,rmb})=>[
    skill('Breakthrough','➤',q,`Lao ${q.distance} đơn vị, gây ${q.damage} sát thương xuyên trên đường đi; bị chặn bởi vật cản.`),
    skill('Adrenaline','⚡',e,`Tăng tốc chạy ${pct(e.speedMultiplier-1)}% và sát thương đạn thường ${pct(e.damageMultiplier-1)}% trong ${e.duration}s.`),
    skill('Ground Slam','✹',rmb,`Gây ${rmb.damage} sát thương và làm chậm ${rmb.slowDuration}s trong bán kính ${rmb.radius}.`)]},
  mortar:{name:'Mortar',role:'Artillery / Area Denial',color:'#e7b86c',skills:({q,e,rmb})=>[
    skill('Heavy Shell','◉',q,`Bắn đạn cầu vồng tới điểm chỉ định, nổ trong bán kính ${q.radius} và gây ${q.damage} sát thương.`),
    skill('Target Marker','⌖',e,`Đánh dấu khu vực trong tầm ${e.range}; pháo kích sau ${e.flightTime}s, gây ${e.damage} sát thương và làm chậm ${e.slowDuration}s.`),
    skill('Recoil Drive','↙',rmb,`Dùng lực giật lùi nhanh ${rmb.distance} đơn vị theo hướng ngược lại.`)]},

};
export const TANKS=Object.fromEntries(Object.entries(BALANCE.tanks).map(([type,def])=>{
  const basic={...BALANCE.tankCommon.basic,...def.basic},base={...BALANCE.tankCommon,...def,basic,dash:{...BALANCE.tankCommon.dash,...def.dash}};
  return [type,{...base,radius:base.radius*BALANCE.tankCommon.hitboxRadiusMultiplier,speed:base.speed*BALANCE.tankCommon.movementSpeedMultiplier,name:meta[type].name,role:meta[type].role,color:meta[type].color,damage:basic.damage,cooldown:basic.cooldown*BALANCE.tankCommon.fireCooldownMultiplier,skills:meta[type].skills(def)}];
}));
// Normal attack range is explicit and independent of projectile speed / hitbox.
// The optional legacy parameters keep compatibility with direct custom projectile calls.
export function tankRange(type,speed,life,radius){
  const t=TANKS[type];
  if(speed===undefined&&life===undefined&&radius===undefined)return t.basic.range;
  return (t.radius+(radius??t.basic.projectileRadius)+BALANCE.global.muzzleOffset+(speed??t.basic.projectileSpeed)*(life??1.1))*TANK_RANGE_FACTOR;
}
export function attackRange(unit){
  switch(unit.kind){
    case 'tower':return TOWER_RANGE;
    case 'core':return CORE_RANGE;
    case 'minion':return BALANCE.minion[unit.type]?.range??MINION_RANGE;
    case 'neutral':return NEUTRAL_RANGE;
    case 'mine':return BALANCE.tanks.scout.e.triggerRadius;
    default:return TANKS[unit.type]?tankRange(unit.type):0;
  }
}
export const MODES=BALANCE.modes, DIFFICULTIES=BALANCE.bots;
const foundryWalls=[
  {x:130,y:120,w:112,h:76},{x:958,y:120,w:112,h:76},{x:130,y:564,w:112,h:76},{x:958,y:564,w:112,h:76},
  {x:320,y:260,w:82,h:240},{x:798,y:260,w:82,h:240},{x:510,y:70,w:180,h:70},{x:510,y:620,w:180,h:70},{x:550,y:335,w:100,h:90}
].map(({x,y,w,h})=>({x:x*2,y:y*2,w:w*2,h:h*2}));
export const LANES={
  top:[[220,2180],[220,300],[680,300],[2520,300],[2980,220]],
  mid:[[220,2180],[820,1750],[1600,1200],[2380,650],[2980,220]],
  bot:[[220,2180],[680,2100],[2980,2100],[2980,1640],[2980,220]]
};
const jungleWalls=[
  {x:490,y:690,w:340,h:210},{x:960,y:490,w:240,h:260},{x:1120,y:860,w:245,h:160},
  {x:670,y:1220,w:265,h:240},{x:1680,y:485,w:320,h:220},{x:2150,y:1130,w:260,h:235},
  {x:2370,y:1500,w:340,h:210},{x:2000,y:1650,w:240,h:260},{x:1835,y:1380,w:245,h:160},
  {x:2265,y:940,w:265,h:240},{x:1200,y:1695,w:320,h:220},{x:790,y:1035,w:180,h:130}
];
export const ARENAS={
  foundry:{name:'Foundry Outpost',width:2400,height:1520,bases:{blue:[150,760],red:[2250,760]},walls:foundryWalls},
  bastion:{name:'Ember Frontiers',width:3200,height:2400,bases:{blue:[220,2180],red:[2980,220]},walls:jungleWalls,lanes:LANES}
};
export const SPAWNS=[[150,760],[2250,760],[152,152],[2248,152],[152,1368],[2248,1368],[1200,420],[1200,1100],[880,760],[1520,760]];
export const WAVE_INTERVAL=BALANCE.minion.waveInterval, WAVE_SIZE=BALANCE.minion.waveSize, MAX_MINIONS=BALANCE.minion.maxCount, JUNGLE_RESPAWN=BALANCE.neutral.respawn;
export const JUNGLE_CAMPS=[
  [850,530],[1460,600],[430,1190],[1150,1260],[2350,1870],[1740,1800],[2770,1210],[2050,1140]
];
export function arenaFor(mode){return mode==='siege'?'bastion':'foundry'}
export function structuresFor(mode){
  if(mode!=='siege')return [];
  const positions={
    blue:{top:[[290,1580],[290,610]],mid:[[570,2050],[1075,1650]],bot:[[760,2030],[1900,2030]]},
    red:{top:[[2440,370],[1300,370]],mid:[[2630,350],[2125,750]],bot:[[2910,820],[2910,1790]]}
  };
  return ['blue','red'].flatMap(team=>{
    const [x,y]=ARENAS.bastion.bases[team];
    return [{id:team+'-core',team,kind:'core',x,y,radius:BALANCE.core.radius,hp:BALANCE.core.hp,maxHp:BALANCE.core.hp,fireCd:0},
      ...Object.entries(positions[team]).flatMap(([lane,points])=>points.map(([x,y],i)=>{
        const hp=i===0?BALANCE.tower.innerHp:BALANCE.tower.outerHp;
        return {id:team+'-'+lane+'-'+(i===0?'inner':'outer'),team,kind:'tower',lane,tier:i===0?'inner':'outer',x,y,radius:BALANCE.tower.radius,hp,maxHp:hp,fireCd:0};
      }))];
  });
}
export function coreProtected(structures,team){return !Object.keys(LANES).some(lane=>!structures.some(s=>s.team===team&&s.kind==='tower'&&s.lane===lane&&s.hp>0))}
export function neutralFor(mode){
  if(mode!=='siege')return [];
  return JUNGLE_CAMPS.map(([x,y],i)=>({id:'camp-'+i,kind:'neutral',team:'neutral',x,y,homeX:x,homeY:y,radius:BALANCE.neutral.radius,hp:BALANCE.neutral.hp,maxHp:BALANCE.neutral.hp,fireCd:0,respawn:0,angle:0}));
}
