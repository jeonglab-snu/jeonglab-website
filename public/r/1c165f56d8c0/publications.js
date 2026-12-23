(() => {
  const recentList = document.querySelector('#recent-papers');
  const olderList = document.querySelector('#older-papers');
  const status = document.querySelector('#publication-status');
  const summary = document.querySelector('#publication-summary');
  const details = document.querySelector('#older-publications');
  if (!recentList || !olderList) return;

  const isDomestic = work => Boolean(work.isDomestic)
    || /한국|Korean|Science Journal|현장과학교육/i.test(work.primary_location?.source?.display_name || '')
    || /10\.(14697|15737|22251|52618)\//i.test(work.doi || '');
  const makeCard = work => {
    const article = document.createElement('article');
    article.className = 'paper';
    const year = document.createElement('div');
    year.className = 'paper-year';
    year.textContent = work.publication_year || '연도 미상';
    const main = document.createElement('div');
    main.className = 'paper-main';
    const title = document.createElement('h3');
    title.textContent = String(work.title || '제목 정보 없음').trim();
    const source = work.primary_location?.source?.display_name || work.primary_location?.raw_source_name || '학술지 정보 미상';
    const biblio = work.biblio || {};
    let volume = biblio.volume || '';
    if (volume && biblio.issue) volume += `(${biblio.issue})`;
    const pages = biblio.first_page && biblio.last_page && biblio.first_page !== biblio.last_page
      ? `${biblio.first_page}–${biblio.last_page}` : (biblio.first_page || '');
    const meta = document.createElement('p');
    meta.className = 'paper-meta';
    meta.textContent = work.biblioText || [source, volume, pages].filter(Boolean).join(', ');
    const authors = document.createElement('p');
    authors.className = 'paper-authors';
    authors.textContent = work.authorsText || (work.authorships || []).map(author => author.raw_author_name || author.author?.display_name).filter(Boolean).join(', ');
    const footer = document.createElement('div');
    footer.className = 'paper-footer';
    const kind = document.createElement('span');
    kind.className = isDomestic(work) ? 'kind-badge' : 'kind-badge intl';
    kind.textContent = isDomestic(work) ? '국내학술지' : '국제학술지';
    footer.append(kind);
    // 게재년월(정대홍 교수 요청, 2026-12-23): 권·호 게재년월, 아직 권·호가 없으면 온라인 선공개일에 '온라인' 표시
    if (work.published) {
      const [y, m] = String(work.published).split('-');
      const date = document.createElement('span');
      date.className = work.publishedOnline ? 'date-badge online' : 'date-badge';
      date.textContent = `${work.publishedOnline ? '온라인 선공개' : '게재'} ${y}년${m ? ` ${Number(m)}월` : ''}`;
      date.title = work.publishedOnline ? '권·호 게재 전 온라인으로 먼저 공개된 날짜' : '학술지 권·호 게재년월';
      footer.append(date);
    }
    const citation = document.createElement('a');
    citation.className = 'citation-link';
    citation.href = work.citationUrl || work.id || '#';
    citation.target = '_blank';
    citation.rel = 'noopener noreferrer';
    const citationCount = work.cited_by_count;
    const database = work.citationDatabase || 'OpenAlex';
    const hasCitationCount = citationCount !== null && citationCount !== undefined
      && citationCount !== '' && Number.isFinite(Number(citationCount));
    citation.textContent = hasCitationCount
      ? `${database} 피인용 ${Number(citationCount).toLocaleString('ko-KR')}회`
      : '피인용 N.A.';
    citation.setAttribute('aria-label', hasCitationCount
      ? `${database} 기준 피인용 ${citationCount}회`
      : `${database} 기준 피인용 횟수 확인 불가 (N.A.)`);
    footer.append(citation);
    const doi = work.doi;
    const paperUrl = doi || work.paperUrl || work.primary_location?.landing_page_url;
    if (paperUrl) {
      const link = document.createElement('a');
      link.className = 'doi-link';
      link.href = paperUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = doi ? `DOI ${doi.replace(/^https?:\/\/doi.org\//, '')}` : '서지 정보';
      footer.append(link);
    }
    main.append(title, meta, authors, footer);
    article.append(year, main);
    if (work.published) article.dataset.published = work.published;
    return article;
  };
  // 연도 칸은 게재년월의 연도(권·호, 없으면 온라인 선공개)를 따릅니다. 게재년월이 없으면 목록의 연도.
  const yearOf = record => (record.published ? Number(String(record.published).slice(0, 4)) : record.year);
  const toKciWork = record => ({
    id: record.url, citationUrl: record.url, paperUrl: record.url,
    title: record.title, publication_year: yearOf(record),
    doi: record.doi ? `https://doi.org/${record.doi}` : '',
    cited_by_count: record.citations, citationDatabase: 'KCI',
    isDomestic: true, biblioText: record.venue,
    authorsText: record.authors, published: record.published, publishedOnline: record.publishedOnline === true,
    primary_location: {source:{display_name:record.venue, type:'journal', listed_in:['KCI']}, landing_page_url:record.url}
  });
  // 유혜선 2013 『교원교육』 30(3): 국문 제목 기록(W3189331562, 서지 없음)은 영문 기록(W2604605224, DOI 있음)과 같은 논문.
  // 정대홍 2018 현장과학교육 12(3) 용해도 측정 실험: 서지 없는 OpenAlex 기록(W3182747730)은 KCI 기록(DOI 있음)과 같은 논문.
  const SAME_WORK_DUPLICATES = new Set(['W3189331562', 'W3182747730']);
  const render = works => {
    const unique = new Map();
    for (const work of works) {
      const key = work.doi?.toLowerCase().replace(/^https?:\/\/doi.org\//, '')
        || `${(work.title || '').toLocaleLowerCase().replace(/[\s\p{P}]/gu,'')}|${work.publication_year}`;
      if (!unique.has(key) || (work.citationDatabase === 'KCI' && unique.get(key).citationDatabase !== 'KCI')) unique.set(key, work);
    }
    // 같은 논문이 국문(KCI)·영문(OpenAlex) 제목으로 따로 잡히는 경우: 같은 해·권·시작 쪽이면 하나로(KCI 우선).
    const volPage = work => {
      const b = work.biblio;
      if (b?.volume && b?.first_page) return `${work.publication_year}|${b.volume}|${b.first_page}`;
      const m = String(work.biblioText || '').match(/,\s*(\d+)(?:\([^)]*\))?,\s*(\d+)\s*[–-]/);
      return m ? `${work.publication_year}|${m[1]}|${m[2]}` : '';
    };
    const byVolPage = new Map();
    for (const [key, work] of [...unique]) {
      const vp = isDomestic(work) ? volPage(work) : '';
      if (!vp) continue;
      const prev = byVolPage.get(vp);
      if (!prev) { byVolPage.set(vp, key); continue; }
      const keepNew = work.citationDatabase === 'KCI' && unique.get(prev).citationDatabase !== 'KCI';
      unique.delete(keepNew ? prev : key);
      if (keepNew) byVolPage.set(vp, key);
    }
    // 서지 정보가 없어 위 방법으로 못 합치는 국문·영문 중복 기록(사람이 확인한 것): OpenAlex 작업 ID로 뺌.
    for (const [key, work] of [...unique]) if (SAME_WORK_DUPLICATES.has(String(work.id || '').replace('https://openalex.org/', ''))) unique.delete(key);
    const all = [...unique.values()].sort((a,b) => (b.publication_year || 0) - (a.publication_year || 0) || (a.title || '').localeCompare(b.title || ''));
    const cutoff = new Date().getFullYear() - 2;
    const recent = all.filter(work => Number(work.publication_year) >= cutoff);
    const older = all.filter(work => Number(work.publication_year) < cutoff);
    recentList.replaceChildren(...recent.map(makeCard));
    olderList.replaceChildren(...older.map(makeCard));
    const domesticCount = all.filter(isDomestic).length;
    summary.textContent = `최근 3년 ${recent.length}건 · 국내 학술지 ${domesticCount}건 · 최근 5년 전체 ${all.length}건`;
    details.querySelector('summary').textContent = `최근 5년 전체 논문 (${all.length}건)`;
    if (!recent.length) document.querySelector('.recent-heading').hidden = true;
    return {all, domesticCount};
  };
  const curatedCitationByTitle = new Map([...document.querySelectorAll('.paper')].map(card => {
    const title = card.querySelector('h3')?.textContent || '';
    const link = card.querySelector('.citation-link');
    const match = link?.textContent.match(/(?:피인용\s*)?(\d[\d,]*)회/);
    const db = link?.textContent.match(/^(KCI|Google Scholar|OpenAlex|OUCI|Taylor & Francis)/)?.[1];
    return [title.toLocaleLowerCase(), link && match ? { count: Number(match[1].replace(/,/g,'')), database: db || '', url: link.href } : null];
  }).filter(([, value]) => value));
  const indexedCitationByTitle = new Map([...(window.LEE_INTERNATIONAL_PUBLICATIONS || []), ...(window.INTERNATIONAL_PUBLICATIONS || [])].map(record => {
    const hasCount = record.citations !== null && record.citations !== undefined && record.citations !== '' && Number.isFinite(Number(record.citations));
    return [String(record.title || '').toLocaleLowerCase(), {
      count: hasCount ? Number(record.citations) : null,
      database: record.citationDatabase || 'Google Scholar',
      url: record.citationUrl || record.url || '#'
    }];
  }));
  const applyCuratedCitation = work => {
    const title = String(work.title || '').toLocaleLowerCase();
    const indexed = indexedCitationByTitle.get(title);
    if (indexed) return { ...work, cited_by_count: indexed.count, citationDatabase: indexed.database, citationUrl: indexed.url };
    const saved = curatedCitationByTitle.get(title);
    if (saved) return { ...work, cited_by_count: saved.count, citationDatabase: saved.database || work.citationDatabase, citationUrl: saved.url };
    return work;
  };
  const kciWorks = (window.KCI_PUBLICATIONS || []).map(toKciWork);
  const load = async () => {
    try {
      const authorId = document.querySelector('.publication-section')?.dataset.openalexAuthor;
      if (!authorId) throw new Error('OpenAlex 저자 ID가 설정되지 않았습니다.');
      const base = `https://api.openalex.org/works?filter=authorships.author.id:${encodeURIComponent(authorId)}&per-page=100&sort=publication_year:desc`;
      const snapshotWorks = window.OPENALEX_SNAPSHOT?.works?.[authorId];
      const pages = snapshotWorks ? [{results: snapshotWorks}] : await Promise.all([1, 2, 3].map(async page => {
        const response = await fetch(`${base}&page=${page}`);
        if (!response.ok) throw new Error(`OpenAlex 응답 오류 ${response.status}`);
        return response.json();
      }));
      const indexed = pages.flatMap(page => page.results || []).filter(work =>
        ['article', 'review'].includes(work.type)
        && work.primary_location?.source?.type === 'journal'
        && !work.is_paratext
        && !/^(correction|erratum|corrigendum):/i.test(work.title || '')
      );
      const {all, domesticCount} = render([...kciWorks, ...indexed.map(applyCuratedCitation)]);
      status.textContent = `KCI 확인 국내 논문 ${kciWorks.length}건과 OpenAlex 연결 학술지 논문·리뷰${snapshotWorks ? `(${window.OPENALEX_SNAPSHOT.date} 조회 스냅샷)` : ''}를 합쳐 ${all.length}건을 표시합니다. 중복은 DOI·제목 기준으로 합쳤으며, 피인용 수는 표시된 데이터베이스 기준입니다.`;
      document.dispatchEvent(new CustomEvent('publications:rendered', {detail: {sourceWorks: indexed}}));
    } catch (error) {
      const cutoff = new Date().getFullYear() - 2;
      const existingTitles = new Set([...document.querySelectorAll('.paper-main h3')].map(node => node.textContent.toLocaleLowerCase()));
      const internationalWorks = (window.INTERNATIONAL_PUBLICATIONS || window.LEE_INTERNATIONAL_PUBLICATIONS || []).map(record => ({
        title: record.title, authorsText: record.authors, publication_year: yearOf(record),
        biblioText: record.venue, doi: record.doi ? `https://doi.org/${record.doi}` : '', paperUrl: record.url,
        citationUrl: record.citationUrl || record.url, isDomestic: record.isDomestic === true,
        cited_by_count: record.citations ?? null,
        citationDatabase: record.citationDatabase || 'OpenAlex',
        published: record.published, publishedOnline: record.publishedOnline === true
      }));
      const additional = [...internationalWorks, ...kciWorks].filter(work => !existingTitles.has(work.title.toLocaleLowerCase()));
      for (const work of additional) {
        const target = Number(work.publication_year) >= cutoff ? recentList : olderList;
        target.append(makeCard(work));
      }
      for (const list of [recentList, olderList]) {
        [...list.children].sort((a,b) => Number(b.querySelector('.paper-year')?.textContent || 0) - Number(a.querySelector('.paper-year')?.textContent || 0)
          || (b.dataset.published || '').localeCompare(a.dataset.published || ''))
          .forEach(card => list.append(card));
      }
      const allCards = [...document.querySelectorAll('.paper-list .paper')];
      const recentCount = [...recentList.querySelectorAll('.paper')].length;
      const domesticCount = [...recentList.querySelectorAll('.kind-badge'), ...olderList.querySelectorAll('.kind-badge')].filter(node => node.textContent.includes('국내')).length;
      summary.textContent = `최근 3년 ${recentCount}건 · 국내 학술지 ${domesticCount}건 · 최근 5년 전체 ${allCards.length}건`;
      details.querySelector('summary').textContent = `최근 5년 전체 논문 (${allCards.length}건)`;
      status.textContent = `KCI 확인 국내 논문 ${kciWorks.length}건과 출판사·DOI 등에서 확인한 해외 논문 ${internationalWorks.length}건을 표시합니다. 논문별로 확인된 인용 횟수를 표시하고, 확인되지 않은 값은 N.A.로 구분했습니다.`;
      document.dispatchEvent(new CustomEvent('publications:rendered', {detail: {sourceWorks: []}}));
    }
  };
  load();
})();
