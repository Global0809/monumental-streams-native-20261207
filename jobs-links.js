const workbenchOrigin = 'https://monumental-mo-jobs-live.globalgupta14.chatgpt.site';

function restoreAttribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

export function connectJobsLinks(frame, signal) {
  if (signal.aborted) return;
  let currentDocument;
  const originals = new Map();

  function restore(link) {
    const original = originals.get(link);
    if (!original) return;
    restoreAttribute(link, 'target', original.target);
    restoreAttribute(link, 'rel', original.rel);
    originals.delete(link);
  }

  function prepare(link) {
    if (link.origin !== workbenchOrigin || link.username || link.password) {
      restore(link);
      return;
    }
    if (!originals.has(link)) {
      originals.set(link, { target: link.getAttribute('target'), rel: link.getAttribute('rel') });
    }
    link.target = '_blank';
    link.relList.add('noopener', 'noreferrer');
  }

  function prepareClickedLink(event) {
    const link = event.target.closest?.('a[href]');
    if (link) prepare(link);
  }

  function clearDocument() {
    currentDocument?.removeEventListener('click', prepareClickedLink, true);
    currentDocument = undefined;
    for (const link of originals.keys()) restore(link);
  }

  function prepareDocument() {
    const document = frame.contentDocument;
    if (currentDocument === document) return;
    clearDocument();
    if (!document) return;
    currentDocument = document;
    document.querySelectorAll('a[href]').forEach(prepare);
    document.addEventListener('click', prepareClickedLink, true);
  }

  frame.addEventListener('load', prepareDocument, { signal });
  signal.addEventListener('abort', clearDocument, { once: true });
  prepareDocument();
}
