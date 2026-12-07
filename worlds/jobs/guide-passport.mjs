import { readPassport, stampStop } from './journey-passport.mjs';
import { installToolFinder } from './signal-search.mjs';

installToolFinder();
const status = document.getElementById('guide-passport-status');
document.querySelectorAll('.guide-route li').forEach((row, index) => {
  const number = index + 1;
  const content = row.querySelector('div');
  const title = row.querySelector('h3').textContent;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'guide-stamp';
  function update() {
    const stamped = Object.hasOwn(readPassport(window), number);
    button.textContent = stamped ? 'Stop stamped' : 'Stamp this stop';
    button.setAttribute('aria-label', button.textContent + ' · ' + title);
    button.disabled = stamped;
  }
  button.addEventListener('click', () => {
    status.textContent = stampStop(window, number, 'guide')
      ? title + ' added to your journey passport.'
      : 'This browser could not save your stamp.';
    update();
  });
  update();
  content.append(button);
});
