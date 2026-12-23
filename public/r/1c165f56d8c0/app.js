const input = document.querySelector('.search input');
const cards = Array.from(document.querySelectorAll('[data-person]'));
if (input) input.addEventListener('input', () => {
  const query = input.value.trim().toLocaleLowerCase();
  cards.forEach(card => { card.hidden = !(card.dataset.person + ' ' + (card.querySelector('.fields')?.textContent ?? '')).toLocaleLowerCase().includes(query); });
});
// 연구자 카드(명함) 어디를 눌러도 연구자 기록으로 갑니다(정대홍 교수 요청, 2026-12-23). 이름은 링크이고,
// 이메일·서지 분석·연구자 기록 보기 버튼은 지금처럼 각자 열리며, 글자를 끌어 선택할 때는 이동하지 않습니다.
cards.forEach(card => {
  const record = card.querySelector('.person-link');
  if (!record) return;
  card.classList.add('clickable');
  card.addEventListener('click', event => {
    if (event.target.closest('a, button, input') || String(window.getSelection())) return;
    if (event.ctrlKey || event.metaKey) window.open(record.href, '_blank');
    else location.href = record.href;
  });
});
