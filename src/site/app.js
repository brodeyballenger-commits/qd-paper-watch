/* QD Paper Watch: 量子点发光器件已见刊文献工作台前端脚本
   零外部依赖，兼容 GitHub Pages 与 standalone.html 单文件离线版。
   保留既有 localStorage 键：qd_watch_theme / qd_watch_starred / qd_watch_read / qd_watch_notes */

(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'qd_watch_theme',
    starred: 'qd_watch_starred',
    read: 'qd_watch_read',
    notes: 'qd_watch_notes',
    overviewCollapsed: 'qd_watch_overview_collapsed',
  };

  const PAGE_SIZE = 30;

  const DEFAULT_DIRECTIONS = [
    { id: 'qled', label: '量子点发光二极管' },
    { id: 'display', label: '显示与发光' },
    { id: 'detection', label: '光电探测与光伏' },
    { id: 'quantuminfo', label: '量子信息器件' },
    { id: 'materials', label: '材料与合成' },
  ];

  const TOPIC_FILTERS = [
    { id: 'all', label: '全部工艺', rx: null },
    { id: 'tandem', label: 'Tandem 串联', rx: /\btandem\b|串联|连接层|interconnecting\s+layer|\bicl\b/i },
    { id: 'htl', label: '空穴层 HTL', rx: /\bhtl\b|\bhil\b|hole\s+transport|hole\s+injection|\btfb\b|\bpvk\b|poly-tpd|空穴传输|空穴注入/i },
    { id: 'etl', label: '电子层 ZnMgO/ETL', rx: /\betl\b|electron\s+transport|znmgo|\bzno\b|电子传输|氧化锌/i },
    { id: 'stability', label: '寿命与稳定性', rx: /\bt95\b|\bt50\b|lifetime|operational\s+stability|degradation|shelf\s+life|稳定性|工作寿命|退化/i },
    { id: 'perovskite', label: '钙钛矿 PeQLED', rx: /perovskite|peqled|pqd|cspb|fapb|钙钛矿/i },
    { id: 'blue', label: '蓝光器件', rx: /\bblue\b|deep-blue|sky-blue|znse|蓝光|深蓝/i },
    { id: 'rg', label: '红/绿光器件', rx: /\b(pure-?red|red|green)\b.*(led|qled|quantum|emiss)|红光|绿光|纯红/i },
    { id: 'cd_free', label: '无镉 InP/ZnSe', rx: /cadmium-?free|cd-?free|\binp\b|znsete|znse\/zns|无镉|磷化铟/i },
  ];

  const NOTE_TEMPLATES = [
    { label: '器件结构', text: '【器件结构】ITO / HIL / HTL / QD-EML / ETL / 阴极：\n' },
    { label: '关键指标', text: '【性能指标】EQE max = % | L_max = cd/m² | V_on = V | T95@1000nit = h\n' },
    { label: '界面/配体策略', text: '【界面/配体】核心改性策略与能级对齐效果：\n' },
    { label: '实验启发', text: '【可借鉴点】与我们当前课题的结合点：\n' },
  ];

  const ICONS = {
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    dot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/></svg>',
    fileText: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  };

  // ==================== 状态容器 ====================
  const state = {
    papers: [],
    meta: null,
    directions: DEFAULT_DIRECTIONS,
    directionMap: new Map(DEFAULT_DIRECTIONS.map((d) => [d.id, d.label])),

    view: 'all', // all | starred | unread | read | noted
    direction: 'all', // all | qled | display | detection | quantuminfo | materials
    topic: 'all',
    search: '',
    sort: 'date-desc',
    tier1Only: false,
    highIfOnly: false,
    highNoveltyOnly: false,
    oaOnly: false,

    visibleLimit: PAGE_SIZE,
    overviewCollapsed: false,
    openNotes: new Set(),
    openAbstracts: new Set(),

    starred: new Set(),
    read: new Set(),
    notes: {},
    filteredCache: [],
  };

  // ==================== 工具函数 ====================
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function decodeVenue(raw) {
    if (!raw) return '';
    let s = String(raw)
      .replace(/&amp;/gi, '&')
      .replace(/&#38;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/\s+/g, ' ')
      .trim();
    if (/^physical\s+review\.\s*b\.?(?:\/physical\s+review\.\s*b\.?)?$/i.test(s)) {
      return 'Physical Review B';
    }
    return s.replace(/\.+$/, '').trim();
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : null;
  }

  function todayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function parseDateMs(str) {
    if (!str) return 0;
    const t = Date.parse(str);
    return Number.isFinite(t) ? t : 0;
  }

  function formatShortDate(iso) {
    if (!iso) return '—';
    return String(iso).slice(0, 10);
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function showToast(message, isWarn) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast' + (isWarn ? ' warn' : '');
    el.textContent = message;
    container.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(okMsg || '已复制到剪贴板');
    } catch (_) {
      showToast('复制失败，请手动选中复制', true);
    }
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ==================== 数据归一化（前端兜底仅留正式见刊） ====================
  function isStrictlyPublished(raw) {
    if (!raw || typeof raw !== 'object') return false;
    if (raw.published === false || raw.is_preprint === true) return false;
    if (raw.source_type && raw.source_type !== 'journal') return false;
    const venue = decodeVenue(raw.venue || raw.journal || '');
    if (!venue) return false;
    return true;
  }

  function normalizePaper(raw, index, today) {
    const id = String(raw.id || raw.doi || `paper-${index}`);
    const doi = raw.doi ? String(raw.doi).replace(/^https?:\/\/doi\.org\//i, '').trim() : '';
    const doiUrl = safeUrl(raw.doi_url) || safeUrl(raw.url) || (doi ? `https://doi.org/${doi}` : null);
    const pdfUrl = safeUrl(raw.pdf_url);
    const venue = decodeVenue(raw.venue || raw.journal || '');

    const rawPubDate = formatShortDate(raw.pub_date || raw.date || '');
    const firstSeenDay = formatShortDate(raw.first_seen || '');
    let sortDate = formatShortDate(raw.sort_date || rawPubDate);
    let dateSuspect = Boolean(raw.date_suspect);

    if (sortDate && sortDate !== '—' && sortDate > today) {
      dateSuspect = true;
      sortDate = firstSeenDay && firstSeenDay !== '—' ? firstSeenDay : today;
    }
    if (!sortDate || sortDate === '—') {
      sortDate = rawPubDate !== '—' ? rawPubDate : (firstSeenDay !== '—' ? firstSeenDay : '1970-01-01');
    }
    if (rawPubDate && rawPubDate !== '—' && rawPubDate > today) {
      dateSuspect = true;
    }

    const authors = Array.isArray(raw.authors)
      ? raw.authors.map((a) => (typeof a === 'string' ? a.trim() : (a && a.name ? String(a.name).trim() : ''))).filter(Boolean)
      : (typeof raw.authors === 'string' ? raw.authors.split(/,\s*/).filter(Boolean) : []);

    const directions = Array.isArray(raw.directions) ? raw.directions.filter(Boolean) : [];
    const keywordsZh = Array.isArray(raw.keywords_zh) ? raw.keywords_zh.filter(Boolean) : [];
    const journalIf = typeof raw.journal_if === 'number' && Number.isFinite(raw.journal_if) ? raw.journal_if : null;
    const journalTier = typeof raw.journal_tier === 'number' && Number.isFinite(raw.journal_tier) ? raw.journal_tier : null;
    const noveltyScore = typeof raw.novelty_score === 'number' && Number.isFinite(raw.novelty_score) ? raw.novelty_score : null;
    const citedBy = typeof raw.cited_by_count === 'number' ? raw.cited_by_count : (typeof raw.citations === 'number' ? raw.citations : 0);
    const oaStatus = raw.oa_status || null;
    const isOa = Boolean(pdfUrl) || (Boolean(oaStatus) && oaStatus !== 'closed');

    const title = String(raw.title || 'Untitled').trim();
    const titleZh = raw.title_zh ? String(raw.title_zh).trim() : '';
    const innovationZh = raw.innovation_zh ? String(raw.innovation_zh).trim() : '';
    const methodZh = raw.method_zh ? String(raw.method_zh).trim() : '';
    const abstract = raw.abstract ? String(raw.abstract).trim() : '';

    const searchText = [
      title,
      titleZh,
      innovationZh,
      methodZh,
      keywordsZh.join(' '),
      abstract,
      authors.join(' '),
      venue,
      doi,
    ].join('\n').toLowerCase();

    const topicBlob = `${title}\n${titleZh}\n${innovationZh}\n${methodZh}\n${keywordsZh.join(' ')}\n${abstract}`;
    const topics = new Set();
    for (const tf of TOPIC_FILTERS) {
      if (tf.rx && tf.rx.test(topicBlob)) topics.add(tf.id);
    }

    return {
      id,
      doi,
      doiUrl,
      pdfUrl,
      title,
      titleZh,
      authors,
      venue,
      pubDate: rawPubDate !== '—' ? rawPubDate : sortDate,
      sortDate,
      sortMs: parseDateMs(sortDate),
      dateSuspect,
      citedBy,
      oaStatus,
      isOa,
      directions,
      isQled: directions.includes('qled'),
      journalIf,
      journalTier,
      noveltyScore,
      noveltyReason: raw.novelty_reason ? String(raw.novelty_reason).trim() : '',
      innovationZh,
      methodZh,
      keywordsZh,
      abstract,
      sources: Array.isArray(raw.sources) ? raw.sources : [],
      publishedSource: raw.published_source || null,
      searchText,
      topics,
    };
  }

  function ingestData(rawPapers, rawMeta) {
    const today = todayIso();
    const allowPreprints = Boolean(rawMeta && rawMeta.include_preprints === true);
    const list = Array.isArray(rawPapers) ? rawPapers : [];
    const filtered = allowPreprints ? list : list.filter(isStrictlyPublished);

    state.papers = filtered.map((p, idx) => normalizePaper(p, idx, today));
    state.papers.sort((a, b) => b.sortDate.localeCompare(a.sortDate));

    state.meta = rawMeta || {
      generated_at: new Date().toISOString(),
      count: state.papers.length,
      published_count: state.papers.length,
      preprint_count: 0,
    };

    if (state.meta.directions && Array.isArray(state.meta.directions) && state.meta.directions.length) {
      state.directions = state.meta.directions;
    } else {
      state.directions = DEFAULT_DIRECTIONS;
    }
    state.directionMap = new Map(state.directions.map((d) => [d.id, d.label]));
    state.visibleLimit = PAGE_SIZE;

    renderAll();
  }

  // ==================== 主题切换 ====================
  function isDarkTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function updateThemeButtons() {
    const dark = isDarkTheme();
    const icon = dark ? ICONS.sun : ICONS.moon;
    const label = dark ? '切换浅色模式' : '切换深色模式';
    const sideInner = document.getElementById('theme-toggle-inner');
    if (sideInner) {
      sideInner.innerHTML = `${icon}<span class="nav-item-label">${label}</span>`;
    }
    const mobBtn = document.getElementById('mobile-theme-btn');
    if (mobBtn) {
      mobBtn.innerHTML = icon;
      mobBtn.setAttribute('aria-label', label);
    }
  }

  function toggleTheme() {
    const nextDark = !isDarkTheme();
    if (nextDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
      try { localStorage.setItem(STORAGE_KEYS.theme, 'dark'); } catch (_) {}
    } else {
      document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem(STORAGE_KEYS.theme, 'light'); } catch (_) {}
    }
    updateThemeButtons();
  }

  // ==================== 核心筛选逻辑 ====================
  function matchesBaseFilters(p, ignore) {
    if (!ignore.view) {
      if (state.view === 'starred' && !state.starred.has(p.id)) return false;
      if (state.view === 'unread' && state.read.has(p.id)) return false;
      if (state.view === 'read' && !state.read.has(p.id)) return false;
      if (state.view === 'noted' && !(state.notes[p.id] && state.notes[p.id].trim())) return false;
    }

    if (!ignore.direction && state.direction !== 'all') {
      if (!p.directions.includes(state.direction)) return false;
    }

    if (!ignore.quality) {
      if (state.tier1Only && p.journalTier !== 1) return false;
      if (state.highIfOnly && !(p.journalIf !== null && p.journalIf >= 10)) return false;
      if (state.highNoveltyOnly && !(p.noveltyScore !== null && p.noveltyScore >= 4)) return false;
      if (state.oaOnly && !p.isOa) return false;
    }

    if (!ignore.topic && state.topic !== 'all') {
      if (!p.topics.has(state.topic)) return false;
    }

    if (!ignore.search && state.search.trim()) {
      const tokens = state.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const noteText = (state.notes[p.id] || '').toLowerCase();
      for (const tk of tokens) {
        if (!p.searchText.includes(tk) && !noteText.includes(tk)) return false;
      }
    }

    return true;
  }

  function computeFilteredPapers() {
    const out = state.papers.filter((p) => matchesBaseFilters(p, {}));
    const sortMode = state.sort;
    out.sort((a, b) => {
      if (sortMode === 'if-desc') {
        const diff = (b.journalIf ?? -1) - (a.journalIf ?? -1);
        if (diff !== 0) return diff;
        return b.sortDate.localeCompare(a.sortDate);
      }
      if (sortMode === 'novelty-desc') {
        const diff = (b.noveltyScore ?? -1) - (a.noveltyScore ?? -1);
        if (diff !== 0) return diff;
        const ifDiff = (b.journalIf ?? -1) - (a.journalIf ?? -1);
        if (ifDiff !== 0) return ifDiff;
        return b.sortDate.localeCompare(a.sortDate);
      }
      if (sortMode === 'cite-desc') {
        const diff = b.citedBy - a.citedBy;
        if (diff !== 0) return diff;
        return b.sortDate.localeCompare(a.sortDate);
      }
      if (sortMode === 'date-asc') {
        return a.sortDate.localeCompare(b.sortDate);
      }
      return b.sortDate.localeCompare(a.sortDate);
    });
    state.filteredCache = out;
    return out;
  }

  // ==================== 本期必读计算 ====================
  function getReferenceMs() {
    const metaMs = state.meta && state.meta.generated_at ? Date.parse(state.meta.generated_at) : 0;
    const latestPaperMs = state.papers.length ? state.papers[0].sortMs : 0;
    return Math.max(metaMs || 0, latestPaperMs || 0) || Date.now();
  }

  function selectMustRead() {
    const cfg = (state.meta && state.meta.must_read) || {
      windowDays: 90,
      topMinIf: 20,
      fallbackMinIf: 15,
      fallbackMinNovelty: 4,
      limit: 6,
    };
    const refMs = getReferenceMs();
    const cutoffMs = refMs - cfg.windowDays * 86400000;

    const recent = state.papers.filter((p) => p.sortMs >= cutoffMs);
    const tierTop = recent.filter((p) => p.journalIf !== null && p.journalIf >= cfg.topMinIf);
    const tierFallback = recent.filter(
      (p) => p.journalIf !== null && p.journalIf >= cfg.fallbackMinIf && p.journalIf < cfg.topMinIf && (p.noveltyScore ?? 0) >= cfg.fallbackMinNovelty
    );

    const byRank = (a, b) => {
      if (a.isQled !== b.isQled) return a.isQled ? -1 : 1;
      const ifDiff = (b.journalIf ?? 0) - (a.journalIf ?? 0);
      if (ifDiff !== 0) return ifDiff;
      return b.sortDate.localeCompare(a.sortDate);
    };

    const combined = [...tierTop.sort(byRank), ...tierFallback.sort(byRank)];
    return { items: combined.slice(0, cfg.limit || 6), cfg };
  }

  // ==================== 渲染：侧边栏 ====================
  function renderSidebar() {
    const total = state.papers.length;
    const starredCount = state.papers.filter((p) => state.starred.has(p.id)).length;
    const readCount = state.papers.filter((p) => state.read.has(p.id)).length;
    const unreadCount = total - readCount;
    const notedCount = state.papers.filter((p) => state.notes[p.id] && state.notes[p.id].trim()).length;

    const views = [
      { id: 'all', label: '全部已见刊', icon: ICONS.layers, count: total },
      { id: 'starred', label: '收藏待读', icon: ICONS.star, count: starredCount },
      { id: 'unread', label: '未读队列', icon: ICONS.inbox, count: unreadCount },
      { id: 'read', label: '已读归档', icon: ICONS.checkCircle, count: readCount },
      { id: 'noted', label: '含个人笔记', icon: ICONS.note, count: notedCount },
    ];

    const viewEl = document.getElementById('view-nav-list');
    if (viewEl) {
      viewEl.innerHTML = views.map((v) => `
        <button type="button" class="nav-item" data-view="${v.id}" aria-pressed="${state.view === v.id}">
          <span class="nav-item-main">${v.icon}<span class="nav-item-label">${escapeHtml(v.label)}</span></span>
          <span class="nav-count num">${v.count}</span>
        </button>
      `).join('');
    }

    const dirEl = document.getElementById('direction-nav-list');
    if (dirEl) {
      const dirCounts = new Map();
      for (const p of state.papers) {
        for (const d of p.directions) {
          dirCounts.set(d, (dirCounts.get(d) || 0) + 1);
        }
      }
      const dirItems = [
        { id: 'all', label: '全部研究方向', count: total },
        ...state.directions.map((d) => ({ id: d.id, label: d.label, count: dirCounts.get(d.id) || 0 })),
      ];
      dirEl.innerHTML = dirItems.map((d) => `
        <button type="button" class="nav-item" data-direction="${escapeHtml(d.id)}" aria-pressed="${state.direction === d.id}">
          <span class="nav-item-main">${ICONS.dot}<span class="nav-item-label">${escapeHtml(d.label)}</span></span>
          <span class="nav-count num">${d.count}</span>
        </button>
      `).join('');
    }

    // 质量门槛计数（基于当前视图和方向）
    const scope = state.papers.filter((p) => matchesBaseFilters(p, { quality: true, topic: true, search: true }));
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setText('count-tier1-filter', scope.filter((p) => p.journalTier === 1).length);
    setText('count-high-if', scope.filter((p) => p.journalIf !== null && p.journalIf >= 10).length);
    setText('count-high-novelty', scope.filter((p) => p.noveltyScore !== null && p.noveltyScore >= 4).length);
    setText('count-oa', scope.filter((p) => p.isOa).length);

    const setChecked = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
    setChecked('filter-tier1', state.tier1Only);
    setChecked('filter-high-if', state.highIfOnly);
    setChecked('filter-high-novelty', state.highNoveltyOnly);
    setChecked('filter-oa', state.oaOnly);
  }

  // ==================== 渲染：顶部摘要与 KPI 条 ====================
  function renderHeaderAndKpi() {
    const total = state.papers.length;
    const qledCount = state.papers.filter((p) => p.isQled).length;
    const tier1Count = state.papers.filter((p) => p.journalTier === 1).length;
    const readCount = state.papers.filter((p) => state.read.has(p.id)).length;
    const readPct = total ? Math.round((readCount / total) * 100) : 0;
    const qledShare = total ? Math.round((qledCount / total) * 100) : 0;
    const tier1Share = total ? Math.round((tier1Count / total) * 100) : 0;
    const { items: mustReads } = selectMustRead();

    const findingEl = document.getElementById('page-finding');
    if (findingEl) {
      if (total === 0) {
        findingEl.textContent = '当前文献库为空，请检查 data/papers.json 或点击左下角导入本地数据。';
      } else {
        findingEl.innerHTML = `当前已核验收录 <strong>${total}</strong> 篇正式发表期刊论文（预印本 0 篇），其中 QLED 发光二极管 <strong>${qledCount}</strong> 篇、中科院一区 <strong>${tier1Count}</strong> 篇；近 90 天精选本期必读 <strong>${mustReads.length}</strong> 篇。`;
      }
    }

    const stampEl = document.getElementById('freshness-stamp');
    if (stampEl && state.meta && state.meta.generated_at) {
      stampEl.textContent = `更新于 ${formatDateTime(state.meta.generated_at)}`;
    }

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val); };
    setText('kpi-total', total);
    setText('kpi-preprint-note', '0 预印本');
    setText('kpi-qled', qledCount);
    setText('kpi-qled-share', `占 ${qledShare}%`);
    setText('kpi-tier1', tier1Count);
    setText('kpi-tier1-share', `占 ${tier1Share}%`);
    setText('kpi-read', readCount);
    setText('kpi-read-total', `/ ${total} 已读`);
    setText('kpi-read-pct', `${readPct}%`);

    const bar = document.getElementById('kpi-progress-bar');
    if (bar) bar.style.width = `${readPct}%`;
  }

  // ==================== 渲染：本期必读 + 12周发表节奏 SVG + Top 5 期刊 ====================
  function renderOverview() {
    const section = document.getElementById('overview-section');
    const toggleBtn = document.getElementById('toggle-overview-btn');
    if (section) section.classList.toggle('hidden', state.overviewCollapsed);
    if (toggleBtn) {
      toggleBtn.textContent = state.overviewCollapsed ? '展开概览' : '收起概览';
      toggleBtn.setAttribute('aria-expanded', String(!state.overviewCollapsed));
    }
    if (state.overviewCollapsed) return;

    // 1. 本期必读
    const { items, cfg } = selectMustRead();
    const ruleEl = document.getElementById('must-read-rule');
    if (ruleEl) {
      ruleEl.textContent = `近 ${cfg.windowDays} 天 · IF ≥ ${cfg.topMinIf}（或 IF ≥ ${cfg.fallbackMinIf} 且高创新）· 优先 QLED`;
    }
    const listEl = document.getElementById('must-read-list');
    if (listEl) {
      if (!items.length) {
        listEl.innerHTML = '<li class="panel-meta" style="padding:12px 0">近 90 天暂无满足顶刊门槛的新论文。</li>';
      } else {
        listEl.innerHTML = items.map((p, i) => {
          const displayTitle = p.titleZh || p.title;
          const isPlaceholderSummary = !p.innovationZh || /数据库未收录摘要/.test(p.innovationZh);
          const summary = isPlaceholderSummary ? p.title : p.innovationZh;
          const link = p.doiUrl || '#';
          const tierStr = p.journalTier ? `中科院${['', '一', '二', '三', '四'][p.journalTier] || p.journalTier}区` : '';
          return `
            <li class="must-read-item">
              <span class="mr-rank num">${i + 1}</span>
              <div class="mr-body">
                <a class="mr-title line-clamp-1" href="${escapeHtml(link)}" target="_blank" rel="noopener" title="${escapeHtml(displayTitle)}">${escapeHtml(displayTitle)}</a>
                <p class="mr-why line-clamp-2">${escapeHtml(summary)}</p>
              </div>
              <div class="mr-metric">
                <div class="mr-if num"><span class="mr-if-label">IF</span>${p.journalIf !== null ? p.journalIf.toFixed(1) : '—'}</div>
                <div class="mr-journal" title="${escapeHtml(p.venue)}">${escapeHtml(p.venue)}</div>
                <div class="mr-cap num">${escapeHtml(tierStr)}${tierStr ? ' · ' : ''}${escapeHtml(p.sortDate.slice(5))}</div>
              </div>
            </li>
          `;
        }).join('');
      }
    }

    // 2. 近 12 周发表节奏柱状图（原生 SVG）
    renderCadenceChart();

    // 3. Top 5 高频收录期刊
    renderTopJournals();
  }

  function renderCadenceChart() {
    const container = document.getElementById('cadence-chart');
    if (!container) return;

    const weeks = 12;
    const refMs = getReferenceMs();
    const dayMs = 86400000;
    const weekMs = 7 * dayMs;
    const buckets = Array.from({ length: weeks }, (_, idx) => {
      const endMs = refMs - (weeks - 1 - idx) * weekMs;
      const startMs = endMs - weekMs;
      const d = new Date(endMs);
      const label = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
      return { startMs, endMs, label, qled: 0, other: 0 };
    });

    for (const p of state.papers) {
      if (!p.sortMs) continue;
      for (const b of buckets) {
        if (p.sortMs > b.startMs && p.sortMs <= b.endMs) {
          if (p.isQled) b.qled += 1;
          else b.other += 1;
          break;
        }
      }
    }

    const maxVal = Math.max(4, ...buckets.map((b) => b.qled + b.other));
    const yTop = Math.ceil(maxVal / 5) * 5;
    const W = 320;
    const H = 130;
    const padL = 26;
    const padR = 6;
    const padT = 10;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const step = plotW / weeks;
    const barW = Math.max(10, Math.floor(step * 0.58));

    const yTicks = [0, Math.round(yTop / 2), yTop];
    const gridLines = yTicks.map((val) => {
      const y = padT + plotH - (val / yTop) * plotH;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--chart-grid)" stroke-width="1"/>
        <text x="${padL - 5}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--faint)" font-size="11" font-family="var(--font)">${val}</text>
      `;
    }).join('');

    const bars = buckets.map((b, i) => {
      const total = b.qled + b.other;
      const cx = padL + i * step + (step - barW) / 2;
      const otherH = (b.other / yTop) * plotH;
      const qledH = (b.qled / yTop) * plotH;
      const totalH = otherH + qledH;
      const yQled = padT + plotH - qledH;
      const yOther = padT + plotH - totalH;
      const tip = `截至 ${b.label}（7天）：共 ${total} 篇（QLED ${b.qled} 篇，其他 QD ${b.other} 篇）`;
      const showTick = i === 0 || i === 5 || i === weeks - 1;
      return `
        <g>
          <title>${escapeHtml(tip)}</title>
          ${b.other > 0 ? `<rect x="${cx.toFixed(1)}" y="${yOther.toFixed(1)}" width="${barW}" height="${Math.max(1, otherH).toFixed(1)}" rx="1.5" fill="var(--chart-muted)"/>` : ''}
          ${b.qled > 0 ? `<rect x="${cx.toFixed(1)}" y="${yQled.toFixed(1)}" width="${barW}" height="${Math.max(1, qledH).toFixed(1)}" rx="1.5" fill="var(--chart-main)"/>` : ''}
          ${showTick ? `<text x="${(cx + barW / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle" fill="var(--faint)" font-size="11" font-family="var(--font)">${b.label}</text>` : ''}
        </g>
      `;
    }).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="130" preserveAspectRatio="xMidYMid meet">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderTopJournals() {
    const container = document.getElementById('top-journals-list');
    if (!container) return;

    const counts = new Map();
    for (const p of state.papers) {
      if (!p.venue) continue;
      counts.set(p.venue, (counts.get(p.venue) || 0) + 1);
    }
    const top5 = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5);

    if (!top5.length) {
      container.innerHTML = '<div class="panel-meta">暂无期刊统计</div>';
      return;
    }

    const maxC = top5[0][1] || 1;
    container.innerHTML = top5.map(([venue, count]) => {
      const pct = Math.max(8, Math.round((count / maxC) * 100));
      return `
        <button type="button" class="venue-bar-row" data-venue-filter="${escapeHtml(venue)}" title="筛选期刊：${escapeHtml(venue)}">
          <div style="min-width:0">
            <div class="venue-bar-name">${escapeHtml(venue)}</div>
            <div class="venue-bar-track"><div class="venue-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <span class="venue-bar-count num">${count}</span>
        </button>
      `;
    }).join('');
  }

  // ==================== 渲染：工艺标签条 ====================
  function renderTopicRow() {
    const row = document.getElementById('topic-row');
    if (!row) return;
    const baseScope = state.papers.filter((p) => matchesBaseFilters(p, { topic: true }));
    row.innerHTML = TOPIC_FILTERS.map((tf) => {
      const count = tf.id === 'all' ? baseScope.length : baseScope.filter((p) => p.topics.has(tf.id)).length;
      return `
        <button type="button" class="topic-chip" data-topic="${tf.id}" aria-pressed="${state.topic === tf.id}">
          <span>${escapeHtml(tf.label)}</span>
          <span class="topic-chip-count num">${count}</span>
        </button>
      `;
    }).join('');
  }

  // ==================== 渲染：状态条与已激活筛选条件 ====================
  function renderStatusBar(filtered) {
    const summaryEl = document.getElementById('list-summary');
    const activeEl = document.getElementById('active-filters');
    const showing = Math.min(filtered.length, state.visibleLimit);

    if (summaryEl) {
      summaryEl.textContent = filtered.length === state.papers.length
        ? `共 ${filtered.length} 篇已正式见刊论文（当前显示前 ${showing} 篇）`
        : `筛选命中 ${filtered.length} / ${state.papers.length} 篇（显示前 ${showing} 篇）`;
    }

    if (!activeEl) return;
    const chips = [];
    if (state.view !== 'all') {
      const map = { starred: '收藏待读', unread: '未读队列', read: '已读归档', noted: '含个人笔记' };
      chips.push(`视图：${map[state.view] || state.view}`);
    }
    if (state.direction !== 'all') {
      chips.push(`方向：${state.directionMap.get(state.direction) || state.direction}`);
    }
    if (state.topic !== 'all') {
      const tf = TOPIC_FILTERS.find((t) => t.id === state.topic);
      chips.push(`工艺：${tf ? tf.label : state.topic}`);
    }
    if (state.tier1Only) chips.push('中科院一区');
    if (state.highIfOnly) chips.push('IF ≥ 10');
    if (state.highNoveltyOnly) chips.push('高创新 4–5 分');
    if (state.oaOnly) chips.push('Open Access');
    if (state.search.trim()) chips.push(`检索：“${state.search.trim()}”`);

    if (!chips.length) {
      activeEl.innerHTML = '';
      return;
    }
    activeEl.innerHTML = chips.map((c) => `<span class="active-tag">${escapeHtml(c)}</span>`).join('')
      + '<button type="button" id="reset-filters-btn" class="reset-link">清空筛选</button>';
  }

  // ==================== 渲染：单张论文卡片 ====================
  function renderPaperCard(p) {
    const isStarred = state.starred.has(p.id);
    const isRead = state.read.has(p.id);
    const noteText = state.notes[p.id] || '';
    const hasNote = Boolean(noteText.trim());
    const isNoteOpen = state.openNotes.has(p.id);
    const hasAi = Boolean(p.innovationZh || p.methodZh || p.keywordsZh.length);
    const isAbstractOpen = state.openAbstracts.has(p.id);

    const tierLabel = p.journalTier === 1 ? '中科院一区'
      : (p.journalTier === 2 ? '中科院二区'
        : (p.journalTier === 3 ? '中科院三区'
          : (p.journalTier === 4 ? '中科院四区' : '')));
    const tierClass = p.journalTier === 1 ? 'tier1' : (p.journalTier === 2 ? 'tier2' : '');

    const authorStr = p.authors.length
      ? (p.authors.length > 6 ? `${p.authors.slice(0, 6).join(', ')} et al.` : p.authors.join(', '))
      : '作者信息见原文';

    const titleHref = p.doiUrl || '#';
    const primaryTitle = p.titleZh || p.title;
    const secondaryTitle = p.titleZh ? p.title : '';

    const dirBadges = p.directions.map((id) => {
      const lbl = state.directionMap.get(id) || id;
      return `<span class="dir-badge${id === 'qled' ? ' qled' : ''}">${escapeHtml(lbl)}</span>`;
    }).join('');

    const kwHtml = p.keywordsZh.length
      ? `<div class="kw-row">${p.keywordsZh.slice(0, 6).map((kw) => `<button type="button" class="kw-tag" data-kw="${escapeHtml(kw)}" title="点击检索：${escapeHtml(kw)}">${escapeHtml(kw)}</button>`).join('')}</div>`
      : '';

    const aiBoxHtml = hasAi ? `
      <div class="ai-box">
        ${p.innovationZh ? `<div class="ai-row"><span class="ai-label">创新</span><span class="ai-text">${escapeHtml(p.innovationZh)}</span></div>` : ''}
        ${p.methodZh ? `<div class="ai-row"><span class="ai-label muted">方法</span><span class="ai-text secondary">${escapeHtml(p.methodZh)}</span></div>` : ''}
        ${kwHtml}
      </div>
    ` : '';

    const abstractHtml = p.abstract ? (
      isAbstractOpen
        ? `<div class="abstract-block">${escapeHtml(p.abstract)}</div>`
        : (!hasAi ? `<div class="abstract-block line-clamp-3">${escapeHtml(p.abstract)}</div>` : '')
    ) : '';

    const noteDrawerHtml = isNoteOpen ? `
      <div class="note-box">
        <div class="note-head">
          <span class="note-title">个人科研笔记（自动保存至浏览器本地）</span>
          <div class="note-tpls">
            ${NOTE_TEMPLATES.map((tpl, idx) => `<button type="button" class="note-tpl-btn" data-action="insert-tpl" data-id="${escapeHtml(p.id)}" data-tpl="${idx}">+ ${escapeHtml(tpl.label)}</button>`).join('')}
          </div>
        </div>
        <textarea class="note-textarea" data-note-id="${escapeHtml(p.id)}" placeholder="记录器件结构、EQE/T95 性能、可借鉴的配体或工艺细节…">${escapeHtml(noteText)}</textarea>
        <div class="note-foot">
          <span>本地存储键：qd_watch_notes</span>
          <span>支持在顶部搜索框直接检索笔记内容</span>
        </div>
      </div>
    ` : '';

    return `
      <article class="paper-card${isStarred ? ' is-starred' : ''}${isRead ? ' is-read' : ''}" data-paper-id="${escapeHtml(p.id)}">
        <div class="paper-meta-top">
          <div class="meta-left">
            <button type="button" class="pill journal" style="border:0;cursor:pointer" data-venue-filter="${escapeHtml(p.venue)}" title="点击筛选该期刊：${escapeHtml(p.venue)}">${escapeHtml(p.venue)}</button>
            ${tierLabel ? `<span class="pill ${tierClass}">${tierLabel}</span>` : ''}
            ${p.journalIf !== null ? `<span class="pill if-badge num">IF ${p.journalIf.toFixed(1)}</span>` : ''}
            ${p.noveltyScore !== null && p.noveltyScore >= 4 ? `<span class="pill novelty num" title="${escapeHtml(p.noveltyReason || 'AI 评估高创新')}">创新 ${p.noveltyScore}/5</span>` : ''}
            ${p.isOa ? '<span class="pill oa">OA</span>' : ''}
            ${p.dateSuspect ? `<span class="pill early" title="期刊已在线正式发表，排期卷号为 ${escapeHtml(p.pubDate)}，列表按上线收录日期排序">提前上线·已见刊</span>` : ''}
          </div>
          <div class="meta-right num">
            <span>${escapeHtml(p.sortDate)}</span>
            ${p.citedBy > 0 ? `<span class="meta-sep">·</span><span>被引 ${p.citedBy}</span>` : ''}
          </div>
        </div>

        <h3 class="paper-title">
          <a href="${escapeHtml(titleHref)}" target="_blank" rel="noopener">${escapeHtml(primaryTitle)}</a>
        </h3>
        ${secondaryTitle ? `<div class="paper-title-en">${escapeHtml(secondaryTitle)}</div>` : ''}
        <div class="paper-authors">${escapeHtml(authorStr)}</div>

        ${aiBoxHtml}
        ${dirBadges ? `<div class="tag-line">${dirBadges}</div>` : ''}
        ${abstractHtml}

        <div class="card-actions">
          <div class="action-group">
            <button type="button" class="act-btn${isStarred ? ' active-star' : ''}" data-action="star" data-id="${escapeHtml(p.id)}" aria-pressed="${isStarred}">
              ${isStarred ? ICONS.starFill : ICONS.star}<span>${isStarred ? '已收藏' : '收藏'}</span>
            </button>
            <button type="button" class="act-btn${isRead ? ' active-read' : ''}" data-action="read" data-id="${escapeHtml(p.id)}" aria-pressed="${isRead}">
              ${ICONS.checkCircle}<span>${isRead ? '已读' : '标记已读'}</span>
            </button>
            ${p.abstract ? `
              <button type="button" class="act-btn" data-action="abstract" data-id="${escapeHtml(p.id)}" aria-expanded="${isAbstractOpen}">
                ${ICONS.chevronDown}<span>${isAbstractOpen ? '收起摘要' : '英文摘要'}</span>
              </button>
            ` : ''}
            <button type="button" class="act-btn${hasNote ? ' active-note' : ''}" data-action="note" data-id="${escapeHtml(p.id)}" aria-expanded="${isNoteOpen}">
              ${ICONS.note}<span>${hasNote ? '已有笔记' : '笔记'}</span>
            </button>
            <button type="button" class="act-btn" data-action="cite" data-id="${escapeHtml(p.id)}">
              ${ICONS.quote}<span>引用</span>
            </button>
          </div>
          <div class="link-group">
            ${p.pdfUrl ? `<a class="ext-link" href="${escapeHtml(p.pdfUrl)}" target="_blank" rel="noopener">${ICONS.fileText}<span>PDF 全文</span></a>` : ''}
            ${p.doiUrl ? `<a class="ext-link" href="${escapeHtml(p.doiUrl)}" target="_blank" rel="noopener">${ICONS.external}<span>DOI 原文</span></a>` : ''}
          </div>
        </div>

        ${noteDrawerHtml}
      </article>
    `;
  }

  function renderPaperList() {
    const skeleton = document.getElementById('loading-skeleton');
    const listEl = document.getElementById('paper-list');
    const emptyEl = document.getElementById('empty-state');
    const moreWrap = document.getElementById('load-more-wrap');
    const moreBtn = document.getElementById('load-more-btn');

    if (skeleton) skeleton.classList.add('hidden');

    const filtered = computeFilteredPapers();
    renderStatusBar(filtered);

    if (!filtered.length) {
      if (listEl) {
        listEl.innerHTML = '';
        listEl.classList.add('hidden');
      }
      if (moreWrap) moreWrap.classList.add('hidden');
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    if (emptyEl) emptyEl.classList.add('hidden');
    if (listEl) {
      listEl.classList.remove('hidden');
      const slice = filtered.slice(0, state.visibleLimit);
      listEl.innerHTML = slice.map(renderPaperCard).join('');
    }

    if (moreWrap && moreBtn) {
      const remaining = filtered.length - state.visibleLimit;
      if (remaining > 0) {
        moreWrap.classList.remove('hidden');
        moreBtn.textContent = `加载更多（剩余 ${remaining} 篇）`;
      } else {
        moreWrap.classList.add('hidden');
      }
    }
  }

  function renderAll() {
    renderSidebar();
    renderHeaderAndKpi();
    renderOverview();
    renderTopicRow();
    renderPaperList();
  }

  // ==================== 引用格式生成 ====================
  function buildCitations(p) {
    const year = (p.pubDate || p.sortDate || '').slice(0, 4) || '2026';
    const cleanAuthors = p.authors.filter((a) => !/^et\s+al\.?$/i.test(a));
    const gbtAuthors = cleanAuthors.length > 3
      ? `${cleanAuthors.slice(0, 3).join(', ')}, et al.`
      : (cleanAuthors.join(', ') || 'Anonymous');
    const acsAuthors = cleanAuthors.length > 5
      ? `${cleanAuthors.slice(0, 5).join('; ')}; et al.`
      : (cleanAuthors.join('; ') || 'Anonymous');
    const bibAuthors = cleanAuthors.join(' and ') || 'Anonymous';

    const gbt = `${gbtAuthors}. ${p.title}[J]. ${p.venue}, ${year}.${p.doi ? ` DOI: ${p.doi}.` : ''}`;
    const acs = `${acsAuthors}. ${p.title}. ${p.venue} ${year}.${p.doi ? ` https://doi.org/${p.doi}` : ''}`;

    const firstWord = (cleanAuthors[0] || 'paper').split(/\s+/).pop().replace(/[^a-zA-Z0-9]/g, '') || 'qd';
    const titleSlug = p.title.split(/\s+/)[0].replace(/[^a-zA-Z0-9]/g, '') || 'work';
    const key = `${firstWord}${year}${titleSlug}`.toLowerCase();

    const bib = [
      `@article{${key},`,
      `  title = {${p.title}},`,
      `  author = {${bibAuthors}},`,
      `  journal = {${p.venue}},`,
      `  year = {${year}},`,
      p.doi ? `  doi = {${p.doi}},` : null,
      p.doiUrl ? `  url = {${p.doiUrl}}` : null,
      `}`,
    ].filter(Boolean).join('\n');

    return { gbt, acs, bib };
  }

  function openCiteModal(paperId) {
    const p = state.papers.find((x) => x.id === paperId);
    if (!p) return;
    const { gbt, acs, bib } = buildCitations(p);
    document.getElementById('cite-modal-sub').textContent = `${p.venue} · ${p.sortDate}`;
    document.getElementById('cite-gbt').textContent = gbt;
    document.getElementById('cite-acs').textContent = acs;
    document.getElementById('cite-bib').textContent = bib;
    openModal('cite-modal');
  }

  // ==================== 导出文献 ====================
  function openExportModal() {
    const starredCount = state.papers.filter((p) => state.starred.has(p.id)).length;
    document.getElementById('export-count-starred').textContent = `${starredCount} 篇`;
    document.getElementById('export-count-filtered').textContent = `${state.filteredCache.length} 篇`;
    document.getElementById('export-count-all').textContent = `${state.papers.length} 篇`;
    openModal('export-modal');
  }

  function getExportTargetPapers() {
    const checked = document.querySelector('input[name="export-scope"]:checked');
    const scope = checked ? checked.value : 'filtered';
    if (scope === 'starred') return state.papers.filter((p) => state.starred.has(p.id));
    if (scope === 'all') return state.papers;
    return state.filteredCache;
  }

  function doExport(format) {
    const list = getExportTargetPapers();
    if (!list.length) {
      showToast('当前导出范围内没有论文', true);
      return;
    }
    const includeNotes = document.getElementById('export-include-notes').checked;
    const stamp = todayIso();

    if (format === 'bib') {
      const content = list.map((p) => buildCitations(p).bib).join('\n\n') + '\n';
      downloadFile(`qd-papers-${stamp}.bib`, content, 'application/x-bibtex;charset=utf-8');
      showToast(`已导出 ${list.length} 篇 BibTeX`);
      closeModal('export-modal');
      return;
    }

    if (format === 'csv') {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['见刊日期', '期刊', '中科院分区', '影响因子', 'AI创新分', '中文标题', '英文标题', '作者', 'DOI', '方向', 'AI创新点', '个人笔记'];
      const rows = list.map((p) => [
        p.sortDate,
        p.venue,
        p.journalTier ? `${p.journalTier}区` : '',
        p.journalIf !== null ? p.journalIf.toFixed(1) : '',
        p.noveltyScore !== null ? p.noveltyScore : '',
        p.titleZh,
        p.title,
        p.authors.join('; '),
        p.doi,
        p.directions.map((d) => state.directionMap.get(d) || d).join('; '),
        includeNotes ? p.innovationZh : '',
        includeNotes ? (state.notes[p.id] || '') : '',
      ].map(esc).join(','));
      const csv = '\uFEFF' + [header.map(esc).join(','), ...rows].join('\n');
      downloadFile(`qd-papers-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
      showToast(`已导出 ${list.length} 篇 CSV 表格`);
      closeModal('export-modal');
      return;
    }

    // Markdown
    const lines = [
      `# QD Paper Watch 文献清单（${stamp}）`,
      '',
      `> 共导出 **${list.length}** 篇已正式见刊论文（同行评审期刊）。`,
      '',
    ];
    list.forEach((p, idx) => {
      const metaBits = [
        p.venue,
        p.journalTier ? `中科院${p.journalTier}区` : null,
        p.journalIf !== null ? `IF ${p.journalIf.toFixed(1)}` : null,
        p.sortDate,
      ].filter(Boolean).join(' · ');
      lines.push(`## ${idx + 1}. ${p.titleZh || p.title}`);
      if (p.titleZh) lines.push(`- **英文标题**：${p.title}`);
      lines.push(`- **期刊与日期**：${metaBits}`);
      lines.push(`- **作者**：${p.authors.join(', ') || '见原文'}`);
      if (p.doiUrl) lines.push(`- **DOI**：${p.doiUrl}`);
      if (includeNotes && p.innovationZh) lines.push(`- **AI 创新提炼**：${p.innovationZh}`);
      if (includeNotes && p.methodZh) lines.push(`- **研究方法**：${p.methodZh}`);
      if (includeNotes && state.notes[p.id] && state.notes[p.id].trim()) {
        lines.push(`- **个人科研笔记**：\n\n  ${state.notes[p.id].trim().replace(/\n/g, '\n  ')}`);
      }
      lines.push('');
    });
    downloadFile(`qd-papers-${stamp}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    showToast(`已导出 ${list.length} 篇 Markdown`);
    closeModal('export-modal');
  }

  // ==================== 数据源与个人备份模态框 ====================
  const SOURCE_DISPLAY_NAMES = {
    openalex: 'OpenAlex（主题+关键词双通道）',
    crossref: 'Crossref 期刊检索',
    journals: '主流顶刊 ISSN 监控（48+ 期刊）',
    feeds: '出版商官方 Feed（Wiley/Optica/APS/Science）',
    pubmed: 'PubMed (NCBI)',
    europepmc: 'Europe PMC',
    semanticscholar: 'Semantic Scholar',
    arxiv: 'arXiv（仅见刊版）',
    scholar: 'Google 学术',
  };

  function openSourceModal() {
    const wrap = document.getElementById('source-stats-wrap');
    const stats = (state.meta && Array.isArray(state.meta.source_stats)) ? state.meta.source_stats : [];
    const pubCount = state.papers.length;
    const updated = state.meta && state.meta.generated_at ? formatDateTime(state.meta.generated_at) : '未知';

    if (wrap) {
      const rows = stats.map((s) => `
        <tr>
          <td><strong>${escapeHtml(SOURCE_DISPLAY_NAMES[s.source] || s.source)}</strong></td>
          <td>${s.ok ? '正常' : '本次跳过'}</td>
          <td class="n num">${s.count ?? 0}</td>
          <td class="n num">${s.dropped ?? 0}</td>
        </tr>
      `).join('');

      wrap.innerHTML = `
        <div class="panel-meta" style="margin-bottom:8px">当前已核验正式见刊论文 <strong class="num">${pubCount}</strong> 篇（预印本 0 篇）· 数据生成于 <span class="num">${escapeHtml(updated)}</span></div>
        ${stats.length ? `
          <table class="source-table">
            <thead>
              <tr><th>文献数据源</th><th>状态</th><th class="n">最近拉取</th><th class="n">预印本过滤</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        ` : ''}
      `;
    }
    openModal('source-modal');
  }

  function exportPersonalBackup() {
    const payload = {
      schema: 'qd-paper-watch-backup-v1',
      exported_at: new Date().toISOString(),
      starred: [...state.starred],
      read: [...state.read],
      notes: state.notes,
    };
    downloadFile(`qd-watch-backup-${todayIso()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    showToast('已导出个人收藏与笔记备份');
  }

  function handleBackupImport(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (Array.isArray(data.starred)) {
          data.starred.forEach((id) => state.starred.add(String(id)));
          saveJsonStorage(STORAGE_KEYS.starred, [...state.starred]);
        }
        if (Array.isArray(data.read)) {
          data.read.forEach((id) => state.read.add(String(id)));
          saveJsonStorage(STORAGE_KEYS.read, [...state.read]);
        }
        if (data.notes && typeof data.notes === 'object') {
          Object.assign(state.notes, data.notes);
          saveJsonStorage(STORAGE_KEYS.notes, state.notes);
        }
        renderAll();
        closeModal('source-modal');
        showToast('个人收藏与笔记已合并恢复');
      } catch (_) {
        showToast('备份文件格式无法解析', true);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleLocalPapersUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        const papers = Array.isArray(data) ? data : (Array.isArray(data.papers) ? data.papers : null);
        if (!papers) throw new Error('invalid');
        ingestData(papers, { generated_at: data.generated_at || new Date().toISOString() });
        closeModal('source-modal');
        showToast(`已载入本地数据（过滤后 ${state.papers.length} 篇已见刊论文）`);
      } catch (_) {
        showToast('JSON 格式不合法，请上传 papers.json', true);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  // ==================== 模态框与移动端侧边栏控制 ====================
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function closeAllModals() {
    ['cite-modal', 'export-modal', 'source-modal'].forEach(closeModal);
  }

  function setMobileSidebar(open) {
    const sidebar = document.getElementById('app-sidebar');
    const scrim = document.getElementById('sidebar-scrim');
    const menuBtn = document.getElementById('mobile-menu-btn');
    if (sidebar) sidebar.classList.toggle('open', open);
    if (scrim) scrim.classList.toggle('hidden', !open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
  }

  function resetAllFilters() {
    state.view = 'all';
    state.direction = 'all';
    state.topic = 'all';
    state.search = '';
    state.tier1Only = false;
    state.highIfOnly = false;
    state.highNoveltyOnly = false;
    state.oaOnly = false;
    state.visibleLimit = PAGE_SIZE;

    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    updateSearchClearUi();
    renderAll();
  }

  function applySearchQuery(query) {
    state.search = query;
    state.visibleLimit = PAGE_SIZE;
    const input = document.getElementById('search-input');
    if (input) input.value = query;
    updateSearchClearUi();
    renderTopicRow();
    renderPaperList();
  }

  function updateSearchClearUi() {
    const hasVal = Boolean(state.search.trim());
    const clearBtn = document.getElementById('search-clear-btn');
    const kbd = document.getElementById('search-kbd');
    if (clearBtn) clearBtn.classList.toggle('hidden', !hasVal);
    if (kbd) kbd.classList.toggle('hidden', hasVal);
  }

  // ==================== 远端数据加载 ====================
  async function loadRemoteData() {
    if (Array.isArray(window.__PAPERS__)) {
      ingestData(window.__PAPERS__, window.__META__ || null);
      return;
    }
    try {
      const [papersRes, metaRes] = await Promise.all([
        fetch('data/papers.json', { cache: 'no-cache' }),
        fetch('data/meta.json', { cache: 'no-cache' }).catch(() => null),
      ]);
      if (!papersRes.ok) throw new Error(`HTTP ${papersRes.status}`);
      const papersJson = await papersRes.json();
      const metaJson = metaRes && metaRes.ok ? await metaRes.json() : null;
      const list = Array.isArray(papersJson) ? papersJson : (papersJson.papers || []);
      ingestData(list, metaJson || { generated_at: papersJson.generated_at });
    } catch (err) {
      const skel = document.getElementById('loading-skeleton');
      if (skel) skel.classList.add('hidden');
      const empty = document.getElementById('empty-state');
      const hint = document.getElementById('empty-hint');
      if (hint) hint.textContent = '未能加载 data/papers.json（本地直接双击 index.html 时浏览器会拦截 fetch，请改用 standalone.html 或点击左侧“数据源与备份”导入 JSON）。';
      if (empty) empty.classList.remove('hidden');
      console.error('Failed to load papers:', err);
    }
  }

  // ==================== 事件绑定 ====================
  function bindEvents() {
    // 主题切换
    document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);
    document.getElementById('mobile-theme-btn').addEventListener('click', toggleTheme);

    // 移动端导航抽屉
    document.getElementById('mobile-menu-btn').addEventListener('click', () => setMobileSidebar(true));
    document.getElementById('sidebar-close-btn').addEventListener('click', () => setMobileSidebar(false));
    document.getElementById('sidebar-scrim').addEventListener('click', () => setMobileSidebar(false));

    // 侧边栏视图与方向点击（事件委托）
    document.getElementById('view-nav-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-view]');
      if (!btn) return;
      state.view = btn.dataset.view;
      state.visibleLimit = PAGE_SIZE;
      setMobileSidebar(false);
      renderSidebar();
      renderTopicRow();
      renderPaperList();
    });

    document.getElementById('direction-nav-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-direction]');
      if (!btn) return;
      state.direction = btn.dataset.direction;
      state.visibleLimit = PAGE_SIZE;
      setMobileSidebar(false);
      renderSidebar();
      renderTopicRow();
      renderPaperList();
    });

    // 质量门槛勾选
    const bindQuality = (id, key) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state[key] = e.target.checked;
        state.visibleLimit = PAGE_SIZE;
        renderTopicRow();
        renderPaperList();
      });
    };
    bindQuality('filter-tier1', 'tier1Only');
    bindQuality('filter-high-if', 'highIfOnly');
    bindQuality('filter-high-novelty', 'highNoveltyOnly');
    bindQuality('filter-oa', 'oaOnly');

    // KPI 快捷交互
    document.getElementById('kpi-total-btn').addEventListener('click', resetAllFilters);
    document.getElementById('kpi-qled-btn').addEventListener('click', () => {
      state.direction = state.direction === 'qled' ? 'all' : 'qled';
      state.visibleLimit = PAGE_SIZE;
      renderSidebar();
      renderTopicRow();
      renderPaperList();
    });
    document.getElementById('kpi-tier1-btn').addEventListener('click', () => {
      state.tier1Only = !state.tier1Only;
      state.visibleLimit = PAGE_SIZE;
      renderSidebar();
      renderTopicRow();
      renderPaperList();
    });
    document.getElementById('kpi-progress-btn').addEventListener('click', () => {
      state.view = state.view === 'unread' ? 'all' : 'unread';
      state.visibleLimit = PAGE_SIZE;
      renderSidebar();
      renderTopicRow();
      renderPaperList();
    });

    // 概览区折叠
    document.getElementById('toggle-overview-btn').addEventListener('click', () => {
      state.overviewCollapsed = !state.overviewCollapsed;
      try { localStorage.setItem(STORAGE_KEYS.overviewCollapsed, state.overviewCollapsed ? '1' : '0'); } catch (_) {}
      renderOverview();
    });

    // 搜索框与排序
    let searchTimer = null;
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      updateSearchClearUi();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.visibleLimit = PAGE_SIZE;
        renderTopicRow();
        renderPaperList();
      }, 150);
    });

    document.getElementById('search-clear-btn').addEventListener('click', () => {
      applySearchQuery('');
      searchInput.focus();
    });

    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.sort = e.target.value;
      state.visibleLimit = PAGE_SIZE;
      renderPaperList();
    });

    // 工艺快捷标签
    document.getElementById('topic-row').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-topic]');
      if (!btn) return;
      state.topic = btn.dataset.topic;
      state.visibleLimit = PAGE_SIZE;
      renderTopicRow();
      renderPaperList();
    });

    // Top 5 期刊条点击筛选
    document.getElementById('top-journals-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-venue-filter]');
      if (!btn) return;
      applySearchQuery(btn.dataset.venueFilter);
      document.getElementById('search-input').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // 清空筛选 & 空状态重置
    document.getElementById('active-filters').addEventListener('click', (e) => {
      if (e.target.closest('#reset-filters-btn')) resetAllFilters();
    });
    document.getElementById('empty-reset-btn').addEventListener('click', resetAllFilters);

    // 加载更多
    document.getElementById('load-more-btn').addEventListener('click', () => {
      state.visibleLimit += PAGE_SIZE;
      renderPaperList();
    });

    // 论文列表卡片交互（事件委托）
    const listEl = document.getElementById('paper-list');
    listEl.addEventListener('click', (e) => {
      const kwBtn = e.target.closest('[data-kw]');
      if (kwBtn) {
        applySearchQuery(kwBtn.dataset.kw);
        return;
      }

      const venueBtn = e.target.closest('[data-venue-filter]');
      if (venueBtn) {
        applySearchQuery(venueBtn.dataset.venueFilter);
        return;
      }

      const actBtn = e.target.closest('[data-action]');
      if (!actBtn) return;
      const action = actBtn.dataset.action;
      const id = actBtn.dataset.id;

      if (action === 'star') {
        if (state.starred.has(id)) state.starred.delete(id);
        else state.starred.add(id);
        saveJsonStorage(STORAGE_KEYS.starred, [...state.starred]);
        renderSidebar();
        renderPaperList();
      } else if (action === 'read') {
        if (state.read.has(id)) state.read.delete(id);
        else state.read.add(id);
        saveJsonStorage(STORAGE_KEYS.read, [...state.read]);
        renderSidebar();
        renderHeaderAndKpi();
        renderPaperList();
      } else if (action === 'abstract') {
        if (state.openAbstracts.has(id)) state.openAbstracts.delete(id);
        else state.openAbstracts.add(id);
        renderPaperList();
      } else if (action === 'note') {
        if (state.openNotes.has(id)) state.openNotes.delete(id);
        else state.openNotes.add(id);
        renderPaperList();
      } else if (action === 'cite') {
        openCiteModal(id);
      } else if (action === 'insert-tpl') {
        const tpl = NOTE_TEMPLATES[Number(actBtn.dataset.tpl)];
        if (!tpl) return;
        const cur = state.notes[id] || '';
        state.notes[id] = cur ? `${cur.trimEnd()}\n${tpl.text}` : tpl.text;
        saveJsonStorage(STORAGE_KEYS.notes, state.notes);
        renderSidebar();
        renderPaperList();
        const ta = listEl.querySelector(`textarea[data-note-id="${CSS.escape(id)}"]`);
        if (ta) {
          ta.focus();
          ta.selectionStart = ta.selectionEnd = ta.value.length;
        }
      }
    });

    // 笔记自动保存
    let noteTimer = null;
    listEl.addEventListener('input', (e) => {
      const ta = e.target.closest('textarea[data-note-id]');
      if (!ta) return;
      const id = ta.dataset.noteId;
      state.notes[id] = ta.value;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        if (!state.notes[id] || !state.notes[id].trim()) delete state.notes[id];
        saveJsonStorage(STORAGE_KEYS.notes, state.notes);
        renderSidebar();
      }, 260);
    });

    // 模态框入口
    document.getElementById('header-export-btn').addEventListener('click', openExportModal);
    document.getElementById('sidebar-export-btn').addEventListener('click', () => {
      setMobileSidebar(false);
      openExportModal();
    });
    document.getElementById('open-source-btn').addEventListener('click', () => {
      setMobileSidebar(false);
      openSourceModal();
    });

    // 模态框关闭与点击背景关闭
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });

    // 复制引用
    document.querySelectorAll('.copy-cite-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.target);
        if (target) copyText(target.textContent, '引用格式已复制');
      });
    });

    // 导出动作
    document.getElementById('do-export-md').addEventListener('click', () => doExport('md'));
    document.getElementById('do-export-bib').addEventListener('click', () => doExport('bib'));
    document.getElementById('do-export-csv').addEventListener('click', () => doExport('csv'));

    // 数据源与备份动作
    document.getElementById('reload-remote-btn').addEventListener('click', () => {
      window.__PAPERS__ = undefined;
      closeModal('source-modal');
      loadRemoteData().then(() => showToast('已重新加载最新文献数据'));
    });
    document.getElementById('upload-papers-input').addEventListener('change', (e) => {
      handleLocalPapersUpload(e.target.files[0]);
      e.target.value = '';
    });
    document.getElementById('backup-export-btn').addEventListener('click', exportPersonalBackup);
    document.getElementById('backup-import-input').addEventListener('change', (e) => {
      handleBackupImport(e.target.files[0]);
      e.target.value = '';
    });

    // 全局快捷键：/ 聚焦搜索，Escape 关闭弹窗与移动菜单
    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !isEditing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'Escape') {
        closeAllModals();
        setMobileSidebar(false);
      }
    });
  }

  // ==================== 启动初始化 ====================
  function init() {
    state.starred = new Set(loadJsonStorage(STORAGE_KEYS.starred, []));
    state.read = new Set(loadJsonStorage(STORAGE_KEYS.read, []));
    const loadedNotes = loadJsonStorage(STORAGE_KEYS.notes, {});
    state.notes = loadedNotes && typeof loadedNotes === 'object' ? loadedNotes : {};
    try {
      state.overviewCollapsed = localStorage.getItem(STORAGE_KEYS.overviewCollapsed) === '1';
    } catch (_) {}

    updateThemeButtons();
    bindEvents();
    loadRemoteData();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
