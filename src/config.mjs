// src/config.mjs
// 所有可调参数集中在这里，避免魔法值散落各处。
// 词表是基于本次实测抓到的真实论文调出来的，改动前请先跑 `npm test`。

export const PROJECT_NAME = '量子点器件前沿追踪';

/**
 * OpenAlex topic —— 实测筛出的量子点 / 半导体器件相关主题。
 * T13182（Quantum-Dot Cellular Automata）是计算机科学方向，故意不选。
 */
export const TOPIC_IDS = [
  'T10321', // Quantum Dots Synthesis And Properties
  'T11342', // Carbon and Quantum Dots Applications
  'T10022', // Semiconductor Quantum Structures and Devices
  'T11429', // Semiconductor Lasers and Optical Devices
  'T11637', // Advanced Semiconductor Detectors and Materials
  'T11169', // Silicon Nanostructures and Photoluminescence
];

export const EXCLUDED_TOPIC_IDS = ['T13182'];

/** 抓取窗口 */
export const PAGE_SIZE = 200;
export const DEFAULT_WINDOW_DAYS = 14;
export const MAX_WINDOW_DAYS = 400;

/** 请求节流与重试（OpenAlex 礼貌池约 10 req/s，Crossref 更保守） */
export const REQUEST_DELAY_MS = 130;
export const CROSSREF_DELAY_MS = 1000;
export const MAX_RETRIES = 4;
export const TIMEOUT_MS = 30000;

/* ------------------------------------------------------------------ *
 * 数据源
 * 八个源的分工（全部受见刊闸门约束，只收正式发表期刊论文）：
 *   openalex        主源（主题筛选 + 精准关键词双通道 + 倒排摘要），覆盖面最广
 *   crossref        期刊论文关键词检索（type:journal-article），天然只有见刊版本
 *   journals        主流顶级期刊 ISSN 定向监控（Nature/Science/Cell/Wiley/ACS/RSC/Elsevier/Optica/APS/AIP/IEEE）
 *   feeds           出版商官方 RSS/RDF 直连（Wiley/Optica/APS/Science），抢先捕获 Online First
 *   pubmed          NCBI PubMed 检索（免费免 key，覆盖 Nature/Science/ACS/Wiley 等顶级纳米光学期刊）
 *   europepmc       Europe PMC 开放文献库（免费免 key，带完整摘要与 OA PDF）
 *   semanticscholar 期刊论文检索 + 把 arXiv ID 批量解析成期刊版本
 *   arxiv           只用于「发现」——必须经 Semantic Scholar / Crossref 解析出期刊 DOI 才入库
 *   scholar         Google 学术，需要 SERPAPI_KEY，默认不启用
 * ------------------------------------------------------------------ */

export const SOURCE_IDS = [
  'openalex',
  'crossref',
  'journals',
  'feeds',
  'pubmed',
  'europepmc',
  'semanticscholar',
  'arxiv',
  'scholar',
];

/** scholar 需要付费 key，所以不在默认列表里（有 key 时自动补上） */
export const DEFAULT_SOURCES = [
  'openalex',
  'crossref',
  'journals',
  'feeds',
  'pubmed',
  'europepmc',
  'semanticscholar',
  'arxiv',
];

export const SOURCE_LABELS = {
  openalex: 'OpenAlex（主题+关键词双通道）',
  crossref: 'Crossref 期刊检索',
  journals: '主流顶刊 ISSN 定向监控',
  feeds: '出版商官方期刊 Feed',
  pubmed: 'PubMed (NCBI)',
  europepmc: 'Europe PMC',
  semanticscholar: 'Semantic Scholar',
  arxiv: 'arXiv（仅见刊版）',
  scholar: 'Google 学术',
};

/**
 * 关键词查询词：Crossref / Semantic Scholar / Google 学术 共用。
 * 覆盖 QLED 器件、钙钛矿量子点 LED（PeQLED）、无镉 InP/ZnSe 发光器件及电致发光显示。
 */
export const SOURCE_QUERIES = [
  'quantum dot light-emitting diode',
  'QD-LED quantum dot display',
  'quantum dot electroluminescence device',
  'perovskite quantum dot LED',
  'InP ZnSe quantum dot light-emitting',
  'colloidal quantum dot optoelectronic device',
];

