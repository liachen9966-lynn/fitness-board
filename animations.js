// 极简苹果健身风 SVG 骨骼动态示范动画库（全本地零外网依赖）

(function (global) {
  "use strict";

  const ANIM_META = {
    open_book: {
      muscles: "胸椎 · 肋间肌 · 肩胸",
      breath: "吸气扩肋 → 呼气打开胸口",
      tempo: "慢速流畅 · 每侧 6 次",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-open-book" aria-hidden="true">
          <line x1="28" y1="146" x2="252" y2="146" class="mat-line"/>
          <!-- 垫上侧卧下肢固定 -->
          <circle cx="96" cy="116" r="10" class="body-head"/>
          <path d="M104 122 L152 132 L182 114 L208 134" class="body-limb"/>
          <path d="M152 132 L176 122 L198 140" class="body-limb-back"/>
          <!-- 呼吸脉冲圈（胸廓） -->
          <circle cx="122" cy="124" r="10" class="muscle-pulse"/>
          <!-- 前伸支撑手 -->
          <path d="M116 124 L62 124" class="body-limb-back"/>
          <!-- 开书旋转臂 -->
          <g class="k-open-arm" style="transform-origin: 118px 124px;">
            <path d="M118 124 L66 120" class="body-limb-accent"/>
            <circle cx="64" cy="120" r="3.5" class="accent-dot"/>
          </g>
          <path d="M68 112 A54 54 0 0 1 168 92" class="motion-arc"/>
        </svg>`
    },
    spiderman: {
      muscles: "髋前侧 · 胸椎 · 踝关节",
      breath: "呼气向上转体看手",
      tempo: "顶峰停 1 秒 · 左右交替",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-spiderman" aria-hidden="true">
          <line x1="28" y1="148" x2="252" y2="148" class="mat-line"/>
          <!-- 扶凳/支撑块 -->
          <rect x="64" y="122" width="44" height="26" rx="5" class="gear-fill"/>
          <!-- 弓步下肢 -->
          <path d="M148 112 L112 116 L112 146" class="body-limb"/>
          <path d="M148 112 L214 144" class="body-limb-back"/>
          <!-- 髋部高亮 -->
          <circle cx="148" cy="112" r="9" class="muscle-pulse"/>
          <!-- 躯干与头部 -->
          <path d="M148 112 L104 96" class="body-torso"/>
          <circle cx="92" cy="88" r="9.5" class="body-head"/>
          <path d="M104 96 L88 122" class="body-limb-back"/>
          <!-- 抬手转体臂 -->
          <g class="k-spider-arm" style="transform-origin: 106px 96px;">
            <path d="M106 96 L96 122" class="body-limb-accent"/>
            <circle cx="96" cy="122" r="3.5" class="accent-dot"/>
          </g>
          <path d="M92 114 A42 42 0 0 1 114 48" class="motion-arc"/>
        </svg>`
    },
    dead_bug: {
      muscles: "腹横肌 · 深层护腰核心",
      breath: "呼气对侧伸展 · 下腰死死贴垫",
      tempo: "慢控 3 秒 · 不塌腰",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-dead-bug" aria-hidden="true">
          <line x1="28" y1="146" x2="252" y2="146" class="mat-line"/>
          <!-- 仰卧躯干与头 -->
          <circle cx="76" cy="132" r="9.5" class="body-head"/>
          <path d="M88 138 L166 138" class="body-torso"/>
          <!-- 下腰贴垫脉冲 -->
          <ellipse cx="136" cy="141" rx="18" ry="5" class="muscle-pulse"/>
          <!-- 固定侧手脚 -->
          <path d="M104 138 L104 92" class="body-limb-back"/>
          <path d="M166 138 L166 102 L200 102" class="body-limb-back"/>
          <!-- 动态伸展对侧手 -->
          <g class="k-db-arm" style="transform-origin: 104px 136px;">
            <path d="M104 136 L104 88" class="body-limb-accent"/>
          </g>
          <!-- 动态伸展对侧腿 -->
          <g class="k-db-leg" style="transform-origin: 166px 136px;">
            <path d="M166 136 L170 100 L206 100" class="body-limb-accent"/>
          </g>
        </svg>`
    },
    bird_dog: {
      muscles: "抗扭转核心 · 臀肌 · 多裂肌",
      breath: "呼气伸展顶峰停 2 秒 · 骨盆不晃",
      tempo: "控制稳定 · 每侧 5 次",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-bird-dog" aria-hidden="true">
          <line x1="28" y1="146" x2="252" y2="146" class="mat-line"/>
          <!-- 支撑手膝 -->
          <path d="M112 96 L112 146" class="body-limb-back"/>
          <path d="M174 96 L174 146 L202 146" class="body-limb-back"/>
          <!-- 躯干与头 -->
          <path d="M112 96 L174 96" class="body-torso"/>
          <circle cx="96" cy="90" r="9.5" class="body-head"/>
          <!-- 核心稳定标记（像端着水杯） -->
          <rect x="134" y="84" width="18" height="8" rx="3" class="muscle-pulse"/>
          <!-- 伸展手 -->
          <g class="k-bd-arm" style="transform-origin: 112px 96px;">
            <path d="M112 96 L112 142" class="body-limb-accent"/>
          </g>
          <!-- 伸展腿 -->
          <g class="k-bd-leg" style="transform-origin: 174px 96px;">
            <path d="M174 96 L174 142" class="body-limb-accent"/>
          </g>
        </svg>`
    },
    box_jump: {
      muscles: "快肌纤维 · 骨密度 · 下肢吸震",
      breath: "摆臂呼气轻跳 · 落地屈髋静音",
      tempo: "低箱 20–30cm · 下来用走的",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-box-jump" aria-hidden="true">
          <line x1="28" y1="150" x2="252" y2="150" class="mat-line"/>
          <!-- 低跳箱 -->
          <rect x="156" y="114" width="66" height="36" rx="6" class="gear-fill"/>
          <g class="k-jump-body">
            <circle cx="102" cy="64" r="9.5" class="body-head"/>
            <path d="M102 74 L98 106" class="body-torso"/>
            <path d="M98 106 L112 126 L102 148" class="body-limb"/>
            <path d="M102 82 L124 94" class="body-limb-accent"/>
            <circle cx="106" cy="122" r="8" class="muscle-pulse"/>
          </g>
          <path d="M108 80 Q144 42 184 78" class="motion-arc"/>
        </svg>`
    },
    leg_press: {
      muscles: "股四头肌 · 臀大肌（零压腰）",
      breath: "呼气平稳蹬出 · 下背紧贴靠垫",
      tempo: "蹬 1 秒 · 慢回 2–3 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-leg-press" aria-hidden="true">
          <!-- 器械框架与靠垫 -->
          <line x1="24" y1="154" x2="256" y2="154" class="mat-line"/>
          <path d="M56 154 L56 118 L120 118 L120 154" class="gear-stroke"/>
          <path d="M58 64 L92 122 L128 122" class="gear-pad"/>
          <!-- 配重插销塔 -->
          <rect x="218" y="66" width="24" height="86" rx="4" class="gear-fill"/>
          <line x1="224" y1="104" x2="236" y2="104" class="pin-line"/>
          <!-- 坐姿躯干死死贴靠垫 -->
          <circle cx="76" cy="68" r="9.5" class="body-head"/>
          <path d="M84 78 L108 118" class="body-torso"/>
          <path d="M94 94 L118 112" class="body-limb-back"/>
          <!-- 动态蹬腿 + 踏板 -->
          <g class="k-lp-sled">
            <line x1="186" y1="74" x2="186" y2="128" class="gear-pad"/>
            <line x1="186" y1="102" x2="218" y2="102" class="gear-stroke"/>
          </g>
          <path class="body-limb-accent k-lp-leg-a" d="M108 118 L146 92 L184 102"/>
          <circle cx="132" cy="108" r="10" class="muscle-pulse"/>
        </svg>`
    },
    chest_press: {
      muscles: "胸大肌 · 肩前束 · 大臂后侧",
      breath: "呼气沉肩前推 · 吸气慢回",
      tempo: "推 1 秒 · 控回 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-chest-press" aria-hidden="true">
          <line x1="24" y1="154" x2="256" y2="154" class="mat-line"/>
          <!-- 插销塔 -->
          <rect x="46" y="54" width="24" height="98" rx="4" class="gear-fill"/>
          <line x1="52" y1="96" x2="64" y2="96" class="pin-line"/>
          <!-- 靠背座椅 -->
          <path d="M92 64 L92 122 L134 122" class="gear-pad"/>
          <line x1="112" y1="122" x2="112" y2="154" class="gear-stroke"/>
          <!-- 人体 -->
          <circle cx="108" cy="54" r="9.5" class="body-head"/>
          <path d="M106 66 L106 116 L142 118 L146 150" class="body-torso"/>
          <circle cx="118" cy="82" r="9" class="muscle-pulse"/>
          <!-- 推把动画 -->
          <g class="k-cp-arm">
            <line x1="108" y1="80" x2="162" y2="82" class="body-limb-accent"/>
            <line x1="162" y1="62" x2="162" y2="98" class="gear-pad"/>
          </g>
        </svg>`
    },
    chest_row: {
      muscles: "菱形肌 · 背阔肌 · 后束（胸托护腰）",
      breath: "呼气后拉夹紧肩胛停 1 秒",
      tempo: "拉 1 秒 · 停 1 秒 · 放 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-chest-row" aria-hidden="true">
          <line x1="24" y1="154" x2="256" y2="154" class="mat-line"/>
          <!-- 插销塔与胸托垫 -->
          <rect x="206" y="54" width="24" height="98" rx="4" class="gear-fill"/>
          <line x1="212" y1="102" x2="224" y2="102" class="pin-line"/>
          <line x1="146" y1="74" x2="146" y2="116" class="gear-pad"/>
          <line x1="146" y1="116" x2="146" y2="154" class="gear-stroke"/>
          <line x1="88" y1="122" x2="128" y2="122" class="gear-pad"/>
          <!-- 人体胸口紧贴软垫 -->
          <circle cx="136" cy="54" r="9.5" class="body-head"/>
          <path d="M132 66 L118 118 L142 126 L142 152" class="body-torso"/>
          <circle cx="122" cy="82" r="9" class="muscle-pulse"/>
          <!-- 拉桨手臂 -->
          <g class="k-row-arm">
            <path d="M130 78 L156 88 L192 84" class="body-limb-accent"/>
            <circle cx="192" cy="84" r="4" class="accent-dot"/>
          </g>
        </svg>`
    },
    shoulder_press: {
      muscles: "三角肌前中束 · 直角肩线条",
      breath: "呼气垂直上推 · 肋骨不外翻",
      tempo: "推起干脆 · 慢落控制",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-shoulder-press" aria-hidden="true">
          <line x1="36" y1="154" x2="244" y2="154" class="mat-line"/>
          <!-- 正面站姿/坐姿人体 -->
          <circle cx="140" cy="54" r="10" class="body-head"/>
          <path d="M140 66 L140 116" class="body-torso"/>
          <path d="M140 116 L124 152 M140 116 L156 152" class="body-limb"/>
          <circle cx="122" cy="76" r="7.5" class="muscle-pulse"/>
          <circle cx="158" cy="76" r="7.5" class="muscle-pulse"/>
          <!-- 双臂哑铃上推 -->
          <g class="k-sp-arms">
            <path d="M124 76 L96 76 L96 52" class="body-limb-accent"/>
            <path d="M156 76 L184 76 L184 52" class="body-limb-accent"/>
            <rect x="86" y="45" width="20" height="7" rx="3" class="accent-fill"/>
            <rect x="174" y="45" width="20" height="7" rx="3" class="accent-fill"/>
          </g>
        </svg>`
    },
    bike_sprint: {
      muscles: "肺活量 VO2max · 心肺快肌",
      breath: "20 秒全力大口呼气冲刺 + 100 秒慢踩",
      tempo: "冲刺期喘不上话才到位",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-bike" aria-hidden="true">
          <line x1="28" y1="152" x2="252" y2="152" class="mat-line"/>
          <!-- 风阻单车大飞轮 -->
          <circle cx="184" cy="118" r="28" class="gear-wheel"/>
          <g class="k-wheel" style="transform-origin: 184px 118px;">
            <line x1="184" y1="90" x2="184" y2="146" class="gear-spoke"/>
            <line x1="156" y1="118" x2="212" y2="118" class="gear-spoke"/>
          </g>
          <path d="M96 150 L184 150 M112 150 L112 110 M112 126 L184 118 M168 112 L156 64" class="gear-stroke"/>
          <!-- 骑行人体 -->
          <circle cx="136" cy="48" r="9.5" class="body-head"/>
          <path d="M132 58 L112 104" class="body-torso"/>
          <path d="M128 66 L156 68" class="body-limb-accent"/>
          <g class="k-pedal" style="transform-origin: 132px 128px;">
            <path d="M112 104 L142 118 L132 136" class="body-limb"/>
          </g>
          <!-- 呼吸脉冲圈 -->
          <circle cx="128" cy="72" r="10" class="muscle-pulse"/>
        </svg>`
    },
    chest_stretch: {
      muscles: "胸大肌 · 肩前束",
      breath: "深吸慢呼 · 每侧保持 45 秒",
      tempo: "静止柔和拉伸 · 不顶腰",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-stretch-breathe" aria-hidden="true">
          <line x1="36" y1="152" x2="244" y2="152" class="mat-line"/>
          <!-- 墙角立柱 -->
          <rect x="174" y="34" width="14" height="118" rx="3" class="gear-fill"/>
          <g class="k-lean">
            <circle cx="126" cy="54" r="9.5" class="body-head"/>
            <path d="M126 66 L124 112 L114 152 M124 112 L144 152" class="body-torso"/>
            <path d="M126 78 L168 78 L174 52" class="body-limb-accent"/>
            <circle cx="138" cy="78" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    quad_stretch: {
      muscles: "股四头肌 · 髋前侧（侧卧护腰）",
      breath: "长呼气轻拉脚跟靠臀",
      tempo: "每侧 45 秒 · 骨盆中立",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-stretch-breathe" aria-hidden="true">
          <line x1="28" y1="146" x2="252" y2="146" class="mat-line"/>
          <circle cx="76" cy="130" r="9.5" class="body-head"/>
          <path d="M88 134 L156 134 L218 140" class="body-torso"/>
          <g class="k-lean">
            <path d="M156 134 L204 126 L176 112" class="body-limb-accent"/>
            <path d="M108 134 L148 118 L176 112" class="body-limb"/>
            <circle cx="182" cy="126" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    breathing_bench: {
      muscles: "腰椎减压 · 副交感神经 · 膈肌",
      breath: "鼻吸 4 秒 → 嘴慢呼 6 秒",
      tempo: "2–3 分钟 · 降皮质醇收尾",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-breath" aria-hidden="true">
          <line x1="24" y1="148" x2="256" y2="148" class="mat-line"/>
          <!-- 长凳 -->
          <rect x="176" y="102" width="60" height="46" rx="6" class="gear-fill"/>
          <circle cx="62" cy="134" r="9.5" class="body-head"/>
          <path d="M74 140 L144 140 L146 100 L204 100" class="body-torso"/>
          <!-- 呼吸波纹 -->
          <circle cx="110" cy="126" r="14" class="breath-ring-1"/>
          <circle cx="110" cy="126" r="24" class="breath-ring-2"/>
        </svg>`
    },
    cat_cow: {
      muscles: "胸椎 · 肩胛 · 肋廓弹性",
      breath: "吸气沉胸抬头 → 呼气拱背",
      tempo: "如波浪般柔和 8 次",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-cat-cow" aria-hidden="true">
          <line x1="28" y1="148" x2="252" y2="148" class="mat-line"/>
          <path d="M104 96 L104 148 M182 96 L182 148 L208 148" class="body-limb"/>
          <circle cx="88" cy="88" r="9.5" class="body-head"/>
          <g class="k-spine">
            <path d="M104 96 Q143 74 182 96" class="body-limb-accent"/>
            <circle cx="143" cy="88" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    glute_bridge: {
      muscles: "臀大肌 · 臀中肌 · 骨盆稳定",
      breath: "呼气顶起夹臀停 1–2 秒 · 不顶腰",
      tempo: "上 1 秒 · 停 1 秒 · 下 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-bridge" aria-hidden="true">
          <line x1="24" y1="148" x2="256" y2="148" class="mat-line"/>
          <circle cx="68" cy="134" r="9.5" class="body-head"/>
          <g class="k-bridge-hip">
            <path d="M84 140 L144 106 L186 106 L196 146" class="body-limb-accent"/>
            <circle cx="146" cy="108" r="10" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    kb_pull: {
      muscles: "后链快肌 · 臀部髋伸爆发",
      breath: "蹬臀瞬间吐气拉起轻壶铃",
      tempo: "干脆利落 · 不弯腰甩",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-kb-pull" aria-hidden="true">
          <line x1="36" y1="154" x2="244" y2="154" class="mat-line"/>
          <g class="k-kb-body">
            <circle cx="136" cy="48" r="9.5" class="body-head"/>
            <path d="M136 60 L132 104 L120 152 M132 104 L148 152" class="body-torso"/>
            <path d="M136 70 L166 78 L166 96" class="body-limb-accent"/>
            <circle cx="166" cy="102" r="8" class="accent-fill"/>
            <circle cx="130" cy="104" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    hip_thrust: {
      muscles: "臀大肌核心重负荷（零伤腰）",
      breath: "收下巴看前 · 呼气顶峰夹臀停 1 秒",
      tempo: "推 1 秒 · 停 1 秒 · 控下 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-hip-thrust" aria-hidden="true">
          <line x1="24" y1="154" x2="256" y2="154" class="mat-line"/>
          <!-- 臀推机靠背与踏板 -->
          <rect x="64" y="96" width="32" height="58" rx="6" class="gear-fill"/>
          <rect x="192" y="136" width="38" height="18" rx="4" class="gear-fill"/>
          <circle cx="88" cy="78" r="9.5" class="body-head"/>
          <g class="k-ht-hip">
            <path d="M94 94 L148 96 L186 98 L202 138" class="body-limb-accent"/>
            <rect x="138" y="88" width="22" height="10" rx="4" class="gear-pad"/>
            <circle cx="148" cy="102" r="10" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    step_up: {
      muscles: "单腿臀大肌 · 股四头 · 髋稳定",
      breath: "前脚足跟发力呼气蹬起",
      tempo: "慢落控制不砸地",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-step-up" aria-hidden="true">
          <line x1="28" y1="154" x2="252" y2="154" class="mat-line"/>
          <rect x="148" y="114" width="66" height="40" rx="6" class="gear-fill"/>
          <g class="k-step">
            <circle cx="144" cy="46" r="9.5" class="body-head"/>
            <path d="M144 58 L142 96" class="body-torso"/>
            <path d="M142 96 L170 94 L172 114" class="body-limb-accent"/>
            <path d="M142 96 L118 128 L112 152" class="body-limb-back"/>
            <path d="M144 68 L138 106" class="body-limb"/>
            <rect x="131" y="106" width="14" height="6" rx="2.5" class="accent-fill"/>
            <circle cx="152" cy="96" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    lat_pulldown: {
      muscles: "背阔肌 · 上背紧致 · 脊柱轻牵引",
      breath: "先沉肩 → 呼气拉向锁骨上方",
      tempo: "拉 1 秒 · 停 1 秒 · 慢放 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-pulldown" aria-hidden="true">
          <line x1="28" y1="154" x2="252" y2="154" class="mat-line"/>
          <!-- 高位下拉框架 -->
          <path d="M140 20 L140 42 M94 20 L186 20" class="gear-stroke"/>
          <rect x="116" y="122" width="48" height="10" rx="4" class="gear-fill"/>
          <line x1="140" y1="132" x2="140" y2="154" class="gear-stroke"/>
          <!-- 人体 -->
          <circle cx="140" cy="68" r="9.5" class="body-head"/>
          <path d="M140 80 L140 122 M128 122 L124 152 M152 122 L156 152" class="body-torso"/>
          <circle cx="126" cy="96" r="8" class="muscle-pulse"/>
          <circle cx="154" cy="96" r="8" class="muscle-pulse"/>
          <!-- 下拉横杆 + 双臂 -->
          <g class="k-pd-bar">
            <line x1="94" y1="42" x2="186" y2="42" class="gear-pad"/>
            <path d="M126 84 L104 62 L106 42 M154 84 L176 62 L174 42" class="body-limb-accent"/>
          </g>
        </svg>`
    },
    leg_curl: {
      muscles: "大腿后侧腘绳肌（零伤腰替代硬拉）",
      breath: "勾腿呼气 · 慢放 3 秒",
      tempo: "收 1 秒 · 慢放 3 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-leg-curl" aria-hidden="true">
          <line x1="24" y1="154" x2="256" y2="154" class="mat-line"/>
          <path d="M84 62 L84 118 L142 118" class="gear-pad"/>
          <line x1="112" y1="118" x2="112" y2="154" class="gear-stroke"/>
          <circle cx="98" cy="54" r="9.5" class="body-head"/>
          <path d="M96 66 L96 114 L144 114" class="body-torso"/>
          <circle cx="132" cy="118" r="9" class="muscle-pulse"/>
          <!-- 小腿弯举旋转 -->
          <g class="k-lc-shin" style="transform-origin: 144px 114px;">
            <path d="M144 114 L192 114" class="body-limb-accent"/>
            <circle cx="184" cy="120" r="6" class="gear-fill"/>
          </g>
        </svg>`
    },
    rowing_sprint: {
      muscles: "全身 80% 肌群 · 扩肺活量",
      breath: "蹬腿后拉有力呼气 · 慢回深吸",
      tempo: "20 秒高功率 + 100 秒慢划",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-row-sprint" aria-hidden="true">
          <line x1="24" y1="150" x2="256" y2="150" class="mat-line"/>
          <line x1="68" y1="138" x2="214" y2="138" class="gear-pad"/>
          <circle cx="212" cy="124" r="18" class="gear-wheel"/>
          <g class="k-rower">
            <circle cx="112" cy="68" r="9.5" class="body-head"/>
            <path d="M114 80 L122 124 L168 118 L188 136" class="body-torso"/>
            <path d="M118 90 L166 98" class="body-limb-accent"/>
            <line x1="166" y1="98" x2="206" y2="118" class="gear-stroke"/>
            <circle cx="122" cy="94" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    figure4_stretch: {
      muscles: "臀大肌 · 梨状肌（仰卧护腰）",
      breath: "慢呼气轻抱大腿拉近胸口",
      tempo: "每侧 45 秒 · 尾椎贴地",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-stretch-breathe" aria-hidden="true">
          <line x1="24" y1="148" x2="256" y2="148" class="mat-line"/>
          <circle cx="64" cy="134" r="9.5" class="body-head"/>
          <path d="M76 140 L146 140" class="body-torso"/>
          <g class="k-lean">
            <path d="M146 140 L158 96 L196 102" class="body-limb-accent"/>
            <path d="M146 140 L176 118 L158 96" class="body-limb"/>
            <path d="M98 140 L148 114" class="body-limb-back"/>
            <circle cx="148" cy="132" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    hamstring_band: {
      muscles: "腘绳肌 · 大腿后侧（零弯腰）",
      breath: "长呼气轻拉弹力带 · 下背贴垫",
      tempo: "每侧 45 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-stretch-breathe" aria-hidden="true">
          <line x1="24" y1="148" x2="256" y2="148" class="mat-line"/>
          <circle cx="64" cy="134" r="9.5" class="body-head"/>
          <path d="M76 140 L148 140 L218 142" class="body-torso"/>
          <g class="k-lean">
            <path d="M148 140 L158 58" class="body-limb-accent"/>
            <line x1="106" y1="112" x2="158" y2="58" class="band-line"/>
            <path d="M96 140 L108 112" class="body-limb"/>
            <circle cx="154" cy="100" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    child_pose: {
      muscles: "背阔肌 · 侧腰 · 下背减压",
      breath: "双手斜前爬远 · 坐骨沉向脚跟",
      tempo: "每侧 45 秒 · 深长呼吸",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-stretch-breathe" aria-hidden="true">
          <line x1="24" y1="148" x2="256" y2="148" class="mat-line"/>
          <g class="k-lean">
            <path d="M196 144 L162 126 L188 144" class="body-limb"/>
            <path d="M162 126 Q132 108 98 134" class="body-torso"/>
            <circle cx="94" cy="134" r="8.5" class="body-head"/>
            <path d="M106 130 L52 144" class="body-limb-accent"/>
            <circle cx="128" cy="120" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    kb_squat: {
      muscles: "单侧核心抗歪斜 · 臀腿整合",
      breath: "吸气坐触长凳 · 呼气平稳站起",
      tempo: "只拿一颗壶铃 · 脊柱笔直",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-squat" aria-hidden="true">
          <line x1="32" y1="154" x2="248" y2="154" class="mat-line"/>
          <!-- 背后长凳 -->
          <rect x="74" y="114" width="44" height="40" rx="6" class="gear-fill"/>
          <g class="k-squat-body">
            <circle cx="144" cy="48" r="9.5" class="body-head"/>
            <path d="M144 60 L138 102 L156 126 L152 152" class="body-torso"/>
            <path d="M144 70 L162 78 L156 64" class="body-limb-accent"/>
            <circle cx="158" cy="70" r="7.5" class="accent-fill"/>
            <circle cx="138" cy="100" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    cable_push_pull: {
      muscles: "胸背整合 · 腹斜肌抗旋转",
      breath: "呼气单臂推出 · 肚脐始终朝前",
      tempo: "推完转体即做拉",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-cable" aria-hidden="true">
          <line x1="28" y1="154" x2="252" y2="154" class="mat-line"/>
          <rect x="46" y="34" width="16" height="120" rx="4" class="gear-fill"/>
          <circle cx="152" cy="52" r="9.5" class="body-head"/>
          <path d="M152 64 L152 112 L138 152 M152 112 L168 152" class="body-torso"/>
          <circle cx="152" cy="92" r="9" class="muscle-pulse"/>
          <g class="k-cable-arm">
            <line x1="62" y1="84" x2="196" y2="84" class="band-line"/>
            <path d="M152 76 L196 84" class="body-limb-accent"/>
            <circle cx="196" cy="84" r="4" class="accent-dot"/>
          </g>
        </svg>`
    },
    pallof_press: {
      muscles: "深层收腰抗旋转核心（护腰王牌）",
      breath: "呼气水平前推停 2 秒 · 抵抗侧拉",
      tempo: "慢推慢收 · 全程稳如礁石",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-pallof" aria-hidden="true">
          <line x1="28" y1="154" x2="252" y2="154" class="mat-line"/>
          <rect x="46" y="34" width="16" height="120" rx="4" class="gear-fill"/>
          <circle cx="156" cy="52" r="9.5" class="body-head"/>
          <path d="M156 64 L156 112 L142 152 M156 112 L170 152" class="body-torso"/>
          <ellipse cx="156" cy="94" rx="12" ry="9" class="muscle-pulse"/>
          <g class="k-pallof-arm">
            <line x1="62" y1="86" x2="192" y2="86" class="band-line"/>
            <path d="M156 80 L192 86" class="body-limb-accent"/>
            <circle cx="192" cy="86" r="4.5" class="accent-dot"/>
          </g>
        </svg>`
    },
    hip_abduction: {
      muscles: "臀中肌 · 臀外侧饱满度",
      breath: "呼气平稳推开停 1 秒 · 不反弓腰",
      tempo: "开 1 秒 · 停 1 秒 · 慢合 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-abduction" aria-hidden="true">
          <line x1="36" y1="154" x2="244" y2="154" class="mat-line"/>
          <rect x="108" y="64" width="64" height="58" rx="10" class="gear-fill"/>
          <circle cx="140" cy="48" r="9.5" class="body-head"/>
          <path d="M140 60 L140 106" class="body-torso"/>
          <circle cx="122" cy="108" r="8" class="muscle-pulse"/>
          <circle cx="158" cy="108" r="8" class="muscle-pulse"/>
          <g class="k-abd-l" style="transform-origin: 132px 108px;">
            <path d="M132 108 L108 122 L106 150" class="body-limb-accent"/>
          </g>
          <g class="k-abd-r" style="transform-origin: 148px 108px;">
            <path d="M148 108 L172 122 L174 150" class="body-limb-accent"/>
          </g>
        </svg>`
    },
    treadmill_sprint: {
      muscles: "肺活量 · 臀腿爆发（告别苦走）",
      breath: "高坡 20 秒快冲 + 踩两侧休息 100 秒",
      tempo: "坡度 10–12° · 5 轮搞定",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-treadmill" aria-hidden="true">
          <!-- 高坡度跑台 -->
          <path d="M52 148 L224 116 L224 132 L52 156 Z" class="gear-fill"/>
          <path d="M214 118 L208 58 L184 64" class="gear-stroke"/>
          <g class="k-runner">
            <circle cx="142" cy="48" r="9.5" class="body-head"/>
            <path d="M140 60 L132 98" class="body-torso"/>
            <path d="M138 68 L164 76 M138 68 L114 82" class="body-limb-accent"/>
            <path d="M132 98 L158 112 L152 130 M132 98 L108 118 L94 134" class="body-limb"/>
            <circle cx="136" cy="76" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    pushup: {
      muscles: "胸大肌 · 大臂后侧 · 核心钢板",
      breath: "吸气慢落胸口近边沿 · 呼气推起",
      tempo: "下 2 秒 · 推 1 秒 · 不塌腰",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-pushup" aria-hidden="true">
          <line x1="24" y1="150" x2="256" y2="150" class="mat-line"/>
          <!-- 沙发/床沿支撑 -->
          <rect x="48" y="106" width="52" height="44" rx="6" class="gear-fill"/>
          <g class="k-pu-body" style="transform-origin: 204px 146px;">
            <circle cx="102" cy="70" r="9.5" class="body-head"/>
            <path d="M110 80 L204 146" class="body-torso"/>
            <path d="M116 84 L86 106" class="body-limb-accent"/>
            <circle cx="118" cy="84" r="9" class="muscle-pulse"/>
          </g>
        </svg>`
    },
    band_row: {
      muscles: "背阔肌 · 上背 · 直角肩（无器械）",
      breath: "呼气拉向腰际夹背停 2 秒",
      tempo: "拉 1 秒 · 停 2 秒 · 放 2 秒",
      svg: `
        <svg viewBox="0 0 280 180" class="demo-svg anim-band-row" aria-hidden="true">
          <line x1="24" y1="150" x2="256" y2="150" class="mat-line"/>
          <!-- 坐姿双脚伸直踩弹力带 -->
          <circle cx="96" cy="64" r="9.5" class="body-head"/>
          <path d="M98 76 L98 136 L196 144" class="body-torso"/>
          <circle cx="98" cy="94" r="9" class="muscle-pulse"/>
          <g class="k-br-arm">
            <line x1="196" y1="138" x2="132" y2="108" class="band-line"/>
            <path d="M98 88 L112 110 L132 108" class="body-limb-accent"/>
            <circle cx="132" cy="108" r="4" class="accent-dot"/>
          </g>
        </svg>`
    }
  };

  function getAnimation(key) {
    return ANIM_META[key] || ANIM_META.dead_bug;
  }

  function getExternalVideoLinks(query) {
    const q = encodeURIComponent(query || "力量训练 标准示范");
    return {
      xhs: `https://www.xiaohongshu.com/search_result?keyword=${q}`,
      bili: `https://search.bilibili.com/all?keyword=${q}`
    };
  }

  global.ExerciseAnimations = {
    getAnimation,
    getExternalVideoLinks
  };
})(window);
