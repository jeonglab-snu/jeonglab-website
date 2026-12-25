(() => {
  const section = document.querySelector('.publication-section[data-lead-profile]');
  if (!section) return;

  const slug = section.dataset.leadProfile;
  const aliases = {
    'kim-chanjong': ['김찬종', 'Chan-Jong Kim', 'Chan Jong Kim', 'Chanjong Kim'],
    'kim-heuibaik': ['김희백', 'Heui-Baik Kim', 'Heui Baik Kim', 'Heuibaik Kim', 'Hee-Baik Kim', 'Hui-Baik Kim'],
    'song-jinwoong': ['송진웅', 'Jinwoong Song', 'Jin-Woong Song', 'Jin Woong Song'],
    'yu-jaehoon': ['유재훈', 'Jaehoon Yu', 'Jae Hoon Yu', 'Jae-Hoon Yu'],
    'jeon-sanghak': ['전상학', 'Sang-Hak Jeon', 'Sang Hak Jeon', 'Sanghak Jeon'],
    'hong-hungi': ['홍훈기', 'Hun-Gi Hong', 'Hun Gi Hong', 'Hungi Hong', 'Hun-Gi. Hong'],
    'lee-gyoungho': ['이경호', 'Gyoungho Lee', 'Gyoung-Ho Lee', 'Gyoung Ho Lee'],
    'yu-junhua': ['유준화', 'Junhua Yu', 'Jun-Hua Yu', 'Yu Junhua'],
    'yoo-junhee': ['유준희', 'Jun Hee Yoo', 'Jun-Hee Yoo', 'Junhee Yoo', 'Junehee Yoo', 'June-Hee Yoo'],
    'chae-seungchul': ['채승철', 'Seung Chul Chae', 'Seung-Chul Chae', 'S. C. Chae'],
    'jo-junghyo': ['조정효', 'Junghyo Jo', 'Jung Hyo Jo', 'Jung-Hyo Jo'],
    'seok-hyojun': ['석효준', 'Hyojun Seok', 'Hyo Jun Seok', 'Hyo-Jun Seok', 'H. Seok'],
    'noh-taehee': ['노태희', 'Taehee Noh', 'Tae Hee Noh', 'Tae-Hee Noh'],
    'lee-joonkyu': ['이준규', 'Joon-Kyu Lee', 'Joon Kyu Lee', 'Joonkyu Lee'],
    'kim-jaegeun': ['김재근', 'Jae Geun Kim', 'Jae-Geun Kim', 'Jaegeun Kim'],
    'ryu-eunjin': ['류은진', 'Eunjin Ryu', 'Eun Jin Ryu', 'Eun-Jin Ryu'],
    'martin-sonya': ['마틴산야', '마틴 산야', 'Sonya Martin', 'Sonya N. Martin', 'Sonya Nichole Martin'],
    'choi-byeongak': ['최변각', 'Byeon-Gak Choi', 'Byeon Gak Choi', 'Byun Gak Choi'],
    'park-kyungae': ['박경애', 'Kyung-Ae Park', 'Kyung Ae Park', 'Kyungae Park'],
    'seo-kiweon': ['서기원', 'Ki-Weon Seo', 'Ki Weon Seo', 'Kiweon Seo', 'K. W. Seo'],
    'kwon-woojin': ['권우진', 'Woojin Kwon', 'Woo Jin Kwon'],
    'jo-duseong': ['조두성', 'Duseong S. Jo', 'Duseong Jo', 'Du-Seong Jo', 'D. S. Jo'],
    'jeong-dae-hong': ['정대홍', 'Dae Hong Jeong', 'Dae-Hong Jeong', 'Daehong Jeong'],
    'kim-jinyeong': ['김진영', 'Jin Yeong Kim', 'Jin-Yeong Kim', 'Jinyeong Kim'],
    'shim-jimin': ['심지민', 'Jimin Shim', 'Ji Min Shim', 'Ji-Min Shim'],
    'park-jinkyoon': ['박진균', 'Jin Kyoon Park', 'Jin-Kyoon Park', 'Jinkyoon Park'],
    'kwon-seungryong': ['권승룡', 'Seung-Ryong Kwon', 'Seung Ryong Kwon', 'Seungryong Kwon'],
    'shim-sooyean': ['심수연', 'Soo-Yean Shim', 'Sooyean Shim', 'Soo Yean Shim'],
    'ha-minsu': ['하민수', 'Minsu Ha', 'Min Su Ha', 'Ha Minsu'],
    'kang-hunsik': ['강훈식', 'Hunsik Kang', 'Hun Sik Kang'],
    'song-nayoon': ['송나윤', 'Nayoon Song', 'Na Yoon Song'],
    'yoon-jihyun': ['윤지현', 'Jihyun Yoon', 'Ji Hyun Yoon'],
    'baek-jongho': ['백종호', 'Jongho Baek'],
    'hyesun-you': ['유혜선', 'Hyesun You', 'Hye Sun You'],
    'kim-hyunjung': ['김현정', 'Hyunjung Kim', 'Hyun Jung Kim'],
    'kim-minhwan': ['김민환', 'Minhwan Kim', 'Min Hwan Kim'],
    'lee-gyeong-geon': ['이경건', 'Gyeonggeon Lee', 'Gyeong-Geon Lee', 'Gyeong Geon Lee'],
    'park-chulkyu': ['박철규', 'Chulkyu Park', 'Chul Kyu Park'],
    'park-jihun': ['박지훈', 'Jihun Park', 'Ji Hun Park'],
    'son-mi-hyun': ['손미현', 'Mihyun Son', 'Mi Hyun Son']
  };
  const normalizeName = value => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const ownNames = new Set((aliases[slug] || []).map(normalizeName));
  const doiKey = value => String(value || '').replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').trim().toLowerCase();
  const titleKey = (title, year) => `${String(title || '').toLocaleLowerCase().replace(/[\s\p{P}]/gu, '')}|${year}`;
  const recent = section.querySelector('#recent-papers');
  const older = section.querySelector('#older-papers');
  const allOutput = section.querySelector('[data-all-papers]');
  const leadOutput = section.querySelector('[data-lead-papers]');
  const tabs = [...section.querySelectorAll('.publication-tabs [role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const indexedWorks = new Map();

  const worksForCard = card => {
    const doi = doiKey(card.querySelector('.doi-link')?.href);
    const title = titleKey(card.querySelector('h3')?.textContent, card.querySelector('.paper-year')?.textContent);
    return {doi, title, work: indexedWorks.get(doi) || indexedWorks.get(title)};
  };
  const addEvidence = (entry, role, label, url) => {
    if (!/^https:\/\//.test(url || '')) return;
    entry.roles.add(role);
    entry.sources.set(url, label);
  };
  const rolesForCard = card => {
    const entry = {roles: new Set(), sources: new Map()};
    const {doi, title, work} = worksForCard(card);
    const kci = (window.KCI_PUBLICATIONS || []).find(record =>
      (doi && doiKey(record.doi) === doi) || titleKey(record.title, record.year) === title);
    const firstName = String(card.querySelector('.paper-authors')?.textContent || '').split(/[,，、;]/)[0].replace(/\s+(?:et al\.|외)\s*$/i, '').trim();
    const firstSource = kci?.url || (doi ? card.querySelector('.doi-link')?.href : '')
      || (work?.id ? work.id.replace('https://openalex.org/', 'https://api.openalex.org/works/') : '');
    if (ownNames.has(normalizeName(firstName))) addEvidence(entry, '제1저자', kci ? 'KCI' : '서지', firstSource);

    // 원문·KCI·OpenAlex에서 확인한 역할 근거(gen-roles.mjs 가 만든 파일). 키는 KCI 논문 번호 또는 DOI(둘 다 없으면 목록의 주소).
    const evidence = window.PUBLICATION_ROLE_EVIDENCE?.[slug] || {};
    const art = (kci?.url?.match(/ART\d+/) || [])[0];
    // DOI가 없는 해외 논문은 목록의 주소가 키
    const intl = !doi && !art ? (window.INTERNATIONAL_PUBLICATIONS || []).find(record => titleKey(record.title, record.year) === title) : null;
    for (const item of evidence[art] || evidence[doi] || evidence[intl?.url] || []) addEvidence(entry, item.role, item.label, item.url);
    if (work) {
      const authorship = (work.authorships || []).find(item => ownNames.has(normalizeName(item.author?.display_name)));
      const url = String(work.id || '').replace('https://openalex.org/', 'https://api.openalex.org/works/');
      if (authorship?.author_position === 'first') addEvidence(entry, '제1저자', 'OpenAlex', url);
    }
    return entry;
  };
  const cloneLeadCard = (card, entry) => {
    const copy = card.cloneNode(true);
    const footer = copy.querySelector('.paper-footer');
    if (!footer) return copy;
    for (const role of ['제1저자', '교신저자']) {
      if (!entry.roles.has(role)) continue;
      const badge = document.createElement('span');
      badge.className = 'lead-role-badge';
      badge.textContent = role;
      footer.append(badge);
    }
    for (const [url, label] of entry.sources) {
      const link = document.createElement('a');
      link.className = 'role-evidence';
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = `${label} 저자 정보`;
      footer.append(link);
    }
    return copy;
  };
  const refresh = () => {
    const cards = [...recent.querySelectorAll(':scope > .paper'), ...older.querySelectorAll(':scope > .paper')];
    allOutput.replaceChildren(...cards.map(card => card.cloneNode(true)));
    const leads = cards.flatMap(card => {
      const entry = rolesForCard(card);
      return entry.roles.size ? [cloneLeadCard(card, entry)] : [];
    });
    leadOutput.replaceChildren(...leads);
    tabs[0].textContent = `최근 3년 (${recent.querySelectorAll(':scope > .paper').length}건)`;
    tabs[1].textContent = `전체 논문 (${cards.length}건)`;
    tabs[2].textContent = `주저자 논문 (${leads.length}건)`;
  };
  const selectTab = index => {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(index));
    tab.addEventListener('keydown', event => {
      const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
      if (next === null) return;
      event.preventDefault();
      selectTab(next);
      tabs[next].focus();
    });
  });
  document.addEventListener('publications:rendered', event => {
    indexedWorks.clear();
    for (const work of event.detail?.sourceWorks || []) {
      if (work.doi) indexedWorks.set(doiKey(work.doi), work);
      indexedWorks.set(titleKey(work.display_name || work.title, work.publication_year), work);
    }
    refresh();
  });
  refresh();
})();
