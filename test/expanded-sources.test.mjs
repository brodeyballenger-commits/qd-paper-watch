import test from 'node:test';
import assert from 'node:assert/strict';

import { WATCHED_JOURNALS } from '../src/config.mjs';
import { buildJournalWatchUrl, chunkIssns } from '../src/journal-watch.mjs';
import { parsePublisherFeed } from '../src/publisher-feeds.mjs';
import { buildPubMedSearchUrl, parsePubMedXml } from '../src/pubmed.mjs';
import { buildEuropePmcUrl, mapEuropePmcItem } from '../src/europepmc.mjs';
import { buildKeywordWorksUrl } from '../src/openalex.mjs';

test('journal-watch：覆盖 40+ 主流顶刊，分批构造 Crossref ISSN 过滤 URL', () => {
  assert.ok(WATCHED_JOURNALS.length >= 40, '顶刊监控清单应至少包含 40 种期刊');
  const batches = chunkIssns(WATCHED_JOURNALS, 16);
  assert.ok(batches.length >= 3);
  const url = buildJournalWatchUrl({
    issns: batches[0],
    query: 'quantum dot',
    fromDate: '2026-11-01',
    toDate: '2026-12-09',
  });
  assert.match(url, /type%3Ajournal-article/);
  assert.match(url, /issn%3A0028-0836/);
  assert.match(url, /from-pub-date%3A2026-11-01/);
  assert.match(url, /until-pub-date%3A2026-12-09/);
});

test('publisher-feeds：解析 Wiley/APS/Optica RSS/RDF 提取 DOI、标题、作者与摘要', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rdf:RDF>
    <item>
      <title><![CDATA[High-Efficiency Blue Quantum Dot Light-Emitting Diodes via Ligand Passivation]]></title>
      <prism:doi>10.1002/adma.202601234</prism:doi>
      <prism:publicationName>Advanced Materials</prism:publicationName>
      <dc:date>2026-12-05T08:00:00Z</dc:date>
      <dc:creator>Alice Chen</dc:creator>
      <dc:creator>Bob Lin</dc:creator>
      <description><![CDATA[Colloidal ZnSeTe quantum dot light-emitting diodes achieve record external quantum efficiency and operational stability under high luminance.]]></description>
    </item>
    <item>
      <title>Item Without DOI Should Be Ignored</title>
    </item>
  </rdf:RDF>`;

  const works = parsePublisherFeed(xml, { journalName: 'Advanced Materials', publisher: 'Wiley' });
  assert.equal(works.length, 1);
  assert.equal(works[0].doi, '10.1002/adma.202601234');
  assert.equal(works[0].venue, 'Advanced Materials');
  assert.equal(works[0].pub_date, '2026-12-05');
  assert.equal(works[0].published, true);
  assert.deepEqual(works[0].authors, ['Alice Chen', 'Bob Lin']);
  assert.deepEqual(works[0].sources, ['feeds']);
  assert.ok(works[0].abstract.includes('external quantum efficiency'));
});

test('pubmed：构造日期窗口检索 URL 并解析 efetch XML', () => {
  const url = buildPubMedSearchUrl({ fromDate: '2026-11-01', toDate: '2026-12-09' });
  assert.match(url, /2026%2F11%2F01%3A2026%2F12%2F09%5Bpdat%5D/);

  const xml = `<PubmedArticleSet>
    <PubmedArticle>
      <MedlineCitation>
        <Article>
          <Journal><ISSN>1749-4885</ISSN><Title>Nature photonics</Title></Journal>
          <ArticleTitle>Pure-Blue Perovskite Quantum Dot LEDs with Minimal Roll-off.</ArticleTitle>
          <Abstract><AbstractText>We report efficient blue quantum dot light-emitting diodes with high luminance.</AbstractText></Abstract>
          <AuthorList>
            <Author><LastName>Zhang</LastName><ForeName>Wei</ForeName></Author>
          </AuthorList>
          <ArticleDate><Year>2026</Year><Month>12</Month><Day>04</Day></ArticleDate>
        </Article>
      </MedlineCitation>
      <PubmedData>
        <ArticleIdList>
          <ArticleId IdType="doi">10.1038/s41566-026-09999-1</ArticleId>
          <ArticleId IdType="pmc">PMC11999999</ArticleId>
        </ArticleIdList>
      </PubmedData>
    </PubmedArticle>
  </PubmedArticleSet>`;

  const works = parsePubMedXml(xml);
  assert.equal(works.length, 1);
  assert.equal(works[0].doi, '10.1038/s41566-026-09999-1');
  assert.equal(works[0].pub_date, '2026-12-04');
  assert.equal(works[0].oa_status, 'pmc');
  assert.match(works[0].pdf_url, /PMC11999999/);
  assert.deepEqual(works[0].authors, ['Wei Zhang']);
  assert.deepEqual(works[0].sources, ['pubmed']);
});

test('europepmc：排除预印本 PPR 并映射正式发表论文与 OA PDF', () => {
  const url = buildEuropePmcUrl({ fromDate: '2026-11-01', toDate: '2026-12-09' });
  assert.match(url, /NOT\+SRC%3APPR/);

  assert.equal(mapEuropePmcItem({ source: 'PPR', doi: '10.1101/2026.01.01', title: 'Preprint' }), null);

  const mapped = mapEuropePmcItem({
    source: 'MED',
    doi: '10.1021/acsnano.6c00001',
    title: 'Core-Shell InP Quantum Dot Light-Emitting Diodes.',
    journalTitle: 'ACS Nano',
    firstPublicationDate: '2026-12-01',
    citedByCount: 4,
    isOpenAccess: 'Y',
    pmcid: 'PMC12000001',
    abstractText: 'Stable cadmium-free quantum dot electroluminescent devices.',
    authorList: { author: [{ fullName: 'Li Ming' }] },
  });

  assert.equal(mapped.doi, '10.1021/acsnano.6c00001');
  assert.equal(mapped.venue, 'ACS Nano');
  assert.equal(mapped.cited_by_count, 4);
  assert.equal(mapped.oa_status, 'oa');
  assert.deepEqual(mapped.sources, ['europepmc']);
});

test('openalex：关键词补充通道限定 type:article 与 journal 来源', () => {
  const url = buildKeywordWorksUrl({
    query: '"quantum dot" AND QLED',
    fromDate: '2026-11-01',
    toDate: '2026-12-09',
  });
  assert.match(url, /title_and_abstract\.search/);
  assert.match(url, /primary_location\.source\.type%3Ajournal/);
  assert.match(url, /type%3Aarticle/);
});