/**
 * OpenAlex 补充关键词通道（不限 primary_topic，捞回跨学科发在顶刊的 QLED/PeQLED 论文）。
 */
export const OPENALEX_KEYWORD_QUERIES = [
  '"quantum dot" AND ("light-emitting" OR electroluminescence OR QLED OR "QD-LED")',
  '("perovskite quantum dot" OR "InP quantum dot" OR "ZnSe quantum dot") AND (LED OR diode OR display)',
];

/**
 * 主流顶级出版集团核心期刊 ISSN 定向监控清单（48 种期刊）。
 * 通过 Crossref 官方 ISSN 过滤器直接拉取最新正式发表论文，免受出版社网页反爬影响。
 */
export const WATCHED_JOURNALS = [
  // Nature Portfolio & Springer Nature
  { name: 'Nature', issn: '0028-0836', publisher: 'Nature Portfolio' },
  { name: 'Nature Photonics', issn: '1749-4885', publisher: 'Nature Portfolio' },
  { name: 'Nature Nanotechnology', issn: '1748-3387', publisher: 'Nature Portfolio' },
  { name: 'Nature Materials', issn: '1476-1122', publisher: 'Nature Portfolio' },
  { name: 'Nature Electronics', issn: '2520-1131', publisher: 'Nature Portfolio' },
  { name: 'Nature Communications', issn: '2041-1723', publisher: 'Nature Portfolio' },
  { name: 'Light: Science & Applications', issn: '2047-7538', publisher: 'Nature Portfolio' },
  { name: 'npj Flexible Electronics', issn: '2397-4621', publisher: 'Nature Portfolio' },
  { name: 'Nano-Micro Letters', issn: '2150-5551', publisher: 'Springer Nature' },
  { name: 'Nano Research', issn: '1998-0124', publisher: 'Springer Nature' },
  { name: 'eLight', issn: '2662-8643', publisher: 'Springer Nature' },

  // Science / AAAS & Cell Press
  { name: 'Science', issn: '0036-8075', publisher: 'AAAS' },
  { name: 'Science Advances', issn: '2375-2548', publisher: 'AAAS' },
  { name: 'Joule', issn: '2542-4351', publisher: 'Cell Press' },
  { name: 'Matter', issn: '2590-2385', publisher: 'Cell Press' },
  { name: 'Chem', issn: '2451-9294', publisher: 'Cell Press' },
  { name: 'Device', issn: '2666-9986', publisher: 'Cell Press' },

  // Wiley
  { name: 'Advanced Materials', issn: '0935-9648', publisher: 'Wiley' },
  { name: 'Advanced Functional Materials', issn: '1616-301X', publisher: 'Wiley' },
  { name: 'Advanced Optical Materials', issn: '2195-1071', publisher: 'Wiley' },
  { name: 'Advanced Energy Materials', issn: '1614-6832', publisher: 'Wiley' },
  { name: 'Advanced Science', issn: '2198-3844', publisher: 'Wiley' },
  { name: 'Small', issn: '1613-6810', publisher: 'Wiley' },
  { name: 'Small Methods', issn: '2366-9608', publisher: 'Wiley' },
  { name: 'Laser & Photonics Reviews', issn: '1863-8880', publisher: 'Wiley' },
  { name: 'InfoMat', issn: '2567-3165', publisher: 'Wiley' },
  { name: 'Angewandte Chemie International Edition', issn: '1433-7851', publisher: 'Wiley' },

  // ACS
  { name: 'Journal of the American Chemical Society', issn: '0002-7863', publisher: 'ACS' },
  { name: 'Nano Letters', issn: '1530-6984', publisher: 'ACS' },
  { name: 'ACS Nano', issn: '1936-0851', publisher: 'ACS' },
  { name: 'ACS Energy Letters', issn: '2380-8195', publisher: 'ACS' },
  { name: 'ACS Photonics', issn: '2330-4022', publisher: 'ACS' },
  { name: 'ACS Applied Materials & Interfaces', issn: '1944-8244', publisher: 'ACS' },
  { name: 'Chemistry of Materials', issn: '0897-4756', publisher: 'ACS' },
  { name: 'The Journal of Physical Chemistry Letters', issn: '1948-7185', publisher: 'ACS' },

  // RSC
  { name: 'Energy & Environmental Science', issn: '1754-5692', publisher: 'RSC' },
  { name: 'Chemical Science', issn: '2041-6520', publisher: 'RSC' },
  { name: 'Materials Horizons', issn: '2051-6347', publisher: 'RSC' },
  { name: 'Nanoscale Horizons', issn: '2055-6756', publisher: 'RSC' },
  { name: 'Nanoscale', issn: '2040-3364', publisher: 'RSC' },
  { name: 'Journal of Materials Chemistry C', issn: '2050-7526', publisher: 'RSC' },

  // Elsevier
  { name: 'Materials Today', issn: '1369-7021', publisher: 'Elsevier' },
  { name: 'Nano Today', issn: '1748-0132', publisher: 'Elsevier' },
  { name: 'Nano Energy', issn: '2211-2855', publisher: 'Elsevier' },
  { name: 'Chemical Engineering Journal', issn: '1385-8947', publisher: 'Elsevier' },

  // Optica / APS / AIP / IEEE
  { name: 'Optica', issn: '2334-2536', publisher: 'Optica' },
  { name: 'Photonics Research', issn: '2327-9125', publisher: 'Optica' },
  { name: 'Optics Express', issn: '1094-4087', publisher: 'Optica' },
  { name: 'Physical Review Letters', issn: '0031-9007', publisher: 'APS' },
  { name: 'Physical Review Applied', issn: '2331-7019', publisher: 'APS' },
  { name: 'Applied Physics Letters', issn: '0003-6951', publisher: 'AIP' },
  { name: 'IEEE Journal of Selected Topics in Quantum Electronics', issn: '1077-260X', publisher: 'IEEE' },
  { name: 'IEEE Electron Device Letters', issn: '0741-3106', publisher: 'IEEE' },
];

