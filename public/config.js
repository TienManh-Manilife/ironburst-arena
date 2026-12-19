export const WIDTH=1200, HEIGHT=760, TICK_RATE=30, MAX_PLAYERS=10, MAX_BOTS=10;
export const TANKS={
  striker:{name:'Striker',role:'Assault',color:'#e4a35e',hp:110,speed:205,damage:23,cooldown:.43,radius:19,
    skills:[{name:'Arc Salvo',icon:'✦',cd:7,desc:'Ba đường đạn tỏa, 15 sát thương mỗi viên.'},{name:'Overdrive',icon:'⚡',cd:12,desc:'Giảm 40% thời gian giữa hai phát bắn, tăng tốc chạy 15% trong 3 giây.'}]},
  bulwark:{name:'Bulwark',role:'Defense',color:'#90b1ca',hp:158,speed:150,damage:30,cooldown:.66,radius:23,
    skills:[{name:'Bastion',icon:'⬡',cd:11,desc:'Lá chắn hấp thụ 55 sát thương trong 4 giây.'},{name:'Shock Ring',icon:'◉',cd:10,desc:'Vòng xung kích gây 26 sát thương và làm chậm.'}]},
  scout:{name:'Scout',role:'Flanker',color:'#74d4ae',hp:79,speed:260,damage:16,cooldown:.32,radius:16,
    skills:[{name:'Phase Lunge',icon:'➤',cd:7,desc:'Lướt 135 đơn vị theo hướng ngắm; bị chặn bởi vật cản.'},{name:'Trip Mine',icon:'✧',cd:11,desc:'Đặt mìn năng lượng, nổ khi địch đến gần.'}]},
  warden:{name:'Warden',role:'Support',color:'#b19bfa',hp:96,speed:190,damage:19,cooldown:.48,radius:19,
    skills:[{name:'Repair Field',icon:'✚',cd:12,desc:'Hồi 27 HP cho bản thân và đồng đội trong bán kính 145.'},{name:'Frost Lance',icon:'❄',cd:9,desc:'Đạn 31 sát thương, làm chậm mục tiêu trong 2 giây.'}]}
};
export const MODES={
  solo:{name:'Solo',label:'Luyện tập',desc:'1 người vs bot',duration:180,blue:10,red:8,defaultBots:3},
  pve:{name:'Co-op',label:'PvE',desc:'Cả đội vs bot',duration:240,blue:20,red:15,defaultBots:5},
  pvp:{name:'Deathmatch',label:'PvP',desc:'Đội nào nhiều mạng hơn',duration:300,blue:15,red:15,defaultBots:0},
  siege:{name:'Siege',label:'Công thành',desc:'Phá trụ và hạ căn cứ',duration:420,blue:15,red:15,defaultBots:4}
};
export const DIFFICULTIES={
  easy:{name:'Dễ',reaction:.62,aimError:.35,range:360,strafe:.2,skill:false},
  normal:{name:'Vừa',reaction:.30,aimError:.13,range:460,strafe:.65,skill:true},
  hard:{name:'Khó',reaction:.13,aimError:.035,range:530,strafe:1,skill:true}
};
export const ARENAS={
  foundry:{name:'Foundry Outpost',walls:[
    {x:130,y:120,w:112,h:76},{x:958,y:120,w:112,h:76},{x:130,y:564,w:112,h:76},{x:958,y:564,w:112,h:76},
    {x:320,y:260,w:82,h:240},{x:798,y:260,w:82,h:240},{x:510,y:70,w:180,h:70},{x:510,y:620,w:180,h:70},{x:550,y:335,w:100,h:90}
  ]},
  bastion:{name:'Ember Bastion',walls:[
    {x:245,y:120,w:160,h:78},{x:795,y:120,w:160,h:78},{x:245,y:562,w:160,h:78},{x:795,y:562,w:160,h:78},
    {x:460,y:278,w:65,h:204},{x:675,y:278,w:65,h:204},{x:546,y:87,w:108,h:66},{x:546,y:607,w:108,h:66}
  ]}
};
export const SPAWNS=[[75,380],[1125,380],[76,76],[1124,76],[76,684],[1124,684],[600,210],[600,550],[440,380],[760,380]];
export function arenaFor(mode){return mode==='siege'?'bastion':'foundry'}
export function structuresFor(mode){
  if(mode!=='siege')return [];
  return ['blue','red'].flatMap(team=>{
    const x=team==='blue'?1:-1,base=team==='blue'?0:WIDTH;
    return [
      {id:team+'-core',team,kind:'core',x:base+x*112,y:380,radius:32,hp:420,maxHp:420,fireCd:0},
      {id:team+'-north',team,kind:'tower',x:base+x*330,y:260,radius:23,hp:200,maxHp:200,fireCd:0},
      {id:team+'-south',team,kind:'tower',x:base+x*330,y:500,radius:23,hp:200,maxHp:200,fireCd:0}
    ];
  });
}
