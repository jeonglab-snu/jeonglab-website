// 학술연구논문 목록을 '과학 분야'·'교육 분야' 묶음으로 나눠 보여 줍니다(정대홍 교수 결정, 2026-12-21).
// 각 논문에는 국제학술지·국내학술지 배지가 붙습니다(publications.js). 분류 기준은 publication-fields.js.
// 다른 목록 스크립트(other-publication-tabs.js·jeong-publication-tabs.js) 다음, publications.js 앞에 불러옵니다.
(() => {
  const F = window.PUBLICATION_FIELDS;
  const section = document.querySelector('.publication-section');
  if (!F || !section) return;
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
  const group = container => {
    const cards = [...container.querySelectorAll('article.paper')];
    const groups = F.ORDER.map(field => {
      const list = cards.filter(card => fieldOf(card) === field);
      if (!list.length) return null;
      const box = document.createElement('div');
      box.className = 'field-group';
      box.dataset.field = field;
      const head = document.createElement('h4');
      head.className = 'field-heading';
      head.innerHTML = `<span>${F.LABELS[field]}</span> <small></small>`;
      head.querySelector('small').textContent = countText(list);
      const inner = document.createElement('div');
      inner.className = 'paper-list';
      inner.append(...list);
      box.append(head, inner);
      return box;
    }).filter(Boolean);
    container.replaceChildren(...groups);
  };
  const containers = () => [...section.querySelectorAll('[role="tabpanel"] .paper-list, [role="tabpanel"] .paper-grid')]
    .filter(el => !el.closest('.field-group'));
  const apply = () => {
    containers().forEach(group);
    const allTab = [...section.querySelectorAll('[role="tab"]')].find(tab => /전체/.test(tab.textContent));
    const allPanel = allTab && document.getElementById(allTab.getAttribute('aria-controls'));
    const all = allPanel ? [...allPanel.querySelectorAll('article.paper')] : [];
    const summary = document.getElementById('publication-summary');
    if (summary && all.length) {
      summary.textContent = F.ORDER.map(f => `${F.LABELS[f]} ${all.filter(c => c.dataset.field === f).length}편`).join(' · ')
        + ` · 전체 ${all.length}편 (국제학술지 ${all.filter(isIntl).length}편)`;
    }
  };
  document.addEventListener('publications:rendered', apply);
  apply();
})();
