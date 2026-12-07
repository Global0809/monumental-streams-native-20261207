import { projects } from './content.mjs?v=6792089eb8';

const modal = document.getElementById('work-modal');
const header = modal.querySelector('.wm-head');
const stage = document.getElementById('wm-stage');
const thumbs = document.getElementById('wm-thumbs');
const footer = modal.querySelector('.wm-foot');
const collection = document.createElement('p');
const artwork = document.createElement('div');
const position = document.createElement('span');
let current = null;

collection.className = 'exhibit-collection';
artwork.className = 'exhibit-jacket';
artwork.setAttribute('aria-hidden', 'true');
position.className = 'exhibit-position';
position.setAttribute('aria-live', 'polite');
position.setAttribute('aria-atomic', 'true');
header.prepend(collection);
header.append(artwork);
footer.insertBefore(position, footer.querySelector('.wm-nav'));

function updateSelection() {
  if (!current) return;
  const buttons = Array.from(thumbs.querySelectorAll('button'));
  const index = buttons.findIndex(button => button.classList.contains('on'));
  if (index < 0) return;
  buttons.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === index));
    button.title = current.media[i].label;
  });
  const media = current.media[index];
  position.textContent = (index + 1).toString().padStart(2, '0') + ' / ' + buttons.length.toString().padStart(2, '0');
  position.setAttribute('aria-label', 'Exhibit ' + (index + 1) + ' of ' + buttons.length + '. ' + media.label);
}

const selectionObserver = new MutationObserver(updateSelection);
window.addEventListener('phase2:gallery', ({ detail }) => {
  selectionObserver.disconnect();
  current = detail.open ? projects.find(project => project.id === detail.id) : null;
  if (!current) return;
  modal.dataset.exhibit = current.id;
  collection.textContent = current.tag;
  artwork.style.backgroundImage = 'url("' + (current.cover.poster ?? current.cover.src) + '")';
  Array.from(thumbs.children).forEach((button, index) => {
    const item = current.media[index];
    const preview = button.querySelector('video');
    if (!preview || !item.poster) return;
    button.style.backgroundImage = 'url("' + item.poster + '")';
    preview.pause();
    preview.removeAttribute('src');
    preview.load();
    preview.remove();
  });
  selectionObserver.observe(stage, { childList: true });
  // The gallery dispatches before inserting the first item and its label.
  queueMicrotask(updateSelection);
});

