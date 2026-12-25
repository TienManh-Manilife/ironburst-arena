// IRONBURST ARENA — GAMEPLAY BALANCE
// Chỉ sửa các giá trị trong file này để cân bằng gameplay; không cần sửa logic game nếu chỉ muốn chỉnh chỉ số.
// Sau khi thay đổi: commit/deploy lại backend nếu thông số được server sử dụng, sau đó tải lại frontend.
// Đơn vị chung: HP/sát thương = điểm máu; khoảng cách/bán kính = đơn vị bản đồ; tốc độ = đơn vị/giây.
// cooldown, duration, lifetime, respawn = giây; multiplier = hệ số nhân (1 = giữ nguyên, 0.8 = giảm 20%).
// range của tank = khoảng cách từ tâm tank đến giới hạn tầm bắn; range của NPC = tầm phát hiện/đánh mục tiêu.
// projectileSpeed là tốc độ cơ sở của đạn, còn projectileSpeedFactor là hệ số tốc độ áp dụng toàn cục.
// projectileTravel là quãng đường bay tối đa của đạn NPC tính từ đầu nòng; không phải tầm phát hiện mục tiêu.
// radius là bán kính hitbox/hiệu ứng; với hitbox hình tròn, diện tích tăng theo bình phương bán kính.
// Các giá trị mặc định dưới đây giữ nguyên; phần comment chỉ giải thích chức năng, không thay đổi cân bằng.

