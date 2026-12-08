// src/europepmc.mjs
// Europe PMC REST API 检索源（完全免费免 key）。
// 提供正式见刊期刊论文的完整摘要、被引次数与免费开放获取全文链接。

import { fetchWithRetry } from './http.mjs';
import { cleanVenueDisplay } from './journal-metrics.mjs';
import { doiUrl, normalizeDoi, stripMarkup } from './util.mjs';

const BASE = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';

export function buildEuropePmcUrl({ fromDate, toDate, pageSize = 100 } = {}) {
  const qParts = [
    '(TITLE:"quantum dot" OR TITLE:"quantum dots" OR TITLE:"QLED" OR TITLE:"QD-LED" OR TITLE:"perovskite nanocrystal")',
    'AND (light-emitting OR electroluminescence OR LED OR photodetector OR display OR "solar cell")',
    'AND NOT SRC:PPR', // 排除预印本（PPR = Preprints）
  ];
  if (fromDate) {
    const end = toDate || '2099-12-31';
    qParts.push(`AND FIRST_PDATE:[${fromDate} TO ${end}]`);
  }

  const params = new URLSearchParams({
    query: qParts.join(' '),
    format: 'json',
    resultType: 'core',
    pageSize: String(pageSize),
    sort: 'P_PDATE_D desc',
  });
  return `${BASE}?${params.toString()}`;
}

export function mapEuropePmcItem(item) {
  if (!item || item.source === 'PPR') return null;
  const doi = normalizeDoi(item.doi);
  if (!doi) return null;

  const title = stripMarkup(item.title || '').replace(/\.$/, '').trim();
  if (!title) return null;

  const venue = cleanVenueDisplay(item?.journalInfo?.journal?.title || item?.journalTitle || null);
  const issn = item?.journalInfo?.journal?.issn || item?.journalInfo?.journal?.essn || null;
  const pubDate = item?.firstPublicationDate || null;

  const rawAuthors = Array.isArray(item?.authorList?.author)
    ? item.authorList.author.map((a) => a?.fullName || [a?.firstName, a?.lastName].filter(Boolean).join(' ')).filter(Boolean)
    : (item?.authorString ? String(item.authorString).split(/,\s*/).filter(Boolean) : []);
  const authors = rawAuthors.slice(0, 3);
  if (rawAuthors.length > 3) authors.push('et al.');

  const abstract = stripMarkup(item?.abstractText || '') || null;
  const pdfUrl = item?.fullTextUrlList?.fullTextUrl?.find((u) => u?.documentStyle === 'pdf' && u?.availabilityCode === 'OA')?.url
    || (item?.pmcid ? `https://europepmc.org/articles/${item.pmcid}?pdf=render` : null);

  return {
    doi,
    doi_url: doiUrl(doi),
    title,
    authors,
    venue,
    issn_l: issn,
    publisher: null,
    source_type: 'journal',
    type: 'journal-article',
    published: true,
    published_source: 'europepmc',
    pub_date: pubDate,
    pub_year: pubDate ? Number(String(pubDate).slice(0, 4)) || null : (Number(item?.pubYear) || null),
    oa_status: item?.isOpenAccess === 'Y' ? 'oa' : null,
    pdf_url: pdfUrl,
    cited_by_count: Number(item?.citedByCount ?? 0) || 0,
    language: item?.language ?? 'en',
    abstract,
    abstract_source: abstract ? 'europepmc' : null,
    sources: ['europepmc'],
    publication_types: ['JournalArticle'],
    openalex_id: null,
  };
}

export async function fetchEuropePmcWorks({ fromDate, toDate, log = console.log } = {}) {
  const url = buildEuropePmcUrl({ fromDate, toDate });
  const data = await fetchWithRetry(url, {
    label: 'Europe PMC 检索',
    retries: 2,
    timeoutMs: 20000,
  });

  const total = Number(data?.hitCount ?? 0) || 0;
  const list = Array.isArray(data?.resultList?.result) ? data.resultList.result : [];
  const works = list.map(mapEuropePmcItem).filter(Boolean);
  log(`   Europe PMC 报告命中 ${total} 条，解析正式期刊论文 ${works.length} 条`);
  return { works, total };
}
