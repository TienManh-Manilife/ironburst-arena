// WIDTH and HEIGHT are logical camera dimensions; arenas have independent world dimensions.
export const WIDTH=1200, HEIGHT=760, TICK_RATE=30, MAX_PLAYERS=10, MAX_BOTS=10;
export const SPEED_FACTOR=.6, TOWER_REVEAL_MARGIN=100, SHOT_RANGE_FLASH=.8;
export const TANK_RANGE_FACTOR=.7, TOWER_RANGE=295, CORE_RANGE=320, MINION_RANGE=195, NEUTRAL_RANGE=165;
export const TANKS={
  striker:{name:'Striker',role:'Assault',color:'#e4a35e',hp:110,speed:123,damage:11.5,cooldown:.43,radius:19,
    skills:[{name:'Arc Salvo',icon:'✦',cd:7,desc:'Ba đường đạn tỏa, 7.5 sát thương mỗi viên.'},{name:'Overdrive',icon:'⚡',cd:12,desc:'Giảm 40% thời gian giữa hai phát bắn, tăng tốc chạy 15% trong 3 giây.'},{name:'Twin Missile',icon:'»',cd:8,desc:'Bắn hai tên lửa theo hướng ngắm, 12 sát thương mỗi viên.'}]},
  bulwark:{name:'Bulwark',role:'Defense',color:'#90b1ca',hp:158,speed:90,damage:15,cooldown:.66,radius:23,
    skills:[{name:'Bastion',icon:'⬡',cd:11,desc:'Lá chắn hấp thụ 55 sát thương trong 4 giây.'},{name:'Shock Ring',icon:'◉',cd:10,desc:'Vòng xung kích gây 13 sát thương và làm chậm.'},{name:'Reinforced Armor',icon:'⬢',cd:12,desc:'Giảm 35% sát thương nhận vào trong 3 giây.'}]},
  scout:{name:'Scout',role:'Flanker',color:'#74d4ae',hp:79,speed:156,damage:8,cooldown:.32,radius:16,
    skills:[{name:'Phase Lunge',icon:'➤',cd:7,desc:'Lướt 81 đơn vị theo hướng ngắm; bị chặn bởi vật cản.'},{name:'Trip Mine',icon:'✧',cd:11,desc:'Đặt mìn năng lượng, nổ khi địch đến gần, gây 16 sát thương.'},{name:'Cloaking',icon:'◌',cd:13,desc:'Ẩn khỏi tầm nhìn địch trong 3 giây; tấn công sẽ phá tàng hình.'}]},
  warden:{name:'Warden',role:'Support',color:'#b19bfa',hp:96,speed:114,damage:9.5,cooldown:.48,radius:19,
    skills:[{name:'Repair Field',icon:'✚',cd:12,desc:'Hồi 27 HP cho bản thân và đồng đội trong bán kính 145.'},{name:'Frost Lance',icon:'❄',cd:9,desc:'Đạn 15.5 sát thương, làm chậm mục tiêu trong 2 giây.'},{name:'Team Shield',icon:'◇',cd:12,desc:'Tạo khiên 25 HP cho bản thân và đồng đội trong 145 đơn vị, kéo dài 3 giây.'}]},
  transformer:{name:'Transformer',role:'Control',color:'#60c7e8',hp:105,speed:117,damage:10,cooldown:.5,radius:21,
    skills:[{name:'Orbital Strike',icon:'☄',cd:14,desc:'Tia năng lượng tại vị trí chuột, tầm bắn thường, bán kính 85, 40 sát thương.'},{name:'Energy Cannon',icon:'◆',cd:8,desc:'Đạn đơn mục tiêu 30 sát thương, choáng 1 giây.'},{name:'Piercing Pulse',icon:'⇢',cd:6,desc:'Đạn xuyên địch, 20 sát thương mỗi mục tiêu, làm chậm 25% trong 3 giây; bị chặn bởi vật cản.'}]}
};
// Basic fire range is measured from the vehicle center, including the muzzle offset.
export function tankRange(type,speed=670,life=1.1,radius=3){
  return (TANKS[type].radius+radius+8+speed*life)*TANK_RANGE_FACTOR;
}
export function attackRange(unit){
  switch(unit.kind){
    case 'tower':return TOWER_RANGE;
    case 'core':return CORE_RANGE;
    case 'minion':return MINION_RANGE;
    case 'neutral':return NEUTRAL_RANGE;
    case 'mine':return 50;
    default:return TANKS[unit.type]?tankRange(unit.type):0;
  }
}
export const MODES={
  solo:{name:'Solo',label:'Luyện tập',desc:'1 người vs bot',duration:180,blue:10,red:8,defaultBots:3},
  pve:{name:'Co-op',label:'PvE',desc:'Cả đội vs bot',duration:240,blue:20,red:15,defaultBots:5},
  pvp:{name:'Deathmatch',label:'PvP',desc:'Đội nào nhiều mạng hơn',duration:300,blue:15,red:15,defaultBots:0},
  siege:{name:'Siege',label:'Công thành',desc:'Phá trụ và hạ căn cứ',duration:1200,blue:15,red:15,defaultBots:4}
};
export const DIFFICULTIES={
  easy:{name:'Dễ',reaction:1.15,aimError:1.5,minError:.24,range:430,strafe:.08,fireChance:.62,skill:false,skillChance:0,skillInterval:99,lead:0,retreat:0},
  normal:{name:'Vừa',reaction:.55,aimError:.58,minError:.04,range:480,strafe:.35,fireChance:.82,skill:true,skillChance:.25,skillInterval:3.8,lead:0,retreat:0},
  hard:{name:'Khó',reaction:.28,aimError:.20,minError:0,range:520,strafe:.65,fireChance:.94,skill:true,skillChance:.55,skillInterval:1.8,lead:.35,retreat:.20},
  master:{name:'Pháp sư Trung Hoa',reaction:.10,aimError:.022,minError:0,range:650,strafe:1,fireChance:1,skill:true,skillChance:1,skillInterval:0,lead:1,retreat:.38}
};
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
export const WAVE_INTERVAL=24, WAVE_SIZE=5, MAX_MINIONS=150, JUNGLE_RESPAWN=35;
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
    return [{id:team+'-core',team,kind:'core',x,y,radius:62,hp:3600,maxHp:3600,fireCd:0},
      ...Object.entries(positions[team]).flatMap(([lane,points])=>points.map(([x,y],i)=>{
        const hp=i===0?1800:1400;
        return {id:team+'-'+lane+'-'+(i===0?'inner':'outer'),team,kind:'tower',lane,tier:i===0?'inner':'outer',x,y,radius:39,hp,maxHp:hp,fireCd:0};
      }))];
  });
}
export function coreProtected(structures,team){return !Object.keys(LANES).some(lane=>!structures.some(s=>s.team===team&&s.kind==='tower'&&s.lane===lane&&s.hp>0))}
export function neutralFor(mode){
  if(mode!=='siege')return [];
  return JUNGLE_CAMPS.map(([x,y],i)=>({id:'camp-'+i,kind:'neutral',team:'neutral',x,y,homeX:x,homeY:y,radius:20,hp:120,maxHp:120,fireCd:0,respawn:0,angle:0}));
}