export const BALANCE = {
  // ===== THIẾT LẬP TOÀN CỤC =====
  global: {
    projectileSpeedFactor: 0.6, // Hệ số nhân tốc độ của mọi viên đạn; tăng để đạn bay nhanh hơn, giảm để đạn chậm hơn.
    legacyTankRangeFactor: 0.7, // Hệ số tương thích cho API tính tầm đạn kiểu cũ; không nhân lại các giá trị range khai báo trực tiếp bên dưới.
    muzzleOffset: 8, // Khoảng cách từ mép/tâm tank đến điểm sinh viên đạn; tăng để đạn xuất hiện xa thân tank hơn.
    towerRevealMargin: 100, // Phần khoảng cách cộng thêm khi xử lý vùng lộ/hiển thị liên quan đến trụ; tăng để vùng lộ rộng hơn.
    shotRangeFlash: 0.8, // Thời gian hiệu ứng hiển thị tầm bắn sau khi tank tấn công hoặc dùng kỹ năng cần hiện tầm.
    respawnFireDelay: 0.4, // Thời gian chờ sau khi hồi sinh trước khi tank được bắn; tăng để hạn chế bắn ngay khi vừa xuất hiện.
  },

  // ===== THUỘC TÍNH CHUNG CỦA TANK =====
  // Các giá trị ở đây là mặc định cho mọi tank; từng tank có thể ghi đè bằng cấu hình riêng trong tanks.
  tankCommon: {
    hp: 100, // Máu mặc định của tank nếu tank không khai báo HP riêng.
    speed: 117, // Tốc độ di chuyển cơ bản mặc định của tank, tính theo đơn vị bản đồ/giây.
    radius: 19, // Bán kính hitbox mặc định dùng cho va chạm và nhận sát thương; tank có thể ghi đè.
    respawn: 3, // Thời gian tank chờ trước khi hồi sinh sau khi bị hạ.
    movementSpeedMultiplier: 1, // Hệ số nhân tốc độ di chuyển của tất cả tank; 1.1 = nhanh hơn 10%.
    fireCooldownMultiplier: 1, // Hệ số nhân thời gian hồi giữa hai phát bắn thường; 0.8 = bắn nhanh hơn 20%.
    hitboxRadiusMultiplier: 1, // Hệ số nhân bán kính hitbox của tất cả tank; lớn hơn 1 thì dễ va chạm/trúng đạn hơn.
    basic: { // Cấu hình đòn đánh thường dùng khi nhấn/giữ chuột trái.
      damage: 10, // Sát thương cơ bản của mỗi viên đạn thường.
      cooldown: 0.5, // Thời gian chờ giữa hai phát bắn thường, tính bằng giây.
      range: 536.9, // Tầm bay tối đa của đạn thường tính từ tâm tank.
      projectileSpeed: 670, // Tốc độ cơ sở của đạn thường trước khi nhân projectileSpeedFactor.
      projectileRadius: 3, // Bán kính hitbox của viên đạn thường; tăng để đạn dễ va chạm mục tiêu hơn.
    },
    dash: { // Cấu hình kỹ năng lướt chung; tank riêng có thể ghi đè.
      cooldown: 5, // Thời gian hồi kỹ năng lướt, tính bằng giây.
      duration: 0.16, // Thời gian duy trì trạng thái lướt, tính bằng giây.
      speedMultiplier: 2.6, // Hệ số nhân tốc độ khi lướt so với tốc độ di chuyển hiện tại.
    },
    slowMultiplier: 0.6, // Hệ số tốc độ còn lại khi bị hiệu ứng làm chậm thông thường; 0.6 nghĩa là còn 60% tốc độ.
  },

  // ===== CHỈ SỐ VÀ KỸ NĂNG TỪNG LOẠI TANK =====
  // basic: đòn đánh thường; q/e/rmb: ba kỹ năng tương ứng Q, E và chuột phải.
  // Mỗi tank chỉ cần khai báo các thuộc tính muốn ghi đè so với tankCommon.
  tanks: {
    striker: {
      hp: 90, // Máu tối đa của Striker.
      speed: 123, // Tốc độ di chuyển cơ bản của Striker.
      radius: 19, // Bán kính hitbox của Striker.
      basic: { // Đòn đánh thường của Striker.
        damage: 11, // Sát thương mỗi viên đạn thường.
        cooldown: 0.43, // Thời gian giữa hai phát bắn thường.
        range: 536.9, // Tầm bắn tối đa của đạn thường.
      },
      q: { // Arc Salvo: bắn nhiều viên đạn theo các góc được chỉ định.
        cooldown: 10, // Thời gian hồi kỹ năng Q.
        damage: 22, // Sát thương của mỗi viên đạn trong loạt bắn.
        projectileSpeed: 730, // Tốc độ cơ sở của đạn Q trước hệ số toàn cục.
        projectileRadius: 3, // Bán kính hitbox của mỗi viên đạn Q.
        range: 583.1, // Tầm bay tối đa của đạn Q.
        angles: [-0.2, 0, 0.2], // Góc lệch của từng viên so với hướng ngắm, tính bằng radian; thêm phần tử để bắn thêm viên.
      },
      e: { // Overdrive: tăng tốc di chuyển và tốc độ bắn trong một khoảng thời gian.
        cooldown: 12, // Thời gian hồi kỹ năng E.
        duration: 5, // Thời gian hiệu lực của Overdrive.
        speedMultiplier: 1.2, // Hệ số nhân tốc độ di chuyển khi Overdrive hoạt động.
        fireCooldownMultiplier: 0.6, // Hệ số nhân cooldown bắn khi Overdrive hoạt động; thấp hơn nghĩa là bắn nhanh hơn.
      },
      rmb: { // Twin Missile: bắn hai tên lửa theo các góc lệch quanh hướng ngắm.
        cooldown: 8, // Thời gian hồi kỹ năng chuột phải.
        damage: 20, // Sát thương mỗi tên lửa.
        projectileSpeed: 720, // Tốc độ cơ sở của tên lửa trước hệ số toàn cục.
        projectileRadius: 4, // Bán kính hitbox của tên lửa.
        range: 576.1, // Tầm bay tối đa của tên lửa.
        angles: [-0.09, 0.09], // Góc lệch của từng tên lửa so với hướng ngắm, tính bằng radian.
      },
    },
    bulwark: {
      hp: 150, // Máu tối đa của Bulwark; tăng để tank chống chịu tốt hơn.
      speed: 90, // Tốc độ di chuyển cơ bản của Bulwark.
      radius: 23, // Bán kính hitbox của Bulwark.
      basic: { // Đòn đánh thường của Bulwark.
        damage: 13, // Sát thương mỗi viên đạn thường.
        cooldown: 0.66, // Thời gian giữa hai phát bắn thường.
        range: 539.7, // Tầm bắn tối đa của đạn thường.
      },
      q: { // Bastion: tạo lá chắn hấp thụ sát thương cho bản thân.
        cooldown: 11, // Thời gian hồi kỹ năng Q.
        shield: 55, // Lượng sát thương lá chắn có thể hấp thụ.
        duration: 4, // Thời gian lá chắn tồn tại.
      },
      e: { // Shock Ring: gây sát thương và làm chậm đối thủ quanh Bulwark.
        cooldown: 10, // Thời gian hồi kỹ năng E.
        damage: 13, // Sát thương gây ra cho mỗi mục tiêu trong vùng ảnh hưởng.
        radius: 200, // Bán kính vùng gây sát thương tính từ Bulwark.
        slowDuration: 1.4, // Thời gian hiệu ứng làm chậm lên mục tiêu trúng chiêu.
      },
      rmb: { // Reinforced Armor: giảm sát thương nhận vào trong thời gian hiệu lực.
        cooldown: 12, // Thời gian hồi kỹ năng chuột phải.
        duration: 5, // Thời gian hiệu lực của giáp cường hóa.
        damageMultiplier: 0.75, // Hệ số sát thương nhận vào; 0.65 nghĩa là chỉ nhận 65% sát thương.
      },
    },
    scout: {
      hp: 80, // Máu tối đa của Scout.
      speed: 160, // Tốc độ di chuyển cơ bản của Scout.
      radius: 16, // Bán kính hitbox của Scout.
      basic: { // Đòn đánh thường của Scout.
        damage: 8, // Sát thương mỗi viên đạn thường.
        cooldown: 0.32, // Thời gian giữa hai phát bắn thường.
        range: 534.8, // Tầm bắn tối đa của đạn thường.
      },
      q: { // Phase Lunge: lướt nhanh theo hướng ngắm; chuyển động vẫn bị vật cản chặn.
        cooldown: 7, // Thời gian hồi kỹ năng Q.
        distance: 150, // Quãng đường lướt tối đa tính theo đơn vị bản đồ.
      },
      e: { // Trip Mine: đặt mìn, chờ kích hoạt rồi gây sát thương trong vùng nổ.
        cooldown: 11, // Thời gian hồi kỹ năng E.
        damage: 30, // Sát thương của vụ nổ lên mỗi mục tiêu.
        triggerRadius: 80, // Bán kính phát hiện mục tiêu để kích hoạt mìn.
        radius: 100, // Bán kính vùng gây sát thương sau khi mìn kích nổ.
        lifetime: 12, // Thời gian mìn tồn tại tối đa trước khi tự biến mất.
        armDelay: 0.2, // Thời gian mìn cần để kích hoạt; mục tiêu đến trước thời điểm này không làm nổ mìn.
        slowDuration: 1.5, // Thời gian làm chậm mục tiêu trúng vụ nổ.
        maxActive: 64, // Số mìn tối đa được phép tồn tại đồng thời theo giới hạn kỹ năng.
      },
      rmb: { // Cloaking: tàng hình trong thời gian hiệu lực; tấn công có thể làm mất tàng hình.
        cooldown: 13, // Thời gian hồi kỹ năng chuột phải.
        duration: 4, // Thời gian tàng hình.
      },
    },
    warden: {
      hp: 100, // Máu tối đa của Warden.
      speed: 114, // Tốc độ di chuyển cơ bản của Warden.
      radius: 19, // Bán kính hitbox của Warden.
      basic: { // Đòn đánh thường của Warden.
        damage: 9, // Sát thương mỗi viên đạn thường.
        cooldown: 0.48, // Thời gian giữa hai phát bắn thường.
        range: 536.9, // Tầm bắn tối đa của đạn thường.
      },
      q: { // Repair Field: hồi máu cho Warden và đồng đội trong vùng ảnh hưởng.
        cooldown: 12, // Thời gian hồi kỹ năng Q.
        heal: 40, // Lượng HP hồi cho mỗi đồng đội hợp lệ trong vùng.
        radius: 180, // Bán kính vùng hồi máu tính từ Warden.
      },
      e: { // Frost Lance: bắn đạn gây sát thương và làm chậm mục tiêu.
        cooldown: 9, // Thời gian hồi kỹ năng E.
        damage: 15, // Sát thương khi viên đạn trúng mục tiêu.
        projectileSpeed: 860, // Tốc độ cơ sở của đạn trước hệ số toàn cục.
        projectileRadius: 3, // Bán kính hitbox của viên đạn.
        range: 713.3, // Tầm bay tối đa của đạn kỹ năng.
        slowDuration: 2, // Thời gian làm chậm mục tiêu trúng đạn.
      },
      rmb: { // Team Shield: cấp lá chắn cho Warden và đồng đội trong vùng ảnh hưởng.
        cooldown: 12, // Thời gian hồi kỹ năng chuột phải.
        shield: 25, // Lượng sát thương lá chắn có thể hấp thụ cho mỗi mục tiêu.
        duration: 4, // Thời gian lá chắn tồn tại.
        radius: 145, // Bán kính vùng cấp lá chắn tính từ Warden.
      },
    },
    transformer: {
      hp: 105, // Máu tối đa của Transformer.
      speed: 117, // Tốc độ di chuyển cơ bản của Transformer.
      radius: 21, // Bán kính hitbox của Transformer.
      basic: { // Đòn đánh thường của Transformer.
        damage: 10, // Sát thương mỗi viên đạn thường.
        cooldown: 0.5, // Thời gian giữa hai phát bắn thường.
        range: 538.3, // Tầm bắn tối đa của đạn thường.
      },
      q: { // Orbital Strike: chọn vị trí bằng con trỏ và gây sát thương trong vùng tại điểm đó.
        cooldown: 14, // Thời gian hồi kỹ năng Q.
        damage: 30, // Sát thương lên mỗi mục tiêu trong vùng nổ.
        radius: 200, // Bán kính vùng gây sát thương quanh vị trí được chọn.
        castRange: null, // Tầm chọn vị trí; null nghĩa là dùng tầm bắn thường của Transformer.
      },
      e: { // Energy Cannon: bắn đạn năng lượng gây sát thương và choáng.
        cooldown: 8, // Thời gian hồi kỹ năng E.
        damage: 20, // Sát thương khi đạn trúng mục tiêu.
        projectileSpeed: 810, // Tốc độ cơ sở của đạn trước hệ số toàn cục.
        projectileRadius: 6, // Bán kính hitbox của đạn năng lượng.
        range: 648.2, // Tầm bay tối đa của đạn kỹ năng.
        stunDuration: 1.5, // Thời gian mục tiêu bị choáng, không thể hành động.
      },
      rmb: { // Piercing Pulse: bắn đạn xuyên nhiều mục tiêu và gây hiệu ứng làm chậm.
        cooldown: 6, // Thời gian hồi kỹ năng chuột phải.
        damage: 15, // Sát thương gây ra cho mỗi mục tiêu bị xuyên trúng.
        projectileSpeed: 790, // Tốc độ cơ sở của đạn trước hệ số toàn cục.
        projectileRadius: 15, // Bán kính hitbox của đạn xuyên.
        range: 632.1, // Tầm bay tối đa của đạn xuyên.
        slowDuration: 3, // Thời gian làm chậm mục tiêu trúng đạn.
        slowMultiplier: 0.75, // Hệ số tốc độ còn lại khi bị làm chậm; 0.75 nghĩa là còn 75% tốc độ.
        piercing: true, // Cho phép viên đạn tiếp tục bay và gây sát thương lên nhiều mục tiêu thay vì dừng ở mục tiêu đầu tiên.
      },
    },
    sniper: {
      hp: 80, // Máu tối đa của Sniper; thấp để đổi lấy khả năng tấn công tầm xa.
      speed: 95, // Tốc độ di chuyển cơ bản của Sniper.
      radius: 17, // Bán kính hitbox của Sniper.
      basic: { // Đòn đánh thường tầm xa của Sniper.
        damage: 13, // Sát thương mỗi viên đạn thường.
        cooldown: 0.72, // Thời gian giữa hai phát bắn thường.
        range: 760, // Tầm bay tối đa của đạn thường.
        projectileSpeed: 900, // Tốc độ cơ sở của đạn thường trước hệ số toàn cục.
        projectileRadius: 3, // Bán kính hitbox của đạn thường.
      },
      q: { // Charged Shot: phát bắn mạnh, tốc độ cao và có khả năng xuyên mục tiêu.
        cooldown: 9, // Thời gian hồi kỹ năng Q.
        damage: 52, // Sát thương gây ra cho mỗi mục tiêu trúng phát bắn.
        projectileSpeed: 1120, // Tốc độ cơ sở của đạn Q trước hệ số toàn cục.
        projectileRadius: 5, // Bán kính hitbox của đạn Q.
        range: 920, // Tầm bay tối đa của đạn Q.
      },
      e: { // Recon Scope: tăng sức mạnh và tầm bắn trong thời gian ngắm.
        cooldown: 14, // Thời gian hồi kỹ năng E.
        duration: 4, // Thời gian hiệu lực của Recon Scope.
        damageMultiplier: 1.35, // Hệ số nhân sát thương khi hiệu ứng có hiệu lực; 1.35 = tăng 35%.
        rangeMultiplier: 1.25, // Hệ số nhân tầm bắn khi hiệu ứng có hiệu lực; 1.25 = tăng 25%.
      },
      rmb: { // Backstep: lùi nhanh khỏi vị trí hiện tại để tạo khoảng cách.
        cooldown: 8, // Thời gian hồi kỹ năng chuột phải.
        distance: 115, // Quãng đường lùi tối đa theo đơn vị bản đồ; vật cản vẫn giới hạn chuyển động.
      },
    },
    summoner: {
      hp: 110, // Máu tối đa của Summoner.
      speed: 105, // Tốc độ di chuyển cơ bản của Summoner.
      radius: 20, // Bán kính hitbox của Summoner.
      basic: { // Đòn đánh thường của Summoner.
        damage: 9, // Sát thương mỗi viên đạn thường.
        cooldown: 0.55, // Thời gian giữa hai phát bắn thường.
        range: 520, // Tầm bay tối đa của đạn thường.
        projectileSpeed: 690, // Tốc độ cơ sở của đạn thường trước hệ số toàn cục.
        projectileRadius: 3, // Bán kính hitbox của đạn thường.
      },
      q: { // Attack Drone: triệu hồi drone tự động tìm và tấn công mục tiêu địch.
        cooldown: 12, // Thời gian hồi kỹ năng Q.
        damage: 7, // Sát thương mỗi phát bắn của drone tấn công.
        projectileSpeed: 520, // Tốc độ cơ sở của đạn drone trước hệ số toàn cục.
        projectileRadius: 5, // Bán kính hitbox đạn drone.
        range: 310, // Tầm hoạt động/tấn công của drone.
        lifetime: 8, // Thời gian drone tồn tại trước khi tự biến mất.
        fireCooldown: 0.8, // Thời gian giữa hai phát bắn của mỗi drone.
        maxActive: 2, // Số drone tấn công tối đa Summoner được duy trì đồng thời.
      },
      e: { // Repair Drone: triệu hồi drone hỗ trợ hồi máu cho đồng đội.
        cooldown: 16, // Thời gian hồi kỹ năng E.
        heal: 5, // Lượng HP drone hồi trong mỗi lần hỗ trợ theo logic kỹ năng.
        radius: 150, // Bán kính tìm kiếm/hỗ trợ mục tiêu của drone hồi máu.
        lifetime: 7, // Thời gian drone hồi máu tồn tại.
        maxActive: 1, // Số drone hồi máu tối đa Summoner được duy trì đồng thời.
      },
      rmb: { // Overload: cường hóa drone, tăng sát thương và tốc độ bắn trong thời gian hiệu lực.
        cooldown: 15, // Thời gian hồi kỹ năng chuột phải.
        duration: 4, // Thời gian hiệu lực của Overload.
        damageMultiplier: 1.7, // Hệ số nhân sát thương drone; 1.7 = tăng 70%.
        fireCooldownMultiplier: 0.55, // Hệ số nhân thời gian hồi bắn drone; thấp hơn nghĩa là bắn nhanh hơn.
      },
    },
    trickster: {
      hp: 85, // Máu tối đa của Trickster.
      speed: 145, // Tốc độ di chuyển cơ bản của Trickster.
      radius: 16, // Bán kính hitbox của Trickster.
      basic: { // Đòn đánh thường của Trickster.
        damage: 9, // Sát thương mỗi viên đạn thường.
        cooldown: 0.38, // Thời gian giữa hai phát bắn thường.
        range: 510, // Tầm bay tối đa của đạn thường.
        projectileSpeed: 760, // Tốc độ cơ sở của đạn thường trước hệ số toàn cục.
        projectileRadius: 3, // Bán kính hitbox của đạn thường.
      },
      q: { // Shadow Lunge: lao về phía trước, gây sát thương xuyên thấu trên đường đi rồi tàng hình.
        cooldown: 8, // Thời gian hồi kỹ năng Q.
        distance: 145, // Quãng đường lao tối đa theo đơn vị bản đồ; địa hình/vật cản giới hạn chuyển động.
        damage: 30, // Sát thương gây ra cho mỗi kẻ địch bị lướt xuyên qua.
        stealthDuration: 3, // Thời gian tàng hình sau khi dùng Q; dùng lại Q/E khi đang tàng hình sẽ làm mới bộ đếm.
      },
      e: { // Decoy: tạo phân thân đánh lạc hướng và khiến Trickster tàng hình.
        cooldown: 13, // Thời gian hồi kỹ năng E.
        duration: 3, // Thời gian phân thân tồn tại.
        hp: 35, // Máu của phân thân trước khi bị phá hủy.
        stealthDuration: 3, // Thời gian Trickster tàng hình sau khi tạo phân thân; dùng Q/E sẽ làm mới, không cộng dồn.
      },
      rmb: { // Phase Shift: kích hoạt trạng thái dịch chuyển/miễn nhiễm theo logic kỹ năng.
        cooldown: 14, // Thời gian hồi kỹ năng chuột phải.
        duration: 1, // Thời gian duy trì Phase Shift.
      },
    },
    sentinel: {
      hp: 120, // Máu tối đa của Sentinel; thiên về bảo vệ và đứng tuyến trước.
      speed: 100, // Tốc độ di chuyển cơ bản của Sentinel.
      radius: 21, // Bán kính hitbox của Sentinel.
      basic: { // Đòn đánh thường cân bằng giữa sát thương và nhịp bắn.
        damage: 10, // Sát thương mỗi viên đạn thường.
        cooldown: 0.58, // Thời gian giữa hai phát bắn thường.
        range: 525, // Tầm bay tối đa của đạn thường.
      },
      q: { // Aegis Field: cấp lá chắn cho đồng đội ở gần Sentinel.
        cooldown: 13, // Thời gian hồi kỹ năng Q.
        shield: 35, // Lượng sát thương lá chắn hấp thụ cho mỗi đồng minh.
        duration: 4, // Thời gian lá chắn tồn tại.
        radius: 165, // Bán kính cấp lá chắn tính từ Sentinel.
      },
      e: { // Guardian Link: giảm sát thương cho đồng minh yếu máu nhất trong tầm.
        cooldown: 15, // Thời gian hồi kỹ năng E.
        duration: 3.5, // Thời gian hiệu lực liên kết bảo hộ.
        damageReduction: 0.35, // Tỷ lệ sát thương bị giảm; 0.35 = giảm 35%.
        range: 260, // Bán kính chọn đồng minh nhận liên kết.
      },
      rmb: { // Repulse Pulse: gây sát thương và đẩy lùi kẻ địch quanh Sentinel.
        cooldown: 12, // Thời gian hồi kỹ năng chuột phải.
        damage: 16, // Sát thương gây ra cho mỗi kẻ địch trúng xung lực.
        radius: 175, // Bán kính tác động tính từ Sentinel.
        knockback: 85, // Quãng đường đẩy lùi tối đa; vật cản và va chạm vẫn giới hạn di chuyển.
      },
    },
    berserker: {
      hp: 125, // Máu tối đa của Berserker; đủ chống chịu khi áp sát nhưng không thay thế tank chuyên thủ.
      speed: 108, // Tốc độ di chuyển cơ bản; cân bằng giữa khả năng truy đuổi và trọng lượng giáp.
      radius: 21, // Bán kính hitbox của Berserker.
      basic: { // Đòn đánh thường tầm trung, thiên về sát thương ổn định.
        damage: 12, // Sát thương mỗi viên đạn thường.
        cooldown: 0.56, // Thời gian giữa hai phát bắn thường.
        range: 515, // Tầm bay tối đa của đạn thường.
      },
      q: { // Breakthrough: lao thẳng theo hướng ngắm, gây sát thương xuyên cho địch trên đường đi.
        cooldown: 10, // Thời gian hồi kỹ năng Q.
        distance: 190, // Quãng đường lao tối đa; tường, công trình và va chạm giới hạn chuyển động.
        damage: 25, // Sát thương cho mỗi kẻ địch bị lướt xuyên qua.
      },
      e: { // Adrenaline: tăng tốc chạy và sát thương đòn đánh thường trong thời gian ngắn.
        cooldown: 14, // Thời gian hồi kỹ năng E.
        duration: 4, // Thời gian hiệu lực của Adrenaline.
        speedMultiplier: 1.3, // Hệ số nhân tốc độ di chuyển; 1.3 = nhanh hơn 30%.
        damageMultiplier: 1.25, // Hệ số nhân sát thương đạn thường; 1.25 = tăng 25%.
      },
      rmb: { // Ground Slam: gây sát thương diện rộng và làm chậm kẻ địch quanh Berserker.
        cooldown: 12, // Thời gian hồi kỹ năng chuột phải.
        damage: 22, // Sát thương gây ra cho mỗi kẻ địch trong vùng.
        radius: 155, // Bán kính vùng tác động tính từ Berserker.
        slowDuration: 1.8, // Thời gian làm chậm mục tiêu trúng Ground Slam.
      },
    },
    mortar: {
      hp: 88, // Máu thấp; Mortar cần giữ khoảng cách và chọn vị trí an toàn.
      speed: 98, // Cơ động thấp, phù hợp vai trò pháo binh hạng nặng.
      radius: 19, // Bán kính hitbox.
      basic: {
        damage: 10, // Sát thương đòn thường.
        cooldown: 0.64, // Nhịp bắn chậm hơn để đổi lấy tầm bắn xa.
        range: 700, // Tầm bắn thường dài.
        projectileSpeed: 760,
        projectileRadius: 3,
      },
      q: { // Heavy Shell: đạn cầu vồng nổ mạnh tại điểm được chỉ định.
        cooldown: 10,
        damage: 38,
        radius: 112,
        range: 700,
        flightBase: 0.38,
        flightPerUnit: 0.00085,
      },
      e: { // Target Marker: đánh dấu khu vực rồi gọi một đợt pháo kích nhỏ.
        cooldown: 14,
        damage: 25,
        radius: 128,
        range: 650,
        flightTime: 0.95,
        slowDuration: 1.5,
      },
      rmb: { // Recoil Drive: dùng lực giật pháo để lùi nhanh khỏi nguy hiểm.
        cooldown: 9,
        distance: 145,
      },
    },
  },

  // ===== TRỤ VÀ CĂN CỨ =====
  tower: {
    outerHp: 1400, // Máu tối đa của trụ vòng ngoài; giảm để đẩy nhanh nhịp phá trụ.
    innerHp: 1800, // Máu tối đa của trụ vòng trong; thường đặt cao hơn trụ ngoài để tăng độ khó khi tiến sâu.
    radius: 39, // Bán kính hitbox của trụ, dùng cho va chạm và nhận đạn.
    range: 295, // Tầm phát hiện/khai hỏa của trụ tính từ tâm trụ.
    damage: 20, // Sát thương mỗi viên đạn trụ gây ra.
    cooldown: 0.95, // Thời gian giữa hai phát bắn của trụ.
    projectileSpeed: 580, // Tốc độ cơ sở của đạn trụ trước hệ số toàn cục.
    projectileRadius: 4, // Bán kính hitbox của đạn trụ.
    projectileTravel: 493, // Quãng đường tối đa đạn trụ bay từ đầu nòng.
    immuneOutsideRange: true, // Nếu true, tank không thể gây sát thương lên trụ khi đứng ngoài attackRange của trụ.
  },
  core: {
    hp: 3600, // Máu tối đa của căn cứ chính; phá hủy căn cứ sẽ kết thúc trận Siege.
    radius: 62, // Bán kính hitbox của căn cứ.
    range: 320, // Tầm phát hiện/khai hỏa của căn cứ.
    damage: 23, // Sát thương mỗi viên đạn căn cứ gây ra.
    cooldown: 0.95, // Thời gian giữa hai phát bắn của căn cứ.
    projectileSpeed: 580, // Tốc độ cơ sở của đạn căn cứ trước hệ số toàn cục.
    projectileRadius: 4, // Bán kính hitbox của đạn căn cứ.
    projectileTravel: 493, // Quãng đường tối đa đạn căn cứ bay từ đầu nòng.
  },

  // ===== LÍNH =====
  minion: {
    waveInterval: 36, // Khoảng thời gian giữa hai đợt lính; tăng 50% so với 24 giây trước đây.
    waveSize: 5, // Số lính mỗi đội được tạo ở mỗi lane trong một đợt.
    maxCount: 150, // Tổng số lính tối đa được phép tồn tại trong bản đồ cùng lúc.
    lifetime: 112, // Tuổi thọ tối đa của mỗi lính trước khi tự biến mất.
    range: 195, // Tầm phát hiện mục tiêu mặc định của lính; loại light/heavy có thể ghi đè.
    projectileSpeed: 500, // Tốc độ cơ sở của đạn lính trước hệ số toàn cục.
    projectileRadius: 2.4, // Bán kính hitbox của đạn lính.
    projectileTravel: 290, // Quãng đường tối đa đạn lính bay từ đầu nòng.
    light: { // Lính thường: đông hơn, di chuyển nhanh hơn nhưng ít máu/sát thương hơn.
      hp: 65, // Máu tối đa của một lính thường.
      radius: 10, // Bán kính hitbox của lính thường.
      speed: 75, // Tốc độ di chuyển của lính thường.
      damage: 8, // Sát thương mỗi phát bắn của lính thường.
      cooldown: 0.95, // Thời gian giữa hai phát bắn của lính thường.
    },
    heavy: { // Lính nặng: chậm hơn, trâu hơn và gây sát thương cao hơn.
      hp: 110, // Máu tối đa của một lính nặng.
      radius: 14, // Bán kính hitbox của lính nặng.
      speed: 64.8, // Tốc độ di chuyển của lính nặng.
      damage: 14, // Sát thương mỗi phát bắn của lính nặng.
      cooldown: 1.3, // Thời gian giữa hai phát bắn của lính nặng.
    },
  },

  // ===== QUÁI RỪNG (NEUTRAL CAMP) =====
  // Hiện chưa có boss riêng; các quái rừng hiện tại dùng cấu hình chung này.
  neutral: {
    hp: 120, // Máu tối đa của quái rừng.
    radius: 20, // Bán kính hitbox của quái rừng.
    range: 165, // Khoảng cách quái rừng phát hiện và có thể tấn công tank địch.
    damage: 9, // Sát thương mỗi phát bắn của quái rừng.
    cooldown: 1.2, // Thời gian giữa hai phát bắn của quái rừng.
    projectileSpeed: 475, // Tốc độ cơ sở của đạn quái rừng trước hệ số toàn cục.
    projectileRadius: 3, // Bán kính hitbox của đạn quái rừng.
    projectileTravel: 237.5, // Quãng đường tối đa đạn quái rừng bay từ đầu nòng.
    respawn: 35, // Thời gian quái rừng hồi sinh sau khi bị tiêu diệt.
    respawnFireDelay: 1, // Thời gian chờ sau khi quái rừng hồi sinh trước khi được bắn.
  },

  // ===== TIẾN TRÌNH TRONG TRẬN =====
  progression: {
    minorSkillCooldown: 20, // Hồi chiêu dùng chung cho bốn kỹ năng phụ.
    respawnPerDeath: 1.5, // Mỗi lần chết làm tăng thêm 1.5 giây vào thời gian hồi sinh cơ bản.
    recallChannel: 5, // Thời gian niệm biến về căn cứ.
    healZoneRadius: 112, // Bán kính vùng hồi máu quanh khu vực hồi sinh.
    healZoneRate: 20, // Tốc độ hồi máu trong cửa sổ hồi phục.
    healZoneWindow: 1, // Mỗi lần kích hoạt hồi trong một giây.
    healZoneCooldown: 10, // Mỗi đơn vị chỉ kích hoạt lại sau 10 giây.
    minorHeal: 30, // HP hồi từ kỹ năng phụ.
    minorSpeedMultiplier: 1.2, // Tăng tốc 20%.
    minorSpeedDuration: 3, // Thời gian tăng tốc.
    minorDashDistance: 100, // Quãng đường lướt.
    minorShield: 30, // Sức mạnh khiên phụ; không tự hết hạn.
    maxLevel: 20, // Cấp tối đa trong một trận.
    hpPerLevel: 0.05, // Mỗi cấp tăng 5% HP cơ bản.
    damagePerLevel: 0.02, // Mỗi cấp tăng 2% sát thương cơ bản.
    xpBase: 100, // XP cần cho cấp đầu tiên.
    xpStep: 30, // Mỗi cấp tiếp theo cần thêm lượng XP này.
    rewards: {
      neutral: { gold: 10, xp: 15 }, // Quái rừng nhỏ.
      minion: { gold: 5, xp: 8 }, // Lính địch.
      player: { gold: 50, xp: 75 }, // Tank địch bị hạ.
    },
  },

  // ===== CHẾ ĐỘ CHƠI =====
  modes: {
    solo: { // Chế độ luyện tập cá nhân đối đầu bot.
      name: 'Solo', // Tên chế độ nội bộ/hiển thị ngắn.
      label: 'Luyện tập', // Nhãn hiển thị trên giao diện chọn chế độ.
      desc: '1 người vs bot', // Mô tả ngắn trên giao diện.
      duration: 180, // Thời lượng tối đa của trận Solo, tính bằng giây.
      blue: 10, // Mốc điểm thắng của đội xanh.
      red: 8, // Mốc điểm thắng của đội đỏ/bot.
      defaultBots: 3, // Số bot mặc định khi tạo phòng Solo.
    },
    pve: { // Chế độ hợp tác: người chơi cùng đội chống lại bot.
      name: 'Co-op', // Tên chế độ nội bộ/hiển thị ngắn.
      label: 'PvE', // Nhãn hiển thị trên giao diện chọn chế độ.
      desc: 'Cả đội vs bot', // Mô tả ngắn trên giao diện.
      duration: 240, // Thời lượng tối đa của trận PvE, tính bằng giây.
      blue: 20, // Mốc điểm thắng của đội xanh/người chơi.
      red: 15, // Mốc điểm thắng của đội đỏ/bot.
      defaultBots: 5, // Số bot mặc định khi tạo phòng PvE.
    },
    pvp: { // Chế độ hai đội cạnh tranh điểm hạ gục.
      name: 'Deathmatch', // Tên chế độ nội bộ/hiển thị ngắn.
      label: 'PvP', // Nhãn hiển thị trên giao diện chọn chế độ.
      desc: 'Đội nào nhiều mạng hơn', // Mô tả ngắn trên giao diện.
      duration: 300, // Thời lượng tối đa của trận PvP, tính bằng giây.
      blue: 15, // Mốc điểm thắng của đội xanh.
      red: 15, // Mốc điểm thắng của đội đỏ.
      defaultBots: 0, // Số bot mặc định; 0 nghĩa là phòng PvP không tự thêm bot.
    },
    siege: { // Chế độ công thành: đẩy lính theo lane, phá trụ và căn cứ.
      name: 'Siege', // Tên chế độ nội bộ/hiển thị ngắn.
      label: 'Công thành', // Nhãn hiển thị trên giao diện chọn chế độ.
      desc: 'Phá trụ và hạ căn cứ', // Mô tả ngắn trên giao diện.
      duration: 1200, // Thời lượng tối đa của trận Siege, tính bằng giây.
      blue: 15, // Mốc điểm đội xanh dùng trong luật tính điểm/thắng liên quan.
      red: 15, // Mốc điểm đội đỏ dùng trong luật tính điểm/thắng liên quan.
      defaultBots: 4, // Số bot mặc định khi tạo phòng Siege.
    },
  },

  // ===== ĐỘ KHÓ VÀ HÀNH VI BOT =====
  // reaction: thời gian giữa các lần bot cập nhật quyết định; thấp hơn = phản ứng nhanh hơn.
  // aimError/minError: sai số góc ngắm tính bằng radian; thấp hơn = ngắm chính xác hơn.
  // range: khoảng cách tối đa bot ưu tiên/phát hiện mục tiêu; không phải tầm bay đạn.
  // strafe: cường độ di chuyển ngang khi giao tranh; fireChance/skillChance là xác suất từ 0 đến 1.
  // skill: bật/tắt việc bot chủ động dùng kỹ năng; skillInterval là thời gian tối thiểu giữa các lần cân nhắc dùng kỹ năng.
  // lead: mức dự đoán vị trí mục tiêu đang di chuyển; 0 = không dự đoán, 1 = dùng đầy đủ vận tốc dự đoán.
  // retreat: ngưỡng máu thấp để bot cân nhắc rút lui, biểu diễn theo tỷ lệ HP tối đa.
  bots: {
    easy: { // Bot dễ: phản ứng chậm, ngắm kém chính xác và không chủ động dùng kỹ năng.
      name: 'Dễ', // Tên độ khó hiển thị.
      reaction: 1.15, // Khoảng thời gian giữa hai lần bot suy nghĩ; tăng để bot phản ứng chậm hơn.
      aimError: 1.5, // Biên độ sai số ngắm ngẫu nhiên; tăng để bot bắn lệch nhiều hơn.
      minError: 0.24, // Sai số ngắm tối thiểu; tránh bot ngắm quá chính xác ngay cả khi aimError nhỏ.
      range: 430, // Tầm phát hiện/đánh giá mục tiêu của bot.
      strafe: 0.08, // Cường độ đảo ngang khi giao tranh; tăng để bot di chuyển ngang nhiều hơn.
      fireChance: 0.62, // Xác suất bot quyết định bắn khi có mục tiêu hợp lệ (0–1).
      skill: false, // false = bot không chủ động sử dụng kỹ năng.
      skillChance: 0, // Xác suất dùng kỹ năng khi điều kiện phù hợp; hiện không có tác dụng vì skill=false.
      skillInterval: 99, // Khoảng thời gian giữa các lần cân nhắc kỹ năng; hiện rất dài vì bot không dùng kỹ năng.
      lead: 0, // Mức dự đoán hướng di chuyển mục tiêu khi ngắm; 0 = không bắn đón.
      retreat: 0, // Ngưỡng rút lui theo tỷ lệ HP; 0 = không chủ động rút lui theo ngưỡng máu.
    },
    normal: { // Bot trung bình: phản ứng và độ chính xác cân bằng, thỉnh thoảng dùng kỹ năng.
      name: 'Vừa', // Tên độ khó hiển thị.
      reaction: 0.55, // Khoảng thời gian giữa hai lần bot suy nghĩ.
      aimError: 0.58, // Biên độ sai số ngắm ngẫu nhiên.
      minError: 0.04, // Sai số ngắm tối thiểu.
      range: 480, // Tầm phát hiện/đánh giá mục tiêu của bot.
      strafe: 0.35, // Cường độ đảo ngang khi giao tranh.
      fireChance: 0.82, // Xác suất bot quyết định bắn khi có mục tiêu hợp lệ (0–1).
      skill: true, // Cho phép bot chủ động sử dụng kỹ năng.
      skillChance: 0.25, // Xác suất bot dùng kỹ năng khi điều kiện phù hợp (25%).
      skillInterval: 3.8, // Khoảng thời gian tối thiểu giữa các lần cân nhắc dùng kỹ năng.
      lead: 0, // Mức dự đoán hướng di chuyển mục tiêu; 0 = không bắn đón.
      retreat: 0, // Ngưỡng rút lui theo tỷ lệ HP; 0 = không chủ động rút lui theo ngưỡng máu.
    },
    hard: { // Bot khó: phản ứng nhanh, ngắm chính xác hơn và có thể rút lui khi yếu máu.
      name: 'Khó', // Tên độ khó hiển thị.
      reaction: 0.28, // Khoảng thời gian giữa hai lần bot suy nghĩ.
      aimError: 0.20, // Biên độ sai số ngắm ngẫu nhiên; thấp hơn giúp bot bắn chính xác hơn.
      minError: 0, // Không áp dụng sai số ngắm tối thiểu bổ sung.
      range: 520, // Tầm phát hiện/đánh giá mục tiêu của bot.
      strafe: 0.65, // Cường độ đảo ngang khi giao tranh.
      fireChance: 0.94, // Xác suất bot quyết định bắn khi có mục tiêu hợp lệ (94%).
      skill: true, // Cho phép bot chủ động sử dụng kỹ năng.
      skillChance: 0.55, // Xác suất bot dùng kỹ năng khi điều kiện phù hợp (55%).
      skillInterval: 1.8, // Khoảng thời gian tối thiểu giữa các lần cân nhắc dùng kỹ năng.
      lead: 0.35, // Mức bắn đón mục tiêu; 0.35 = dự đoán một phần chuyển động của mục tiêu.
      retreat: 0.20, // Bot cân nhắc rút lui khi HP còn khoảng 20% tối đa hoặc thấp hơn.
    },
    master: { // Bot cao nhất: phản ứng rất nhanh, ngắm gần chính xác và dự đoán chuyển động tốt.
      name: 'Pháp sư Trung Hoa', // Tên độ khó hiển thị.
      reaction: 0.10, // Khoảng thời gian giữa hai lần bot suy nghĩ; rất thấp nên bot cập nhật quyết định thường xuyên.
      aimError: 0.022, // Biên độ sai số ngắm rất nhỏ; tăng để bot bắn kém chính xác hơn.
      minError: 0, // Không áp dụng sai số ngắm tối thiểu bổ sung.
      range: 650, // Tầm phát hiện/đánh giá mục tiêu của bot.
      strafe: 1, // Cường độ đảo ngang tối đa theo hệ số hiện tại.
      fireChance: 1, // Luôn quyết định bắn khi mục tiêu hợp lệ và các điều kiện khác thỏa mãn.
      skill: true, // Cho phép bot chủ động sử dụng kỹ năng.
      skillChance: 1, // Luôn chọn dùng kỹ năng khi điều kiện phù hợp và kỹ năng sẵn sàng.
      skillInterval: 0, // Không thêm thời gian chờ giữa các lần cân nhắc dùng kỹ năng.
      lead: 1, // Dùng đầy đủ dự đoán chuyển động mục tiêu để bắn đón.
      retreat: 0.38, // Bot cân nhắc rút lui khi HP còn khoảng 38% tối đa hoặc thấp hơn.
    },
  },
};
