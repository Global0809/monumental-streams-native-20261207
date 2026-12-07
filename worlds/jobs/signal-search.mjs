import { destinations } from './signal-catalog.mjs';

let initialized = false;

export function installToolFinder() {
  if (initialized) return;
  initialized = true;
  let dialog;
  let input;
  let results;
  let status;
  let matches = [];
  let active = 0;
  let returnFocus;
  const searchable = Object.values(destinations).map(([name, url, detail]) => ({ name, url, detail, label: normalized(name + ' ' + detail) }));

  function normalized(value) {
    return value.toLocaleLowerCase('en-GB').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  }

  function select(position) {
    active = position;
    for (const [index, row] of [...results.children].entries()) {
      row.setAttribute('aria-selected', String(index === active));
    }
    if (matches.length) input.setAttribute('aria-activedescendant', 'signal-search-option-' + active);
    else input.removeAttribute('aria-activedescendant');
  }

  function render() {
    const words = normalized(input.value).trim().split(/\s+/).filter(Boolean);
    matches = searchable.filter(tool => words.every(word => tool.label.includes(word)));
    results.replaceChildren(...matches.map(({ name, url, detail }, index) => {
      const row = document.createElement('li');
      row.id = 'signal-search-option-' + index;
      row.setAttribute('role', 'option');
      const link = document.createElement('a');
      link.href = url;
      const title = document.createElement('strong');
      title.textContent = name;
      const copy = document.createElement('small');
      copy.textContent = detail;
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      link.append(title, copy, arrow);
      link.addEventListener('click', () => dialog.close());
      row.append(link);
      return row;
    }));
    select(0);
    results.scrollTop = 0;
    status.textContent = matches.length ? matches.length + (matches.length === 1 ? ' destination' : ' destinations') : 'No destinations found.';
  }

  function open(from) {
    if (dialog?.open) return;
    returnFocus = from;
    if (!dialog) {
      if (!document.querySelector('link[href$="signal-search.css"]')) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = new URL('./signal-search.css', import.meta.url).href;
        document.head.append(css);
      }
      dialog = document.createElement('dialog');
      dialog.className = 'signal-finder';
      dialog.setAttribute('aria-labelledby', 'signal-search-title');
      dialog.innerHTML = '<div class="signal-finder-header"><h2 id="signal-search-title">Find a tool</h2><button type="button">Close</button></div>' +
        '<input type="search" aria-label="Search MO JOBS destinations" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="signal-search-results" placeholder="Search by tool or task" autocomplete="off">' +
        '<p class="signal-finder-msg" role="status"></p><ul id="signal-search-results" role="listbox"></ul>';
      document.body.append(dialog);
      input = dialog.querySelector('input');
      status = dialog.querySelector('[role="status"]');
      results = dialog.querySelector('ul');
      dialog.querySelector('button').addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => returnFocus?.focus?.({ preventScroll: true }));
      input.addEventListener('input', render);
      input.addEventListener('keydown', event => {
        if (!matches.length) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          select((active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
          results.children[active].scrollIntoView({ block: 'nearest' });
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          results.children[active].querySelector('a').click();
        }
      });
    }
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-open-find]');
    if (button) {
      event.preventDefault();
      open(button);
    }
  });
  addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !event.altKey) {
      event.preventDefault();
      open(document.activeElement);
    }
  });
}
