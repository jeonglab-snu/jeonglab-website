(() => {
  const section = document.querySelector('.publication-section[data-openalex-author="A5006933139"]');
  if (!section) return;

  const recent = section.querySelector('#recent-papers');
  const older = section.querySelector('#older-papers');
  const allOutput = section.querySelector('#jeong-all-papers');
  const leadOutput = section.querySelector('#jeong-lead-papers');
  const tabs = [...section.querySelectorAll('.publication-tabs [role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const authorId = 'https://openalex.org/A5006933139';
  let indexedWorks = [];

  const doiKey = value => String(value || '').replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').trim().toLowerCase();
  const titleKey = (title, year) => `${String(title || '').toLocaleLowerCase().replace(/[\s\p{P}]/gu, '')}|${year}`;
  const roleByDoi = new Map();
  const roleByTitle = new Map();
  const addRole = (doi, title, year, role, label, url) => {
    const entry = doi ? (roleByDoi.get(doi) || {roles: new Set(), sources: new Map()})
      : (roleByTitle.get(titleKey(title, year)) || {roles: new Set(), sources: new Map()});
    entry.roles.add(role);
    entry.sources.set(url, label);
    if (doi) roleByDoi.set(doi, entry);
    else roleByTitle.set(titleKey(title, year), entry);
  };

  // These four roles were checked against OpenAlex on 2026-11-23 and keep the static fallback useful.
  const staticCorresponding = {
    '10.1016/j.dyepig.2026.113786': 'W7153438672',
    '10.1002/jrs.6843': 'W4410825190',
    '10.1021/acs.analchem.4c00772': 'W4399359636',
    '10.1039/d4ra00476k': 'W4396533500'
  };

  const collectRoles = () => {
    roleByDoi.clear();
    roleByTitle.clear();
    for (const [doi, workId] of Object.entries(staticCorresponding)) {
      addRole(doi, '', '', '교신저자', 'OpenAlex', `https://api.openalex.org/works/${workId}`);
    }
    for (const record of window.KCI_PUBLICATIONS || []) {
      if (String(record.authors || '').split(/[,，、;]/)[0].trim() === '정대홍') {
        addRole(doiKey(record.doi), record.title, record.year, '제1저자', 'KCI', record.url);
      }
    }
    for (const work of indexedWorks) {
      const authorship = (work.authorships || []).find(item => item.author?.id === authorId);
      if (!authorship) continue;
      const doi = doiKey(work.doi);
      const url = String(work.id || '').replace('https://openalex.org/', 'https://api.openalex.org/works/');
      if (!url.startsWith('https://api.openalex.org/works/')) continue;
      if (authorship.author_position === 'first') addRole(doi, work.display_name, work.publication_year, '제1저자', 'OpenAlex', url);
      if (authorship.is_corresponding === true) addRole(doi, work.display_name, work.publication_year, '교신저자', 'OpenAlex', url);
    }
  };

  const cardRole = card => {
    const doi = doiKey(card.querySelector('.doi-link')?.href);
    if (doi && roleByDoi.has(doi)) return roleByDoi.get(doi);
    return roleByTitle.get(titleKey(card.querySelector('h3')?.textContent, card.querySelector('.paper-year')?.textContent));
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
    collectRoles();
    const cards = [...recent.querySelectorAll(':scope > .paper'), ...older.querySelectorAll(':scope > .paper')];
    allOutput.replaceChildren(...cards.map(card => card.cloneNode(true)));
    const leadCards = cards.flatMap(card => {
      const entry = cardRole(card);
      return entry ? [cloneLeadCard(card, entry)] : [];
    });
    leadOutput.replaceChildren(...leadCards);
    section.querySelector('#jeong-tab-recent').textContent = `최근 3년 (${recent.querySelectorAll(':scope > .paper').length}건)`;
    section.querySelector('#jeong-tab-all').textContent = `전체 논문 보기 (${cards.length}건)`;
    section.querySelector('#jeong-tab-lead').textContent = `주저자 논문 보기 (${leadCards.length}건)`;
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
    indexedWorks = event.detail?.sourceWorks || [];
    refresh();
  });
  refresh();
})();
