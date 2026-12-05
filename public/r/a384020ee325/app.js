const input = document.querySelector('.search input');
const cards = Array.from(document.querySelectorAll('[data-person]'));
if (input) input.addEventListener('input', () => {
  const query = input.value.trim().toLocaleLowerCase();
  cards.forEach(card => { card.hidden = !(card.dataset.person + ' ' + (card.querySelector('.paper-topics')?.textContent ?? '')).toLocaleLowerCase().includes(query); });
});