/**
 * 实测稳定可达的出版商官方 RSS/RDF 直连源（抢先捕获刚 Online First 的正式论文）。
 */
export const PUBLISHER_FEEDS = [
  { name: 'Advanced Materials', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/15214095/most-recent' },
  { name: 'Advanced Functional Materials', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/16163028/most-recent' },
  { name: 'Advanced Optical Materials', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/21951071/most-recent' },
  { name: 'Small', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/16136829/most-recent' },
  { name: 'Advanced Science', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/21983844/most-recent' },
  { name: 'Laser & Photonics Reviews', publisher: 'Wiley', url: 'https://onlinelibrary.wiley.com/feed/18638899/most-recent' },
  { name: 'Optica', publisher: 'Optica', url: 'https://opg.optica.org/rss/optica_feed.xml' },
  { name: 'Optics Express', publisher: 'Optica', url: 'https://opg.optica.org/rss/opex_feed.xml' },
  { name: 'Photonics Research', publisher: 'Optica', url: 'https://opg.optica.org/rss/prj_feed.xml' },
  { name: 'Physical Review Letters', publisher: 'APS', url: 'https://feeds.aps.org/rss/recent/prl.xml' },
  { name: 'Physical Review Applied', publisher: 'APS', url: 'https://feeds.aps.org/rss/recent/prapplied.xml' },
  { name: 'Science', publisher: 'AAAS', url: 'https://www.science.org/action/showFeed?type=etoc&feed=rss&jc=science' },
  { name: 'Science Advances', publisher: 'AAAS', url: 'https://www.science.org/action/showFeed?type=etoc&feed=rss&jc=sciadv' },
];

/**
 * arXiv 专用检索式（原生 arXiv 语法，不走上面三条短语）。
 *
 * 原因：arXiv 的 `all:"…"` 是**严格相邻**匹配，单复数与连字符都会漏。实测（2026-10-16 探针）：
 *   all:"quantum dot light-emitting diode"      → 总命中 20，最新 2026-03-24
 *   all:"QD-LED quantum dot display"            → 总命中 0
 *   all:"quantum dot electroluminescence device"→ 总命中 0
 * 换成下面「字段限定 + 布尔组合」后：
 *   all:"quantum dot" AND all:"light-emitting"                → 115
 *   abs:"quantum dot" AND (electroluminescence|electroluminescent) → 30
 *   abs:"quantum dot" AND (QLED|quantum dot LED)              → 17
 * 命中量提升一个量级，同时仍锁定量子点 + 发光/器件语义（相关性闸门会再筛一遍）。
 */
export const ARXIV_QUERIES = [
  'all:"quantum dot" AND all:"light-emitting"',
  'abs:"quantum dot" AND (abs:electroluminescence OR abs:electroluminescent)',
  'abs:"quantum dot" AND (abs:QLED OR abs:"quantum dot LED")',
];

/** arXiv 分类：材料科学 / 介观物理 / 应用物理 / 光学，覆盖量子点器件的主要投稿方向 */
export const ARXIV_CATEGORIES = [
  'cond-mat.mtrl-sci',
  'cond-mat.mes-hall',
  'physics.app-ph',
  'physics.optics',
];

/** Semantic Scholar 批量端点一次最多 500 个 id */
export const S2_BATCH_SIZE = 500;
/** Semantic Scholar 未带 key 时是共享限流（约 1 req/s），必须自己节流 */
export const S2_DELAY_MS = 1100;
/** arXiv 官方要求的抓取间隔（同一连接不要连续快打） */
export const ARXIV_DELAY_MS = 3000;
/** 每个检索型数据源最多翻多少页 */
export const MAX_SOURCE_PAGES = 3;
/** 每个关键词最多取多少条（Crossref rows / S2 bulk 每次返回量） */
export const SOURCE_PAGE_ROWS = 100;

/**
 * 预印本 / 仓储 / 会议集的 DOI 前缀：即使某篇被标成 journal-article，只要 DOI 是这些前缀也不收。
 * 10.48550 arXiv, 10.5281 Zenodo, 10.2139 SSRN, 10.1101 bioRxiv/medRxiv, 10.31219 OSF,
 * 10.13140 ResearchGate, 10.21203 Research Square, 10.26434 ChemRxiv, 10.20944 Preprints.org,
 * 10.22541 Authorea, 10.36227 TechRxiv, 10.31224 engrXiv, 10.33774 Cambridge Open Engage,
 * 10.6084 Figshare, 10.5445/ir/ KITopen, 10.82444/warw. Warwick repo, 10.1051/epjconf EPJ Conf.
 */
export const PREPRINT_DOI_PREFIXES = [
  '10.48550/arxiv.',
  '10.5281/zenodo.',
  '10.2139/ssrn.',
  '10.1101/',
  '10.31219/osf.io',
  '10.13140/rg.',
  '10.21203/rs.',
  '10.26434/chemrxiv',
  '10.20944/preprints',
  '10.22541/au.',
  '10.36227/techrxiv',
  '10.31224/',
  '10.33774/coe',
  '10.6084/m9.figshare',
  '10.5445/ir/',
  '10.82444/warw.',
  '10.1051/epjconf',
  '10.1117/12.',
];

/** LLM */
export const LLM_CONCURRENCY = 4;
export const LLM_MAX_RETRIES = 3;
export const LLM_MAX_TOKENS = 900;
export const LLM_TEMPERATURE = 0.2;
export const DEFAULT_MODEL = 'deepseek-chat';
export const DEFAULT_BASE_URL = 'https://api.deepseek.com';

/** 界面上「只看高创新」的阈值 */
export const HIGH_NOVELTY_THRESHOLD = 4;

/* ------------------------------------------------------------------ *
 * 相关性词表
 * 闸门逻辑：必须同时命中「量子点证据」和「器件证据」；
 * 命中噪音词且没有强器件证据时丢弃。
 * ------------------------------------------------------------------ */

const re = (pattern) => new RegExp(pattern, 'i');

/** 量子点证据：命中任意一条即算 */
export const QD_CORE_PATTERNS = [
  { id: 'quantum-dot', re: re(String.raw`quantum[\s._-]?dots?\b`) },
  { id: 'qd-abbrev', re: re(String.raw`\bQDs?\b`) },
  { id: 'qled', re: re(String.raw`\bQD[\s-]?LEDs?\b`) },
  { id: 'qled-word', re: re(String.raw`\bQLEDs?\b`) },
  { id: 'qd-device-abbrev', re: re(String.raw`\bQD(IP|SC|FET|LED|photodetector)s?\b`) },
  { id: 'nanocrystal', re: re(String.raw`\bnanocrystals?\b`) },
  { id: 'nanoplatelet', re: re(String.raw`\bnanoplatelets?\b|\bNPLs?\b`) },
];

/**
 * 碳点（carbon dots）不是量子点，属于另一类材料。
 * 先把这些短语从文本中抹掉，再做量子点判定，
 * 这样「carbon quantum dots」就不会被误判成 quantum dots。
 * 注意：故意不包含 `\bCDs\b` —— 大小写不敏感会误伤「CdS」这种量子点材料。
 */
export const CARBON_DOT_PATTERNS = [
  re(String.raw`carbon\s+(nano)?dots?\b`),
  re(String.raw`carbon\s+quantum\s+dots?\b`),
  re(String.raw`graphene\s+quantum\s+dots?\b`),
  re(String.raw`carbonized\s+\w*\s*dots?\b`),
  re(String.raw`\bCQDs?\b`),
];

/**
 * 弱量子点证据：只有在「摘要缺失」时才用来兜底。
 * 实测场景：「Optically Active Single Hole Spin in ZnSe」这类论文标题里
 * 不出现 quantum dot 字样，但材料体系 + 强器件信号足以判定它属于本领域。
 * 不做全局启用，否则钙钛矿太阳能电池等大批论文会被误收。
 */
export const QD_WEAK_PATTERNS = [
  { id: 'material',
    re: re(String.raw`\bCdSe\b|\bCdS\b|\bCdTe\b|\bZnSe\b|\bZnS\b|\bZnTe\b|\bInP\b|\bInAs\b|\bPbS\b|\bPbSe\b|\bPbTe\b|\bHgTe\b|\bCuInS2\b|\bAgInS2\b|\bCsPb\w+|\bGaSb\b|\bInSb\b`) },
  { id: 'photophysics',
    re: re(String.raw`blinking|\btrions?\b|charged exciton|exciton fine structure|single[\s-]?emitter|single[\s-]?dot|photon statistics|antibunching`) },
];

/** 器件证据。strong=true 表示这是明确的器件/应用信号。 */
export const DEVICE_PATTERNS = [
  { id: 'led', strength: 'strong', directions: ['display'],
    re: re(String.raw`\bLEDs?\b|light[\s-]?emitting|electroluminesc`) },
  { id: 'display', strength: 'strong', directions: ['display'],
    re: re(String.raw`\bdisplays?\b|backlight|color conversion|downconversion|micro[\s-]?LED`) },
  { id: 'laser', strength: 'strong', directions: ['display'],
    re: re(String.raw`\blasers?\b|\blasing\b|optical gain|amplified spontaneous emission|\bASE\b`) },
  { id: 'photodetector', strength: 'strong', directions: ['detection'],
    re: re(String.raw`photodetector|\bdetectors?\b|photodiode|phototransistor|photoconduct|photocurrent|responsivity|detectivity|image sensor|\bimagers?\b|\bfocal[\s-]plane`) },
  { id: 'photovoltaic', strength: 'strong', directions: ['detection'],
    re: re(String.raw`photovolta|solar cells?`) },
  { id: 'transistor', strength: 'strong', directions: ['materials'],
    re: re(String.raw`\btransistors?\b|\bFETs?\b|\bTFTs?\b`) },
  { id: 'quantum-info', strength: 'strong', directions: ['quantuminfo'],
    re: re(String.raw`\bqubits?\b|single[\s-]?photon|spin qubit|spinqubit|entangle|quantum comput|\bCoulomb blockade|coherence time|electron spin|hole spin|spin[\s-]?orbit|valleytronic`) },
  { id: 'emitter', strength: 'weak', directions: ['display'],
    re: re(String.raw`\bemitters?\b|\bluminescence|photoluminescence|quantum yield|\bEL\b|\bPL\b|\bEQE\b`) },
  { id: 'sensor', strength: 'weak', directions: ['detection'],
    re: re(String.raw`\bsensors?\b|\bsensing\b|\bdetection\b|\bimaging\b|\bSWIR\b|\bNIR\b|infrared`) },
];

/**
 * 「量子点发光二极管（QD-LED）」聚焦词表 —— 本站的主方向。
 * strong 命中任意一条即认定为 QD-LED 论文；
 * supporting 只做辅助：必须至少两条同时命中，才算 QD-LED
 * （避免「用 LED 灯照射样品」这类光电探测/光伏论文被误判，实测这类论文摘要里确实会出现 LED 字样）。
 * 注意：匹配前文本已经过 normalizeText 归一化，所以这里统一用 ASCII 连字符。
 */
export const QLED_STRONG_PATTERNS = [
  { id: 'qled-acronym',
    re: re(String.raw`\bQD[\s-]?LEDs?\b|\bQ-?LEDs?\b|quantum[\s._-]?dots?[\s-]?(?:LEDs?\b|light[\s-]emitting)`) },
  { id: 'led-phrase',
    re: re(String.raw`light[\s-]emitting\s+diodes?`) },
  { id: 'electroluminescence',
    re: re(String.raw`electroluminesc|electro[\s-]?luminesc`) },
];

export const QLED_SUPPORTING_PATTERNS = [
  { id: 'led-word', re: re(String.raw`\bLEDs?\b`) },
  { id: 'microdisplay', re: re(String.raw`\bmicro-?displays?\b`) },
  { id: 'el-metrics',
    re: re(String.raw`\bluminance\b|\bcd\s*\/\s*A\b|current efficiency|turn[\s-]on voltage|roll[\s-]off|\bT50\b|\bT95\b|device lifetime|operational lifetime`) },
  { id: 'el-stack',
    re: re(String.raw`hole transport|electron transport|\bHTL\b|\bETL\b|charge balance|emission layer|electron[\s-]hole recombination`) },
];

/** 噪音：命中且没有强器件证据时丢弃 */
export const NOISE_PATTERNS = [
  { id: 'bio-medical',
    re: re(String.raw`theranostic|drug delivery|targeted delivery|bioimag|biomedic|antibacterial|antimicrobial|\bcancer\b|tumou?r|carcinoma|cytotoxic|in vitro|in vivo|photothermal|wound healing|tissue repair|immuno|bacteri|cellular uptake|biocompat|antioxidant|scaveng|biological matrices|physiological`) },
  { id: 'chem-sensing',
    re: re(String.raw`fluorescent\s+(probe|sensors?|detection)|ratiometric|colorimetric|chemodosimeter|naked[\s-]eye|smartphone[\s-]assisted|selective\s+[\w\s-]{0,24}?(detection|sensing|determination)|\bLOD\b|detection limit|test strips?|\bprobe for\b|\bsensing platform\b|\bsensors?\b|\bsensing\b|ultrasensitive|\bassay\b|analyte|\bvitamin|cysteine|glutathione|dopamine|\bglucose\b|pesticide|antibiotic|food samples?|water samples?|real samples?`) },
  { id: 'cellular-automata',
    re: re(String.raw`cellular automata`) },
  { id: 'unrelated-physics',
    re: re(String.raw`Kronig[\s.]{0,2}Penney|microcanonical|thermodynamic beta|VCSEL|DFB laser`) },
];

/** 「材料与合成」方向的补充证据 */
export const MATERIALS_PATTERNS = [
  re(String.raw`\bsynthes[ie]|\bligand|passivation|doping|dopant|nucleation|epitax|core[\s/-]?shell|alloy|encapsulat|photostability|precursor|surface chemistry|colloidal|self[\s-]?assembl`),
];

/** 界面上的方向定义。id 必须与上面 directions 里的取值一致。第一个是本站主方向。 */
export const DIRECTIONS = [
  { id: 'qled', label: '量子点发光二极管', color: '#e11d48' },
  { id: 'display', label: '显示与发光', color: '#f59e0b' },
  { id: 'detection', label: '光电探测与光伏', color: '#10b981' },
  { id: 'quantuminfo', label: '量子信息器件', color: '#6366f1' },
  { id: 'materials', label: '材料与合成', color: '#ec4899' },
];

export const DIRECTION_IDS = DIRECTIONS.map((d) => d.id);

/** 名字里带这些的「期刊」其实是预印本/仓储/会议集，打上 preprint 标记并拦在见刊闸门外 */
export const PREPRINT_SOURCE_HINTS = [
  'arxiv', 'zenodo', 'research square', 'researchsquare', 'ssrn', 'biorxiv',
  'medrxiv', 'chemrxiv', 'preprints.org', 'osf', 'pubmed', 'repository',
  'researchgate', 'authorea', 'techrxiv', 'engrxiv', 'figshare',
  'doaj (', 'kitopen', 'university of ', 'epj web of conferences',
  'proceedings of ', 'springer link (',
];
