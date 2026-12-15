// 肌力与塑形看板 V2 · 交互与渲染控制器

(function () {
  "use strict";

  const E = window.FitnessEngine;
  const A = window.ExerciseAnimations;
  const STORAGE_KEY = "stacy_sims_fitness_board_v2";
  const LEGACY_KEY = "stacy_sims_fitness_board_v1";

  const DEFAULT_STATE = {
    version: 2,
    startDate: "2026-12-14",
    scheduleByWeek: {},        // { 'YYYY-MM-DD(Mon)': ['YYYY-MM-DD', ...] }
    lockedPlanByDate: {},      // { 'YYYY-MM-DD': 'FULL_A' }
    completedByDate: {},       // { 'YYYY-MM-DD': { [itemId]: true } }
    logsByDate: {},            // { 'YYYY-MM-DD': { [itemId]: '35kg × 8' } }
    swapsByDate: {},           // { 'YYYY-MM-DD': { [itemId]: { name, anim, cue } } }
    daySignals: {},            // { 'YYYY-MM-DD': 'normal' | 'tired' }
    cycleRanges: [],           // [{ id, start: 'YYYY-MM-DD', end: 'YYYY-MM-DD'|null }]
    vacations: [],             // [{ id, start, end, environment, intensity, note }]
    dismissedGapBefore: null,
    nutritionByDate: {},       // { 'YYYY-MM-DD': { protein: 0, checks: {} } }
    metrics: [],
    syncStamps: {},            // { 'collection/key[/subkey]': 时间戳 } 供跨设备按条目合并
    updatedAt: 0
  };

  function normalizeState(raw) {
    const base = structuredClone(DEFAULT_STATE);
    if (!raw || typeof raw !== "object") return base;
    // 兼容 V1 旧版数据
    if (!raw.version || raw.version < 2) {
      if (Array.isArray(raw.metrics) && raw.metrics.length) {
        base.metrics = raw.metrics;
      }
      if (raw.nutrition) {
        base.nutritionByDate[E.getTodayStr()] = {
          protein: Number(raw.nutrition.protein || 0),
          checks: raw.nutrition.checks || {}
        };
      }
      base.updatedAt = Number(raw.updatedAt || 0);
      return base;
    }
    return {
      ...base,
      ...raw,
      scheduleByWeek: raw.scheduleByWeek || {},
      lockedPlanByDate: raw.lockedPlanByDate || {},
      completedByDate: raw.completedByDate || {},
      logsByDate: raw.logsByDate || {},
      swapsByDate: raw.swapsByDate || {},
      daySignals: raw.daySignals || {},
      cycleRanges: Array.isArray(raw.cycleRanges) ? raw.cycleRanges : [],
      vacations: Array.isArray(raw.vacations) ? raw.vacations : [],
      nutritionByDate: raw.nutritionByDate || {},
      metrics: Array.isArray(raw.metrics) && raw.metrics.length ? raw.metrics : base.metrics,
      syncStamps: raw.syncStamps && typeof raw.syncStamps === "object" ? raw.syncStamps : {}
    };
  }

  function loadLocalState() {
    try {
      const v2 = localStorage.getItem(STORAGE_KEY);
      if (v2) return normalizeState(JSON.parse(v2));
      const v1 = localStorage.getItem(LEGACY_KEY);
      if (v1) return normalizeState(JSON.parse(v1));
    } catch {}
    return structuredClone(DEFAULT_STATE);
  }

  let state = loadLocalState();
  let lastLeaves = flattenLeaves(state);

  // UI 临时状态
  let todayStr = E.getTodayStr();
  const PENDING_SYNC_KEY = "stacy_sims_fitness_pending_sync";
  const PWA_BANNER_DISMISSED_KEY = "stacy_sims_pwa_banner_dismissed";
  let swReadyState = false;

  const ui = {
    activeTab: "train",
    viewingWeekMon: E.getMondayOf(todayStr),
    selectedDate: todayStr,
    editingSchedule: false,
    nutritionOpen: false,
    collapsedBlocks: {}, // { [blockKey]: true }
    calYear: Number(todayStr.slice(0, 4)),
    calMonth: Number(todayStr.slice(5, 7)) - 1, // 0..11
    calSelectedDate: todayStr,
    vacDraftEnv: "band",
    vacDraftInt: "medium"
  };

  let cloudTimer = null;

  function apiUrl(path) {
    const p = window.location.pathname || "/";
    const clean = p.endsWith("/index.html") ? p.slice(0, -10) : p;
    const base = clean.endsWith("/") ? clean : clean + "/";
    return base + path.replace(/^\/+/, "");
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { ...(options || {}), signal: controller.signal }).finally(() => {
      clearTimeout(timer);
    });
  }

  function setSyncUI(status, label) {
    const dot = document.getElementById("sync-dot");
    const txt = document.getElementById("sync-text");
    if (dot) {
      dot.className = "sync-dot" + (status === "ok" ? " ok" : status === "busy" ? " busy" : "");
    }
    if (txt) txt.textContent = label;
  }

  function isStaticHost() {
    const h = window.location.hostname || "";
    return (
      window.location.protocol === "file:" ||
      h.endsWith(".github.io") ||
      h.endsWith(".pages.dev") ||
      h.endsWith(".vercel.app") ||
      h.endsWith(".netlify.app")
    );
  }

  function timeLabel(ms) {
    return new Date(ms).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  }

  function saveState() {
    const now = Date.now();
    state.updatedAt = now;
    refreshSyncStamps(now);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!isStaticHost()) {
        localStorage.setItem(PENDING_SYNC_KEY, "1");
      }
    } catch {}
    if (hasGithubSync()) {
      scheduleGithubSync();
      return;
    }
    if (isStaticHost()) {
      setSyncUI("ok", `已存本机 ${timeLabel(now)}`);
      return;
    }
    scheduleCloudSave();
  }

  // ================= 跨设备同步：GitHub 私有仓库 =================
  const GH_CFG_KEY = "stacy_sims_github_sync_cfg";
  const GH_LAST_KEY = "stacy_sims_github_sync_last";
  const GH_DEFAULTS = { owner: "liachen9966-lynn", repo: "fitness-board-data", path: "sync.json", branch: "main" };
  let ghTimer = null;
  let ghSyncing = false;

  function ghCfg() {
    try {
      const raw = JSON.parse(localStorage.getItem(GH_CFG_KEY) || "null");
      if (raw && raw.token) return { ...GH_DEFAULTS, ...raw };
    } catch {}
    return null;
  }

  function hasGithubSync() {
    return !!ghCfg();
  }

  // 把一份数据摊平成「条目 → 值」，条目是合并的最小单位
  function flattenLeaves(st) {
    const leaves = {};
    const put = (k, v) => {
      if (v !== undefined) leaves[k] = v;
    };
    put("startDate", st.startDate);
    put("dismissedGapBefore", st.dismissedGapBefore);
    Object.entries(st.scheduleByWeek || {}).forEach(([k, v]) => put("scheduleByWeek/" + k, v));
    Object.entries(st.lockedPlanByDate || {}).forEach(([k, v]) => put("lockedPlanByDate/" + k, v));
    Object.entries(st.daySignals || {}).forEach(([k, v]) => put("daySignals/" + k, v));
    Object.entries(st.completedByDate || {}).forEach(([d, obj]) => {
      Object.keys(obj || {}).forEach((id) => put("completedByDate/" + d + "/" + id, !!obj[id]));
    });
    Object.entries(st.logsByDate || {}).forEach(([d, obj]) => {
      Object.keys(obj || {}).forEach((id) => put("logsByDate/" + d + "/" + id, obj[id]));
    });
    Object.entries(st.swapsByDate || {}).forEach(([d, obj]) => {
      Object.keys(obj || {}).forEach((id) => put("swapsByDate/" + d + "/" + id, obj[id]));
    });
    Object.entries(st.nutritionByDate || {}).forEach(([d, v]) => put("nutritionByDate/" + d, v));
    (st.cycleRanges || []).forEach((r) => put("cycleRanges/" + r.id, r));
    (st.vacations || []).forEach((v) => put("vacations/" + v.id, v));
    (st.metrics || []).forEach((m) => put("metrics/" + m.date, m));
    return leaves;
  }

  function rebuildFromLeaves(leaves) {
    const st = {
      version: 2,
      startDate: DEFAULT_STATE.startDate,
      scheduleByWeek: {},
      lockedPlanByDate: {},
      completedByDate: {},
      logsByDate: {},
      swapsByDate: {},
      daySignals: {},
      cycleRanges: [],
      vacations: [],
      dismissedGapBefore: null,
      nutritionByDate: {},
      metrics: [],
      syncStamps: {},
      updatedAt: 0
    };
    Object.entries(leaves).forEach(([k, v]) => {
      const parts = k.split("/");
      const head = parts[0];
      const a = parts[1];
      const b = parts[2];
      if (head === "startDate") st.startDate = v;
      else if (head === "dismissedGapBefore") st.dismissedGapBefore = v;
      else if (head === "scheduleByWeek") st.scheduleByWeek[a] = v;
      else if (head === "lockedPlanByDate") st.lockedPlanByDate[a] = v;
      else if (head === "daySignals") st.daySignals[a] = v;
      else if (head === "nutritionByDate") st.nutritionByDate[a] = v;
      else if (head === "completedByDate") (st.completedByDate[a] = st.completedByDate[a] || {})[b] = v;
      else if (head === "logsByDate") (st.logsByDate[a] = st.logsByDate[a] || {})[b] = v;
      else if (head === "swapsByDate") (st.swapsByDate[a] = st.swapsByDate[a] || {})[b] = v;
      else if (head === "cycleRanges") st.cycleRanges.push(v);
      else if (head === "vacations") st.vacations.push(v);
      else if (head === "metrics") st.metrics.push(v);
    });
    const byStart = (x, y) => String(x.start || x.date || "").localeCompare(String(y.start || y.date || ""));
    st.cycleRanges.sort(byStart);
    st.vacations.sort(byStart);
    st.metrics.sort(byStart);
    return st;
  }

  function refreshSyncStamps(now) {
    const cur = flattenLeaves(state);
    const prev = lastLeaves || {};
    const stamps = state.syncStamps || (state.syncStamps = {});
    const keys = new Set([...Object.keys(cur), ...Object.keys(prev)]);
    keys.forEach((k) => {
      const a = k in cur ? JSON.stringify(cur[k]) : "\u0000";
      const b = k in prev ? JSON.stringify(prev[k]) : "\u0000";
      if (a !== b) stamps[k] = now;
    });
    lastLeaves = cur;
  }

  function mergeStates(local, remote) {
    const la = flattenLeaves(local);
    const lb = flattenLeaves(remote);
    const sa = local.syncStamps || {};
    const sb = remote.syncStamps || {};
    const fa = Object.keys(sa).length ? 0 : Number(local.updatedAt || 1);
    const fb = Object.keys(sb).length ? 0 : Number(remote.updatedAt || 1);
    const keys = new Set([...Object.keys(la), ...Object.keys(lb), ...Object.keys(sa), ...Object.keys(sb)]);
    const leaves = {};
    const stamps = {};
    keys.forEach((k) => {
      const ta = k in sa ? sa[k] : k in la ? fa : -1;
      const tb = k in sb ? sb[k] : k in lb ? fb : -1;
      const takeLocal = ta >= tb;
      const t = takeLocal ? ta : tb;
      if (t >= 0) stamps[k] = t;
      if (takeLocal) {
        if (k in la) leaves[k] = la[k];
      } else if (k in lb) {
        leaves[k] = lb[k];
      }
    });
    const merged = rebuildFromLeaves(leaves);
    merged.syncStamps = stamps;
    merged.updatedAt = Math.max(Number(local.updatedAt || 0), Number(remote.updatedAt || 0));
    return merged;
  }

  function ghHeaders(cfg) {
    return {
      Authorization: "Bearer " + cfg.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function toBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function fromBase64Utf8(b64) {
    const bin = atob(String(b64 || "").replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  async function ghPull(cfg) {
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURIComponent(cfg.path)}?ref=${encodeURIComponent(cfg.branch)}`;
    const res = await fetchWithTimeout(url, { headers: ghHeaders(cfg), cache: "no-store" }, 9000);
    if (res.status === 404) return { sha: null, state: null };
    if (res.status === 401) throw new Error("token");
    if (!res.ok) throw new Error("pull-" + res.status);
    const json = await res.json();
    let payload = null;
    try {
      payload = JSON.parse(fromBase64Utf8(json.content));
    } catch {}
    const st = payload && payload.state ? normalizeState(payload.state) : null;
    return { sha: json.sha || null, state: st };
  }

  async function ghPush(cfg, stateToPush, sha) {
    const body = {
      message: "sync " + new Date().toISOString(),
      content: toBase64Utf8(JSON.stringify({ version: 1, updatedAt: Date.now(), state: stateToPush })),
      branch: cfg.branch
    };
    if (sha) body.sha = sha;
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURIComponent(cfg.path)}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: "PUT",
        headers: { ...ghHeaders(cfg), "Content-Type": "application/json" },
        body: JSON.stringify(body)
      },
      12000
    );
    if (!res.ok) throw new Error("push-" + res.status);
  }

  function scheduleGithubSync() {
    if (!hasGithubSync()) return;
    clearTimeout(ghTimer);
    setSyncUI("busy", "同步中");
    ghTimer = setTimeout(() => {
      githubSync(false);
    }, 2500);
  }

  async function githubSync(showToastOnError) {
    const cfg = ghCfg();
    if (!cfg) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSyncUI("idle", "离线已存本机");
      updateGithubSyncUI("offline");
      return false;
    }
    if (ghSyncing) return false;
    ghSyncing = true;
    clearTimeout(ghTimer);
    setSyncUI("busy", "同步中");
    try {
      const remote = await ghPull(cfg);
      const merged = remote.state
        ? mergeStates(state, remote.state)
        : { ...state, syncStamps: { ...(state.syncStamps || {}) } };
      const localLeaves = JSON.stringify(flattenLeaves(state));
      const mergedLeaves = JSON.stringify(flattenLeaves(merged));
      const remoteLeaves = remote.state ? JSON.stringify(flattenLeaves(remote.state)) : null;
      const changedLocal = mergedLeaves !== localLeaves;
      state = merged;
      lastLeaves = flattenLeaves(state);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {}
      if (changedLocal) renderAll();
      if (mergedLeaves !== remoteLeaves) {
        await ghPush(cfg, state, remote.sha);
      }
      const at = Date.now();
      try {
        localStorage.setItem(GH_LAST_KEY, String(at));
      } catch {}
      setSyncUI("ok", `已同步 ${timeLabel(at)}`);
      updateGithubSyncUI("ok");
      return true;
    } catch (err) {
      const msg = String((err && err.message) || err);
      if (msg === "token") {
        setSyncUI("idle", "令牌失效");
        updateGithubSyncUI("token");
      } else {
        setSyncUI("idle", "离线已存本机");
        updateGithubSyncUI("offline");
      }
      if (showToastOnError) showToast("同步没成功，数据还安全存在这台设备上");
      return false;
    } finally {
      ghSyncing = false;
    }
  }

  function updateGithubSyncUI(status) {
    const pill = document.getElementById("gh-sync-pill");
    const desc = document.getElementById("gh-sync-desc");
    const form = document.getElementById("gh-sync-form");
    const disc = document.getElementById("btn-gh-sync-disconnect");
    if (!pill) return;
    const cfg = ghCfg();
    if (!cfg) {
      pill.textContent = "未连接";
      pill.className = "sync-pill";
      if (desc) desc.textContent = "现在手机和电脑各存各的。连上同一个私有仓库后，两边自动合并，不会互相覆盖。";
      if (form) form.style.display = "flex";
      if (disc) disc.style.display = "none";
      return;
    }
    pill.textContent = status === "token" ? "令牌失效" : status === "offline" ? "离线" : "已连接";
    pill.className = "sync-pill" + (status === "token" || status === "offline" ? "" : " on");
    if (form) form.style.display = "none";
    if (disc) disc.style.display = "inline-block";
    let last = 0;
    try {
      last = Number(localStorage.getItem(GH_LAST_KEY) || 0);
    } catch {}
    if (desc) {
      desc.textContent =
        status === "token"
          ? "仓库连不上：令牌可能过期或被删了，粘一串新的进去。"
          : last
            ? `${cfg.owner}/${cfg.repo} · 上次同步 ${timeLabel(last)}`
            : `${cfg.owner}/${cfg.repo} · 正在同步…`;
    }
  }

  function scheduleCloudSave() {
    if (isStaticHost()) return;
    clearTimeout(cloudTimer);
    setSyncUI("busy", "同步中");
    cloudTimer = setTimeout(async () => {
      try {
        const res = await fetchWithTimeout(
          apiUrl("api/state"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state })
          },
          3000
        );
        if (res.ok) {
          try {
            localStorage.removeItem(PENDING_SYNC_KEY);
          } catch {}
          const hm = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
          setSyncUI("ok", `已同步 ${hm}`);
        } else {
          setSyncUI("idle", "离线已存本机");
        }
      } catch {
        setSyncUI("idle", "离线已存本机");
      }
    }, 350);
  }

  async function initCloudSync(silent) {
    if (window.location.protocol === "file:") {
      setSyncUI("idle", "本地文件");
      return false;
    }
    if (hasGithubSync()) {
      const ok = await githubSync(false);
      return ok;
    }
    if (isStaticHost()) {
      setSyncUI("ok", "已存本机");
      updateGithubSyncUI();
      return true;
    }
    if (!silent) setSyncUI("busy", "同步中");
    try {
      const res = await fetchWithTimeout(apiUrl("api/state"), { cache: "no-store" }, 3000);
      if (!res.ok) throw new Error("fail");
      const data = await res.json();
      const hasPending = (() => {
        try {
          return localStorage.getItem(PENDING_SYNC_KEY) === "1";
        } catch {
          return false;
        }
      })();
      if (data && data.state) {
        const incoming = normalizeState(data.state);
        if (Number(incoming.updatedAt || 0) > Number(state.updatedAt || 0)) {
          state = incoming;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          try {
            localStorage.removeItem(PENDING_SYNC_KEY);
          } catch {}
          renderAll();
          setSyncUI("ok", "已同步");
        } else if (Number(state.updatedAt || 0) > Number(incoming.updatedAt || 0) || hasPending) {
          scheduleCloudSave();
        } else {
          setSyncUI("ok", "已同步");
        }
      } else if (state.updatedAt || hasPending) {
        scheduleCloudSave();
      } else {
        setSyncUI("ok", "已同步");
      }
      return true;
    } catch {
      setSyncUI("idle", "离线可用");
      return false;
    }
  }

  function isStandaloneMode() {
    return (
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
  }

  function updatePwaStatusUI() {
    const desc = document.getElementById("pwa-status-text");
    const syncBtn = document.getElementById("btn-sync-now");
    if (syncBtn) {
      syncBtn.style.display = isStaticHost() && !hasGithubSync() ? "none" : "inline-block";
    }
    if (!desc) return;
    const standalone = isStandaloneMode();
    if (standalone && swReadyState) {
      desc.textContent = isStaticHost()
        ? "已从手机主屏幕独立运行 · 离线缓存已就绪，健身房断网照样秒开，所有记录安全存在本机（可随时导出 JSON 备份）。"
        : "已从手机主屏幕独立运行 · 离线缓存已就绪，健身房断网均可秒开，连网后自动同步。";
    } else if (swReadyState) {
      desc.textContent = "离线缓存已就绪！建议在 Safari 点底部「分享 → 添加到主屏幕」，之后从桌面图标打开即可全屏离线秒开。";
    } else if (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
      desc.textContent = "正在激活离线缓存，刷新一次后即可断网秒开。";
    } else {
      desc.textContent = "当前为非 HTTPS 局域网地址，无法启用离线缓存。请用 HTTPS 网址打开一次并添加到主屏幕。";
    }
  }

  function initPwaSupport() {
    // 显示轻量桌面安装引导（仅在手机非主屏幕浏览器模式下显示）
    const banner = document.getElementById("pwa-install-banner");
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(PWA_BANNER_DISMISSED_KEY) === "1";
    } catch {}
    if (banner && isMobile && !isStandaloneMode() && !dismissed) {
      banner.style.display = "flex";
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("./sw.js", { scope: "./" })
        .then((reg) => {
          swReadyState = true;
          updatePwaStatusUI();
          // 后台安静检查更新
          reg.update().catch(() => {});
        })
        .catch(() => {
          updatePwaStatusUI();
        });
    } else {
      updatePwaStatusUI();
    }

    // 恢复网络或从后台切回健身房看板时：跨天自动切今天 + 自动补同步
    window.addEventListener("online", () => {
      initCloudSync(true);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        const nowDay = E.getTodayStr();
        if (nowDay !== todayStr) {
          todayStr = nowDay;
          ui.selectedDate = todayStr;
          ui.viewingWeekMon = E.getMondayOf(todayStr);
          ui.calYear = Number(todayStr.slice(0, 4));
          ui.calMonth = Number(todayStr.slice(5, 7)) - 1;
          ui.calSelectedDate = todayStr;
          renderAll();
        }
        initCloudSync(true);
      }
    });
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ===== 身体信号与经期操作 =====
  function setManualSignal(dateStr, val) {
    if (val === "normal") {
      delete state.daySignals[dateStr];
    } else {
      state.daySignals[dateStr] = val;
    }
    saveState();
    renderAll();
  }

  function startPeriodOn(dateStr) {
    // 防止同区间重复开，先看是否已落在某个经期区间
    const existing = E.getCycleInfoForDate(dateStr, state);
    if (existing.inPeriod && existing.range && existing.range.start === dateStr) {
      showToast("这一天已经是经期第一天");
      return;
    }
    // 如果之前有未结束的更早经期，自动帮它截断在 startDate 前一天（防重叠）
    for (const r of state.cycleRanges) {
      if (!r.end && r.start < dateStr) {
        const span = E.diffDays(r.start, dateStr);
        if (span <= 14) {
          r.end = E.addDays(dateStr, -1);
        } else {
          r.end = E.addDays(r.start, 4);
        }
      }
    }
    state.cycleRanges.push({
      id: "cyc_" + Date.now(),
      start: dateStr,
      end: null
    });
    saveState();
    renderAll();
    showToast(`已标记 ${E.formatShortDate(dateStr)} 为经期第 1 天，后续将自动续标直到你点结束`);
  }

  function endPeriodOn(dateStr) {
    const info = E.getCycleInfoForDate(dateStr, state);
    if (!info.inPeriod || !info.range) return;
    info.range.end = dateStr;
    saveState();
    renderAll();
    showToast(`已标记经期在 ${E.formatShortDate(dateStr)}（第 ${info.dayNum} 天）结束`);
  }

  function clearPeriodRange(rangeId) {
    state.cycleRanges = state.cycleRanges.filter((r) => r.id !== rangeId);
    saveState();
    renderAll();
    showToast("已取消该段经期记录");
  }

  // ===== 排班切换（支持临时改日程与跨日动态重排） =====
  function toggleDateInSchedule(dateStr) {
    const mon = E.getMondayOf(dateStr);
    const current = E.getScheduledDatesForWeek(mon, state).slice();
    const idx = current.indexOf(dateStr);
    if (idx >= 0) {
      current.splice(idx, 1);
      state.scheduleByWeek[mon] = current;
      showToast(`已将 ${E.formatShortDate(dateStr)} 改为休息日，本周课表已重排`);
    } else {
      current.push(dateStr);
      current.sort();
      state.scheduleByWeek[mon] = current;
      showToast(`已将 ${E.formatShortDate(dateStr)} 加入训练排班，已按 Stacy Sims 原则重算`);
    }
    saveState();
    renderAll();
  }

  // ===== 渲染顶部元信息 =====
  function renderTopMeta() {
    const meta = E.getCycleMeta(ui.selectedDate, state.startDate);
    document.getElementById("top-season-label").textContent = `第 ${meta.season} 季 · 第 ${meta.totalWeeks} 周`;

    const vacNow = E.getVacationForDate(ui.selectedDate, state);
    const vacBtn = document.getElementById("btn-vacation-open");
    const vacLbl = document.getElementById("vacation-btn-label");
    if (vacNow) {
      vacBtn.classList.add("sage-active");
      vacLbl.textContent = "休假中";
    } else {
      vacBtn.classList.remove("sage-active");
      vacLbl.textContent = "休假";
    }
  }

  // ===== 渲染 TAB 1：顶部周排班条 =====
  function renderWeekStrip() {
    const week = E.resolveWeekPlan(ui.viewingWeekMon, state);
    const thisMon = E.getMondayOf(todayStr);
    const nextMon = E.addDays(thisMon, 7);

    let labelPrefix = "";
    if (ui.viewingWeekMon === thisMon) labelPrefix = "本周 · ";
    else if (ui.viewingWeekMon === nextMon) labelPrefix = "下周 · ";

    const startLabel = E.formatShortDate(week.dates[0]);
    const endLabel = E.formatShortDate(week.dates[6]);
    document.getElementById("week-range-title").textContent = `${labelPrefix}${startLabel} – ${endLabel}`;

    const meta = E.getCycleMeta(ui.viewingWeekMon, state.startDate);
    document.getElementById("week-range-sub").textContent =
      `第 ${meta.season} 季 第 ${meta.weekInSeason} 周（${meta.isDeload ? "减载周" : meta.phaseDef.shortName}）· 本周已排 ${week.scheduledDates.length} 练`;

    const editBtn = document.getElementById("btn-toggle-edit-schedule");
    const banner = document.getElementById("schedule-edit-banner");
    editBtn.classList.toggle("editing", ui.editingSchedule);
    editBtn.textContent = ui.editingSchedule ? "完成排班" : "调整排班";
    banner.style.display = ui.editingSchedule ? "flex" : "none";

    const grid = document.getElementById("week-grid");
    grid.innerHTML = week.dates
      .map((d, i) => {
        const plan = week.planByDate[d];
        const sig = E.getDaySignal(d, state);
        const isToday = d === todayStr;
        const isSel = d === ui.selectedDate;
        const doneMap = (state.completedByDate && state.completedByDate[d]) || {};
        const doneCount = Object.values(doneMap).filter(Boolean).length;
        const totalItems = plan ? countWorkoutItems(plan) : 0;
        const allDone = plan && totalItems > 0 && doneCount >= totalItems;

        let tagHtml = `<span class="day-tag">休</span>`;
        if (plan) {
          if (allDone) {
            tagHtml = `<span class="day-tag tag-done">已完</span>`;
          } else if (plan.isVacation) {
            tagHtml = `<span class="day-tag tag-vac">休假</span>`;
          } else {
            tagHtml = `<span class="day-tag tag-work">${escapeHtml(plan.shortTag)}</span>`;
          }
        }

        const dots = [];
        if (sig.inPeriod) dots.push(`<span class="mini-dot period" title="经期 D${sig.periodDay}"></span>`);
        if (sig.manual === "tired") dots.push(`<span class="mini-dot tired" title="偏累"></span>`);

        const cls = [
          "day-cell",
          plan ? "scheduled" : "",
          isSel && !ui.editingSchedule ? "selected" : "",
          ui.editingSchedule ? "edit-mode" : ""
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <button class="${cls}" data-week-day="${d}">
            ${isToday ? '<span class="day-today-ring" title="今天"></span>' : ""}
            <span class="day-wd">${E.WEEKDAY_CN[i].replace("周", "")}</span>
            <span class="day-num tabular">${Number(d.slice(8, 10))}</span>
            ${tagHtml}
            <span class="day-dots">${dots.join("")}</span>
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-week-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const d = btn.dataset.weekDay;
        if (ui.editingSchedule) {
          toggleDateInSchedule(d);
        } else {
          ui.selectedDate = d;
          renderAll();
        }
      });
    });
  }

  function countWorkoutItems(plan) {
    let n = 0;
    for (const b of plan.blocks || []) n += (b.items || []).length;
    return n;
  }

  function getDisplayItem(dateStr, item) {
    const swapped = state.swapsByDate[dateStr] && state.swapsByDate[dateStr][item.id];
    if (!swapped) return item;
    return {
      ...item,
      name: swapped.name,
      anim: swapped.anim || item.anim,
      cue: swapped.cue || item.cue,
      videoQuery: swapped.name + " 标准动作示范",
      isSwapped: true
    };
  }

  // ===== 渲染 TAB 1：选中日主焦点卡 =====
  function renderFocusDayCard() {
    const container = document.getElementById("focus-day-card");
    const d = ui.selectedDate;
    const mon = E.getMondayOf(d);
    const week = E.resolveWeekPlan(mon, state);
    const plan = week.planByDate[d];
    const sig = E.getDaySignal(d, state);
    const vac = E.getVacationForDate(d, state);

    const dateTitle = `${E.formatShortDate(d)} · ${E.getWeekdayLabel(d)}${d === todayStr ? "（今天）" : ""}`;

    // 身体信号快切条 HTML
    const signalBarHtml = buildQuickSignalBar(d, sig);

    if (!plan) {
      container.innerHTML = `
        <div class="focus-top">
          <div>
            <div class="focus-eyebrow">
              <span class="badge neutral">${dateTitle}</span>
              ${vac ? '<span class="badge sage">休假期</span>' : '<span class="badge neutral">恢复休息日</span>'}
              ${sig.inPeriod ? `<span class="badge rose">经期第 ${sig.periodDay} 天</span>` : ""}
              ${sig.manual === "tired" ? '<span class="badge amber">偏累</span>' : ""}
            </div>
            <h1 class="focus-title">今天安排恢复休息</h1>
            <p class="focus-sub">肌肉是在休息日里长出来的。保持饮水、吃够蛋白和 3–5g 肌酸，让神经系统回弹。</p>
          </div>
        </div>
        ${signalBarHtml}
        <div class="rest-box">
          <p class="rest-desc">临时有空想今天练？点下面按钮加入排班，系统会自动检查昨天和明天有没有连练，并按 Stacy Sims 原则即时重排动作。</p>
          <button class="btn-primary" id="btn-add-today-train">今天临时加练（自动重排本周）</button>
        </div>
      `;
      bindQuickSignalEvents(container, d);
      container.querySelector("#btn-add-today-train").addEventListener("click", () => {
        toggleDateInSchedule(d);
      });
      return;
    }

    const doneMap = state.completedByDate[d] || {};
    const logMap = state.logsByDate[d] || {};
    const total = countWorkoutItems(plan);
    const done = Object.values(doneMap).filter(Boolean).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const ringCircumference = 2 * Math.PI * 22;
    const ringOffset = ringCircumference * (1 - pct / 100);

    const badgesHtml = [
      `<span class="badge neutral">${dateTitle}</span>`,
      ...plan.badges.map((b) => `<span class="badge ${b.tone}">${escapeHtml(b.text)}</span>`)
    ].join("");

    const reasonTone = plan.isVacation ? "sage" : plan.isBackToBack ? "orange" : "";
    const noticesHtml = (plan.notices || [])
      .map((text) => {
        const tone = text.includes("经期") ? "rose" : text.includes("间隔") ? "blue" : "";
        return `<div class="notice-item ${tone}"><span>${escapeHtml(text)}</span></div>`;
      })
      .join("");

    const blocksHtml = plan.blocks
      .map((block) => {
        const bKey = `${d}_${block.id}`;
        const isCollapsed = Boolean(ui.collapsedBlocks[bKey]);
        const bDone = block.items.filter((it) => doneMap[it.id]).length;

        const itemsHtml = block.items
          .map((rawItem) => {
            const item = getDisplayItem(d, rawItem);
            const checked = Boolean(doneMap[item.id]);
            const presc = E.getPrescriptionDetail(item, plan);
            const weightVal = logMap[item.id] || "";
            const hasSwaps = Array.isArray(rawItem.swaps) && rawItem.swaps.length > 0;
            const restBadgeHtml = presc.restSec > 0
              ? `<button class="rest-chip" data-start-rest="${presc.restSec}" data-rest-name="${escapeHtml(item.name)}" title="点一下开始组间倒计时">
                   <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>
                   ${escapeHtml(presc.restLabel)}
                 </button>`
              : presc.restLabel
              ? `<span class="rest-chip-static">${escapeHtml(presc.restLabel)}</span>`
              : "";

            return `
              <div class="ex-row ${checked ? "done" : ""}">
                <button class="ex-check ${checked ? "checked" : ""}" data-check-item="${item.id}" aria-label="完成打卡">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                </button>
                <div class="ex-body">
                  <div class="ex-name">${escapeHtml(item.name)}${item.isSwapped ? ' <span class="badge neutral" style="font-size:10px;padding:1px 6px;">已替换</span>' : ""}</div>
                  <div class="ex-presc-row">
                    <span class="ex-presc">${escapeHtml(presc.text)}</span>
                    ${restBadgeHtml}
                  </div>
                  <div class="ex-cue">${escapeHtml(item.cue)}</div>
                  ${
                    item.type === "strength" || item.type === "sit"
                      ? `<div class="ex-weight-row">
                           <input class="weight-input tabular" type="text" data-log-item="${item.id}" value="${escapeHtml(weightVal)}" placeholder="${item.type === "sit" ? "记录功率/阻力" : "记录重量如 30kg"}" />
                         </div>`
                      : ""
                  }
                </div>
                <div class="ex-actions">
                  <button class="btn-demo" data-demo-item="${item.id}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>
                    演示
                  </button>
                  ${hasSwaps ? `<button class="btn-swap" data-swap-item="${item.id}">换</button>` : ""}
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="block-group">
            <button class="block-header ${isCollapsed ? "collapsed" : ""}" data-toggle-block="${bKey}">
              <div class="block-title-row">
                <span class="block-time">${escapeHtml(block.time)}</span>
                <span class="block-title">${escapeHtml(block.title)}</span>
              </div>
              <div class="block-meta tabular">
                <span>${bDone}/${block.items.length}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="transform:rotate(${isCollapsed ? -90 : 0}deg);transition:transform 0.2s ease;"><path d="M6 9l6 6 6-6"/></svg>
              </div>
            </button>
            <div class="block-items ${isCollapsed ? "hidden" : ""}">
              ${itemsHtml}
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="focus-top">
        <div>
          <div class="focus-eyebrow">${badgesHtml}</div>
          <h1 class="focus-title">${escapeHtml(plan.shortTag)} · ${escapeHtml(plan.focus)}</h1>
          <p class="focus-sub">${escapeHtml(plan.equipment)} · ${escapeHtml(plan.duration)}</p>
        </div>
        <div class="progress-ring-box">
          <svg class="ring-svg" viewBox="0 0 56 56" aria-hidden="true">
            <circle class="ring-track" cx="28" cy="28" r="22"></circle>
            <circle class="ring-fill ${pct === 100 ? "done-all" : ""}" cx="28" cy="28" r="22" stroke-dasharray="${ringCircumference.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"></circle>
          </svg>
          <div>
            <div class="progress-num tabular">${pct}%</div>
            <div class="progress-label tabular">${done} / ${total} 项</div>
          </div>
        </div>
      </div>

      ${plan.adaptReason ? `<div class="reason-strip ${reasonTone}">${escapeHtml(plan.adaptReason)}</div>` : ""}
      ${noticesHtml ? `<div class="notice-list">${noticesHtml}</div>` : ""}

      ${signalBarHtml}

      <div class="workout-blocks">${blocksHtml}</div>

      <div style="margin-top:16px;display:flex;justify-content:flex-end;">
        <button class="btn-mini" id="btn-move-to-rest">临时改成休息日</button>
      </div>
    `;

    bindQuickSignalEvents(container, d);

    container.querySelector("#btn-move-to-rest").addEventListener("click", () => {
      toggleDateInSchedule(d);
    });

    // 折叠阶段
    container.querySelectorAll("[data-toggle-block]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.toggleBlock;
        ui.collapsedBlocks[k] = !ui.collapsedBlocks[k];
        renderFocusDayCard();
      });
    });

    // 勾选完成
    container.querySelectorAll("[data-check-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.checkItem;
        if (!state.completedByDate[d]) state.completedByDate[d] = {};
        state.completedByDate[d][id] = !state.completedByDate[d][id];
        // 一旦当天开始打卡，锁定模板类型，防止以后重算改变历史
        if (state.completedByDate[d][id] && !plan.isVacation) {
          state.lockedPlanByDate[d] = plan.key;
        }
        saveState();
        renderAll();
      });
    });

    // 记录重量
    container.querySelectorAll("[data-log-item]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const id = inp.dataset.logItem;
        if (!state.logsByDate[d]) state.logsByDate[d] = {};
        state.logsByDate[d][id] = inp.value.trim();
        saveState();
      });
    });

    // 打开动作动态演示
    container.querySelectorAll("[data-demo-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.demoItem;
        const raw = findItemInPlan(plan, id);
        if (raw) openDemoModal(getDisplayItem(d, raw));
      });
    });

    // 打开换动作
    container.querySelectorAll("[data-swap-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.swapItem;
        const raw = findItemInPlan(plan, id);
        if (raw) openSwapModal(d, raw);
      });
    });

    // 点组间休息胶囊直接启动倒计时
    container.querySelectorAll("[data-start-rest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sec = Number(btn.dataset.startRest || 0);
        const name = btn.dataset.restName || "组间休息";
        if (sec > 0) startRestTimer(sec, name);
      });
    });
  }

  // ===== 组间休息倒计时器 =====
  let restTimerInterval = null;
  let restTimerEndMs = 0;

  function formatMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function playGentleChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    } catch {}
    try {
      if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    } catch {}
  }

  function updateRestTimerView() {
    const bar = document.getElementById("rest-timer-bar");
    const disp = document.getElementById("rest-timer-display");
    const rem = (restTimerEndMs - Date.now()) / 1000;
    if (rem <= 0) {
      clearInterval(restTimerInterval);
      restTimerInterval = null;
      disp.textContent = "00:00";
      playGentleChime();
      showToast("休息时间到，可以开下一组了");
      setTimeout(() => bar.classList.remove("open"), 1600);
      return;
    }
    disp.textContent = formatMMSS(rem);
  }

  function startRestTimer(seconds, label) {
    clearInterval(restTimerInterval);
    restTimerEndMs = Date.now() + seconds * 1000;
    document.getElementById("rest-timer-label").textContent = `休息中 · ${label}`;
    document.getElementById("rest-timer-bar").classList.add("open");
    updateRestTimerView();
    restTimerInterval = setInterval(updateRestTimerView, 250);
  }

  function stopRestTimer() {
    clearInterval(restTimerInterval);
    restTimerInterval = null;
    document.getElementById("rest-timer-bar").classList.remove("open");
  }

  function findItemInPlan(plan, itemId) {
    for (const b of plan.blocks || []) {
      for (const it of b.items || []) {
        if (it.id === itemId) return it;
      }
    }
    return null;
  }

  function buildQuickSignalBar(dateStr, sig) {
    const isNormal = sig.manual === "normal" && !sig.inPeriod;
    const isTired = sig.manual === "tired";
    const periodBtn = sig.inPeriod
      ? `<button class="sig-btn active-period" data-sig-action="end-period">经期 D${sig.periodDay} · 标记结束</button>`
      : `<button class="sig-btn" data-sig-action="start-period">经期第一天</button>`;

    return `
      <div class="signal-bar">
        <span class="signal-bar-label">当日身体信号</span>
        <div class="signal-pills">
          <button class="sig-btn ${isNormal ? "active-normal" : ""}" data-sig-action="normal">正常</button>
          <button class="sig-btn ${isTired ? "active-tired" : ""}" data-sig-action="tired">偏累</button>
          ${periodBtn}
        </div>
      </div>
    `;
  }

  function bindQuickSignalEvents(root, dateStr) {
    root.querySelectorAll("[data-sig-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.sigAction;
        if (act === "normal") setManualSignal(dateStr, "normal");
        else if (act === "tired") setManualSignal(dateStr, "tired");
        else if (act === "start-period") startPeriodOn(dateStr);
        else if (act === "end-period") endPeriodOn(dateStr);
      });
    });
  }

  // ===== 渲染营养微条 =====
  function renderNutrition() {
    const d = ui.selectedDate;
    const nut = state.nutritionByDate[d] || { protein: 0, checks: {} };
    const checkedCount = E.NUTRITION_PROTOCOLS.filter((p) => nut.checks && nut.checks[p.id]).length;

    document.getElementById("nutrition-summary-kpi").textContent =
      `蛋白 ${nut.protein || 0} / 110g · 习惯 ${checkedCount} / ${E.NUTRITION_PROTOCOLS.length}`;
    document.getElementById("protein-text").textContent = `${nut.protein || 0} / 110g`;
    document.getElementById("protein-bar-fill").style.width = `${Math.min(100, Math.round(((nut.protein || 0) / 110) * 100))}%`;

    const body = document.getElementById("nutrition-body");
    body.classList.toggle("open", ui.nutritionOpen);
    document.getElementById("nutrition-toggle-label").textContent = ui.nutritionOpen ? "收起" : "展开";

    const grid = document.getElementById("protocol-grid");
    grid.innerHTML = E.NUTRITION_PROTOCOLS.map((p) => {
      const ck = Boolean(nut.checks && nut.checks[p.id]);
      return `
        <div class="protocol-item ${ck ? "checked" : ""}" data-nut-check="${p.id}">
          <span class="ex-check ${ck ? "checked" : ""}" style="width:20px;height:20px;flex-shrink:0;">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg>
          </span>
          <div>
            <div class="protocol-title">${escapeHtml(p.title)}</div>
            <div class="protocol-desc">${escapeHtml(p.desc)}</div>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-nut-check]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.nutCheck;
        if (!state.nutritionByDate[d]) state.nutritionByDate[d] = { protein: 0, checks: {} };
        state.nutritionByDate[d].checks[id] = !state.nutritionByDate[d].checks[id];
        saveState();
        renderNutrition();
      });
    });
  }

  // ===== 渲染 TAB 2：身体信号月历 =====
  function renderCalendar() {
    const y = ui.calYear;
    const m = ui.calMonth;
    document.getElementById("cal-month-title").textContent = `${y}年${m + 1}月`;

    const firstDay = new Date(y, m, 1, 12, 0, 0);
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // 周一为首列
    const startDate = new Date(y, m, 1 - startOffset, 12, 0, 0);

    const cells = [];
    for (let i = 0; i < 42; i++) {
      const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i, 12, 0, 0);
      const dStr = E.toDateStr(cur);
      const inMonth = cur.getMonth() === m;
      const sig = E.getDaySignal(dStr, state);
      const vac = E.getVacationForDate(dStr, state);
      const isScheduled = E.isDateScheduled(dStr, state);
      const hasDone = E.hasAnyCompletion(dStr, state);

      const cls = [
        "cal-day",
        inMonth ? "" : "other-month",
        sig.inPeriod ? "period-day" : vac ? "vac-day" : "",
        dStr === todayStr ? "is-today" : "",
        dStr === ui.calSelectedDate ? "selected" : ""
      ]
        .filter(Boolean)
        .join(" ");

      const dots = [];
      if (hasDone) dots.push('<span class="cal-dot done"></span>');
      else if (isScheduled) dots.push('<span class="cal-dot plan"></span>');
      if (sig.manual === "tired") dots.push('<span class="cal-dot tired"></span>');
      if (vac) dots.push('<span class="cal-dot vac"></span>');

      cells.push(`
        <button class="${cls}" data-cal-day="${dStr}">
          <span class="cal-day-num tabular">${cur.getDate()}</span>
          ${sig.inPeriod ? `<span class="cal-period-tag tabular">D${sig.periodDay}</span>` : '<span style="height:10px;"></span>'}
          <span class="cal-indicators">${dots.join("")}</span>
        </button>
      `);
    }

    const daysEl = document.getElementById("cal-days");
    daysEl.innerHTML = cells.join("");
    daysEl.querySelectorAll("[data-cal-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.calSelectedDate = btn.dataset.calDay;
        renderCalendar();
      });
    });

    renderCalendarDetail();
  }

  function renderCalendarDetail() {
    const box = document.getElementById("cal-detail-card");
    const d = ui.calSelectedDate;
    const sig = E.getDaySignal(d, state);
    const mon = E.getMondayOf(d);
    const week = E.resolveWeekPlan(mon, state);
    const plan = week.planByDate[d];
    const doneMap = state.completedByDate[d] || {};
    const logMap = state.logsByDate[d] || {};

    let periodBoxHtml = "";
    if (sig.inPeriod && sig.periodRange) {
      const r = sig.periodRange;
      periodBoxHtml = `
        <div class="period-status-box">
          <span>
            <strong>经期第 ${sig.periodDay} 天</strong>
            ${r.end ? `（已记录 ${E.formatShortDate(r.start)} – ${E.formatShortDate(r.end)}）` : "（自动续标中，点结束即停止）"}
          </span>
          <div style="display:flex;gap:6px;">
            ${!r.end ? `<button class="btn-mini" id="cal-end-period">标记今天结束</button>` : ""}
            <button class="btn-mini" id="cal-clear-period">撤销此段</button>
          </div>
        </div>
      `;
    }

    let workoutHtml = "";
    if (plan) {
      const items = [];
      for (const b of plan.blocks) {
        for (const raw of b.items) {
          const it = getDisplayItem(d, raw);
          const ck = Boolean(doneMap[it.id]);
          const lg = logMap[it.id];
          items.push(`
            <li>
              <span style="${ck ? "color:var(--ink);font-weight:500;" : ""}">${ck ? "✓ " : "· "}${escapeHtml(it.name)}</span>
              <span class="tabular" style="color:var(--ink-tertiary);flex-shrink:0;">${lg ? escapeHtml(lg) : ck ? "已完成" : ""}</span>
            </li>
          `);
        }
      }
      workoutHtml = `
        <div class="day-workout-summary">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div>
              <div style="font-size:14.5px;font-weight:650;">${escapeHtml(plan.shortTag)} · ${escapeHtml(plan.focus)}</div>
              <div style="font-size:12px;color:var(--ink-tertiary);margin-top:2px;">${escapeHtml(plan.duration)}</div>
            </div>
            <button class="btn-mini" id="cal-open-in-train">打开训练页</button>
          </div>
          <ul class="day-ex-mini-list">${items.join("")}</ul>
        </div>
      `;
    } else {
      workoutHtml = `
        <div class="day-workout-summary">
          <div style="font-size:14px;font-weight:600;">恢复休息日</div>
          <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:4px;">这一天没有排力量课。如果想补录或临时安排训练，可一键切过去。</div>
          <button class="btn-mini" id="cal-open-in-train" style="margin-top:10px;">切到这一天</button>
        </div>
      `;
    }

    box.innerHTML = `
      <h2 class="detail-date-title">${E.formatShortDate(d)} · ${E.getWeekdayLabel(d)}</h2>
      <div style="font-size:12.5px;color:var(--ink-tertiary);">${d === todayStr ? "今天 · 随时打卡记录身体信号" : "点击下方按钮记录或补录当日信号"}</div>

      <div class="detail-section">
        <div class="detail-label">每日身体信号打卡</div>
        <div class="signal-btn-stack">
          <button class="cal-sig-btn ${sig.manual === "normal" && !sig.inPeriod ? "active-normal" : ""}" id="cal-sig-normal">正常</button>
          <button class="cal-sig-btn ${sig.manual === "tired" ? "active-tired" : ""}" id="cal-sig-tired">偏累</button>
          <button class="cal-sig-btn ${sig.inPeriod ? "active-period" : ""}" id="cal-sig-period">经期第一天</button>
        </div>
        ${periodBoxHtml}
      </div>

      <div class="detail-section">
        <div class="detail-label">当日训练内容与记录</div>
        ${workoutHtml}
      </div>
    `;

    box.querySelector("#cal-sig-normal").addEventListener("click", () => setManualSignal(d, "normal"));
    box.querySelector("#cal-sig-tired").addEventListener("click", () => setManualSignal(d, "tired"));
    box.querySelector("#cal-sig-period").addEventListener("click", () => startPeriodOn(d));

    const endBtn = box.querySelector("#cal-end-period");
    if (endBtn) endBtn.addEventListener("click", () => endPeriodOn(d));

    const clrBtn = box.querySelector("#cal-clear-period");
    if (clrBtn && sig.periodRange) {
      clrBtn.addEventListener("click", () => clearPeriodRange(sig.periodRange.id));
    }

    const goTrain = box.querySelector("#cal-open-in-train");
    if (goTrain) {
      goTrain.addEventListener("click", () => {
        ui.selectedDate = d;
        ui.viewingWeekMon = E.getMondayOf(d);
        switchTab("train");
      });
    }
  }

  // ===== 渲染 TAB 3：长期进阶、休假列表、停训规则与围度 =====
  function renderLongterm() {
    const meta = E.getCycleMeta(todayStr, state.startDate);
    const totalSessions = Object.values(state.completedByDate || {}).filter(
      (m) => m && Object.values(m).some(Boolean)
    ).length;
    const gap = E.getGapStatus(todayStr, state);

    document.getElementById("longterm-kpis").innerHTML = `
      <div class="card kpi-card">
        <div class="kpi-label">长期周期进度</div>
        <div class="kpi-val tabular">第 ${meta.season} 季 · W${meta.totalWeeks}</div>
        <div class="kpi-sub">${meta.isDeload ? "本周为第 4 周减载恢复" : meta.phaseDef.name}</div>
      </div>
      <div class="card kpi-card">
        <div class="kpi-label">累计完成训练</div>
        <div class="kpi-val tabular">${totalSessions} 次</div>
        <div class="kpi-sub">长期持续推进 · 起始 ${state.startDate}</div>
      </div>
      <div class="card kpi-card">
        <div class="kpi-label">距上次力量打卡</div>
        <div class="kpi-val tabular">${gap.lastDate ? `${gap.gapDays} 天` : "准备首练"}</div>
        <div class="kpi-sub">${gap.rule.badge}</div>
      </div>
    `;

    document.getElementById("season-note-text").textContent = meta.seasonNote;

    const wave = [];
    for (let w = 1; w <= 12; w++) {
      const isDeload = w % 4 === 0;
      const isCur = w === meta.weekInSeason;
      wave.push(`
        <div class="wave-cell ${isDeload ? "deload" : ""} ${isCur ? "current" : ""}">
          <div class="tabular">W${w}</div>
          <div style="font-size:10px;margin-top:2px;">${isDeload ? "减载" : w <= 4 ? "唤醒" : w <= 8 ? "爬坡" : "峰值"}</div>
        </div>
      `);
    }
    document.getElementById("season-wave").innerHTML = wave.join("");

    // 休假列表
    const vacList = document.getElementById("vacation-list");
    if (!state.vacations.length) {
      vacList.innerHTML = `<div style="font-size:13px;color:var(--ink-tertiary);padding:8px 0;">当前没有设定休假时段。出门旅行或出差前点「+ 新增休假时段」，即可生成对应的无痛替代方案。</div>`;
    } else {
      vacList.innerHTML = state.vacations
        .slice()
        .sort((a, b) => a.start.localeCompare(b.start))
        .map((v) => {
          const env = E.VACATION_ENVIRONMENTS[v.environment] || E.VACATION_ENVIRONMENTS.band;
          const intv = E.VACATION_INTENSITIES[v.intensity] || E.VACATION_INTENSITIES.medium;
          return `
            <div class="vac-row">
              <div>
                <div style="font-size:14px;font-weight:650;color:var(--sage-ink);" class="tabular">
                  ${v.start} 至 ${v.end} ${v.note ? `· ${escapeHtml(v.note)}` : ""}
                </div>
                <div style="font-size:12.5px;color:var(--sage-ink);opacity:0.85;margin-top:2px;">
                  ${env.label} · ${intv.label}（${intv.duration}）
                </div>
              </div>
              <button class="btn-mini" data-del-vac="${v.id}">移除</button>
            </div>
          `;
        })
        .join("");
      vacList.querySelectorAll("[data-del-vac]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.vacations = state.vacations.filter((v) => v.id !== btn.dataset.delVac);
          saveState();
          renderAll();
          showToast("已移除该休假计划");
        });
      });
    }

    // 停训规则卡片
    document.getElementById("gap-status-line").textContent = gap.lastDate
      ? `最近一次完成打卡是 ${gap.lastDate}，距今 ${gap.gapDays} 天（当前档位：${gap.rule.title}）。`
      : "你完成第一次打卡后，系统会自动追踪间隔天数并在超过 7 天时自动启动温和回归。";

    document.getElementById("gap-rules-grid").innerHTML = E.GAP_RULES.map(
      (r) => `
        <div class="gap-rule-card ${gap.lastDate && gap.rule.level === r.level ? "active-rule" : ""}">
          <div class="gap-rule-title">${escapeHtml(r.title)}</div>
          <div class="gap-rule-desc">${escapeHtml(r.summary)}</div>
        </div>
      `
    ).join("");

    renderMetricsChart();
  }

  function renderMetricsChart() {
    const wrap = document.getElementById("metrics-chart");
    const list = state.metrics || [];
    if (!list.length) {
      wrap.innerHTML = `<div style="font-size:12.5px;color:var(--ink-tertiary);padding:44px 0;text-align:center;">还没有围度记录</div>`;
      return;
    }
    const w = 540;
    const h = 116;
    const padX = 28;
    const padY = 18;
    const weights = list.map((x) => Number(x.weight));
    const waists = list.map((x) => Number(x.waist));
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const minWa = Math.min(...waists) - 1;
    const maxWa = Math.max(...waists) + 1;

    const xOf = (i) => (list.length === 1 ? w / 2 : padX + (i / (list.length - 1)) * (w - padX * 2));
    const yOf = (val, min, max) => padY + (1 - (val - min) / (max - min || 1)) * (h - padY * 2 - 14);

    const wPts = list.map((x, i) => `${xOf(i)},${yOf(Number(x.weight), minW, maxW)}`).join(" ");
    const waPts = list.map((x, i) => `${xOf(i)},${yOf(Number(x.waist), minWa, maxWa)}`).join(" ");

    const latest = list[list.length - 1];
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--ink-secondary);margin-bottom:4px;" class="tabular">
        <span>最新：体重 <strong style="color:var(--ink);">${latest.weight} kg</strong> · 腰围 <strong style="color:var(--accent-ink);">${latest.waist} cm</strong> · 精力 ${latest.energy}/10</span>
        <span>共 ${list.length} 条记录</span>
      </div>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:96px;display:block;">
        ${list.length > 1 ? `<polyline fill="none" stroke="#18181B" stroke-width="2" points="${wPts}"/>` : ""}
        ${list.length > 1 ? `<polyline fill="none" stroke="#D95D24" stroke-width="2" stroke-dasharray="4 3" points="${waPts}"/>` : ""}
        ${list
          .map(
            (x, i) => `
            <circle cx="${xOf(i)}" cy="${yOf(Number(x.weight), minW, maxW)}" r="3.5" fill="#18181B"/>
            <circle cx="${xOf(i)}" cy="${yOf(Number(x.waist), minWa, maxWa)}" r="3.5" fill="#D95D24"/>
            <text x="${xOf(i)}" y="${h - 2}" text-anchor="middle" font-size="10" fill="#8A8A93">${escapeHtml(x.date)}</text>
          `
          )
          .join("")}
      </svg>
    `;
  }

  // ===== 弹窗：动作动态示范 =====
  function openDemoModal(item) {
    const meta = A.getAnimation(item.anim);
    const links = A.getExternalVideoLinks(item.videoQuery || item.name);

    document.getElementById("demo-title").textContent = item.name;
    document.getElementById("demo-muscles").textContent = meta.muscles;
    document.getElementById("demo-svg-slot").innerHTML = meta.svg;
    document.getElementById("demo-breath").textContent = meta.breath;
    document.getElementById("demo-cue").textContent = item.cue || "";
    document.getElementById("demo-why").textContent = item.why || "";
    document.getElementById("demo-tempo").textContent = meta.tempo || "";
    document.getElementById("demo-link-xhs").href = links.xhs;
    document.getElementById("demo-link-bili").href = links.bili;

    const stage = document.getElementById("demo-stage");
    stage.classList.remove("slow", "paused");
    document.getElementById("btn-demo-slow").textContent = "慢放 0.5x";
    document.getElementById("btn-demo-pause").textContent = "暂停";

    openModal("modal-demo");
  }

  // ===== 弹窗：替换动作 =====
  function openSwapModal(dateStr, rawItem) {
    document.getElementById("swap-title").textContent = `替换：${rawItem.name}`;
    const opts = [
      {
        name: rawItem.name,
        anim: rawItem.anim,
        cue: rawItem.cue,
        isDefault: true
      },
      ...(rawItem.swaps || [])
    ];
    const currentSwapped = state.swapsByDate[dateStr] && state.swapsByDate[dateStr][rawItem.id];
    const activeName = currentSwapped ? currentSwapped.name : rawItem.name;

    const container = document.getElementById("swap-options");
    container.innerHTML = opts
      .map(
        (op, i) => `
          <button class="option-card ${op.name === activeName ? "selected" : ""}" data-pick-swap="${i}">
            <div class="option-card-title">${escapeHtml(op.name)}${op.isDefault ? "（推荐默认）" : ""}</div>
            <div class="option-card-desc">${escapeHtml(op.cue || "")}</div>
          </button>
        `
      )
      .join("");

    container.querySelectorAll("[data-pick-swap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = opts[Number(btn.dataset.pickSwap)];
        if (!state.swapsByDate[dateStr]) state.swapsByDate[dateStr] = {};
        if (picked.isDefault) {
          delete state.swapsByDate[dateStr][rawItem.id];
        } else {
          state.swapsByDate[dateStr][rawItem.id] = {
            name: picked.name,
            anim: picked.anim || rawItem.anim,
            cue: picked.cue || rawItem.cue
          };
        }
        saveState();
        closeModal("modal-swap");
        renderAll();
        showToast(`已切换为「${picked.name}」`);
      });
    });

    openModal("modal-swap");
  }

  // ===== 弹窗：休假模式 =====
  function openVacationModal() {
    document.getElementById("vac-start").value = ui.selectedDate;
    document.getElementById("vac-end").value = E.addDays(ui.selectedDate, 4);
    document.getElementById("vac-note").value = "";
    renderVacationOptionCards();
    openModal("modal-vacation");
  }

  function renderVacationOptionCards() {
    const envBox = document.getElementById("vac-env-options");
    envBox.innerHTML = Object.entries(E.VACATION_ENVIRONMENTS)
      .map(
        ([k, v]) => `
          <button type="button" class="option-card ${ui.vacDraftEnv === k ? "selected" : ""}" data-vac-env="${k}">
            <div class="option-card-title">${v.label}</div>
            <div class="option-card-desc">${v.desc}</div>
          </button>
        `
      )
      .join("");
    envBox.querySelectorAll("[data-vac-env]").forEach((b) => {
      b.addEventListener("click", () => {
        ui.vacDraftEnv = b.dataset.vacEnv;
        renderVacationOptionCards();
      });
    });

    const intBox = document.getElementById("vac-int-options");
    intBox.innerHTML = Object.entries(E.VACATION_INTENSITIES)
      .map(
        ([k, v]) => `
          <button type="button" class="option-card ${ui.vacDraftInt === k ? "selected" : ""}" data-vac-int="${k}">
            <div class="option-card-title">${v.label}（${v.duration}）</div>
            <div class="option-card-desc">${v.desc}</div>
          </button>
        `
      )
      .join("");
    intBox.querySelectorAll("[data-vac-int]").forEach((b) => {
      b.addEventListener("click", () => {
        ui.vacDraftInt = b.dataset.vacInt;
        renderVacationOptionCards();
      });
    });
  }

  // ===== 通用 Modal 与 Tab 切换 =====
  function openModal(id) {
    document.getElementById(id).classList.add("open");
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function switchTab(tab) {
    ui.activeTab = tab;
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `view-${tab}`);
    });
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    renderAll();
  }

  function renderAll() {
    renderTopMeta();
    if (ui.activeTab === "train") {
      renderWeekStrip();
      renderFocusDayCard();
      renderNutrition();
    } else if (ui.activeTab === "calendar") {
      renderCalendar();
    } else if (ui.activeTab === "longterm") {
      renderLongterm();
    }
  }

  // ===== 全局事件绑定 =====
  function bindEvents() {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // 周排班导航
    document.getElementById("week-prev").addEventListener("click", () => {
      ui.viewingWeekMon = E.addDays(ui.viewingWeekMon, -7);
      ui.selectedDate = ui.viewingWeekMon;
      renderAll();
    });
    document.getElementById("week-next").addEventListener("click", () => {
      ui.viewingWeekMon = E.addDays(ui.viewingWeekMon, 7);
      ui.selectedDate = ui.viewingWeekMon;
      renderAll();
    });
    document.getElementById("btn-jump-this-week").addEventListener("click", () => {
      ui.viewingWeekMon = E.getMondayOf(todayStr);
      ui.selectedDate = todayStr;
      renderAll();
    });
    document.getElementById("btn-jump-next-week").addEventListener("click", () => {
      ui.viewingWeekMon = E.addDays(E.getMondayOf(todayStr), 7);
      ui.selectedDate = ui.viewingWeekMon;
      ui.editingSchedule = true;
      renderAll();
      showToast("已切到下周：点选你想练的日子，系统会自动排好课");
    });
    document.getElementById("btn-toggle-edit-schedule").addEventListener("click", () => {
      ui.editingSchedule = !ui.editingSchedule;
      renderWeekStrip();
    });
    document.getElementById("btn-done-edit-schedule").addEventListener("click", () => {
      ui.editingSchedule = false;
      renderAll();
    });

    // 营养区折叠 & 蛋白增减
    document.getElementById("nutrition-toggle").addEventListener("click", () => {
      ui.nutritionOpen = !ui.nutritionOpen;
      renderNutrition();
    });
    document.querySelectorAll("[data-add-protein]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = Number(btn.dataset.addProtein);
        const d = ui.selectedDate;
        if (!state.nutritionByDate[d]) state.nutritionByDate[d] = { protein: 0, checks: {} };
        state.nutritionByDate[d].protein = Math.max(0, (state.nutritionByDate[d].protein || 0) + delta);
        saveState();
        renderNutrition();
      });
    });
    document.getElementById("btn-reset-protein").addEventListener("click", () => {
      const d = ui.selectedDate;
      if (!state.nutritionByDate[d]) state.nutritionByDate[d] = { protein: 0, checks: {} };
      state.nutritionByDate[d].protein = 0;
      saveState();
      renderNutrition();
    });

    // 日历翻月
    document.getElementById("cal-prev").addEventListener("click", () => {
      ui.calMonth -= 1;
      if (ui.calMonth < 0) {
        ui.calMonth = 11;
        ui.calYear -= 1;
      }
      renderCalendar();
    });
    document.getElementById("cal-next").addEventListener("click", () => {
      ui.calMonth += 1;
      if (ui.calMonth > 11) {
        ui.calMonth = 0;
        ui.calYear += 1;
      }
      renderCalendar();
    });
    document.getElementById("cal-today").addEventListener("click", () => {
      ui.calYear = Number(todayStr.slice(0, 4));
      ui.calMonth = Number(todayStr.slice(5, 7)) - 1;
      ui.calSelectedDate = todayStr;
      renderCalendar();
    });

    // 演示动画慢放/暂停
    document.getElementById("btn-demo-slow").addEventListener("click", (e) => {
      const st = document.getElementById("demo-stage");
      const on = st.classList.toggle("slow");
      e.target.textContent = on ? "正常速度" : "慢放 0.5x";
    });
    document.getElementById("btn-demo-pause").addEventListener("click", (e) => {
      const st = document.getElementById("demo-stage");
      const on = st.classList.toggle("paused");
      e.target.textContent = on ? "继续播放" : "暂停";
    });

    // 休假弹窗
    document.getElementById("btn-vacation-open").addEventListener("click", openVacationModal);
    document.getElementById("btn-vacation-open-2").addEventListener("click", openVacationModal);
    document.getElementById("btn-save-vacation").addEventListener("click", () => {
      const start = document.getElementById("vac-start").value;
      const end = document.getElementById("vac-end").value;
      const note = document.getElementById("vac-note").value.trim();
      if (!start || !end || end < start) {
        showToast("请选择正确的休假起止日期");
        return;
      }
      state.vacations.push({
        id: "vac_" + Date.now(),
        start,
        end,
        environment: ui.vacDraftEnv,
        intensity: ui.vacDraftInt,
        note
      });
      saveState();
      closeModal("modal-vacation");
      ui.selectedDate = start;
      ui.viewingWeekMon = E.getMondayOf(start);
      renderAll();
      showToast("休假替代计划已生效");
    });

    // 体征表单
    document.getElementById("metrics-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const weight = parseFloat(document.getElementById("m-weight").value);
      const waist = parseFloat(document.getElementById("m-waist").value);
      const energy = parseInt(document.getElementById("m-energy").value, 10);
      if (isNaN(weight) || isNaN(waist) || isNaN(energy)) return;
      const d = new Date();
      const label = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      state.metrics.push({ date: label, weight, waist, energy });
      saveState();
      e.target.reset();
      renderMetricsChart();
      showToast("已记录今日体征");
    });

    // 工具与设置弹窗
    document.getElementById("btn-tools-open").addEventListener("click", () => {
      document.getElementById("setting-start-date").value = state.startDate || "2026-12-14";
      updatePwaStatusUI();
      updateGithubSyncUI();
      openModal("modal-tools");
    });
    const dismissPwaBtn = document.getElementById("btn-dismiss-pwa");
    if (dismissPwaBtn) {
      dismissPwaBtn.addEventListener("click", () => {
        const b = document.getElementById("pwa-install-banner");
        if (b) b.style.display = "none";
        try {
          localStorage.setItem(PWA_BANNER_DISMISSED_KEY, "1");
        } catch {}
      });
    }
    const syncNowBtn = document.getElementById("btn-sync-now");
    if (syncNowBtn) {
      syncNowBtn.addEventListener("click", async () => {
        if (hasGithubSync()) {
          const ok = await githubSync(true);
          showToast(ok ? "已和另一台设备对齐" : "同步没成功，数据先存在这台设备");
          return;
        }
        const ok = await initCloudSync(false);
        showToast(ok ? "已与电脑端同步最新记录" : "当前未连上家里电脑，数据已安全存在手机本地");
      });
    }
    const ghSaveBtn = document.getElementById("btn-gh-sync-save");
    if (ghSaveBtn) {
      ghSaveBtn.addEventListener("click", async () => {
        const input = document.getElementById("gh-sync-token");
        const token = ((input && input.value) || "").trim();
        if (!token) {
          showToast("先把令牌粘进来");
          return;
        }
        try {
          localStorage.setItem(GH_CFG_KEY, JSON.stringify({ ...GH_DEFAULTS, token }));
        } catch {}
        if (input) input.value = "";
        updateGithubSyncUI();
        const ok = await githubSync(true);
        showToast(ok ? "连上了，两台设备开始同步" : "令牌可能不对，检查一下再试");
      });
    }
    const ghDiscBtn = document.getElementById("btn-gh-sync-disconnect");
    if (ghDiscBtn) {
      ghDiscBtn.addEventListener("click", () => {
        try {
          localStorage.removeItem(GH_CFG_KEY);
        } catch {}
        updateGithubSyncUI();
        showToast("已断开，数据仍存在本机");
      });
    }
    document.getElementById("btn-save-start-date").addEventListener("click", () => {
      const val = document.getElementById("setting-start-date").value;
      if (val) {
        state.startDate = val;
        saveState();
        renderAll();
        showToast("已更新长期周期起始日");
      }
    });
    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fitness-backup-${todayStr}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("备份文件已下载");
    });
    document.getElementById("input-import-json").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = normalizeState(JSON.parse(reader.result));
          saveState();
          renderAll();
          closeModal("modal-tools");
          showToast("数据导入成功");
        } catch {
          showToast("备份文件格式不正确");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    // 关闭弹窗
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.remove("open");
      });
    });

    // 组间倒计时控制
    document.getElementById("btn-timer-plus").addEventListener("click", () => {
      if (restTimerEndMs > Date.now()) {
        restTimerEndMs += 30000;
        updateRestTimerView();
      }
    });
    document.getElementById("btn-timer-stop").addEventListener("click", stopRestTimer);
  }

  bindEvents();
  renderAll();
  initPwaSupport();
  initCloudSync(false);
  window.addEventListener("online", () => {
    if (hasGithubSync()) githubSync(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && hasGithubSync()) githubSync(false);
  });

  // 调试入口（不影响正常使用）
  window.FitnessSync = { flattenLeaves, mergeStates, githubSync, ghCfg, hasGithubSync };
})();
