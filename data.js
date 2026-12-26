// L4-L5 护腰 · 高血压安全版训练数据（保热耗 · 晚间解压版）

window.WORKOUT_DATA = {
  version: '2.2.4',

  // 每次训练前进场热身（约 8 分钟）
  warmupRoutine: [
    {
      id: 'wu-gym-1',
      stepNum: 1,
      name: '跑步机唤醒走',
      en: 'Treadmill Warm-up Walk',
      machine: '跑步机 · 坡度 1–2% · 4.5–4.8 km/h',
      badge: '3 分钟',
      timerSec: 180,
      video: 'videos/cardio-walk.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=NAsObfFJXvE',
      setup: '坡度 1%–2%、速度 4.5–4.8 km/h。',
      exec: '挺胸微收腹、小步幅自然摆臂走 3 分钟，温和升温并润滑腰椎。',
      safe: '不要抓扶手弯腰前倾，避免未热身直接上重量引起血压骤升。'
    },
    {
      id: 'wu-gym-2',
      stepNum: 2,
      name: '站姿麦肯基后伸',
      en: 'Standing McKenzie Extension',
      machine: '原地站姿',
      badge: '10 次 × 停 3 秒',
      timerSec: 45,
      video: 'videos/wu-mckenzie-stand.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=5ZMFpgcxVKs',
      setup: '双脚与肩同宽站稳，双手掌心托住臀上缘 / 下腰两侧作支点。',
      exec: '呼气时上身轻柔后展 15°–20°，定住 2–3 秒缓慢回正，重复 10 次。',
      safe: '幅度宁小勿大；若后仰时腰部卡痛，或左腿麻木/牵拉感向下延伸，立即停止本项。'
    },
    {
      id: 'wu-gym-3',
      stepNum: 3,
      name: '龙门架半悬垂牵引',
      en: 'Supported Semi-Hang',
      machine: 'Precor Dual Adjustable Pulley 顶部把手',
      badge: '2 组 × 30 秒',
      timerSec: 30,
      video: 'videos/wu-2.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=LYLfZGkcNCU',
      setup: '双手抓稳龙门架顶部把手，双脚脚尖始终点地分担约 30% 体重。',
      exec: '肩背与下腰完全放松自然下垂，拉开 L4-L5 椎间隙，2 组 × 30 秒（休 20 秒）。',
      safe: '结束时先双脚踩实缓慢站直再松手，严禁直接跳下冲击腰椎。'
    },
    {
      id: 'wu-gym-4',
      stepNum: 4,
      name: '站姿帕洛夫抗旋转推举',
      en: 'Standing Cable Pallof Press',
      machine: 'Precor Dual Adjustable Pulley',
      badge: '2 组 × 每侧 6 次',
      timerSec: 30,
      defaultWeight: 5,
      video: 'videos/wu-pallof.mp4',
      ytUrl: 'https://www.youtube.com/watch?v=-0N2xTi69t8',
      setup: '滑轮调至胸口高度、装单手握把、插最轻 1–2 片；侧对龙门架微屈膝站稳。',
      exec: '双手合握拉至胸前，呼气收腹直臂前推，对抗侧拉定住 5 秒（自然呼吸），吸气收回；换边。',
      safe: '骨盆与双肩全程保持正对前方，不扭腰、不耸肩、不憋气。'
    }
  ],

  // 7 天循环计划（JS Date.getDay(): 1=周一 ... 6=周六, 0=周日）
  days: [
    {
      dayIndex: 1,
      short: '一',
      fullDay: '星期一',
      tag: '推类',
      category: '星期一 · 上肢推',
      title: '上肢推 · 胸肩三头',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '340 千卡',
      muscles: ['胸大肌', '三角肌', '肱三头肌'],
      theme: 'push',
      exercises: [
        {
          id: 'd1-e1',
          name: '坐姿器械推胸',
          en: 'Precor Converging Chest Press',
          target: '胸大肌 · 三头',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 25,
          video: 'videos/d1-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=sqNwDkUU_Ps',
          setup: '调座椅使握把齐平中下胸，后背与臀部贴实靠垫。',
          exec: '肩胛骨后缩下沉，呼气平稳推直（手肘微屈不锁死），吸气 2 秒慢放还原。',
          safe: '发力吃力时后腰绝不离垫拱起，不憋气；不用自由杠铃卧推架。'
        },
        {
          id: 'd1-e2',
          name: '30° 上斜哑铃卧推',
          en: 'Incline Dumbbell Press',
          target: '上胸 · 肩前束',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 10,
          video: 'videos/d1-e2.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=sh5ZsRpEZCw',
          setup: '可调凳调至 30°；哑铃放膝盖上方，顺势躺下用大腿顶到胸侧。',
          exec: '大臂与躯干呈 45°–60°，呼气向锁骨上方推起，吸气控制慢放。',
          safe: '取放屈膝直背；重量以做完能轻松顺势坐起、腰部零发紧为上限，严禁躺着扔哑铃。'
        },
        {
          id: 'd1-e3',
          name: '坐姿器械肩推',
          en: 'Precor Converging Shoulder Press',
          target: '三角肌前中束',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 15,
          video: 'videos/d1-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=GcY6TZxfS0k',
          setup: '调座椅使握把与耳朵同高，后背贴实靠垫。',
          exec: '收紧核心，呼气平稳推至头顶上方，吸气控制慢放至下巴高度。',
          safe: '严禁站姿推举、不挺腰憋气；若当日晨起腰麻偏明显，可跳过本项改多做 2 组侧平举。'
        },
        {
          id: 'd1-e4',
          name: '龙门架单臂侧平举',
          en: 'Precor Dual Adjustable Pulley',
          target: '三角肌中束',
          sets: 4,
          reps: '12–15 次/侧',
          restSec: 60,
          defaultWeight: 5,
          video: 'videos/d1-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=HwcxTFeCBdc',
          setup: '滑轮调至最底端，侧对龙门架，内侧手抓紧立柱稳住躯干。',
          exec: '外侧手微屈肘，呼气抬至与肩同高停 1 秒，吸气 2 秒慢放。',
          safe: '用轻配重不耸肩晃腰；组间坐旁凳休息，减少连续站立疲劳。'
        },
        {
          id: 'd1-e5',
          name: '龙门架绳索下压',
          en: 'Precor Dual Adjustable Pulley',
          target: '肱三头肌',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d1-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=LXkCrxn3caQ',
          setup: '滑轮升至最高挂直杆或绳索，双脚前后弓步站稳。',
          exec: '大臂夹紧体侧不动，呼气只动小臂下压伸直，吸气慢放还原。',
          safe: '上身挺拔不弯腰前压；组间坐旁凳休息。'
        }
      ],
      cardio: {
        name: '跑步机微坡快走',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '坡度 2%–3% · 速度 4.8–5.2 km/h',
        decompress: '力量结束后，先回龙门架半悬垂 1–2 组 × 30 秒解压，再开始有氧。',
        tips: '小步幅、高步频，心率 120–135，自然摆臂不抓扶手弯腰。若白天已走 ≥ 10,500 步，缩至 10 分钟（全天封顶约 12,000 步）。',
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
      category: '星期二 · 上肢拉',
      title: '上肢拉 · 背阔与二头',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '350 千卡',
      muscles: ['背阔肌', '菱形肌', '肱二头肌'],
      theme: 'pull',
      exercises: [
        {
          id: 'd2-e1',
          name: '正握宽距高位下拉',
          en: 'Precor Lat Pulldown',
          target: '背阔肌宽度',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 30,
          video: 'videos/d2-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=YCKPD4BSD2E',
          setup: '宽握横杆（比肩宽一掌半），坐下用海绵轴卡紧大腿。',
          exec: '挺胸微后倾 10° 固定，呼气手肘向下拉至锁骨，吸气慢放顺势牵引脊柱。',
          safe: '严禁上半身大幅后仰摇晃借力。'
        },
        {
          id: 'd2-e2',
          name: '龙门架单臂扶柱划船',
          en: 'Precor Dual Adjustable Pulley',
          target: '中背 · 背阔肌',
          sets: 4,
          reps: '10–12 次/侧',
          restSec: 90,
          defaultWeight: 15,
          video: 'videos/d2-cable-row.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=pBbbR6ypIEs',
          setup: '滑轮调至胸腹高度装单手握把；前后弓步站稳，空闲手死死顶住立柱支撑。',
          exec: '脊柱保持平直，呼气先收肩胛再将手肘拉向髋侧停 1 秒，吸气慢放。',
          safe: '空闲手撑实不扭腰，组间坐旁凳休息；腰侧发紧立刻降重或换蝴蝶机反向飞鸟。不用无胸垫低位划船与风阻划船机。'
        },
        {
          id: 'd2-e3',
          name: '窄距对握高位下拉',
          en: 'Precor Lat Pulldown · V-Bar',
          target: '下背阔肌',
          sets: 3,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 30,
          video: 'videos/d2-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=kxeklf1Tkhw',
          setup: '换装 V 型双握把（掌心相对），大腿卡紧海绵轴。',
          exec: '呼气大臂贴近体侧下拉至上胸挤压 1 秒，吸气慢放还原。',
          safe: '还原时腰椎保持中立位，不借力晃腰。'
        },
        {
          id: 'd2-e4',
          name: '站姿龙门架面拉',
          en: 'Precor Dual Adjustable Pulley',
          target: '肩后束 · 上背',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 12.5,
          video: 'videos/d2-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=0Po47vvj9g4',
          setup: '滑轮调至胸口高度挂双头绳索，前后弓步站稳。',
          exec: '呼气将绳索拉向鼻梁/额头同时小臂外旋打开，停 1 秒吸气还原。',
          safe: '选轻重量专注肩后侧，不后仰晃腰；组间坐旁凳休息。'
        },
        {
          id: 'd2-e5',
          name: '坐姿器械二头弯举',
          en: 'Precor Biceps / Triceps Machine',
          target: '肱二头肌',
          sets: 3,
          reps: '12 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d2-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=rdF7anjuSW0',
          setup: '档位拨至 Biceps Curl（弯举），调座椅让大臂平贴斜垫。',
          exec: '大臂全程贴垫不动，呼气弯举收紧二头，吸气 2 秒慢放。',
          safe: '坐姿锁死上臂，不耸肩、不挺腰代偿。'
        }
      ],
      cardio: {
        name: '椭圆机稳态燃脂',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '阻力 Level 4–6 · 心率 120–135',
        decompress: '力量结束后，先回龙门架半悬垂 1–2 组 × 30 秒解压，再开始有氧。',
        tips: '全脚掌踩实，手轻扶固定把手稳住骨盆少扭腰。若左腿有牵拉感换低坡小步快走；白天已走 ≥ 10,500 步则缩至 10 分钟。',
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
      category: '星期三 · 恢复日',
      title: '主动恢复 · 日常步行',
      type: 'rest',
      duration: '全天穿插',
      caloriesEst: '日常代谢',
      muscles: ['椎间盘修复', '心血管恢复'],
      theme: 'rest',
      restChecklist: [
        {
          id: 'r3-1',
          title: '分次步行 8,000–12,000 步',
          desc: '拆分为通勤与饭后散步，单日封顶约 12,000 步，不硬冲 15,000 步。'
        },
        {
          id: 'r3-2',
          title: '久坐 45 分钟起身活动 2 分钟',
          desc: '起身走动或做 5 次轻柔站姿后伸（若后伸引发左腿麻痛则只走动）。'
        },
        {
          id: 'r3-3',
          title: '早起 1 小时零弯腰穿鞋袜',
          desc: '晨起椎间盘内压最高，坐着或屈髋直背穿鞋袜。'
        },
        {
          id: 'r3-4',
          title: '睡前 3 分钟慢速腹式呼吸',
          desc: '4 秒吸气、6 秒缓呼，放松下背并平稳夜间血压。'
        }
      ]
    },
    {
      dayIndex: 4,
      short: '四',
      fullDay: '星期四',
      tag: '核臀',
      category: '星期四 · 核臀下肢',
      title: '腰臀核心 + 肩后束',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '330 千卡',
      muscles: ['臀中肌', '腹横肌', '股四头', '肩后束'],
      theme: 'core',
      exercises: [
        {
          id: 'd3-e1-gym',
          name: '坐姿器械髋外展',
          en: 'Precor Outer Thigh',
          target: '臀中肌 · 骨盆稳定',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 25,
          video: 'videos/d3-outer-thigh.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=Oy9M4AoYnGA',
          setup: '调至 Outer Thigh（外展）模式，后背与臀部贴实靠垫。',
          exec: '呼气双腿平稳外推，外侧夹紧臀部停 2 秒，吸气 2 秒慢放。',
          safe: '脊柱挺直贴实椅背，不前倾弯腰借力。'
        },
        {
          id: 'd3-e2',
          name: '扶架自重浅箱式深蹲',
          en: 'Supported Box Squat',
          target: '臀大肌 · 股四头',
          sets: 3,
          reps: '12 次',
          restSec: 90,
          defaultWeight: 0,
          video: 'videos/d3-e2.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=7LpLZOdz68A',
          setup: '龙门架前放略高于膝盖的训练凳，双手轻扶立柱分担负荷。',
          exec: '腰背挺直，吸气屈髋后坐轻触凳面（不瘫坐），呼气脚跟踩地站起。',
          safe: '绝不用哈克深蹲、摆锤深蹲或 45°/水平倒蹬机。'
        },
        {
          id: 'd3-e3-gym',
          name: '平凳高位平板支撑（分段）',
          en: 'Bench-Elevated Forearm Plank',
          target: '深层核心等长稳定',
          sets: 3,
          reps: '3×10 秒',
          restSec: 60,
          holdSec: 10,
          defaultWeight: 0,
          video: 'videos/d3-bench-plank.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=vl4XYl0kBNY',
          setup: '双前臂撑于稳固平凳面，双脚后退使身体呈 35°–40° 笔直斜线。',
          exec: '夹臀收肋均匀呼吸，每次稳撑 10 秒后站起喘气 3 秒，连做 3 轮算 1 组。',
          safe: '严禁使用坐姿卷腹机；撑凳绝不塌腰憋气，下腰发酸立刻停。'
        },
        {
          id: 'd3-e4-gym',
          name: '轻重量坐姿腿屈伸',
          en: 'Precor Leg Extension',
          target: '股四头肌',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 15,
          video: 'videos/d3-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=J_pbqPcgzLo',
          setup: '后背与头贴实靠垫、轻握两侧把手，滚轴调至脚踝上方。',
          exec: '选轻配重，呼气平稳抬腿至微屈停 1 秒，吸气慢放控制。',
          safe: '膝盖留 10°–15° 不锁死，脚尖放松不回勾，不低头看腿；若左腿出现牵拉或发麻立即减小幅度或跳过。'
        },
        {
          id: 'd3-e5-gym',
          name: '蝴蝶机反向飞鸟',
          en: 'Precor Rear Delt / Pec Fly',
          target: '三角肌后束 · 上背',
          sets: 4,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 20,
          video: 'videos/d3-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=v0rJuhEa59c',
          setup: '面对器械坐下，胸口紧贴靠垫，双手握水平把手。',
          exec: '手肘微屈固定，呼气肩后侧发力向后展臂停 1 秒，吸气慢放。',
          safe: '胸口全程贴实靠垫，不挺腰后仰借力。'
        }
      ],
      cardio: {
        name: '跑步机微坡快走',
        duration: '15–18 分钟',
        timerSec: 900,
        params: '坡度 2%–3% · 速度 4.8–5.2 km/h',
        decompress: '下肢核心练完后，务必先回龙门架半悬垂 1–2 组 × 30 秒解压，再开始有氧。',
        tips: '小步幅、高步频减少左腿牵拉，心率 120–135。若白天已走 ≥ 10,500 步，缩至 10 分钟（全天封顶约 12,000 步）。',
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
      category: '星期五 · 恢复日',
      title: '轻松恢复 · 血压巡检',
      type: 'rest',
      duration: '全天穿插',
      caloriesEst: '日常代谢',
      muscles: ['中枢恢复', '血压监测'],
      theme: 'rest',
      restChecklist: [
        {
          id: 'r5-1',
          title: '分次步行 8,000–12,000 步',
          desc: '保持挺胸小步幅自然摆臂，全天控制在 12,000 步以内。'
        },
        {
          id: 'r5-2',
          title: '早晚静坐测一次血压',
          desc: '确认血压平稳在 < 130/80 mmHg 区间。'
        },
        {
          id: 'r5-3',
          title: '久坐 45 分钟起身伸展',
          desc: '站立活动 2 分钟，避免傍晚下腰久坐僵紧。'
        }
      ]
    },
    {
      dayIndex: 6,
      short: '六',
      fullDay: '星期六',
      tag: '综合',
      category: '星期六 · 上半身综合',
      title: '上半身综合塑形',
      type: 'training',
      duration: '55 分钟',
      caloriesEst: '370 千卡',
      muscles: ['胸肌', '上背', '三角肌', '手臂'],
      theme: 'sculpt',
      exercises: [
        {
          id: 'd4-e1',
          name: '平板哑铃卧推',
          en: 'Flat Dumbbell Press',
          target: '胸大肌整体',
          sets: 4,
          reps: '10–12 次',
          restSec: 90,
          defaultWeight: 12.5,
          video: 'videos/d4-e1.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=F0nWiz4dtOc',
          setup: '平躺哑铃凳，双脚垫矮踏板/杠铃片使下腰自然贴平凳面。',
          exec: '肩胛后缩下沉，呼气推至胸口上方，吸气慢放控制。',
          safe: '哑铃放膝盖顺势躺起，以坐起零发紧为重量上限；若腰部状态一般，直接改用插销推胸机免搬运。'
        },
        {
          id: 'd4-e2',
          name: '蝴蝶机反向飞鸟（夹背）',
          en: 'Precor Rear Delt / Pec Fly',
          target: '上背 · 斜方中下束',
          sets: 4,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 20,
          video: 'videos/d3-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=v0rJuhEa59c',
          setup: '面对蝴蝶机胸口贴实靠垫，握水平把手（做完转身调把手接夹胸）。',
          exec: '手肘微屈，呼气先向中间夹紧肩胛再展臂停 1 秒，吸气 2 秒慢放。',
          safe: '胸口全程贴紧靠垫，不挺腰后仰甩重。'
        },
        {
          id: 'd4-e3',
          name: '蝴蝶机坐姿夹胸',
          en: 'Precor Rear Delt / Pec Fly',
          target: '胸肌中缝',
          sets: 3,
          reps: '12–15 次',
          restSec: 60,
          defaultWeight: 25,
          video: 'videos/d4-e3.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=eGjt4lk6g34',
          setup: '调座椅使把手齐胸，后背与头部贴实靠垫。',
          exec: '手肘微屈，呼气胸前合拢挤压 1 秒，吸气慢放至微拉伸。',
          safe: '后背贴实靠垫，还原不过度后展拉伤肩前囊。'
        },
        {
          id: 'd4-e4',
          name: '80° 靠背坐姿侧平举',
          en: 'Seated DB Lateral Raise',
          target: '三角肌中束',
          sets: 4,
          reps: '15 次',
          restSec: 60,
          defaultWeight: 5,
          video: 'videos/d4-e4.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=NZWnbd2X0j8',
          setup: '可调凳调至 80°，后背贴紧靠背，手持小哑铃垂于体侧。',
          exec: '呼气平举至与肩同高，吸气 2 秒慢放离心。',
          safe: '4–6 kg 轻重量慢控制，不耸肩晃腰。'
        },
        {
          id: 'd4-e5',
          name: '二合一手臂机：弯举 + 臂屈伸',
          en: 'Precor Biceps / Triceps Machine',
          target: '二头 · 三头超级组',
          sets: 3,
          reps: '12+12 次',
          restSec: 75,
          defaultWeight: 15,
          weightSlots: [
            { id: 'd4-e5', label: '二头弯举', defaultWeight: 15 },
            { id: 'd4-e5-tri', label: '三头臂屈伸', defaultWeight: 15 }
          ],
          video: 'videos/d4-e5.mp4',
          ytUrl: 'https://www.youtube.com/watch?v=rdF7anjuSW0',
          setup: '同一台坐姿插销机：先弯举档 12 次，拉黄销切三头臂屈伸档连做 12 次。',
          exec: '弯举 + 臂屈伸连续完成算 1 组，全程均匀呼吸。',
          safe: '坐姿贴垫不憋气、不晃腰。'
        }
      ],
      cardio: {
        name: '椭圆机稳态燃脂',
        duration: '15–20 分钟',
        timerSec: 900,
        params: '阻力 Level 4–6 · 心率 120–135',
        decompress: '力量结束后，先回龙门架半悬垂 1–2 组 × 30 秒解压，再开始有氧。',
        tips: '全脚掌踩实、手扶固定把手稳骨盆；练后站姿扶立柱拉胸，严禁弯腰摸脚趾。白天已走 ≥ 10,500 步则缩至 10 分钟。',
        demos: [
          { label: '椭圆机', video: 'videos/cardio-elliptical.mp4', ytUrl: 'https://www.youtube.com/watch?v=yISC2qwdh9I' }
        ]
      }
    },
    {
      dayIndex: 0,
      short: '日',
      fullDay: '星期日',
      tag: '休息',
      category: '星期日 · 休整日',
      title: '完全休息 · 复盘',
      type: 'rest',
      duration: '轻松活动',
      caloriesEst: '日常代谢',
      muscles: ['全面恢复', '体态监测'],
      theme: 'rest',
      restChecklist: [
        {
          id: 'r0-1',
          title: '晨起空腹称重 & 量腰围',
          desc: '每周稳降 0.4–0.6 kg、且早晚腰腿症状无恶化即为理想节奏。'
        },
        {
          id: 'r0-2',
          title: '户外散步 8,000–10,000 步',
          desc: '轻松活动晒太阳，留足下周恢复空间。'
        },
        {
          id: 'r0-3',
          title: '复盘本周配重与腰腿体感',
          desc: '动作轻松达上限次数且次日无加重时，下周可微增 +2.5 kg。'
        }
      ]
    }
  ],

  // 器械与安全速查
  equipmentGuide: {
    safeRules: [
      '发力呼气、还原吸气，全程绝不憋气，每组留力 2–3 次。',
      '优先用 Precor 插销机免搬杠铃片；站姿龙门架动作组间坐旁凳休息。',
      '力量与有氧之间先回龙门架半悬垂 1–2 组 × 30 秒解压。',
      '单日总步数封顶约 12,000 步；24 小时内次日晨起症状不得恶化。'
    ],
    preferred: [
      'Precor Dual Adjustable Pulley（龙门架）',
      'Precor Converging Chest / Shoulder Press',
      'Precor Lat Pulldown（高位下拉）',
      'Precor Rear Delt / Pec Fly（蝴蝶机）',
      'Precor Outer Thigh（坐姿髋外展）',
      'Precor Leg Extension（坐姿腿屈伸）',
      'Precor Biceps / Triceps（二合一手臂机）',
      '可调平凳 / 跑步机（微坡） / 椭圆机'
    ],
    banned: [
      '挂片式坐姿卷腹机（反复腰椎屈曲）',
      'TKO 风阻划船机 & 无胸垫低位划船',
      '哈克深蹲 / 摆锤深蹲 / 倒蹬机',
      '自由杠铃卧推架 & 站姿杠铃推举'
    ]
  }
};
