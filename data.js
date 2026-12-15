// Stacy Sims 40+ 长期动态训练系统 · 数据与自适应引擎

(function (global) {
  "use strict";

  const MS_DAY = 86400000;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toDateStr(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateStr(str) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function addDays(str, delta) {
    const d = parseDateStr(str);
    d.setDate(d.getDate() + delta);
    return toDateStr(d);
  }

  function diffDays(aStr, bStr) {
    return Math.round((parseDateStr(bStr) - parseDateStr(aStr)) / MS_DAY);
  }

  function getMondayOf(dateStr) {
    const d = parseDateStr(dateStr);
    const day = d.getDay(); // 0=Sun..6=Sat
    const offset = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + offset);
    return toDateStr(d);
  }

  function getTodayStr() {
    return toDateStr(new Date());
  }

  const WEEKDAY_CN = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

  function formatShortDate(dateStr) {
    const d = parseDateStr(dateStr);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function getWeekdayLabel(dateStr) {
    const d = parseDateStr(dateStr);
    const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
    return WEEKDAY_CN[idx];
  }

  // ===== 长期无限周期化（按 12 周一季 × 3 阶段，每第 4 周减载，无限循环） =====
  // 严格遵循 Stacy Sims《Next Level》组间休息原则：
  // - 重负荷力量（Lift Heavy, Rest Long）：组间充分休息 2–3 分钟，恢复 ATP-PCr 与中枢神经
  // - 爆发力（Plyometrics）：组间休 60–90 秒，保证每次跳跃质量
  // - 冲刺间歇（SIT）：20–30 秒 9/10 全力冲 + 2–3 分钟完全慢回（绝不落入灰色中强度）
  const PHASE_DEFS = {
    1: {
      name: "唤醒与神经募集",
      shortName: "唤醒期",
      setsText: "3 组 × 8–10 次 · 留 2 次余力",
      setsRest: "组间休 2 分钟",
      setsRestSec: 120,
      plyoText: "2–3 组 × 5 次 · 轻声落地吸震",
      plyoRest: "组间休 60–90 秒",
      plyoRestSec: 75,
      sitText: "15–20 秒全力冲 × 4 轮",
      sitRest: "轮间慢回 2 分钟",
      sitRestSec: 120,
      desc: "找回完美动作轨道与核心刚性，养成重负荷歇足 2 分钟的习惯。"
    },
    2: {
      name: "重负荷肌力爬坡",
      shortName: "爬坡期",
      setsText: "3–4 组 × 6–8 次 · 留 1–2 次余力",
      setsRest: "组间休 2.5–3 分钟",
      setsRestSec: 150,
      plyoText: "3 组 × 5 次 · 强调发力速度",
      plyoRest: "组间休 60–90 秒",
      plyoRestSec: 75,
      sitText: "20 秒全力冲 × 4–5 轮",
      sitRest: "轮间慢回 2–2.5 分钟",
      sitRestSec: 135,
      desc: "进入 Stacy Sims 核心重负荷区间，降次加重、组间歇足 2.5–3 分钟，SIT 保持 2 分钟以上充分恢复。"
    },
    3: {
      name: "峰值重负荷与快肌爆发",
      shortName: "峰值期",
      setsText: "4 组 × 4–6 次 · 留 1 次余力",
      setsRest: "组间休 3 分钟",
      setsRestSec: 180,
      plyoText: "3–4 组 × 4–5 次 · 最大瞬时爆发",
      plyoRest: "组间休 90 秒",
      plyoRestSec: 90,
      sitText: "25–30 秒全力冲 × 4–5 轮",
      sitRest: "轮间慢回 2.5–3 分钟",
      sitRestSec: 150,
      desc: "安全切入高张力 4–6 次重负荷，严格歇足 3 分钟保证每一组都能推出峰值力量与骨密度刺激。"
    }
  };

  function getCycleMeta(dateStr, startDateStr) {
    const base = getMondayOf(startDateStr || "2026-12-14");
    const targetMon = getMondayOf(dateStr);
    const totalWeeks = Math.max(1, Math.floor(diffDays(base, targetMon) / 7) + 1);
    const season = Math.floor((totalWeeks - 1) / 12) + 1;
    const weekInSeason = ((totalWeeks - 1) % 12) + 1;
    const phase = Math.floor((weekInSeason - 1) / 4) + 1;
    const weekInPhase = ((weekInSeason - 1) % 4) + 1;
    const isDeload = weekInPhase === 4;
    const phaseDef = PHASE_DEFS[phase];
    const seasonNote =
      season === 1
        ? "第 1 季 · 建立动作标准与基础肌力底座"
        : season % 2 === 0
        ? `第 ${season} 季 · 进阶稳控：离心慢放 3 秒、冲刺突破个人记录`
        : `第 ${season} 季 · 力量跃迁：延续高张力并优先尝试动作替换库变式`;

    return {
      totalWeeks,
      season,
      weekInSeason,
      phase,
      weekInPhase,
      isDeload,
      phaseDef,
      seasonNote
    };
  }

  // ===== 长间隔停训判定规则（科学透明） =====
  const GAP_RULES = [
    {
      level: "normal",
      min: 0,
      max: 6,
      title: "正常节奏（0–6 天）",
      badge: "正常衔接",
      summary: "肌肉与神经适应完好，直接按当前阶段标准推进。",
      weightFactor: 1,
      setsDelta: 0,
      sitMode: "normal"
    },
    {
      level: "mild",
      min: 7,
      max: 13,
      title: "偏长间隔（7–13 天没练）",
      badge: "回归唤醒 · 85%重量",
      summary: "约 1–2 周未做力量时神经募集略降。回归第 1 周重量退回上次 85%–90%、主动作少 1 组，护住腰椎与关节，第 2 周无缝接回原重量。",
      weightFactor: 0.85,
      setsDelta: -1,
      sitMode: "reduced"
    },
    {
      level: "moderate",
      min: 14,
      max: 27,
      title: "长间隔（14–27 天没练）",
      badge: "两周重建 · 75%重量",
      summary: "停训 2–4 周后肌腱耐受和核心刚性回落。回来前 2 周自动降为 75%–80% 重量、冲刺减半组数，先稳回发力轨迹再爬坡。",
      weightFactor: 0.75,
      setsDelta: -1,
      sitMode: "half"
    },
    {
      level: "restart",
      min: 28,
      max: 9999,
      title: "超长间隔（28 天以上）",
      badge: "重新唤醒 · 70%起步",
      summary: "间隔满 1 个月以上建议切回唤醒期节奏（3×8–10 轻中重量），但保留全部历史重量参考，靠肌肉记忆通常 3–4 周就能拉回原有水平。",
      weightFactor: 0.7,
      setsDelta: -1,
      sitMode: "gentle"
    }
  ];

  function getGapStatus(targetDateStr, state) {
    // 找 targetDateStr 之前最近一次有已完成打卡的日期
    const completedByDate = state.completedByDate || {};
    let lastDate = null;
    for (const [d, map] of Object.entries(completedByDate)) {
      if (d >= targetDateStr) continue;
      if (map && Object.values(map).some(Boolean)) {
        if (!lastDate || d > lastDate) lastDate = d;
      }
    }
    if (!lastDate) {
      return { lastDate: null, gapDays: 0, rule: GAP_RULES[0] };
    }
    const gapDays = Math.max(0, diffDays(lastDate, targetDateStr));
    const rule = GAP_RULES.find((r) => gapDays >= r.min && gapDays <= r.max) || GAP_RULES[0];
    return { lastDate, gapDays, rule };
  }

  // ===== 经期自动续标与身体信号查询 =====
  // cycleRanges: [{ id, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' | null }]
  function getCycleInfoForDate(dateStr, state) {
    const ranges = (state.cycleRanges || []).slice().sort((a, b) => a.start.localeCompare(b.start));
    const today = getTodayStr();
    for (const r of ranges) {
      if (!r.start) continue;
      if (dateStr < r.start) continue;
      const dayNum = diffDays(r.start, dateStr) + 1;
      if (r.end) {
        if (dateStr <= r.end) {
          return { inPeriod: true, dayNum, range: r, ongoing: false };
        }
      } else {
        // 未标记结束：从 start 到 max(today, start) 之间自动续标，防呆上限 10 天
        const autoLimit = addDays(r.start, 9);
        const capDate = today < r.start ? r.start : today > autoLimit ? autoLimit : today;
        if (dateStr <= capDate) {
          return { inPeriod: true, dayNum, range: r, ongoing: true };
        }
      }
    }
    return { inPeriod: false, dayNum: 0, range: null, ongoing: false };
  }

  function getDaySignal(dateStr, state) {
    const cycle = getCycleInfoForDate(dateStr, state);
    const manual = (state.daySignals && state.daySignals[dateStr]) || "normal";
    return {
      manual, // 'normal' | 'tired'
      inPeriod: cycle.inPeriod,
      periodDay: cycle.dayNum,
      periodRange: cycle.range,
      periodOngoing: cycle.ongoing,
      effectiveMode:
        manual === "tired"
          ? "tired"
          : cycle.inPeriod && cycle.dayNum <= 3
          ? "period_heavy"
          : cycle.inPeriod
          ? "period_light"
          : "normal"
    };
  }

  // ===== 休假查询 =====
  function getVacationForDate(dateStr, state) {
    const list = state.vacations || [];
    for (const v of list) {
      if (v.start && v.end && dateStr >= v.start && dateStr <= v.end) {
        return v;
      }
    }
    return null;
  }

  // ===== 核心动作模板（每项带 animKey 对应 SVG 骨骼动画 + 搜索词用于一键真人视频） =====
  const TEMPLATES = {
    FULL_A: {
      key: "FULL_A",
      shortTag: "全身 A",
      focus: "下肢前链 + 水平推拉",
      category: "full_lower_heavy",
      duration: "约 60 分钟",
      equipment: "插销固定器械 + 哑铃 / 弹力带",
      blocks: [
        {
          id: "warmup",
          title: "练前热身",
          time: "0–8 min",
          items: [
            {
              id: "fa-w1",
              anim: "open_book",
              videoQuery: "侧卧开书式胸椎旋转 正确示范",
              name: "侧卧开书式胸椎旋转 + 90/90 肋间呼吸",
              prescription: "每侧 6 次 · 2 组",
              cue: "吸气感觉肋骨向两侧撑开，呼气旋肩向地贴近，不憋气。",
              why: "松解胸廓紧绷，给推拉与深呼吸腾出空间。"
            },
            {
              id: "fa-w2",
              anim: "spiderman",
              videoQuery: "蜘蛛侠弓步转体热身 示范",
              name: "扶凳动态蜘蛛侠弓步转体",
              prescription: "每侧 5 次 · 2 组",
              cue: "前脚迈向手外侧，呼气向同侧抬手看天花板，打开髋前侧与肩胸。",
              why: "同步预热下肢蹲推与推胸关节轨道。"
            },
            {
              id: "fa-w3",
              anim: "dead_bug",
              videoQuery: "弹力带死虫式 核心护腰 示范",
              name: "弹力带抗阻死虫式（Dead Bug）",
              prescription: "每侧 6 次 · 2 组",
              cue: "下腰死死贴垫，手脚对侧伸展时匀速呼气。",
              why: "激活深层腹横肌，给下背加上天然护腰。",
              swaps: [{ name: "跪姿鸟狗式（Bird Dog）", anim: "bird_dog", cue: "伸手踢腿时骨盆像端着水杯不晃动。" }]
            }
          ]
        },
        {
          id: "plyo",
          title: "快肌爆发力",
          time: "8–13 min",
          items: [
            {
              id: "fa-p1",
              anim: "box_jump",
              videoQuery: "低跳箱缓冲落地 爆发力 示范",
              name: "低跳箱小跳 + 静音缓冲落地",
              prescriptionKey: "plyo",
              cue: "20–30cm 低高度即可，轻落屈髋屈膝吸震，下来用走的回位。",
              why: "短时轻冲击刺激骨密度与快肌纤维。",
              swaps: [{ name: "弹力带站姿爆发前推", anim: "cable_push_pull", cue: "弓步站稳把弹力带快速推出，几乎零冲击。" }]
            }
          ]
        },
        {
          id: "main",
          title: "主力量训练",
          time: "13–41 min",
          items: [
            {
              id: "fa-m1",
              type: "strength",
              anim: "leg_press",
              videoQuery: "坐姿插销腿举机 正确姿势 护腰",
              name: "坐姿插销腿举机",
              prescriptionKey: "sets",
              cue: "插销秒调重！下背与骶骨全程紧贴靠垫，不让屁股卷离靠垫。",
              why: "零搬片零压腰，安全把股四头与臀部重负荷刺激拉满。",
              swaps: [{ name: "壶铃高脚杯箱式深蹲", anim: "kb_squat", cue: "臀轻触长凳即起，脊柱全程中立。" }]
            },
            {
              id: "fa-m2",
              type: "strength",
              anim: "chest_press",
              videoQuery: "坐姿推胸机 正确姿势 不耸肩",
              name: "坐姿插销推胸机",
              prescriptionKey: "sets",
              cue: "把手齐平胸口中下缘，沉肩贴稳靠背往前推，发力呼气。",
              why: "一人冲重无需保护，紧致上胸与大臂后侧。",
              swaps: [{ name: "微上斜哑铃推胸", anim: "chest_press", cue: "一对哑铃直接推，肘微内收 45°。" }]
            },
            {
              id: "fa-m3",
              type: "strength",
              anim: "chest_row",
              videoQuery: "胸托划船机 练背姿势 示范",
              name: "插销胸托划船机",
              prescriptionKey: "sets",
              cue: "胸口贴稳软垫直接拉向腰际，顶峰夹紧上背停顿 1 秒。",
              why: "胸托彻底解放下背，一人放心拉重改善圆肩。",
              swaps: [{ name: "龙门架坐姿对握划船", anim: "chest_row", cue: "坐稳不前后晃腰，只靠肩胛往后拉。" }]
            },
            {
              id: "fa-m4",
              type: "strength",
              anim: "shoulder_press",
              videoQuery: "哑铃推举加侧平举 直角肩 示范",
              name: "哑铃推举 + 侧平举超级组",
              prescriptionKey: "sets",
              cue: "肋骨不外翻顶腰，推起呼气，紧接轻哑铃侧平举雕肩线。",
              why: "随手一对哑铃塑出直角肩，不用再等器械。",
              swaps: [{ name: "坐姿插销推肩机", anim: "shoulder_press", cue: "靠背坐稳推举，插销即用。" }]
            }
          ]
        },
        {
          id: "sit",
          title: "扩肺活量短时冲刺（SIT）",
          time: "41–52 min",
          items: [
            {
              id: "fa-s1",
              type: "sit",
              anim: "bike_sprint",
              videoQuery: "风阻单车 HIIT SIT 冲刺教学",
              name: "风阻单车 / 动感单车高阻冲刺",
              prescriptionKey: "sit",
              cue: "冲刺那 20 秒全力喘不上话，随后 2 分钟放空慢踩把气倒匀。",
              why: "Stacy Sims 招牌 SIT：12 分钟拉升肺活量与生长激素，彻底替代苦走。",
              swaps: [{ name: "战绳双波浪冲刺 20秒 × 5组", anim: "rowing_sprint", cue: "核心微绷甩出大波浪，解压扩肺。" }]
            }
          ]
        },
        {
          id: "cool",
          title: "练后护腰拉伸",
          time: "52–60 min",
          items: [
            {
              id: "fa-c1",
              anim: "chest_stretch",
              videoQuery: "墙角门框胸大肌拉伸 示范",
              name: "墙角胸大肌与肩前束拉伸",
              prescription: "每侧 45 秒 · 2 组",
              cue: "小臂贴墙 90°，身体微前倾感受胸前舒展，不顶腰。",
              why: "抵消推胸与久坐带来的含胸圆肩。"
            },
            {
              id: "fa-c2",
              anim: "quad_stretch",
              videoQuery: "侧卧股四头肌拉伸 护腰 示范",
              name: "侧卧抓脚踝股四头肌拉伸",
              prescription: "每侧 45 秒",
              cue: "侧躺垫上护住下背，脚跟轻拉向臀，骨盆中立不仰腰。",
              why: "安全拉长腿举后的大腿前侧。"
            },
            {
              id: "fa-c3",
              anim: "breathing_bench",
              videoQuery: "仰卧抬腿搭凳 9090呼吸 放松腰椎",
              name: "仰卧双腿搭凳 + 4-6 长呼气",
              prescription: "3 分钟",
              cue: "吸 4 秒、慢呼 6 秒，让下背完全沉进垫子。",
              why: "快速卸载腰椎压力并压低练后皮质醇。"
            }
          ]
        }
      ]
    },

    FULL_B: {
      key: "FULL_B",
      shortTag: "全身 B",
      focus: "臀腿后链 + 垂直拉",
      category: "full_lower_heavy",
      duration: "约 60 分钟",
      equipment: "插销臀腿背机 + 壶铃 / 哑铃",
      blocks: [
        {
          id: "warmup",
          title: "练前热身",
          time: "0–8 min",
          items: [
            {
              id: "fb-w1",
              anim: "cat_cow",
              videoQuery: "猫牛式 弹力带绕肩 开胸热身",
              name: "猫牛式 + 长弹力带过顶绕肩",
              prescription: "8 次 + 10 次",
              cue: "柔和波浪活动胸椎与肩胛，手臂过顶时不耸肩。",
              why: "维持胸廓弹性，预热上背垂直拉。"
            },
            {
              id: "fb-w2",
              anim: "glute_bridge",
              videoQuery: "弹力带螃蟹步 臀桥 激活臀肌",
              name: "弹力带螃蟹横移步 + 臀桥停顿",
              prescription: "每侧 12 步 + 10 次 · 2 组",
              cue: "迷你带套膝上横走感受臀外侧酸胀，臀桥顶峰不反弓腰。",
              why: "先叫醒臀大肌与臀中肌，杜绝下背代偿。"
            },
            {
              id: "fb-w3",
              anim: "bird_dog",
              videoQuery: "鸟狗式核心稳定 正确示范",
              name: "动态鸟狗式停顿（Bird Dog）",
              prescription: "每侧 5 次（停 2 秒）",
              cue: "呼气伸直对侧手脚，想象后腰顶着一杯水不晃动。",
              why: "锁定单腿与后链动作前的抗扭转核心。"
            }
          ]
        },
        {
          id: "plyo",
          title: "髋伸爆发力",
          time: "8–13 min",
          items: [
            {
              id: "fb-p1",
              anim: "kb_pull",
              videoQuery: "壶铃高拉 爆发力 护腰 示范",
              name: "单臂轻壶铃爆发高拉（8–10kg）",
              prescriptionKey: "plyo",
              cue: "靠臀部瞬间蹬直把轻壶铃拉到胸口高度，轻巧干脆不弯腰甩。",
              why: "调动后链快肌纤维，几乎零下背负担。",
              swaps: [{ name: "药球侧向抛墙 / 砸地", anim: "cable_push_pull", cue: "解压又练腹斜肌爆发。" }]
            }
          ]
        },
        {
          id: "main",
          title: "主力量训练",
          time: "13–41 min",
          items: [
            {
              id: "fb-m1",
              type: "strength",
              anim: "hip_thrust",
              videoQuery: "固定臀推机 正确姿势 不顶腰",
              name: "插销固定臀推机（或绳索后蹬）",
              prescriptionKey: "sets",
              cue: "扣好安全带插销直推！下巴微收看前方不仰头，顶峰夹臀停 1 秒。",
              why: "告别搬重杠铃片的麻烦，零风险替代硬拉刺激臀肌。",
              swaps: [{ name: "垫上弹力带单腿臀桥", anim: "glute_bridge", cue: "器械被占时铺垫子就能直接炸臀。" }]
            },
            {
              id: "fb-m2",
              type: "strength",
              anim: "step_up",
              videoQuery: "哑铃台阶上步 练臀腿 示范",
              name: "手提哑铃台阶上步（或后撤箭步蹲）",
              prescriptionKey: "sets",
              cue: "提一对顺手哑铃上台阶，前脚足跟发力带起身体，脊柱保持中立。",
              why: "不挑凳高不折腾，单腿重负荷效率拉满。",
              swaps: [{ name: "手提哑铃保加利亚分腿蹲", anim: "step_up", cue: "状态极佳时增加单腿深度刺激。" }]
            },
            {
              id: "fb-m3",
              type: "strength",
              anim: "lat_pulldown",
              videoQuery: "高位下拉 正确姿势 练背不借力",
              name: "插销高位下拉机（对握或中距）",
              prescriptionKey: "sets",
              cue: "卡好腿垫先沉肩再拉向锁骨上方，不往后猛仰借力。",
              why: "一人练背最顺手的王牌器械，出背影线条且轻牵引减压脊柱。",
              swaps: [{ name: "插销助力引体向上机", anim: "lat_pulldown", cue: "看配重片越调越轻超有成就感。" }]
            },
            {
              id: "fb-m4",
              type: "strength",
              anim: "leg_curl",
              videoQuery: "坐姿腿弯举机 正确姿势 腘绳肌",
              name: "插销坐姿 / 俯卧腿弯举机",
              prescriptionKey: "sets",
              cue: "卡紧腿垫插销勾腿！勾腿呼气，慢放 2–3 秒控制离心。",
              why: "零伤腰风险雕刻大腿后侧，完美替代直腿硬拉。",
              swaps: [{ name: "扶凳单腿壶铃 RDL", anim: "step_up", cue: "一手扶凳稳住，轻中壶铃专注后链。" }]
            }
          ]
        },
        {
          id: "sit",
          title: "扩肺活量短时冲刺（SIT）",
          time: "41–52 min",
          items: [
            {
              id: "fb-s1",
              type: "sit",
              anim: "rowing_sprint",
              videoQuery: "划船机 20秒冲刺 HIIT 正确姿势",
              name: "划船机 / 滑雪机 20 秒全力冲刺",
              prescriptionKey: "sit",
              cue: "蹬腿发力带动拉桨，20 秒拉出最高功率，随后 2 分钟慢划调匀呼吸。",
              why: "调动 80% 肌群抢氧，扩张肺活量效率极高。",
              swaps: [{ name: "快速踏阶 + 弹力带快拉 20秒", anim: "bike_sprint", cue: "不用等机器原地开冲。" }]
            }
          ]
        },
        {
          id: "cool",
          title: "练后护腰拉伸",
          time: "52–60 min",
          items: [
            {
              id: "fb-c1",
              anim: "figure4_stretch",
              videoQuery: "仰卧4字拉伸 臀肌放松 示范",
              name: "仰卧 4 字穿针式臀肌拉伸",
              prescription: "每侧 45 秒 · 2 组",
              cue: "躺垫上脚踝搭对侧膝，轻抱大腿后侧拉向胸口，尾椎贴地。",
              why: "零弯腰风险舒展臀推后的紧绷臀肌。"
            },
            {
              id: "fb-c2",
              anim: "hamstring_band",
              videoQuery: "仰卧弹力带拉伸大腿后侧 护腰",
              name: "仰卧长弹力带拉伸大腿后侧",
              prescription: "每侧 45 秒",
              cue: "平躺勾住脚底缓缓抬腿，下背死死贴垫，绝不站姿弯腰硬压。",
              why: "保护腰椎间盘同时彻底拉通腘绳肌。"
            },
            {
              id: "fb-c3",
              anim: "child_pose",
              videoQuery: "半跪髋屈肌拉伸 扶架背阔肌拉伸",
              name: "半跪髋屈肌 + 扶架背阔肌舒展",
              prescription: "每侧 45 秒 + 2 分钟慢呼吸",
              cue: "后腿微夹臀往前送髋；双手扶架沉胸拉长背侧面。",
              why: "松解久坐骨盆前倾并放松下拉后的上背。"
            }
          ]
        }
      ]
    },

    FULL_C: {
      key: "FULL_C",
      shortTag: "全身 C",
      focus: "功能整合 + 腰线与手臂雕刻",
      category: "full_mixed",
      duration: "约 60 分钟",
      equipment: "龙门架插销绳索 + 壶铃 / 弹力带",
      blocks: [
        {
          id: "warmup",
          title: "练前热身",
          time: "0–8 min",
          items: [
            {
              id: "fc-w1",
              anim: "spiderman",
              videoQuery: "世界最伟大拉伸 动作教学",
              name: "世界最伟大拉伸",
              prescription: "每侧 4 次 · 2 组",
              cue: "弓步手撑地、转体抬手看天花板，顺着呼吸打开髋、胸椎与肩。",
              why: "一个流畅复合动作热透全身关节。"
            },
            {
              id: "fc-w2",
              anim: "cat_cow",
              videoQuery: "迷你弹力带肩外旋 过顶推热身",
              name: "迷你弹力带手腕外旋 + 过顶推",
              prescription: "12 次 · 2 组",
              cue: "慢而连贯，感受肩胛贴合背廓平稳滑动。",
              why: "给复合推拉充分预热肩袖。"
            },
            {
              id: "fc-w3",
              anim: "step_up",
              videoQuery: "自重侧向弓步 髋关节激活 示范",
              name: "自重侧向交替弓步点地",
              prescription: "每侧 6 次 · 2 组",
              cue: "向侧方迈步臀往后坐，另一腿伸直拉通内侧，躯干不前趴。",
              why: "激活横断面移动能力与髋稳定。"
            }
          ]
        },
        {
          id: "plyo",
          title: "灵敏协调爆发",
          time: "8–13 min",
          items: [
            {
              id: "fc-p1",
              anim: "box_jump",
              videoQuery: "敏捷碎步 单脚急停稳定 爆发力",
              name: "敏捷碎步 + 单脚急停稳住",
              prescriptionKey: "plyo",
              cue: "8 秒极速小碎步后立刻单脚落地稳住 2 秒不动，左右轮换。",
              why: "练脚踝与膝髋神经反射，好玩又抗衰老。"
            }
          ]
        },
        {
          id: "main",
          title: "主力量训练",
          time: "13–41 min",
          items: [
            {
              id: "fc-m1",
              type: "strength",
              anim: "kb_squat",
              videoQuery: "单臂壶铃前架式箱式深蹲 示范",
              name: "单臂壶铃前架式箱式深蹲",
              prescriptionKey: "sets",
              cue: "只拿一颗壶铃架在肩窝，坐触长凳即起，靠单侧负重逼出深层核心抗歪斜。",
              why: "轻量就能撬动超高核心与臀腿整合刺激。",
              swaps: [{ name: "插销单腿腿举", anim: "leg_press", cue: "修正左右腿肌力差，坐稳即练。" }]
            },
            {
              id: "fc-m2",
              type: "strength",
              anim: "cable_push_pull",
              videoQuery: "龙门架单臂推胸 单臂划船 抗旋核心",
              name: "龙门架插销单臂推拉超级组",
              prescriptionKey: "sets",
              cue: "同一个龙门架推完立刻转体做拉，肚脐始终朝正前方抗旋。",
              why: "一站不换场搞定胸、背和深层腰腹。",
              swaps: [{ name: "单臂壶铃手提箱行走", anim: "kb_squat", cue: "提一颗重壶铃走 30 米不歪腰。" }]
            },
            {
              id: "fc-m3",
              type: "strength",
              anim: "pallof_press",
              videoQuery: "帕洛夫推 Pallof Press 抗旋转核心",
              name: "龙门架 Pallof 抗旋推 + 俯身 Y/T 飞鸟",
              prescriptionKey: "sets",
              cue: "侧身站稳将绳索正前方推出抵抗侧拉，接轻哑铃 Y 字抬臂雕上背。",
              why: "把腰线收窄的同时让后背薄且紧致。",
              swaps: [{ name: "长弹力带绑柱子抗旋推", anim: "pallof_press", cue: "龙门架有人时用弹力带秒替。" }]
            },
            {
              id: "fc-m4",
              type: "strength",
              anim: "hip_abduction",
              videoQuery: "坐姿髋外展机 绳索三头下压 示范",
              name: "插销髋外展机 + 绳索三头下压",
              prescriptionKey: "sets",
              cue: "外展机微前倾不反弓腰；绳索下压大臂夹紧体侧专收拜拜肉。",
              why: "最省心顺手地收尾臀外侧凹陷与手臂线条。"
            }
          ]
        },
        {
          id: "sit",
          title: "扩肺活量短时冲刺（SIT）",
          time: "41–52 min",
          items: [
            {
              id: "fc-s1",
              type: "sit",
              anim: "treadmill_sprint",
              videoQuery: "跑步机高坡度 20秒冲刺 间歇跑",
              name: "跑步机高坡短冲（坡度 10–12 · 20 秒冲）",
              prescriptionKey: "sit",
              cue: "只冲 20 秒就双脚踩到两侧踏板扶好深呼吸休 2 分钟，绝不苦走。",
              why: "高效扩肺不枯燥，12 分钟酣畅淋漓。",
              swaps: [{ name: "风阻单车 20 秒冲刺", anim: "bike_sprint", cue: "想彻底省膝盖时换单车。" }]
            }
          ]
        },
        {
          id: "cool",
          title: "练后护腰拉伸",
          time: "52–60 min",
          items: [
            {
              id: "fc-c1",
              anim: "child_pose",
              videoQuery: "婴儿式侧向伸展 拉伸背阔肌侧腰",
              name: "婴儿式斜前方伸展侧腰与背阔肌",
              prescription: "每侧 45 秒 · 2 组",
              cue: "跪坐双手爬向斜前方、坐骨沉向脚跟，拉长抗旋后的侧腰。",
              why: "温柔卸载腹斜肌与背阔肌紧张。"
            },
            {
              id: "fc-c2",
              anim: "chest_stretch",
              videoQuery: "过顶三头肌拉伸 泡沫轴放松胸椎",
              name: "过顶三头拉伸 + 泡沫轴轻滚胸椎与臀侧",
              prescription: "大臂每侧 35 秒 + 2 分钟",
              cue: "切记泡沫轴只滚上背与臀外侧，严禁直接滚压下腰椎。",
              why: "舒展大臂后侧与深层筋膜。"
            },
            {
              id: "fc-c3",
              anim: "breathing_bench",
              videoQuery: "仰卧腹式长呼气 降皮质醇 睡前放松",
              name: "仰卧腹式长呼气收尾",
              prescription: "2 分钟",
              cue: "感受肋骨随呼吸向四周微张再沉下，心率平稳回落。",
              why: "加速神经系统切换回修复节奏。"
            }
          ]
        }
      ]
    },

    // ===== 连练自适应模板 1：昨天刚练完下肢/全身，今天临时继续练 -> 自动切上肢推拉 + 核心抗旋 =====
    UPPER_CORE: {
      key: "UPPER_CORE",
      shortTag: "上肢+核心",
      focus: "连练自适应 · 避开昨日下肢，专注肩背手臂与抗旋核心",
      category: "upper_only",
      duration: "约 50–55 分钟",
      equipment: "插销推拉机 + 哑铃 / 龙门架",
      blocks: [
        {
          id: "warmup",
          title: "上肢与胸廓热身",
          time: "0–7 min",
          items: [
            {
              id: "uc-w1",
              anim: "open_book",
              videoQuery: "侧卧开书式胸椎旋转 正确示范",
              name: "侧卧开书胸椎旋转 + 肋间呼吸",
              prescription: "每侧 6 次 · 2 组",
              cue: "打开胸廓与肩胛活动度，零下肢负担。",
              why: "让上肢推拉顺滑且不耸肩。"
            },
            {
              id: "uc-w2",
              anim: "cat_cow",
              videoQuery: "迷你弹力带肩外旋 肩袖热身",
              name: "弹力带绕肩 + 手腕外旋激活",
              prescription: "10 次 + 12 次",
              cue: "沉肩慢做，唤醒肩袖稳定肌。",
              why: "保护肩关节迎战连续两天的训练节奏。"
            }
          ]
        },
        {
          id: "main",
          title: "上肢推拉 + 深层抗旋核心（零下肢压迫）",
          time: "7–36 min",
          items: [
            {
              id: "uc-m1",
              type: "strength",
              anim: "lat_pulldown",
              videoQuery: "高位下拉 对握 练背教学",
              name: "插销高位下拉机（对握）",
              prescriptionKey: "sets",
              cue: "坐稳直接拉向锁骨，背阔肌收紧停顿 1 秒。",
              why: "下肢完全休息，同时拉出紧致背影线条。"
            },
            {
              id: "uc-m2",
              type: "strength",
              anim: "chest_press",
              videoQuery: "坐姿插销推胸机 教学",
              name: "坐姿插销推胸机（或哑铃上斜推）",
              prescriptionKey: "sets",
              cue: "下背轻贴靠垫、发力呼气，把上胸和手臂后侧推饱满。",
              why: "上下肢错峰发力，不影响昨天臀腿的合成修复。"
            },
            {
              id: "uc-m3",
              type: "strength",
              anim: "chest_row",
              videoQuery: "胸托划船机 正确姿势",
              name: "插销胸托划船 + 哑铃侧平举超级组",
              prescriptionKey: "sets",
              cue: "胸口贴稳软垫拉背，紧接轻哑铃侧平举雕直角肩。",
              why: "零下背剪切力，高效拉挺体态。"
            },
            {
              id: "uc-m4",
              type: "strength",
              anim: "pallof_press",
              videoQuery: "龙门架帕洛夫推 绳索三头下压",
              name: "龙门架 Pallof 抗旋推 + 绳索三头下压",
              prescriptionKey: "sets",
              cue: "站稳抗旋转收紧侧腰，接大臂夹紧收拜拜肉。",
              why: "强化核心护腰同时雕塑手臂线条。"
            }
          ]
        },
        {
          id: "sit",
          title: "上肢主导扩肺短冲（护腿版）",
          time: "36–46 min",
          items: [
            {
              id: "uc-s1",
              type: "sit",
              anim: "rowing_sprint",
              videoQuery: "滑雪机 SkiErg 或 战绳 20秒冲刺",
              name: "滑雪机（SkiErg）或战绳 15–20 秒短冲",
              prescriptionKey: "sit",
              cue: "比常规少 1 轮（3–4 轮即可），连练日避免皮质醇飙太高。",
              why: "用上肢和核心扩肺，不抢昨天刚练完的下肢恢复额度。",
              swaps: [{ name: "轻松风阻单车 15 秒变速（7 成力）", anim: "bike_sprint", cue: "轻阻顺畅踩，帮双腿排乳酸。" }]
            }
          ]
        },
        {
          id: "cool",
          title: "上背肩颈与长呼气放松",
          time: "46–54 min",
          items: [
            {
              id: "uc-c1",
              anim: "chest_stretch",
              videoQuery: "门框胸大肌拉伸 过顶三头拉伸",
              name: "门框开胸 + 过顶三头肌拉伸",
              prescription: "每侧 45 秒",
              cue: "舒展推胸与肩颈，不顶腰。",
              why: "把连续两日训练的肩背张力彻底松开。"
            },
            {
              id: "uc-c2",
              anim: "child_pose",
              videoQuery: "婴儿式侧向拉伸 腹式呼吸",
              name: "婴儿式斜拉侧腰 + 4-6 长呼气",
              prescription: "3 分钟",
              cue: "拉长背阔肌后闭眼慢呼 6 秒，给神经系统发恢复信号。",
              why: "连练日最关键的降皮质醇步骤。"
            }
          ]
        }
      ]
    },

    // ===== 连练自适应模板 2：昨天练了上肢，今天配对下肢臀腿主导 =====
    LOWER_GLUTE: {
      key: "LOWER_GLUTE",
      shortTag: "下肢+臀腿",
      focus: "连练自适应 · 昨日上肢充分休息，今日专注臀腿重负荷与护腰核心",
      category: "lower_only",
      duration: "约 55 分钟",
      equipment: "插销腿举/臀推/腿弯举机 + 哑铃",
      blocks: [
        {
          id: "warmup",
          title: "髋踝与臀肌唤醒",
          time: "0–8 min",
          items: [
            {
              id: "lg-w1",
              anim: "spiderman",
              videoQuery: "蜘蛛侠弓步转体 热身",
              name: "扶凳动态蜘蛛侠弓步",
              prescription: "每侧 5 次 · 2 组",
              cue: "充分打开髋前侧与脚踝。",
              why: "让下肢重负荷轨道更稳。"
            },
            {
              id: "lg-w2",
              anim: "glute_bridge",
              videoQuery: "弹力带臀桥 螃蟹步 臀肌唤醒",
              name: "弹力带螃蟹步 + 臀桥停顿",
              prescription: "每侧 12 步 + 10 次",
              cue: "感受臀肌主动发力不顶腰。",
              why: "防止腿举和臀推时腰部代偿。"
            },
            {
              id: "lg-w3",
              anim: "dead_bug",
              videoQuery: "弹力带死虫式 核心示范",
              name: "弹力带死虫式",
              prescription: "每侧 6 次 · 2 组",
              cue: "下腰贴实地面，呼气伸展。",
              why: "锁定深层核心刚性。"
            }
          ]
        },
        {
          id: "main",
          title: "臀腿重负荷主力",
          time: "8–36 min",
          items: [
            {
              id: "lg-m1",
              type: "strength",
              anim: "leg_press",
              videoQuery: "坐姿插销腿举机 护腰示范",
              name: "坐姿插销腿举机",
              prescriptionKey: "sets",
              cue: "下背死死贴住靠垫，平稳发力蹬出。",
              why: "高安全系数重负荷刺激下肢前链。"
            },
            {
              id: "lg-m2",
              type: "strength",
              anim: "hip_thrust",
              videoQuery: "固定臀推机 正确姿势",
              name: "插销固定臀推机",
              prescriptionKey: "sets",
              cue: "收下巴顶峰夹臀停 1 秒，不仰头反弓腰。",
              why: "臀部重负荷核心动作，零伤腰。"
            },
            {
              id: "lg-m3",
              type: "strength",
              anim: "leg_curl",
              videoQuery: "坐姿腿弯举机 正确示范",
              name: "插销坐姿腿弯举机",
              prescriptionKey: "sets",
              cue: "勾腿呼气、慢放 3 秒。",
              why: "紧致大腿后侧，替代传统硬拉。"
            },
            {
              id: "lg-m4",
              type: "strength",
              anim: "hip_abduction",
              videoQuery: "坐姿髋外展机 练臀中肌",
              name: "插销坐姿髋外展 + 哑铃台阶上步",
              prescriptionKey: "sets",
              cue: "微前倾推开外展，接轻哑铃台阶稳步提臀。",
              why: "饱满臀外侧并强化单腿平衡。"
            }
          ]
        },
        {
          id: "sit",
          title: "温和扩肺间歇",
          time: "36–46 min",
          items: [
            {
              id: "lg-s1",
              type: "sit",
              anim: "bike_sprint",
              videoQuery: "风阻单车 15秒冲刺 间歇",
              name: "风阻单车 15 秒短冲 × 4 轮",
              prescriptionKey: "sit",
              cue: "连练日控制 4 轮，发力干脆、休息彻底。",
              why: "扩肺活量同时守住恢复底线。"
            }
          ]
        },
        {
          id: "cool",
          title: "臀腿护腰拉伸",
          time: "46–55 min",
          items: [
            {
              id: "lg-c1",
              anim: "figure4_stretch",
              videoQuery: "仰卧4字拉伸 臀肌放松",
              name: "仰卧 4 字穿针臀肌拉伸",
              prescription: "每侧 45 秒 · 2 组",
              cue: "尾椎贴地轻抱腿拉近胸口。",
              why: "零弯腰舒展深层臀肌。"
            },
            {
              id: "lg-c2",
              anim: "hamstring_band",
              videoQuery: "仰卧弹力带大腿后侧拉伸",
              name: "仰卧弹力带大腿后侧 + 侧卧股四拉伸",
              prescription: "各每侧 45 秒",
              cue: "全程躺姿护腰，拉长整个下肢。",
              why: "加速次日恢复、不僵硬。"
            },
            {
              id: "lg-c3",
              anim: "breathing_bench",
              videoQuery: "仰卧抬腿搭凳 4-6呼吸",
              name: "仰卧搭凳 4-6 长呼气",
              prescription: "3 分钟",
              cue: "彻底松开腰椎与下肢。",
              why: "把神经系统拉回副交感修复。"
            }
          ]
        }
      ]
    },

    // ===== 极端连练第 3 天防过载保护课 =====
    RECOVERY_FLOW: {
      key: "RECOVERY_FLOW",
      shortTag: "流动保护",
      focus: "连练第 3 天自动降载 · 护神经降皮质醇，以核心流动与扩肺为主",
      category: "recovery",
      duration: "约 35–40 分钟",
      equipment: "垫子 + 弹力带 + 轻壶铃",
      blocks: [
        {
          id: "warmup",
          title: "胸廓与全关节流动",
          time: "0–12 min",
          items: [
            {
              id: "rf-w1",
              anim: "open_book",
              videoQuery: "胸椎开书 9090呼吸 示范",
              name: "开书胸椎旋转 + 90/90 肋间深呼吸",
              prescription: "每侧 8 次 · 2 组",
              cue: "放慢节奏，重点感受肋骨四面撑开。",
              why: "连续第 3 天不硬拼大重量，把胸廓活动度与肺弹性打开。"
            },
            {
              id: "rf-w2",
              anim: "spiderman",
              videoQuery: "世界最伟大拉伸 流动教学",
              name: "世界最伟大拉伸慢速流动",
              prescription: "每侧 5 次 · 2 组",
              cue: "每个顶峰停顿 2 次深呼吸。",
              why: "促进前两天酸胀肌群的血液循环。"
            }
          ]
        },
        {
          id: "main",
          title: "轻量核心稳定 + 功能激活",
          time: "12–28 min",
          items: [
            {
              id: "rf-m1",
              anim: "dead_bug",
              videoQuery: "弹力带死虫式 鸟狗式 核心循环",
              name: "死虫式 + 鸟狗式护腰循环",
              prescription: "各每侧 8 次 · 3 轮",
              cue: "零重量零冲击，把深层核心精度拉满。",
              why: "巩固护腰能力而不增加肌肉微撕裂。"
            },
            {
              id: "rf-m2",
              anim: "pallof_press",
              videoQuery: "弹力带抗旋推 轻度功能激活",
              name: "弹力带 Pallof 抗旋推 + 迷你带螃蟹步",
              prescription: "每侧 10 次 + 12 步 · 3 轮",
              cue: "保持流畅呼吸，体感在 6 成力即可。",
              why: "唤醒腰线与臀中肌、促进排酸。"
            }
          ]
        },
        {
          id: "cool",
          title: "呼吸扩肺与全身拉伸",
          time: "28–38 min",
          items: [
            {
              id: "rf-c1",
              anim: "figure4_stretch",
              videoQuery: "仰卧4字拉伸 婴儿式拉伸",
              name: "仰卧 4 字臀肌 + 婴儿式侧腰拉伸",
              prescription: "各每侧 60 秒",
              cue: "静静拉长，绝不咬牙硬掰。",
              why: "帮连续训练的身体稳步回血。"
            },
            {
              id: "rf-c2",
              anim: "breathing_bench",
              videoQuery: "仰卧搭凳 4-6长呼气 放松",
              name: "仰卧搭凳 4-6 节律长呼气",
              prescription: "4 分钟",
              cue: "彻底卸载腰椎与精神紧张。",
              why: "按 Stacy Sims 原则守住 40+ 皮质醇红线。"
            }
          ]
        }
      ]
    }
  };

  // ===== 休假替代计划生成器（场地 × 强度） =====
  const VACATION_ENVIRONMENTS = {
    gym: { label: "酒店 / 当地有健身房", desc: "可用固定插销器械和哑铃" },
    band: { label: "无健身房 · 自重 / 弹力带", desc: "酒店房间或户外随身弹力带即可" },
    travel: { label: "旅行暴走多 · 只做恢复激活", desc: "白天步数多，晚上护腰开髋防酸痛" }
  };

  const VACATION_INTENSITIES = {
    light: { label: "轻度保持", duration: "15–20 分钟", desc: "只唤醒筋膜与核心，绝不消耗游玩体力" },
    medium: { label: "中度稳住", duration: "30–40 分钟", desc: "精简主力量 + 轻量冲刺，保住 90% 肌力" },
    full: { label: "按原有强度", duration: "55–60 分钟", desc: "完整课表节奏，只按当地器械自动替换" }
  };

  function buildVacationWorkout(vacation, dateStr, baseIndex) {
    const env = vacation.environment || "band";
    const intensity = vacation.intensity || "medium";
    const envInfo = VACATION_ENVIRONMENTS[env] || VACATION_ENVIRONMENTS.band;
    const intInfo = VACATION_INTENSITIES[intensity] || VACATION_INTENSITIES.medium;

    // 如果有健身房且按原有强度 -> 直接复用 FULL_A / B / C 并标上休假徽章
    if (env === "gym" && intensity === "full") {
      const pick = [TEMPLATES.FULL_A, TEMPLATES.FULL_B, TEMPLATES.FULL_C][baseIndex % 3];
      return {
        ...pick,
        isVacation: true,
        vacationMeta: { envInfo, intInfo, note: vacation.note || "" },
        shortTag: "休假 · 原强度",
        focus: `${envInfo.label} · ${pick.focus}`,
        adaptReason: `休假模式（${envInfo.label} · ${intInfo.label}）：按你熟悉的插销器械+哑铃原强度推进，回来零断档。`
      };
    }

    // 轻度 或 旅行暴走恢复
    if (intensity === "light" || (env === "travel" && intensity !== "full")) {
      return {
        key: "VAC_LIGHT",
        isVacation: true,
        vacationMeta: { envInfo, intInfo, note: vacation.note || "" },
        shortTag: "休假 · 轻度激活",
        focus: `${envInfo.label} · 护腰开胸髋 + 核心微激活`,
        category: "vacation",
        duration: intInfo.duration,
        equipment: env === "gym" ? "酒店健身房垫子" : "无器械 / 随身弹力带",
        adaptReason: `休假模式（${envInfo.label} · ${intInfo.label}）：15–20 分钟不流大汗，专门化解旅途久坐或暴走后的腰髋僵硬，同时保住神经连接。`,
        blocks: [
          {
            id: "warmup",
            title: "旅途松解与胸廓呼吸",
            time: "0–8 min",
            items: [
              {
                id: "vl-1",
                anim: "open_book",
                videoQuery: "侧卧开书胸椎旋转 旅途放松",
                name: "床边 / 垫上开书胸椎旋转 + 深呼吸",
                prescription: "每侧 6 次 · 2 组",
                cue: "坐飞机高铁或暴走后极舒服，缓缓打开肋骨。",
                why: "松解肩颈和胸廓压迫。"
              },
              {
                id: "vl-2",
                anim: "spiderman",
                videoQuery: "蜘蛛侠弓步转体 开髋",
                name: "动态蜘蛛侠弓步转体",
                prescription: "每侧 5 次 · 2 组",
                cue: "不赶节奏，把髋前侧和脚踝舒展开。",
                why: "化解白天久走带来的髋部紧绷。"
              }
            ]
          },
          {
            id: "main",
            title: "极简护腰核心与臀唤醒",
            time: "8–16 min",
            items: [
              {
                id: "vl-3",
                anim: "glute_bridge",
                videoQuery: "自重臀桥 弹力带臀桥 教学",
                name: "自重 / 弹力带单腿臀桥",
                prescription: "每侧 10 次 · 2 组",
                cue: "顶峰夹臀停 2 秒，不反弓腰。",
                why: "几分钟就能叫醒沉睡的臀肌。"
              },
              {
                id: "vl-4",
                anim: "dead_bug",
                videoQuery: "死虫式 鸟狗式 酒店房间核心",
                name: "死虫式 + 鸟狗式交替",
                prescription: "各每侧 6 次 · 2 组",
                cue: "慢呼气控制下腰不离开床面或垫面。",
                why: "保持腰椎保护力和体态挺拔。"
              }
            ]
          },
          {
            id: "cool",
            title: "拉伸与长呼气",
            time: "16–20 min",
            items: [
              {
                id: "vl-5",
                anim: "figure4_stretch",
                videoQuery: "仰卧4字臀肌拉伸 小腿放松",
                name: "仰卧 4 字臀肌拉伸 + 4-6 长呼气",
                prescription: "每侧 45 秒 + 2 分钟",
                cue: "彻底松开双腿与腰背，今晚睡得更沉。",
                why: "旅行期间高睡眠质量比硬练更重要。"
              }
            ]
          }
        ]
      };
    }

    // 酒店健身房 + 中度
    if (env === "gym" && intensity === "medium") {
      return {
        key: "VAC_GYM_MED",
        isVacation: true,
        vacationMeta: { envInfo, intInfo, note: vacation.note || "" },
        shortTag: "休假 · 酒店精简",
        focus: "酒店健身房 · 35 分钟全身保肌力版",
        category: "vacation",
        duration: "约 35 分钟",
        equipment: "酒店插销器械 / 哑铃",
        adaptReason: `休假模式（${envInfo.label} · ${intInfo.label}）：只留 4 个最高效动作各 3 组，35 分钟保住 90% 肌力，不耽误安排。`,
        blocks: [
          {
            id: "warmup",
            title: "快速热身",
            time: "0–5 min",
            items: [
              {
                id: "vgm-w1",
                anim: "spiderman",
                videoQuery: "蜘蛛侠弓步转体 热身",
                name: "扶凳蜘蛛侠弓步 + 死虫式",
                prescription: "每侧 5 次 + 6 次",
                cue: "5 分钟迅速热透髋肩与核心。",
                why: "不占时间直接切入主动作。"
              }
            ]
          },
          {
            id: "main",
            title: "35 分钟全身保肌力主力",
            time: "5–28 min",
            items: [
              {
                id: "vgm-m1",
                type: "strength",
                anim: "leg_press",
                videoQuery: "坐姿腿举 哑铃高脚杯深蹲",
                name: "坐姿腿举机（或哑铃高脚杯蹲）",
                prescription: "3 组 × 8 次",
                restLabel: "组间休 2 分钟",
                restSec: 120,
                cue: "酒店器械有啥用啥，保持中重负荷刺激。",
                why: "守住下肢瘦体重。"
              },
              {
                id: "vgm-m2",
                type: "strength",
                anim: "chest_press",
                videoQuery: "哑铃上斜推胸 酒店健身房",
                name: "哑铃推胸 + 胸托 / 俯身哑铃划船",
                prescription: "超级组 3 组 × 8–10 次",
                restLabel: "推完休 45 秒做拉 · 轮间休 2 分钟",
                restSec: 120,
                cue: "推拉交替做最省时间，沉肩护腰。",
                why: "一站稳住上肢线条。"
              },
              {
                id: "vgm-m3",
                type: "strength",
                anim: "hip_thrust",
                videoQuery: "哑铃臀桥 哑铃台阶上步",
                name: "哑铃台阶上步（或单腿臀桥）",
                prescription: "每侧 3 组 × 8 次",
                restLabel: "双侧做完休 2 分钟",
                restSec: 120,
                cue: "后链紧致不掉线。",
                why: "保住臀部张力。"
              }
            ]
          },
          {
            id: "sit",
            title: "快速扩肺收尾",
            time: "28–35 min",
            items: [
              {
                id: "vgm-s1",
                type: "sit",
                anim: "bike_sprint",
                videoQuery: "动感单车 跑步机高坡 20秒冲刺",
                name: "单车或高坡跑步机 20 秒冲刺 × 3 轮",
                prescription: "20 秒全力冲 × 3 轮",
                restLabel: "轮间慢回 2 分钟",
                restSec: 120,
                cue: "干脆冲 3 轮就收工，神清气爽出门玩。",
                why: "保持心肺阈值不下滑。"
              }
            ]
          }
        ]
      };
    }

    // 无健身房（自重 / 弹力带）× 中度 或 原强度
    const isFull = intensity === "full";
    const setsNote = isFull ? "4 组 × 10–12 次（慢放 3 秒加重张力）" : "3 组 × 10–12 次";
    return {
      key: isFull ? "VAC_BAND_FULL" : "VAC_BAND_MED",
      isVacation: true,
      vacationMeta: { envInfo, intInfo, note: vacation.note || "" },
      shortTag: isFull ? "休假 · 弹力带强效" : "休假 · 弹力带精简",
      focus: `房间 / 户外无器械 · 弹力带全身塑形（${intInfo.duration}）`,
      category: "vacation",
      duration: intInfo.duration,
      equipment: "长弹力带 + 迷你弹力带 / 自重",
      adaptReason: `休假模式（${envInfo.label} · ${intInfo.label}）：没健身房照样练透全身，用离心慢放 3 秒弥补重量，护腰且不掉肌。`,
      blocks: [
        {
          id: "warmup",
          title: "快速动态热身",
          time: "0–6 min",
          items: [
            {
              id: "vb-w1",
              anim: "open_book",
              videoQuery: "侧卧开书 蜘蛛侠弓步 酒店热身",
              name: "开书胸椎旋转 + 动态蜘蛛侠弓步",
              prescription: "各每侧 5 次",
              cue: "不用器械，铺条毛巾就能热透。",
              why: "打开久坐的胸廓与髋。"
            }
          ]
        },
        {
          id: "main",
          title: "无器械 / 弹力带全身主力",
          time: isFull ? "6–40 min" : "6–26 min",
          items: [
            {
              id: "vb-m1",
              type: "strength",
              anim: "step_up",
              videoQuery: "自重后撤箭步蹲 弹力带分腿蹲 示范",
              name: "弹力带后撤箭步蹲（或沙发保加利亚蹲）",
              prescription: setsNote,
              cue: "踩住弹力带增加张力，下蹲慢数 3 秒、起身发力呼气。",
              why: "单腿 + 慢离心，在房间里照样给臀腿高张力刺激。"
            },
            {
              id: "vb-m2",
              type: "strength",
              anim: "pushup",
              videoQuery: "扶桌子上斜俯卧撑 标准护肩示范",
              name: "扶床沿 / 沙发上斜俯卧撑（或标准俯卧撑）",
              prescription: setsNote,
              cue: "躯干像钢板一样不塌腰，手肘向后 45°，推起呼气。",
              why: "替代坐姿推胸，紧致上胸、肩前与大臂后侧。"
            },
            {
              id: "vb-m3",
              type: "strength",
              anim: "band_row",
              videoQuery: "坐姿弹力带划船 练背示范",
              name: "坐姿脚踩长弹力带划船 + 侧平举",
              prescription: setsNote,
              cue: "坐垫上双脚套住弹力带拉向腰际，顶峰夹背停 2 秒。",
              why: "零器械把上背与直角肩线条稳住。"
            },
            {
              id: "vb-m4",
              type: "strength",
              anim: "glute_bridge",
              videoQuery: "单腿臀桥 弹力带臀桥 教学",
              name: "单腿臀桥（可脚搭床沿进阶）+ 死虫式",
              prescription: setsNote,
              cue: "单脚踩稳顶起夹臀停 1 秒，交替死虫式锁紧核心。",
              why: "完美替代臀推机与核心器械。"
            }
          ]
        },
        {
          id: "sit",
          title: "房间无噪扩肺短冲",
          time: isFull ? "40–50 min" : "26–33 min",
          items: [
            {
              id: "vb-s1",
              type: "sit",
              anim: "box_jump",
              videoQuery: "原地快步高抬腿 无跳跃深蹲快起 HIIT",
              name: "无噪高抬腿快步 / 弹力带快拉 20 秒冲刺",
              prescription: isFull ? "20 秒全力冲 × 5 轮" : "20 秒全力冲 × 3 轮",
              restLabel: "轮间慢回 2 分钟",
              restSec: 120,
              cue: "脚尖轻点地不吵楼下，20 秒把呼吸拉满。",
              why: "在酒店房间也能维持肺活量刺激。"
            }
          ]
        },
        {
          id: "cool",
          title: "拉伸与恢复呼吸",
          time: isFull ? "50–58 min" : "33–38 min",
          items: [
            {
              id: "vb-c1",
              anim: "figure4_stretch",
              videoQuery: "仰卧4字拉伸 婴儿式拉伸",
              name: "仰卧 4 字臀肌 + 婴儿式侧腰 + 长呼气",
              prescription: "共 4 分钟",
              cue: "彻底松解后冲个热水澡。",
              why: "恢复如初，不耽误第二天游玩。"
            }
          ]
        }
      ]
    };
  }

  // ===== 本周排班解析与 Stacy Sims 动态重排引擎 =====
  // scheduleByWeek: { [mondayStr]: ['YYYY-MM-DD', ...] }
  // 如果某周用户还没手工排班，默认按该周 周一/周三/周五 生成（如果是休假周则按轻度/中度自动给隔天排班）
  function getScheduledDatesForWeek(mondayStr, state) {
    const custom = state.scheduleByWeek && state.scheduleByWeek[mondayStr];
    if (Array.isArray(custom)) {
      return custom.slice().sort();
    }
    // 默认一三五
    return [mondayStr, addDays(mondayStr, 2), addDays(mondayStr, 4)];
  }

  function isDateScheduled(dateStr, state) {
    const mon = getMondayOf(dateStr);
    return getScheduledDatesForWeek(mon, state).includes(dateStr);
  }

  function hasAnyCompletion(dateStr, state) {
    const map = state.completedByDate && state.completedByDate[dateStr];
    return Boolean(map && Object.values(map).some(Boolean));
  }

  // 解析一整周（7天）中每个训练日的动态课表
  function resolveWeekPlan(mondayStr, state) {
    const dates = [];
    for (let i = 0; i < 7; i++) dates.push(addDays(mondayStr, i));

    const scheduledSet = new Set(getScheduledDatesForWeek(mondayStr, state));
    // 如果某天虽然没在排班里但已经有打卡记录，也视作训练日
    for (const d of dates) {
      if (hasAnyCompletion(d, state)) scheduledSet.add(d);
    }

    // 检查上周日是否排班或练过（用于跨周连练保护）
    const prevSunday = addDays(mondayStr, -1);
    const prevSunTrained = isDateScheduled(prevSunday, state) || hasAnyCompletion(prevSunday, state);

    const orderedTrainingDates = dates.filter((d) => scheduledSet.has(d));
    const planByDate = {};

    // 记录这一周已经分配过的基础全身课，确保后续隔天练能自动补全没练过的肌群
    const usedRegular = [];
    let consecutiveRun = prevSunTrained ? 1 : 0;
    let lastAssignedCategory = prevSunTrained ? "full_lower_heavy" : null;
    let lastTrainingDate = prevSunTrained ? prevSunday : null;
    let vacCounter = 0;

    for (let idx = 0; idx < orderedTrainingDates.length; idx++) {
      const d = orderedTrainingDates[idx];
      const vac = getVacationForDate(d, state);
      const signal = getDaySignal(d, state);
      const cycleMeta = getCycleMeta(d, state.startDate);
      const gap = getGapStatus(d, state);

      // 1. 休假优先
      if (vac) {
        const w = buildVacationWorkout(vac, d, vacCounter++);
        planByDate[d] = decorateWithModifiers(w, d, signal, cycleMeta, gap, state);
        lastTrainingDate = d;
        lastAssignedCategory = "vacation";
        consecutiveRun = 0;
        continue;
      }

      // 2. 判断与上一个训练日的间隔
      const isBackToBack = lastTrainingDate !== null && diffDays(lastTrainingDate, d) === 1;
      if (isBackToBack) {
        consecutiveRun += 1;
      } else {
        consecutiveRun = 1;
      }

      let chosenTemplate;
      let adaptReason = "";

      // 如果有锁定（已经完成过打卡），尊重已保存的模板快照以免历史变动
      const lockedKey = state.lockedPlanByDate && state.lockedPlanByDate[d];
      if (lockedKey && TEMPLATES[lockedKey] && hasAnyCompletion(d, state)) {
        chosenTemplate = TEMPLATES[lockedKey];
        adaptReason = "已按当日实际完成课表锁定记录。";
      } else if (isBackToBack) {
        // 核心 Stacy Sims 连练自适应逻辑！
        if (consecutiveRun >= 3) {
          chosenTemplate = TEMPLATES.RECOVERY_FLOW;
          adaptReason =
            "检测到你已连续第 3 天训练：按 Stacy Sims 40+ 控皮质醇原则，自动降载为「护腰核心与胸廓流动」，避免连压三天大重量反噬恢复。";
        } else if (lastAssignedCategory === "upper_only") {
          chosenTemplate = TEMPLATES.LOWER_GLUTE;
          adaptReason =
            "昨天刚集中练了上肢推拉，今天连续训练自动切换为「下肢臀腿主导」，让肩背充分修复、下肢冲重互不撞车。";
        } else {
          chosenTemplate = TEMPLATES.UPPER_CORE;
          adaptReason =
            "昨天刚练完下肢/全身重负荷，连续第二天练不能再压同一套腿臀！已自动切为「上肢推拉 + 抗旋核心 + 上肢短冲」，保护恢复并稳住皮质醇。";
        }
      } else {
        // 隔天练（间隔 ≥ 2 天）：按顺序补全本周还没练过的全身课 A / B / C
        const nextPickOrder = ["FULL_A", "FULL_B", "FULL_C"];
        // 如果之前因为连练跳过或已经练了上肢核心，优先补臀腿后链 B
        let candidate = nextPickOrder.find((k) => !usedRegular.includes(k));
        if (!candidate) candidate = nextPickOrder[usedRegular.length % 3];

        // 如果上一课是 UPPER_CORE，这一课尽量给 FULL_B（臀腿后链为主），平衡周容量
        if (lastAssignedCategory === "upper_only" && !usedRegular.includes("FULL_B")) {
          candidate = "FULL_B";
        }
        chosenTemplate = TEMPLATES[candidate];
        usedRegular.push(candidate);

        if (idx === 0) {
          adaptReason = "间隔充足（≥48h 恢复）：今日安排全身复合课。";
        } else if (lastAssignedCategory === "upper_only") {
          adaptReason = "承接上次「连练上肢核心」：今日隔天恢复后自动补齐臀腿后链与全身平衡。";
        } else {
          adaptReason = "距上次已满 48 小时恢复：按全身轮换推进。";
        }
      }

      const workoutCopy = {
        ...chosenTemplate,
        isBackToBack,
        consecutiveRun,
        adaptReason
      };
      planByDate[d] = decorateWithModifiers(workoutCopy, d, signal, cycleMeta, gap, state);

      lastTrainingDate = d;
      lastAssignedCategory = chosenTemplate.category;
    }

    return {
      mondayStr,
      dates,
      scheduledDates: orderedTrainingDates,
      planByDate
    };
  }

  function decorateWithModifiers(workout, dateStr, signal, cycleMeta, gap, state) {
    const badges = [];
    const notices = [];

    if (workout.isVacation) {
      badges.push({ text: "休假替代", tone: "sage" });
    } else if (workout.isBackToBack) {
      badges.push({ text: "连练已自动拆分", tone: "orange" });
    } else {
      badges.push({ text: "隔天全身", tone: "neutral" });
    }

    if (cycleMeta.isDeload && !workout.isVacation) {
      badges.push({ text: "减载周 -35%", tone: "amber" });
      notices.push("本周是第 4 周减载周：组数缩减、轻拿轻放，让关节和神经彻底回弹。");
    }

    if (signal.effectiveMode === "tired") {
      badges.push({ text: "偏累降载", tone: "amber" });
      notices.push("你标记今天「偏累」：按 Stacy Sims 控皮质醇原则，主力量自动减半组数、砍掉高强度冲刺，最后多做呼吸拉伸。");
    } else if (signal.effectiveMode === "period_heavy") {
      badges.push({ text: `经期 D${signal.periodDay} 微调`, tone: "rose" });
      notices.push(`经期第 ${signal.periodDay} 天：主力动作自动减 1 组、重量维持或降 10%，冲刺改为 3 轮 7 成力呼吸变速。`);
    } else if (signal.effectiveMode === "period_light") {
      badges.push({ text: `经期 D${signal.periodDay}`, tone: "rose" });
      notices.push(`经期第 ${signal.periodDay} 天：体感转轻，可按正常节奏顺滑推进，不强求冲极限重量。`);
    }

    // 长间隔回归提醒（非休假且未手动忽略该周）
    const dismissGap = state.dismissedGapBefore && state.dismissedGapBefore >= dateStr;
    if (!workout.isVacation && gap.rule.level !== "normal" && !dismissGap) {
      badges.push({ text: gap.rule.badge, tone: "blue" });
      notices.push(`距离上次力量打卡已间隔 ${gap.gapDays} 天（${gap.rule.title}）：${gap.rule.summary}`);
    }

    return {
      ...workout,
      dateStr,
      signal,
      cycleMeta,
      gap,
      badges,
      notices
    };
  }

    // 超级组（拮抗/辅助配对）明确写清交替休息，不把力量练成有氧
    // 其余每个固定处方动作由 getPrescriptionDetail 统一补全精准 restLabel + restSec
  function getPrescriptionDetail(item, workout) {
    const { cycleMeta, signal, gap } = workout;
    const p = cycleMeta.phaseDef;
    const isTired = signal.effectiveMode === "tired";
    const isPeriodHeavy = signal.effectiveMode === "period_heavy";
    const hasGap = !workout.isVacation && gap && gap.rule.level !== "normal";
    const isSuperset = /超级组|交替|\+/.test(item.name || "") && item.type === "strength";

    // 1. 固定处方（热身 / 拉伸 / 恢复流 / 休假版）
    if (item.prescription) {
      let restLabel = item.restLabel || "";
      let restSec = item.restSec || 0;

      if (!restLabel) {
        if (item.type === "strength") {
          if (isSuperset || /超级组/.test(item.prescription)) {
            restLabel = "两动作间休 45 秒 · 轮间休 2 分钟";
            restSec = 120;
          } else {
            restLabel = "组间休 2 分钟";
            restSec = 120;
          }
        } else if (item.type === "sit") {
          restLabel = "轮间慢回 2 分钟";
          restSec = 120;
        } else if (/拉伸|伸展|呼吸|放松/.test(item.name || "") || /分钟/.test(item.prescription)) {
          restLabel = /每侧/.test(item.prescription) ? "左右换边衔接 · 无额外停顿" : "持续慢呼气 · 无需间歇";
          restSec = 0;
        } else {
          // 热身或核心循环
          if (/3 轮/.test(item.prescription)) {
            restLabel = "轮间休 60 秒";
            restSec = 60;
          } else {
            restLabel = "组间休 20–30 秒";
            restSec = 30;
          }
        }
      }
      return {
        text: item.prescription,
        restLabel,
        restSec
      };
    }

    // 2. 动态力量处方（严格遵循 Stacy Sims：重负荷歇足 2–3 分钟）
    if (item.prescriptionKey === "sets") {
      if (isTired) {
        return {
          text: "偏累降载：2 组 × 6 次 · 保技术不力竭",
          restLabel: "组间休 2 分钟（控心率降皮质醇）",
          restSec: 120
        };
      }
      if (cycleMeta.isDeload) {
        return {
          text: "减载周：2 组 × 6–8 次 · 轻拿轻放",
          restLabel: "组间休 2 分钟",
          restSec: 120
        };
      }
      if (hasGap) {
        const pct = Math.round(gap.rule.weightFactor * 100);
        return {
          text: `回归过渡：2–3 组 × 8 次 · 上次重量的 ${pct}%`,
          restLabel: "组间休 2 分钟",
          restSec: 120
        };
      }
      const baseText = isPeriodHeavy ? `${p.setsText}（经期减 1 组 / 重量 -10%）` : p.setsText;
      if (isSuperset) {
        return {
          text: baseText,
          restLabel: "两动作间休 45–60 秒 · 一轮完休 2 分钟",
          restSec: 120
        };
      }
      return {
        text: baseText,
        restLabel: p.setsRest,
        restSec: p.setsRestSec
      };
    }

    // 3. 爆发力（Stacy Sims 原版：60–90 秒充分恢复，保跳跃质量）
    if (item.prescriptionKey === "plyo") {
      if (isTired) {
        return {
          text: "偏累日跳过跳跃 · 改为 2 组胸廓呼吸激活",
          restLabel: "组间休 30 秒",
          restSec: 30
        };
      }
      if (cycleMeta.isDeload || isPeriodHeavy || hasGap) {
        return {
          text: "2 组 × 4 次 · 轻柔落地吸震",
          restLabel: "组间休 60–90 秒",
          restSec: 75
        };
      }
      return {
        text: p.plyoText,
        restLabel: p.plyoRest,
        restSec: p.plyoRestSec
      };
    }

    // 4. SIT 冲刺（Stacy Sims 原版：20–30 秒全力冲 + 2–3 分钟充分慢回）
    if (item.prescriptionKey === "sit") {
      if (isTired) {
        return {
          text: "偏累日取消冲刺 · 改做 10 分钟胸廓呼吸与慢伸展",
          restLabel: "持续舒缓 · 不追求心率",
          restSec: 0
        };
      }
      if (isPeriodHeavy) {
        return {
          text: "经期温和变速：15 秒 7 成力快推 × 3 轮",
          restLabel: "轮间慢回 2 分钟",
          restSec: 120
        };
      }
      if (cycleMeta.isDeload || (hasGap && gap.rule.sitMode !== "normal")) {
        return {
          text: "减载 / 回归：15 秒快冲 × 3 轮",
          restLabel: "轮间慢回 2 分钟",
          restSec: 120
        };
      }
      return {
        text: p.sitText,
        restLabel: p.sitRest,
        restSec: p.sitRestSec
      };
    }

    return { text: "", restLabel: "", restSec: 0 };
  }

  function getPrescriptionText(item, workout) {
    const d = getPrescriptionDetail(item, workout);
    return d.restLabel ? `${d.text} · ${d.restLabel}` : d.text;
  }

  const NUTRITION_PROTOCOLS = [
    {
      id: "pre-fuel",
      title: "练前垫肚（30–60 分钟前）",
      desc: "15g 蛋白 + 20g 碳水（如半根香蕉 + 无糖豆浆/半勺蛋白粉），绝不空腹硬练。"
    },
    {
      id: "creatine",
      title: "一水肌酸 3–5g（每天固定）",
      desc: "无需冲击期，帮肌细胞饱满紧致、提升专注与抗疲劳。"
    },
    {
      id: "post-window",
      title: "练后 45 分钟蛋白窗口",
      desc: "补够 30–40g 优质蛋白，跨过 40+ 肌肉合成门槛。"
    },
    {
      id: "hydration",
      title: "饮水 ≥ 2000ml",
      desc: "吃肌酸必须喝够水，代谢顺畅不水肿。"
    }
  ];

  global.FitnessEngine = {
    toDateStr,
    parseDateStr,
    addDays,
    diffDays,
    getMondayOf,
    getTodayStr,
    formatShortDate,
    getWeekdayLabel,
    WEEKDAY_CN,
    PHASE_DEFS,
    GAP_RULES,
    TEMPLATES,
    VACATION_ENVIRONMENTS,
    VACATION_INTENSITIES,
    NUTRITION_PROTOCOLS,
    getCycleMeta,
    getGapStatus,
    getCycleInfoForDate,
    getDaySignal,
    getVacationForDate,
    getScheduledDatesForWeek,
    isDateScheduled,
    hasAnyCompletion,
    resolveWeekPlan,
    getPrescriptionText,
    getPrescriptionDetail
  };
})(window);
