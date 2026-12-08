// src/journal-watch.mjs
// 主流顶级期刊 ISSN 定向监控源（基于 Crossref 官方 API）。
// 覆盖 Nature / Science / Cell / Wiley / ACS / RSC / Elsevier / Springer / Optica / APS / AIP / IEEE
// 48+ 种核心期刊，不受出版商网站反爬限制，100% 为已分配 DOI 的正式见刊期刊论文。

import { CROSSREF_DELAY_MS, WATCHED_JOURNALS } from './config.mjs';
import { CROSSREF_SELECT, mapCrossrefItem } from './crossref-works.mjs';
import { fetchWithRetry } from './http.mjs';
import { sleep } from './util.mjs';

const BATCH_SIZE = 16;

export const JOURNAL_WATCH_QUERIES = [
  'quantum dot',
  'QLED OR QD-LED OR electroluminescence',
  'perovskite nanocrystal LED',
];

/**
 * 构造 Crossref 多 ISSN 批量过滤 URL。
 * @param {object} opts
 * @param {string[]} opts.issns
 * @param {string} opts.query
 * @param {string} [opts.fromDate]
 * @param {string} [opts.toDate]
 * @param {number} [opts.rows=100]
 */
export function buildJournalWatchUrl({ issns, query, fromDate, toDate, rows = 100 } = {}) {
  const filters = ['type:journal-article'];
  for (const issn of Array.isArray(issns) ? issns : []) {
    if (issn) filters.push(`issn:${issn}`);
  }
  if (fromDate) filters.push(`from-pub-date:${fromDate}`);
  if (toDate) filters.push(`until-pub-date:${toDate}`);

  const params = new URLSearchParams({
    'query.title': query,
    filter: filters.join(','),
    rows: String(rows),
    select: CROSSREF_SELECT,
  });
  if (process.env.CONTACT_EMAIL) params.set('mailto', process.env.CONTACT_EMAIL);

  return `https://api.crossref.org/works?${params.toString()}`;
}

/** 按批切分 ISSN 清单 */
export function chunkIssns(journals = WATCHED_JOURNALS, batchSize = BATCH_SIZE) {
  const issns = [...new Set(journals.map((j) => j?.issn).filter(Boolean))];
  const batches = [];
  for (let i = 0; i < issns.length; i += batchSize) {
    batches.push(issns.slice(i, i + batchSize));
  }
  return batches;
}

/**
 * 并发/节流遍历所有顶刊 ISSN 批次与核心检索词。
 * @returns {Promise<{works: object[], total: number}>}
 */
export async function fetchWatchedJournals({
  fromDate,
  toDate,
  log = console.log,
  journals = WATCHED_JOURNALS,
  queries = JOURNAL_WATCH_QUERIES,
} = {}) {
  const batches = chunkIssns(journals);
  const byDoi = new Map();
  let totalReported = 0;

  for (let bIdx = 0; bIdx < batches.length; bIdx += 1) {
    const issns = batches[bIdx];
    for (const query of queries) {
      await sleep(CROSSREF_DELAY_MS);
      const url = buildJournalWatchUrl({ issns, query, fromDate, toDate });
      const data = await fetchWithRetry(url, {
        label: `顶刊 ISSN 批次 ${bIdx + 1}/${batches.length}「${query}」`,
        retries: 2,
      });

      totalReported += data?.message?.['total-results'] ?? 0;
      const items = Array.isArray(data?.message?.items) ? data.message.items : [];
      for (const item of items) {
        const mapped = mapCrossrefItem(item);
        if (!mapped) continue;
        mapped.sources = ['journals'];
        mapped.published = true;
        mapped.published_source = 'crossref';
        if (!byDoi.has(mapped.doi)) byDoi.set(mapped.doi, mapped);
      }
    }
  }

  log(`   主流顶刊监控覆盖 ${journals.length} 种期刊（${batches.length} 批），去重后取回 ${byDoi.size} 条`);
  return { works: [...byDoi.values()], total: totalReported };
}
