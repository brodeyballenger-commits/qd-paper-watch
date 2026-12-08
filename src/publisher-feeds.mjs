// src/publisher-feeds.mjs
// 主流出版商官方 RSS/RDF/Atom 实时直连源（Wiley / Optica / APS / Science）。
// 用于第一时间捕获刚 Online First / Early View 的正式见刊论文，往往比第三方索引库早 1–3 周。
// 零 XML 第三方依赖，纯正则健壮解析 RSS 1.0 (RDF) / RSS 2.0 / Atom。

import { PUBLISHER_FEEDS } from './config.mjs';
import { fetchWithRetry } from './http.mjs';
import { cleanVenueDisplay } from './journal-metrics.mjs';
import { doiUrl, normalizeDoi, stripMarkup } from './util.mjs';

const DOI_IN_TEXT = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/;

function decodeCdata(text) {
  return String(text ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .trim();
}

function firstTag(block, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
    if (m && m[1] != null) return decodeCdata(m[1]);
  }
  return '';
}

function allTags(block, names) {
  const out = [];
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi');
    let m;
    while ((m = rx.exec(block)) !== null) {
      const val = stripMarkup(decodeCdata(m[1]));
      if (val) out.push(val);
    }
  }
  return out;
}

function extractDoiFromItem(block) {
  const explicit = firstTag(block, ['prism:doi', 'dc:identifier', 'id']);
  for (const candidate of [explicit, block]) {
    if (!candidate) continue;
    const cleaned = candidate.replace(/^doi:\s*/i, '').trim();
    const m = cleaned.match(DOI_IN_TEXT);
    if (m) {
      const doi = normalizeDoi(m[1].replace(/[.,;)\]]+$/, ''));
      if (doi) return doi;
    }
  }
  return null;
}

function parseIsoDate(raw) {
  if (!raw) return null;
  const iso = raw.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

/**
 * 解析任意 RSS 1.0 (RDF) / RSS 2.0 / Atom XML 文本为候选记录列表。
 * 只保留成功解析出正式 DOI 与标题的条目。
 */
export function parsePublisherFeed(xml, { journalName, publisher = null } = {}) {
  if (!xml || typeof xml !== 'string') return [];
  const blocks = xml.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)>/gi) || [];
  const works = [];
  const seen = new Set();

  for (const block of blocks) {
    const doi = extractDoiFromItem(block);
    if (!doi || seen.has(doi)) continue;
    const title = stripMarkup(firstTag(block, ['title']));
    if (!title) continue;
    seen.add(doi);

    const rawDate = firstTag(block, ['prism:publicationDate', 'dc:date', 'pubDate', 'published', 'updated']);
    const pubDate = parseIsoDate(rawDate);
    const rawDesc = firstTag(block, ['description', 'summary', 'content:encoded', 'content']);
    const abstract = stripMarkup(rawDesc);
    const venueRaw = firstTag(block, ['prism:publicationName', 'dc:source']) || journalName || null;
    const rawAuthors = allTags(block, ['dc:creator', 'author', 'name']);
    const authors = rawAuthors.slice(0, 3);
    if (rawAuthors.length > 3) authors.push('et al.');

    works.push({
      doi,
      doi_url: doiUrl(doi),
      title,
      authors,
      venue: cleanVenueDisplay(venueRaw),
      issn_l: firstTag(block, ['prism:issn', 'prism:eIssn']) || null,
      publisher,
      source_type: 'journal',
      type: 'journal-article',
      published: true,
      published_source: 'publisher-feed',
      pub_date: pubDate,
      pub_year: pubDate ? Number(pubDate.slice(0, 4)) : null,
      oa_status: null,
      pdf_url: null,
      cited_by_count: 0,
      language: 'en',
      abstract: abstract && abstract.length >= 60 ? abstract : null,
      abstract_source: abstract && abstract.length >= 60 ? 'publisher-feed' : null,
      sources: ['feeds'],
      publication_types: ['JournalArticle'],
      openalex_id: null,
    });
  }

  return works;
}

/**
 * 并发拉取全部出版商官方 Feed（单个期刊超时或失败不影响其他期刊）。
 */
export async function fetchPublisherFeeds({ fromDate, log = console.log, feeds = PUBLISHER_FEEDS } = {}) {
  const byDoi = new Map();
  let okCount = 0;
  let failCount = 0;

  const settled = await Promise.allSettled(
    feeds.map(async (feed) => {
      const xml = await fetchWithRetry(feed.url, {
        expectJson: false,
        retries: 1,
        timeoutMs: 15000,
        headers: { Accept: 'application/rss+xml, application/rdf+xml, application/xml, text/xml' },
        label: `官方 Feed「${feed.name}」`,
      });
      return { feed, items: parsePublisherFeed(xml, { journalName: feed.name, publisher: feed.publisher }) };
    }),
  );

  for (const res of settled) {
    if (res.status !== 'fulfilled') {
      failCount += 1;
      continue;
    }
    okCount += 1;
    for (const item of res.value.items) {
      if (fromDate && item.pub_date && item.pub_date < fromDate) continue;
      if (!byDoi.has(item.doi)) byDoi.set(item.doi, item);
    }
  }

  log(`   出版商官方 Feed：${okCount}/${feeds.length} 本期刊连通（失败 ${failCount}），取回 ${byDoi.size} 篇近期见刊`);
  if (okCount === 0 && feeds.length > 0) {
    throw new Error('所有出版商官方 Feed 均未能连通');
  }

  return { works: [...byDoi.values()], total: byDoi.size };
}
