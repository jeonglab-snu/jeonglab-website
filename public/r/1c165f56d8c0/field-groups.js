// 연구자 기록 페이지 위쪽의 업적 탭: '과학 분야 논문' · '교육 분야 논문' · '저술·교재'(정대홍 교수 요청, 2026-12-21).
// 논문 탭은 학술연구논문 절(최근 3년·전체·주저자 보기)을 그 분야 논문만 보이게 하고, 저술·교재 탭은 저술·교재 절만 보입니다.
// 각 논문에는 국제학술지·국내학술지 배지가 붙습니다(publications.js). 분야 기준은 publication-fields.js.
// 다른 목록 스크립트(other-publication-tabs.js·jeong-publication-tabs.js) 다음, publications.js 앞에 불러옵니다.
// 탭으로 숨겨도 논문 카드는 그대로 페이지에 있어(분야 묶음 안), 서지 분석 생성기는 전과 같이 셉니다.
(() => {
  const F = window.PUBLICATION_FIELDS;
  const section = document.querySelector('.publication-section');
  if (!F || !section) return;
  const writing = document.querySelector('.writing-section');
  const venueOf = card => (card.querySelector('.paper-meta')?.textContent || '').split(/, (?=[\d(])/)[0].trim();
  const fieldOf = card => {
    if (!card.dataset.field) card.dataset.field = F.classify(card.querySelector('h3')?.textContent, venueOf(card));
    return card.dataset.field;
  };
  const isIntl = card => /국제|해외/.test(card.querySelector('.kind-badge')?.textContent || '');
  const countText = cards => {
    const intl = cards.filter(isIntl).length;
    return `${cards.length}편 (국제학술지 ${intl} · 국내학술지 ${cards.length - intl})`;
  };
  // 보기 탭 안의 논문 목록을 분야 묶음으로. 비어 있는 분야도 묶음을 두어 '논문 없음'을 보여 줍니다.
  const group = container => {
    const cards = [...container.querySelectorAll('article.paper')];
    container.replaceChildren(...F.ORDER.map(field => {
      const list = cards.filter(card => fieldOf(card) === field);
      const box = document.createElement('div');
      box.className = 'field-group';
      box.dataset.field = field;
      const head = document.createElement('h4');
      head.className = 'field-heading';
      head.innerHTML = '<span></span> <small></small>';
      head.querySelector('span').textContent = F.LABELS[field];
      head.querySelector('small').textContent = countText(list);
      const inner = document.createElement('div');
      inner.className = 'paper-list';
      inner.append(...list);
      if (!list.length) {
        const empty = document.createElement('p');
        empty.className = 'field-empty';
        empty.textContent = `이 보기에는 ${F.LABELS[field]} 논문이 없습니다.`;
        inner.append(empty);
      }
      box.append(head, inner);
      return box;
    }));
  };
  const containers = () => [...section.querySelectorAll('[role="tabpanel"] .paper-list, [role="tabpanel"] .paper-grid')]
    .filter(el => !el.closest('.field-group'));
  const allCards = () => {
    const allTab = [...section.querySelectorAll('.publication-tabs [role="tab"]')].find(tab => !tab.hidden && /전체/.test(tab.textContent));
    const allPanel = allTab && document.getElementById(allTab.getAttribute('aria-controls'));
    return allPanel ? [...allPanel.querySelectorAll('article.paper')] : [];
  };

  // 보기 탭(전체·주저자)의 건수와 요약 줄은 지금 고른 분야 논문만 셉니다(정대홍 교수 요청, 2026-12-23: 예전에는 두 분야 합계였음).
  const viewTabsAll = () => [...section.querySelectorAll('.publication-tabs [role="tab"]')];
  const relabel = () => {
    if (!current || current === 'books') return;
    for (const tab of viewTabsAll().filter(t => !t.hidden)) {
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (!panel) continue;
      const n = [...panel.querySelectorAll('article.paper')].filter(c => c.dataset.field === current).length;
      const base = (tab.dataset.baseLabel ||= tab.textContent.replace(/\s*\(\d+건\)\s*$/, '').trim());
      tab.textContent = `${F.LABELS[current]} ${/주저자/.test(base) ? '주저자 논문' : '전체 논문'} (${n}건)`;
    }
    const summary = document.getElementById('publication-summary');
    const all = allCards();
    if (summary && all.length) {
      const mine = all.filter(c => c.dataset.field === current);
      const leadTab = viewTabsAll().find(t => !t.hidden && /주저자/.test(t.textContent));
      const leadPanel = leadTab && document.getElementById(leadTab.getAttribute('aria-controls'));
      const lead = leadPanel ? [...leadPanel.querySelectorAll('article.paper')].filter(c => c.dataset.field === current).length : 0;
      summary.textContent = `${F.LABELS[current]} ${mine.length}편 (국제학술지 ${mine.filter(isIntl).length}편) · 주저자 ${lead}편 · 최근 5년 두 분야 합계 ${all.length}편`;
    }
  };

  // '최근 3년' 보기는 쓰지 않습니다(정대홍 교수 요청, 2026-12-21). 탭과 칸은 목록 스크립트가 쓰므로 지우지 않고 숨기고, '전체' 보기를 엽니다.
  const viewTabs = [...section.querySelectorAll('.publication-tabs [role="tab"]')];
  const recentTab = viewTabs.find(tab => /최근/.test(tab.textContent));
  const fullTab = viewTabs.find(tab => /전체/.test(tab.textContent));
  if (recentTab && fullTab) {
    recentTab.hidden = true;
    const recentPanel = document.getElementById(recentTab.getAttribute('aria-controls'));
    if (recentTab.getAttribute('aria-selected') === 'true') fullTab.click();
    if (recentPanel) recentPanel.hidden = true;
  }

  // 업적 탭
  const KEYS = [...F.ORDER, 'books'];
  const bar = document.createElement('div');
  bar.className = 'category-tabs';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', '업적 종류');
  const buttons = KEYS.map(key => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.id = `category-tab-${key}`;
    b.dataset.category = key;
    b.innerHTML = '<span></span><small></small>';
    b.querySelector('span').textContent = key === 'books' ? '저술·교재' : `${F.LABELS[key]} 논문`;
    bar.append(b);
    return b;
  });
  section.before(bar);
  section.id ||= 'publication-section';
  if (writing) writing.id ||= 'writing-section';
  let current = null;
  const select = (key, focus = false, remember = true) => {
    current = key;
    buttons.forEach(b => {
      const on = b.dataset.category === key;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      b.setAttribute('aria-controls', b.dataset.category === 'books' ? (writing?.id || '') : section.id);
      if (on && focus) b.focus();
    });
    section.hidden = key === 'books';
    if (writing) writing.hidden = key !== 'books';
    if (key !== 'books') section.dataset.activeField = key;
    if (remember && location.hash.slice(1) !== key) history.replaceState(null, '', `#${key}`);
    relabel();
  };
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(b.dataset.category));
    b.addEventListener('keydown', e => {
      const n = e.key === 'ArrowRight' ? (i + 1) % KEYS.length : e.key === 'ArrowLeft' ? (i + KEYS.length - 1) % KEYS.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? KEYS.length - 1 : null;
      if (n === null) return;
      e.preventDefault();
      select(KEYS[n], true);
    });
  });

  const apply = event => {
    viewTabsAll().forEach(t => { if (!/^(과학|교육) 분야 /.test(t.textContent)) delete t.dataset.baseLabel; });
    containers().forEach(group);
    const all = allCards();
    const counts = Object.fromEntries(F.ORDER.map(f => [f, all.filter(c => c.dataset.field === f)]));
    const books = writing ? writing.querySelectorAll('.writing-card').length : 0;
    buttons.forEach(b => {
      const k = b.dataset.category;
      b.querySelector('small').textContent = k === 'books' ? `${books}건` : `${counts[k].length}편`;
    });
    const summary = document.getElementById('publication-summary');
    if (summary && all.length) summary.textContent = `최근 5년(2022년 이후) ${all.length}편 (국제학술지 ${all.filter(isIntl).length}편) · `
      + F.ORDER.map(f => `${F.LABELS[f]} ${counts[f].length}편`).join(' · ');
    // 목록을 불러오기 전(카드 0편)에는 고르지 않고, 불러온 뒤에 고릅니다.
    if (!current && (all.length || event)) {
      const fromHash = location.hash.slice(1);
      // 처음에는 주소의 #science·#education·#books, 없으면 논문이 더 많은 분야
      select(KEYS.includes(fromHash) ? fromHash : F.ORDER.reduce((a, b) => (counts[b].length > counts[a].length ? b : a)), false, false);
    }
    relabel();
  };
  document.addEventListener('publications:rendered', apply);
  apply();
})();
