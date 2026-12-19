// 100% 健身房零躺地 · L4-L5 护腰 & 高血压安全版训练数据

window.WORKOUT_DATA = {
  version: '2.0.0',

  // 每次训练日进场必做 · 100% 健身房器械/站姿热身（零瑜伽垫 · 零躺地 · 零在家）
  warmupRoutine: [
    {
      id: 'wu-gym-1',
      stepNum: 1,
      name: '跑步机微速唤醒走',
      en: 'Treadmill Spine-Hydrating Walk',
      machine: '跑步机 · 坡度 1–2% · 4.5–4.8 km/h',
      badge: '3 分钟',
      timerSec: 180,
      video: 'videos/cardio-walk.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=NAsObfFJXvE',
      setup: '进健身房直接上跑步机，无需铺垫或提前在家热身；坡度设 1%–2%、速度 4.5–4.8 km/h。',
      exec: '挺胸微收腹、双手自然摆臂轻松快走 3 分钟，给 L4-L5 椎间盘泵入滑液并温和唤醒心率。',
      safe: '严禁双手死抓扶手弯腰前倾；平滑升温可避免高血压人群直接上重量导致血压骤升。'
    },
    {
      id: 'wu-gym-2',
      stepNum: 2,
      name: '站姿麦肯基温和后伸',
      en: 'Standing McKenzie Lumbar Extension',
      machine: '原地站姿 · 替代垫上俯卧伸展',
      badge: '10 次 × 停 3 秒',
      timerSec: 45,
      video: 'videos/wu-mckenzie-stand.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=5ZMFpgcxVKs',
      setup: '下跑步机直接原地站稳（双脚与肩同宽），双手掌心稳稳托住臀上缘 / 下腰两侧作为支点。',
      exec: '吸气准备，呼气同时上身温和向后微展 15°–20°，定住 2–3 秒后缓慢回正，重复 10 次复位久坐后移髓核。',
      safe: '幅度宁小勿大、切忌猛折腰；若左腿出现任何麻木或放射痛，立即减小后展幅度。'
    },
    {
      id: 'wu-gym-3',
      stepNum: 3,
      name: '龙门架半悬垂牵引',
      en: 'Supported Semi-Hang Decompression',
      machine: 'Precor Dual Adjustable Pulley 顶部把手',
      badge: '2 组 × 30 秒',
      timerSec: 30,
      video: 'videos/wu-2.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=LYLfZGkcNCU',
      setup: '走到双滑轮龙门架（或高位下拉站），双手抓稳顶部把手，双脚脚尖始终轻点地面分担约 30% 体重。',
      exec: '肩背与下腰彻底放松自然下垂，借助重力温和拉开 L4-L5 椎间隙，做 2 组 × 30 秒（组间休 20 秒）。',
      safe: '结束时务必双脚踩实缓慢站直再松手，严禁双脚悬空直接跳下冲击腰椎！'
    },
    {
      id: 'wu-gym-4',
      stepNum: 4,
      name: '龙门架站姿帕洛夫抗旋转推举',
      en: 'Standing Cable Pallof Press',
      machine: 'Precor Dual Adjustable Pulley · 替代鸟狗+侧桥',
      badge: '2 组 × 每侧 6 次',
      timerSec: 30,
      video: 'videos/wu-pallof.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=-0N2xTi69t8',
      setup: '就在同一台龙门架零换场！滑轮调至胸口高度、装单手握把、插最轻 1–2 片；侧对龙门架双脚微宽于肩站稳。',
      exec: '双手合握拉至胸前，呼气收紧腹肌向前直臂推出，抵抗绳索侧拉定住 5 秒（自然呼吸），吸气收回；左右侧交替。',
      safe: '骨盆与肩膀全程如钢板般纹丝不动，零扭腰、零耸肩、绝不憋气——一站激活深层核心天然护腰！'
    }
  ],

  // 7 天循环计划（按 JS Date.getDay(): 1=周一 ... 6=周六, 0=周日）
  days: [
    {
      dayIndex: 1,
      short: '一',
      fullDay: '星期一',
      tag: '推类',
      category: 'UPPER PUSH · 上肢推',
      title: '上肢推 · 挺拔胸肌与宽肩',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '340 千卡',
      muscles: ['胸大肌', '三角肌', '肱三头肌'],
      theme: 'push',
      focus: '全程靠背锁死腰椎，发力呼气、还原吸气，每组保留 2–3 次余力。',
      routeNote: '跑步机 → 龙门架热身 → 插销推胸/肩推 → 哑铃上斜 → 龙门架手臂 → 跑步机快走',
      exercises: [
        {
          id: 'd1-e1',
          name: '坐姿器械推胸（插销式）',
          en: 'Precor Converging Chest Press',
          target: '胸大肌 · 肱三头肌',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 25,
          video: 'videos/d1-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=sqNwDkUU_Ps',
          setup: '认准插销式 Precor Converging Chest Press（免弯腰搬杠铃片）；调座椅让握把齐平中下胸，后背与臀部贴紧靠垫。',
          exec: '肩胛骨后缩下沉，呼气平稳向前推直（手肘微屈不锁死），吸气数 2 秒缓慢还原。',
          safe: '最后两下吃力时后腰绝不离开靠垫拱起，全程绝不憋气！勿用自由杠铃卧推架。'
        },
        {
          id: 'd1-e2',
          name: '30° 上斜哑铃卧推',
          en: 'Incline Dumbbell Press',
          target: '上胸饱满度 · 肩前束',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 10,
          video: 'videos/d1-e2.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=sh5ZsRpEZCw',
          setup: '哑铃区可调凳调至 30°（上调 2 格）；双手抱哑铃放膝盖上方，随躺下顺势用大腿顶到胸侧。',
          exec: '大臂与躯干呈 45°–60° 角，呼气向锁骨正上方推起，吸气控制慢放。',
          safe: '从架上拿哑铃务必屈膝挺直腰背；做完把哑铃贴回大腿顺势坐起，严禁躺着往地上扔哑铃扭腰！'
        },
        {
          id: 'd1-e3',
          name: '坐姿器械肩推（插销式）',
          en: 'Precor Converging Shoulder Press',
          target: '三角肌前中束',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 15,
          video: 'videos/d1-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=GcY6TZxfS0k',
          setup: '认准插销式 Precor Converging Shoulder Press；调座椅使握把与耳朵同高，后背贴实。',
          exec: '收紧核心，呼气向头顶上方平稳推起，吸气控制慢放至下巴高度。',
          safe: '严禁站姿推举！坐姿推起时不要挺肚子塌腰，高举过头时特别注意保持呼气不憋气。'
        },
        {
          id: 'd1-e4',
          name: '龙门架单臂绳索侧平举',
          en: 'Precor Dual Adjustable Pulley',
          target: '三角肌中束（显肩宽）',
          sets: 4,
          reps: '12–15 次/侧',
          restSec: 60,
          defaultWeight: 5,
          video: 'videos/d1-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=HwcxTFeCBdc',
          setup: '双滑轮龙门架滑轮调至最底部（1 档）；侧对龙门架，内侧手牢牢扶住立柱卸载腰椎压力。',
          exec: '外侧手微屈肘，呼气向侧上方抬起至与肩同高停顿 1 秒，吸气 2 秒慢放。',
          safe: '选最轻 1–2 片配重即可，不耸肩、不借力晃腰。'
        },
        {
          id: 'd1-e5',
          name: '龙门架绳索下压 / 坐姿三头机',
          en: 'Dual Pulley / Precor Triceps Extension',
          target: '肱三头肌',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d1-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=LXkCrxn3caQ',
          setup: '龙门架滑轮调至最高、双脚前后弓步站稳；也可直接用 Precor 二头/三头二合一插销坐姿机，零腰压更省心。',
          exec: '大臂夹紧两侧肋骨不动，呼气只动小臂向下压直，吸气慢放还原。',
          safe: '上身保持挺拔，不要含胸弯腰前倾去借体重压下。'
        }
      ],
      cardio: {
        name: '跑步机微坡快走',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '坡度 3.0%–5.0% · 速度 5.0–5.5 km/h',
        tips: '心率控制在 120–135 次/分；双手自然摆臂，不要抓扶手弯腰走，促进血管舒张平稳降压。',
        demos: [
          { label: '微坡快走', video: 'videos/cardio-walk.mp4', ytUrl: 'https://www.youtube.com/watch?v=NAsObfFJXvE' }
        ]
      }
    },
    {
      dayIndex: 2,
      short: '二',
      fullDay: '星期二',
      tag: '拉类',
      category: 'UPPER PULL · 上肢拉',
      title: '上肢拉 · 倒三角背与二头',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '350 千卡',
      muscles: ['背阔肌', '菱形肌', '肱二头肌'],
      theme: 'pull',
      focus: '100% 垂直下拉 + 扶柱单臂划船，全程零弯腰搬片、腰椎零受压！',
      routeNote: '跑步机 → 龙门架热身 → 高位下拉 → 龙门架扶柱单臂划船 → 面拉 → 牧师弯举机 → 椭圆机',
      exercises: [
        {
          id: 'd2-e1',
          name: '正握宽距高位下拉（插销式）',
          en: 'Precor Lat Pulldown',
          target: '背阔肌宽度（倒三角）',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 30,
          video: 'videos/d2-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=YCKPD4BSD2E',
          setup: '优先使用插销式 Precor Lat Pulldown；双手宽握横杆（比肩宽一掌半），坐下把海绵轴压紧卡死大腿。',
          exec: '挺胸微后倾 10° 固定不动，呼气想象用手肘往裤兜插拉至锁骨，吸气慢放温和牵引脊柱。',
          safe: '严禁靠上半身大幅度前后仰躺摇晃来甩动重量。'
        },
        {
          id: 'd2-e2',
          name: '龙门架单臂扶柱划船',
          en: 'Precor Dual Adjustable Pulley · Supported Row',
          target: '中背厚度 · 背阔肌 · 菱形肌',
          sets: 4,
          reps: '10–12 次/侧',
          restSec: 90,
          defaultWeight: 17.5,
          video: 'videos/d2-cable-row.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=pBbbR6ypIEs',
          setup: '在双滑轮龙门架将滑轮调至低位或胸腹高度、装单手握把；双脚前后弓步踩稳，空闲手死死顶住龙门架立柱分担负荷（备选：35° 上斜凳俯身哑铃划船）。',
          exec: '保持脊柱如钢板般平直，呼气先收拢单侧肩胛骨，再将手肘向髋侧后方拉到底停 1 秒，吸气控制慢放。',
          safe: '【避雷】空闲手务必撑实立柱锁死躯干，绝不借力扭腰；勿用无胸垫 Precor Low Row 或 TKO 风阻划船机！'
        },
        {
          id: 'd2-e3',
          name: '窄距对握高位下拉',
          en: 'Precor Lat Pulldown · Neutral Grip',
          target: '下背阔肌线条',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 30,
          video: 'videos/d2-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=kxeklf1Tkhw',
          setup: '在 Precor Lat Pulldown 换 V 型双握把或平行对握杆（掌心相对），大腿卡紧海绵轴。',
          exec: '呼气大臂贴近身体两侧下拉至上胸，挤压腋下背阔肌 1 秒，吸气慢放。',
          safe: '还原时手臂顺势伸直即可，腰椎始终保持中立位。'
        },
        {
          id: 'd2-e4',
          name: '坐姿 / 站姿龙门架面拉',
          en: 'Precor Dual Adjustable Pulley',
          target: '三角肌后束 · 矫正圆肩',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 12.5,
          video: 'videos/d2-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=0Po47vvj9g4',
          setup: '双滑轮龙门架滑轮调至胸口高度装双头绳索；可坐在训练凳上或前后弓步站稳（免跪地！）。',
          exec: '呼气把绳索拉向鼻梁 / 额头方向，同时小臂向后外旋打开，停顿 1 秒吸气还原。',
          safe: '选轻重量专注体会肩后侧与上背酸胀，绝不后仰晃腰。'
        },
        {
          id: 'd2-e5',
          name: '牧师垫器械弯举',
          en: 'Precor Biceps Curl / Triceps Extension',
          target: '肱二头肌',
          sets: 3,
          reps: '12 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d2-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=HhHHBj3qTJ4',
          setup: '首选 Precor 二头/三头二合一插销机，调好座椅使上臂平贴斜垫（备选 60° 靠背哑铃弯举）。',
          exec: '上臂全程贴死斜垫不动，呼气弯举收紧二头，吸气慢放还原。',
          safe: '坐姿锁死上臂，100% 杜绝站姿弯举时的挺腰代偿。'
        }
      ],
      cardio: {
        name: '椭圆机稳态燃脂',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '中等阻力 Level 5–8 · 心率 120–135',
        tips: '双脚全脚掌踩实踏板不悬空，零地面冲击；踩踏时骨盆稳定不要左右大幅扭腰。',
        demos: [
          { label: '椭圆机', video: 'videos/cardio-elliptical.mp4', ytUrl: 'https://www.youtube.com/watch?v=yISC2qwdh9I' }
        ]
      }
    },
    {
      dayIndex: 3,
      short: '三',
      fullDay: '星期三',
      tag: '休息',
      category: 'ACTIVE RECOVERY · 主动恢复',
      title: '水合修复日 · 万步温和护腰',
      type: 'rest',
      duration: '全天穿插',
      caloriesEst: '日常代谢',
      muscles: ['椎间盘水合', '心血管恢复'],
      theme: 'rest',
      focus: '无需进健身房，用分段自然快走给椎间盘泵入水分，给神经留足恢复。',
      restChecklist: [
        {
          id: 'r3-1',
          title: '分次完成 8,000–10,000 步快走',
          desc: '拆分为通勤、午饭后 15 分钟、晚饭后 25 分钟自然摆臂走，给 L4-L5 椎间盘泵入水分与营养。'
        },
        {
          id: 'r3-2',
          title: '久坐 45 分钟起身防屈曲',
          desc: '每坐 45 分钟站立 2 分钟，双手托后腰做 5 次轻柔站姿麦肯基后伸，抵消久坐挤压。'
        },
        {
          id: 'r3-3',
          title: '早起 1 小时内零弯腰穿鞋袜',
          desc: '晨起椎间盘水肿压力最高，务必坐着翘二郎腿或屈髋直背穿鞋袜，保护纤维环。'
        },
        {
          id: 'r3-4',
          title: '睡前 3 分钟慢速腹式呼吸',
          desc: '在床上自然放松，4 秒吸气、6 秒缓慢呼气，放松下背肌群并平稳夜间血压。'
        }
      ]
    },
    {
      dayIndex: 4,
      short: '四',
      fullDay: '星期四',
      tag: '核臀',
      category: 'CORE & GLUTES · 100% 健身房',
      title: '腰臀核心盔甲 + 肩臂雕刻',
      type: 'training',
      duration: '58 分钟',
      caloriesEst: '330 千卡',
      muscles: ['臀中肌', '腹横肌', '股四头', '肩后束'],
      theme: 'core',
      focus: '全套升级为 100% 健身房零躺地方案！全程使用 Precor 器械、龙门架与平凳，彻底告别在家铺垫。',
      routeNote: '跑步机 → 龙门架热身 → 坐姿髋外展 → 扶架箱式蹲 → 平凳高位平板 → 腿屈伸/弯举 → 反向飞鸟 → 快走',
      exercises: [
        {
          id: 'd3-e1-gym',
          name: '坐姿器械髋外展（臀中肌护腰）',
          en: 'Precor Outer Thigh · 替代垫上臀桥',
          target: '臀中肌 · 骨盆侧向稳定',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 25,
          video: 'videos/d3-outer-thigh.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=Oy9M4AoYnGA',
          setup: '坐上 Precor Inner / Outer Thigh 调至 Outer Thigh（外展）模式，后背与臀部完全贴实靠垫，无需躺地！',
          exec: '呼气双腿平稳向外推开，在最外侧夹紧臀部定住 2 秒，吸气 2 秒慢放控制还原。',
          safe: '脊柱挺直贴死椅背，不要前倾佝偻弯腰发力；强健臀中肌是降低 L4-L5 剪切力的护腰王牌。'
        },
        {
          id: 'd3-e2',
          name: '扶架自重浅箱式深蹲',
          en: 'Supported Box Squat · 龙门架 + 训练凳',
          target: '臀大肌 · 股四头肌',
          sets: 3,
          reps: '12 次',
          restSec: 90,
          defaultWeight: 0,
          video: 'videos/d3-e2.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=7LpLZOdz68A',
          setup: '在 Precor 双滑轮龙门架前放一张略高于膝盖的训练凳，双手轻扶龙门架立柱分担负荷。',
          exec: '腰背挺直，吸气屈髋屁股向后坐轻触凳面（不瘫坐卸力），呼气脚跟发力踩地站起。',
          safe: '【避雷】绝不要改用哈克深蹲、摆锤深蹲或 45° / 水平倒蹬机！'
        },
        {
          id: 'd3-e3-gym',
          name: '平凳高位前臂平板支撑',
          en: 'Bench-Elevated Forearm Plank · 替代麦吉尔卷腹',
          target: '腹直肌 · 深层核心等长加固',
          sets: 3,
          reps: '25–30 秒',
          restSec: 60,
          holdSec: 30,
          defaultWeight: 0,
          video: 'videos/d3-bench-plank.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=vl4XYl0kBNY',
          setup: '哑铃区找一张稳固平凳，双前臂撑在干净凳面上（完全不沾地板！），双脚后退使身体呈约 35°–40° 笔直斜线。',
          exec: '夹紧臀部、微收肋骨绷紧核心，保持顺畅鼻吸嘴呼静力保持 25–30 秒，腰椎全程零弯屈。',
          safe: '【头号避雷】严禁使用挂片式坐姿卷腹机！撑凳时绝不塌腰，若下腰发酸立刻停止本组。'
        },
        {
          id: 'd3-e4-gym',
          name: '坐姿器械腿弯举 / 轻重量腿屈伸',
          en: 'Precor Seated Leg Curl / Leg Extension',
          target: '下肢血液循环 · 膝关节稳定',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d3-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=QjNFk4F5dAs',
          setup: '优先查看 Leg Extension 背面是否有 Seated Leg Curl；若无，直接用 Precor Leg Extension 选轻松配重即可。',
          exec: '后背贴紧靠垫，选轻松无痛重量，呼气发力收缩、吸气慢放控制。',
          safe: '【左腿保护】做腿弯举时还原保留膝盖微屈，绝不把左腿拉到完全紧绷，确保左侧坐骨神经零拉扯！'
        },
        {
          id: 'd3-e5-gym',
          name: '蝴蝶机反向飞鸟',
          en: 'Precor Rear Delt / Pec Fly',
          target: '三角肌后束 · 挺拔体态',
          sets: 4,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 20,
          video: 'videos/d3-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=v0rJuhEa59c',
          setup: '面对高位下拉后方的 Precor Rear Delt / Pec Fly 坐下，胸口紧贴靠垫，双手握水平把手。',
          exec: '手肘微屈固定，呼气用肩后侧力量向后平稳展臂，顶峰停顿 1 秒，吸气慢放。',
          safe: '胸口始终贴实靠垫，不借力挺腰晃动。'
        }
      ],
      cardio: {
        name: '跑步机微坡快走',
        duration: '20–25 分钟',
        timerSec: 1200,
        params: '坡度 3.0%–4.0% · 速度 5.2–5.5 km/h',
        tips: '今日力量神经消耗适中，多走 5 分钟最大化有氧燃脂与血压平稳下降。',
        demos: [
          { label: '微坡快走', video: 'videos/cardio-walk.mp4', ytUrl: 'https://www.youtube.com/watch?v=NAsObfFJXvE' }
        ]
      }
    },
    {
      dayIndex: 5,
      short: '五',
      fullDay: '星期五',
      tag: '休息',
      category: 'ACTIVE RECOVERY · 轻松恢复',
      title: '恢复蓄力日 · 血压与步态巡检',
      type: 'rest',
      duration: '全天穿插',
      caloriesEst: '日常代谢',
      muscles: ['中枢恢复', '血压监测'],
      theme: 'rest',
      focus: '缓解一周工作疲劳，确认血压稳态，为周六上半身泵感日蓄力。',
      restChecklist: [
        {
          id: 'r5-1',
          title: '完成日常 8,000–10,000 步步行',
          desc: '保持挺胸微收腹的优雅步态，自然摆臂不低头看手机。'
        },
        {
          id: 'r5-2',
          title: '周五早晚静坐测一次血压',
          desc: '确认规律训练与服药配合下血压稳定在 < 130/80 mmHg 理想区间。'
        },
        {
          id: 'r5-3',
          title: '每坐 45 分钟站立后伸 5 次',
          desc: '双手托后腰轻柔向后微展 5 次，消除傍晚腰部久坐酸胀。'
        }
      ]
    },
    {
      dayIndex: 6,
      short: '六',
      fullDay: '星期六',
      tag: '综合',
      category: 'UPPER SCULPT · 上半身综合',
      title: '上半身综合 · 胸背肩立体泵感',
      type: 'training',
      duration: '58 分钟',
      caloriesEst: '370 千卡',
      muscles: ['胸肌', '上背', '三角肌', '手臂'],
      theme: 'sculpt',
      focus: '中次数充血塑形，拉高周末代谢；蝴蝶机反向飞鸟 + 夹胸原地转身无缝连做！',
      routeNote: '跑步机 → 龙门架热身 → 平板哑铃卧推 → 蝴蝶机反向飞鸟 + 夹胸 → 80° 侧平举 → 手臂超级组 → 有氧',
      exercises: [
        {
          id: 'd4-e1',
          name: '平板哑铃卧推（脚踩矮踏板）',
          en: 'Flat Dumbbell Bench Press',
          target: '胸大肌整体厚度',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 12.5,
          video: 'videos/d4-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=F0nWiz4dtOc',
          setup: '平躺哑铃卧推凳；双脚下各垫一块杠铃片或矮踏板，让下腰自然平贴凳面（勿用自由杠铃卧推架）。',
          exec: '肩胛骨后缩下沉，呼气将哑铃向胸口上方推起，吸气慢放控制。',
          safe: '拿放哑铃严格遵守「放膝盖顺势躺起」原则，严禁躺着往地上甩扔哑铃。'
        },
        {
          id: 'd4-e2',
          name: '蝴蝶机反向飞鸟（上背夹背）',
          en: 'Precor Rear Delt / Pec Fly · Upper Back Focus',
          target: '上背厚度 · 斜方肌中下束 · 肩后束',
          sets: 4,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 20,
          video: 'videos/d3-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=v0rJuhEa59c',
          setup: '面对 Precor Rear Delt / Pec Fly 坐下，胸口死死贴紧靠垫，双手握水平把手（做完直接原地转身调把手接下一项蝴蝶机夹胸！）。',
          exec: '手肘微屈固定，呼气有意识地先向脊柱中间夹紧肩胛骨，再向后展臂挤压上背 1 秒，吸气 2 秒慢放。',
          safe: '胸口全程贴死靠垫，100% 零腰压，严禁借力挺腰后仰甩重量。'
        },
        {
          id: 'd4-e3',
          name: '蝴蝶机坐姿夹胸',
          en: 'Precor Rear Delt / Pec Fly',
          target: '胸肌中缝线条',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 25,
          video: 'videos/d4-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=eGjt4lk6g34',
          setup: '使用 Precor Rear Delt / Pec Fly，调座椅使把手与胸口齐平，后背与头部贴紧靠垫。',
          exec: '手肘微屈，呼气在胸前合拢挤压胸肌 1 秒，吸气慢放至微拉伸即可。',
          safe: '全程后背贴死靠垫，还原不要过度向后超伸拉伤肩前囊。'
        },
        {
          id: 'd4-e4',
          name: '80° 靠背坐姿哑铃侧平举',
          en: 'Seated DB Lateral Raise',
          target: '三角肌中束（宽肩强化）',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 5,
          video: 'videos/d4-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=NZWnbd2X0j8',
          setup: '可调凳调至 80° 接近垂直，后背贴紧靠背，双手持小哑铃垂于体侧。',
          exec: '呼气向两侧平举至与肩同高，吸气用 2 秒慢放控制离心。',
          safe: '坐姿锁死躯干晃动，4–6 kg 小重量慢节奏即可充分充血。'
        },
        {
          id: 'd4-e5',
          name: '超级组：二头弯举 + 三头臂屈伸',
          en: 'Precor Biceps Curl / Triceps Extension',
          target: '肱二头肌 · 肱三头肌',
          sets: 3,
          reps: '12+12 次',
          restSec: 75,
          defaultWeight: 15,
          video: 'videos/d4-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=tESLZuEfhmk',
          ytUrl2: 'https://www.youtube.com/watch?v=LXkCrxn3caQ',
          setup: '首选直接在 Precor 二头/三头二合一插销机换档连做 12+12 次；备选 70° 靠背锤式弯举 + 龙门架下压。',
          exec: '两个动作无缝连做算 1 组，保持均匀呼吸享受泵感，绝不憋气。',
          safe: '坐姿二合一插销机全程零腰压，不晃腰、免搬片。'
        }
      ],
      cardio: {
        name: '椭圆机或微坡快走',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '心率 120–135 次/分 · 二选一',
        tips: '练后站姿扶门框 / 龙门架立柱温和拉伸胸肌，严禁弯腰摸脚趾拉伸！',
        demos: [
          { label: '椭圆机', video: 'videos/cardio-elliptical.mp4', ytUrl: 'https://www.youtube.com/watch?v=yISC2qwdh9I' },
          { label: '微坡快走', video: 'videos/cardio-walk.mp4', ytUrl: 'https://www.youtube.com/watch?v=NAsObfFJXvE' }
        ]
      }
    },
    {
      dayIndex: 0,
      short: '日',
      fullDay: '星期日',
      tag: '休息',
      category: 'FULL RECOVERY · 周末休整',
      title: '完全休息日 · 复盘与恢复',
      type: 'rest',
      duration: '轻松活动',
      caloriesEst: '日常代谢',
      muscles: ['全面恢复', '体态监测'],
      theme: 'rest',
      focus: '记录一周腰围与体感反馈，享受户外阳光散步，下周一元气开练。',
      restChecklist: [
        {
          id: 'r0-1',
          title: '早晨空腹称重 & 量腰围',
          desc: '每周稳降 0.4–0.6 kg、且早晚腰腿痛感无加重即为黄金进展。'
        },
        {
          id: 'r0-2',
          title: '户外散步 8,000 步晒太阳',
          desc: '补充天然维生素 D，强化腰椎骨密度与血管弹性。'
        },
        {
          id: 'r0-3',
          title: '复盘本周配重与身体反馈',
          desc: '若某个器械动作每组都能轻松完成上限次数且腰部零不适，下周可微增 +2.5 kg。'
        }
      ]
    }
  ],

  // 健身房器械选机速查表
  equipmentGuide: {
    safeRules: [
      '全程发力呼气、还原吸气，严禁瓦氏憋气（高血压头号铁律）。',
      '每组留力 2–3 次（RPE 7–8），追求动作精准控制而非极限冲重。',
      '优先使用 Precor 插销式器械，免去弯腰装卸 10–20 kg 杠铃片伤 L4-L5。',
      '全流程 100% 站姿 / 坐姿 / 平凳完成，彻底摆脱地面与瑜伽垫束缚。'
    ],
    preferred: [
      'Precor Dual Adjustable Pulley（双滑轮龙门架 · 牵引/帕洛夫/侧平举/面拉）',
      'Precor Converging Chest Press & Shoulder Press（插销式推胸/肩推）',
      'Precor Lat Pulldown（插销式高位下拉）',
      'Precor Rear Delt / Pec Fly（蝴蝶机夹胸 & 反向飞鸟）',
      'Precor Inner / Outer Thigh（坐姿髋外展护腰）',
      'Precor Biceps Curl / Triceps Extension（二合一插销手臂机）',
      '哑铃区可调训练凳（平凳平板 / 30° 上斜推 / 35° 俯身划船 / 80° 侧平举）',
      '跑步机（微坡快走） & 椭圆机'
    ],
    banned: [
      '挂片式坐姿卷腹机（反复腰椎屈曲压迫 L4-L5 髓核）',
      'TKO 风阻划船机（反复弯腰屈曲 + 剪切力）',
      '无胸垫 Precor Low Row 低位绳索划船',
      '哈克深蹲机 / 摆锤深蹲机（轴向压缩脊柱）',
      '45° 倒蹬机 & 水平蹬腿机（底端易骨盆后倾眨眼伤腰）',
      '自由杠铃卧推架 & 站姿杠铃推举'
    ]
  }
};
