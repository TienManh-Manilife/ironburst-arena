// IRONBURST ARENA — GAMEPLAY BALANCE
// Chỉ sửa file này để cân bằng. Khởi động lại server và tải lại trình duyệt.
// HP / damage: điểm máu. Khoảng cách và bán kính: đơn vị bản đồ.
// speed: đơn vị/giây; projectileSpeed: tốc độ trước khi nhân projectileSpeedFactor.
// cooldown / duration / respawn: giây. Hitbox hình tròn: diện tích = PI * radius².
// range: từ tâm đơn vị đến điểm xa nhất của đạn tank; với NPC là tầm phát hiện mục tiêu.
// projectileTravel: quãng đường đạn NPC từ đầu nòng (độc lập tầm phát hiện).
// Các giá trị mặc định giữ nguyên cân bằng v0.6.0.

export const BALANCE = {
  global: {
    projectileSpeedFactor: 0.6,
    legacyTankRangeFactor: 0.7, // chỉ dùng cho API tính tầm đạn kiểu cũ, không nhân lại range bên dưới
    muzzleOffset: 8,
    towerRevealMargin: 100,
    shotRangeFlash: 0.8,
    respawnFireDelay: 0.4,
  },

  // ===== THUỘC TÍNH CHUNG CỦA TANK =====
  tankCommon: {
    hp: 100,
    speed: 117,
    radius: 19, // bán kính hitbox nhận sát thương và va chạm; tank có thể ghi đè
    respawn: 3,
    movementSpeedMultiplier: 1, // nhân tốc độ di chuyển của mọi tank
    fireCooldownMultiplier: 1, // 0.8 = giảm 20% khoảng cách thời gian giữa hai phát
    hitboxRadiusMultiplier: 1, // 1.1 = tăng 10% bán kính của tất cả tank
    basic: { damage: 10, cooldown: 0.5, range: 536.9, projectileSpeed: 670, projectileRadius: 3 },
    dash: { cooldown: 5, duration: 0.16, speedMultiplier: 2.6 },
    slowMultiplier: 0.6, // Shock Ring / Trip Mine / Frost Lance
  },

  // ===== TỪNG TANK =====
  // basic: chuột trái; q/e/rmb: ba kỹ năng. Mỗi tank ghi đè các mặc định phía trên.
  tanks: {
    striker: {
      hp: 110, speed: 123, radius: 19,
      basic: { damage: 11.5, cooldown: 0.43, range: 536.9 },
      q: { cooldown: 7, damage: 7.5, projectileSpeed: 730, projectileRadius: 3, range: 583.1, angles: [-0.2, 0, 0.2] },
      e: { cooldown: 12, duration: 3, speedMultiplier: 1.15, fireCooldownMultiplier: 0.6 },
      rmb: { cooldown: 8, damage: 12, projectileSpeed: 720, projectileRadius: 4, range: 576.1, angles: [-0.09, 0.09] },
    },
    bulwark: {
      hp: 158, speed: 90, radius: 23,
      basic: { damage: 15, cooldown: 0.66, range: 539.7 },
      q: { cooldown: 11, shield: 55, duration: 4 },
      e: { cooldown: 10, damage: 13, radius: 120, slowDuration: 1.4 },
      rmb: { cooldown: 12, duration: 3, damageMultiplier: 0.65 },
    },
    scout: {
      hp: 79, speed: 156, radius: 16,
      basic: { damage: 8, cooldown: 0.32, range: 534.8 },
      q: { cooldown: 7, distance: 81 },
      e: { cooldown: 11, damage: 16, triggerRadius: 50, radius: 68, lifetime: 12, armDelay: 0.6, slowDuration: 1, maxActive: 64 },
      rmb: { cooldown: 13, duration: 3 },
    },
    warden: {
      hp: 96, speed: 114, radius: 19,
      basic: { damage: 9.5, cooldown: 0.48, range: 536.9 },
      q: { cooldown: 12, heal: 27, radius: 145 },
      e: { cooldown: 9, damage: 15.5, projectileSpeed: 860, projectileRadius: 3, range: 713.3, slowDuration: 2 },
      rmb: { cooldown: 12, shield: 25, duration: 3, radius: 145 },
    },
    transformer: {
      hp: 105, speed: 117, radius: 21,
      basic: { damage: 10, cooldown: 0.5, range: 538.3 },
      q: { cooldown: 14, damage: 40, radius: 85, castRange: null }, // null = dùng tầm chuột trái
      e: { cooldown: 8, damage: 30, projectileSpeed: 810, projectileRadius: 6, range: 648.2, stunDuration: 1 },
      rmb: { cooldown: 6, damage: 20, projectileSpeed: 790, projectileRadius: 5, range: 632.1, slowDuration: 3, slowMultiplier: 0.75, piercing: true },
    },
  },

  // ===== TRỤ / CĂN CỨ =====
  tower: {
    outerHp: 1400, innerHp: 1800, radius: 39,
    range: 295, damage: 20, cooldown: 0.95,
    projectileSpeed: 580, projectileRadius: 4, projectileTravel: 493,
    immuneOutsideRange: true,
  },
  core: {
    hp: 3600, radius: 62,
    range: 320, damage: 23, cooldown: 0.95,
    projectileSpeed: 580, projectileRadius: 4, projectileTravel: 493,
  },

  // ===== LÍNH =====
  minion: {
    waveInterval: 24, waveSize: 5, maxCount: 150,
    lifetime: 112, range: 195,
    projectileSpeed: 500, projectileRadius: 2.4, projectileTravel: 290,
    light: { hp: 65, radius: 10, speed: 75, damage: 8, cooldown: 0.95 },
    heavy: { hp: 110, radius: 14, speed: 64.8, damage: 14, cooldown: 1.3 },
  },

  // ===== QUÁI RỪNG (neutral camp) =====
  // Hiện chưa có boss riêng; các quái rừng hiện tại dùng cấu hình này.
  neutral: {
    hp: 120, radius: 20, range: 165, damage: 9, cooldown: 1.2,
    projectileSpeed: 475, projectileRadius: 3, projectileTravel: 237.5,
    respawn: 35, respawnFireDelay: 1,
  },

  // ===== CHẾ ĐỘ / BOT =====
  modes: {
  solo:{name:'Solo',label:'Luyện tập',desc:'1 người vs bot',duration:180,blue:10,red:8,defaultBots:3},
  pve:{name:'Co-op',label:'PvE',desc:'Cả đội vs bot',duration:240,blue:20,red:15,defaultBots:5},
  pvp:{name:'Deathmatch',label:'PvP',desc:'Đội nào nhiều mạng hơn',duration:300,blue:15,red:15,defaultBots:0},
  siege:{name:'Siege',label:'Công thành',desc:'Phá trụ và hạ căn cứ',duration:1200,blue:15,red:15,defaultBots:4}
  },
  bots: {
  easy:{name:'Dễ',reaction:1.15,aimError:1.5,minError:.24,range:430,strafe:.08,fireChance:.62,skill:false,skillChance:0,skillInterval:99,lead:0,retreat:0},
  normal:{name:'Vừa',reaction:.55,aimError:.58,minError:.04,range:480,strafe:.35,fireChance:.82,skill:true,skillChance:.25,skillInterval:3.8,lead:0,retreat:0},
  hard:{name:'Khó',reaction:.28,aimError:.20,minError:0,range:520,strafe:.65,fireChance:.94,skill:true,skillChance:.55,skillInterval:1.8,lead:.35,retreat:.20},
  master:{name:'Pháp sư Trung Hoa',reaction:.10,aimError:.022,minError:0,range:650,strafe:1,fireChance:1,skill:true,skillChance:1,skillInterval:0,lead:1,retreat:.38}
  },
};
