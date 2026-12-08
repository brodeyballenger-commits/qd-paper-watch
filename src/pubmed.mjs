// src/pubmed.mjs
// NCBI PubMed E-utilities 检索源（免 key 可直接运行，配 NCBI_API_KEY 可提速）。
// 覆盖 Nature、Science、Nature Photonics、Nature Nanotechnology、Nature Communications、
// Science Advances、Nano Letters、ACS Nano、JACS、Advanced Materials、Small 等顶刊的正式发表论文，
// 且提供极高质量的官方完整摘要与 DOI。

import { fetchWithRetry } from './http.mjs';
import { cleanVenueDisplay } from './journal-metrics.mjs';
import { doiUrl, normalizeDoi, sleep, stripMarkup } from './util.mjs';

const BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const DELAY_MS = 400;

export const PUBMED_TERM = [
  '("quantum dot"[Title/Abstract] OR "quantum dots"[Title/Abstract] OR "QLED"[Title/Abstract] OR "QD-LED"[Title/Abstract] OR "perovskite nanocrystal"[Title/Abstract])',
  'AND',
  '("light-emitting"[Title/Abstract] OR electroluminescence[Title/Abstract] OR "LED"[Title/Abstract] OR photodetector[Title/Abstract] OR microdisplay[Title/Abstract] OR "solar cell"[Title/Abstract])',
].join(' ');

function toPubMedDate(iso) {
  return String(iso || '').replace(/-/g, '/');
}

export function buildPubMedSearchUrl({ fromDate, toDate, retmax = 120, term = PUBMED_TERM } = {}) {
  const parts = [term];
  if (fromDate) {
    const end = toDate ? toPubMedDate(toDate) : '3000/12/31';
    parts.push(`AND ${toPubMedDate(fromDate)}:${end}[pdat]`);
  }
  const params = new URLSearchParams({
    db: 'pubmed',
    retmode: 'json',
    retmax: String(retmax),
    sort: 'pub date',
    term: parts.join(' '),
  });
  if (process.env.NCBI_API_KEY) params.set('api_key', process.env.NCBI_API_KEY);
  if (process.env.CONTACT_EMAIL) params.set('email', process.env.CONTACT_EMAIL);
  return `${BASE}/esearch.fcgi?${params.toString()}`;
}

export function buildPubMedFetchUrl(pmids) {
  const params = new URLSearchParams({
    db: 'pubmed',
    retmode: 'xml',
    id: pmids.join(','),
  });
  if (process.env.NCBI_API_KEY) params.set('api_key', process.env.NCBI_API_KEY);
  if (process.env.CONTACT_EMAIL) params.set('email', process.env.CONTACT_EMAIL);
  return `${BASE}/efetch.fcgi?${params.toString()}`;
}

const MONTH_MAP = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function parsePubDate(articleXml) {
  const sec = articleXml.match(/<ArticleDate[^>]*>([\s\S]*?)<\/ArticleDate>/i)?.[1]
    || articleXml.match(/<PubDate>([\s\S]*?)<\/PubDate>/i)?.[1]
    || '';
  const year = sec.match(/<Year>(\d{4})<\/Year>/i)?.[1];
  if (!year) return null;
  const rawMonth = sec.match(/<Month>([^<]+)<\/Month>/i)?.[1]?.trim() || '01';
  const month = /^\d+$/.test(rawMonth)
    ? rawMonth.padStart(2, '0')
    : (MONTH_MAP[rawMonth.slice(0, 3).toLowerCase()] || '01');
  const day = (sec.match(/<Day>(\d{1,2})<\/Day>/i)?.[1] || '01').padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 解析 PubMed efetch XML 为标准候选记录 */
export function parsePubMedXml(xml) {
  if (!xml || typeof xml !== 'string') return [];
  const blocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/gi) || [];
  const works = [];

  for (const block of blocks) {
    const doiMatch = block.match(/<ArticleId\s+IdType="doi">([^<]+)<\/ArticleId>/i)
      || block.match(/<ELocationID\s+EIdType="doi"[^>]*>([^<]+)<\/ELocationID>/i);
    const doi = normalizeDoi(doiMatch?.[1]);
    if (!doi) continue;

    const titleRaw = block.match(/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/i)?.[1] || '';
    const title = stripMarkup(titleRaw).replace(/\.$/, '').trim();
    if (!title) continue;

    const journalRaw = block.match(/<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/i)?.[1] || '';
    const venue = cleanVenueDisplay(stripMarkup(journalRaw));
    const issn = block.match(/<ISSN[^>]*>([^<]+)<\/ISSN>/i)?.[1]?.trim() || null;

    const absParts = [];
    const absRx = /<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/gi;
    let am;
    while ((am = absRx.exec(block)) !== null) {
      const t = stripMarkup(am[1]);
      if (t) absParts.push(t);
    }
    const abstract = absParts.join(' ').trim() || null;

    const rawAuthors = [];
    const authRx = /<Author\b[^>]*>([\s\S]*?)<\/Author>/gi;
    let au;
    while ((au = authRx.exec(block)) !== null) {
      const fore = stripMarkup(au[1].match(/<ForeName>([\s\S]*?)<\/ForeName>/i)?.[1] || '');
      const last = stripMarkup(au[1].match(/<LastName>([\s\S]*?)<\/LastName>/i)?.[1] || '');
      const full = [fore, last].filter(Boolean).join(' ').trim();
      if (full) rawAuthors.push(full);
    }
    const authors = rawAuthors.slice(0, 3);
    if (rawAuthors.length > 3) authors.push('et al.');

    const pubDate = parsePubDate(block);
    const pmcId = block.match(/<ArticleId\s+IdType="pmc">(PMC\d+)<\/ArticleId>/i)?.[1] || null;

    works.push({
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
      published_source: 'pubmed',
      pub_date: pubDate,
      pub_year: pubDate ? Number(pubDate.slice(0, 4)) : null,
      oa_status: pmcId ? 'pmc' : null,
      pdf_url: pmcId ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/pdf/` : null,
      cited_by_count: 0,
      language: 'en',
      abstract,
      abstract_source: abstract ? 'pubmed' : null,
      sources: ['pubmed'],
      publication_types: ['JournalArticle'],
      openalex_id: null,
    });
  }

  return works;
}

/**
 * 检索 PubMed 近期正式发表期刊论文。
 */
export async function fetchPubMedWorks({ fromDate, toDate, log = console.log } = {}) {
  const searchUrl = buildPubMedSearchUrl({ fromDate, toDate });
  const searchData = await fetchWithRetry(searchUrl, {
    label: 'PubMed esearch',
    retries: 2,
    timeoutMs: 20000,
  });

  const ids = Array.isArray(searchData?.esearchresult?.idlist) ? searchData.esearchresult.idlist : [];
  const total = Number(searchData?.esearchresult?.count ?? ids.length) || 0;
  log(`   PubMed 报告命中 ${total} 条，拉取前 ${ids.length} 条详情`);
  if (ids.length === 0) return { works: [], total: 0 };

  const works = [];
  const chunkSize = 60;
  for (let i = 0; i < ids.length; i += chunkSize) {
    await sleep(DELAY_MS);
    const chunk = ids.slice(i, i + chunkSize);
    const xml = await fetchWithRetry(buildPubMedFetchUrl(chunk), {
      expectJson: false,
      retries: 2,
      timeoutMs: 25000,
      headers: { Accept: 'application/xml, text/xml' },
      label: `PubMed efetch (${i + 1}-${i + chunk.length})`,
    });
    works.push(...parsePubMedXml(xml));
  }

  return { works, total };
}
