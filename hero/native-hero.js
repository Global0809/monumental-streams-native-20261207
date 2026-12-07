import { heroBase, heroBridgeVersion, heroChannel } from './gates.js';

export function mountNativeHero(container, { onFocus, onSelect, onDirectory, onState }) {
  const view = container.ownerDocument.defaultView;
  const frame = container.ownerDocument.createElement('iframe');
  const source = new URL(heroBase, view.location.origin);
  const bridge = new URL('./native-bridge.js', import.meta.url);
  const abort = new AbortController();
  let active = true;
  let ready = false;
  let reducedMotion = false;
  let deadline;

  frame.className = 'native-hero-frame';
  frame.title = 'Monumental Streams interactive landscape';
  frame.allow = 'autoplay; fullscreen';
  frame.referrerPolicy = 'same-origin';

  function report(state) {
    container.dataset.nativeHero = state;
    onState(state);
  }

  function send(type) {
    if (ready) frame.contentWindow?.postMessage({
      channel: heroChannel,
      version: heroBridgeVersion,
      type,
      reducedMotion,
    }, source.origin);
  }

  function fail() {
    clearTimeout(deadline);
    ready = false;
    frame.hidden = true;
    report('failed');
  }

  function receive(event) {
    if (event.source !== frame.contentWindow || event.origin !== source.origin) return;
    const message = event.data;
    if (message?.channel !== heroChannel || message.version !== heroBridgeVersion) return;
    if (message.type === 'ready') {
      ready = true;
      clearTimeout(deadline);
      frame.hidden = false;
      report('ready');
      send(active ? 'resume' : 'suspend');
      return;
    }
    if (message.type === 'failed') {
      fail();
      return;
    }
    if (!ready || !active) return;
    if (message.type === 'focus') onFocus(message.id);
    if (message.type === 'enter') onSelect(message.id);
    if (message.type === 'directory') onDirectory();
  }

  function installBridge() {
    try {
      const document = frame.contentDocument;
      const url = new URL(document.URL);
      if (url.href === 'about:blank') return;
      if (url.origin !== source.origin || !url.pathname.startsWith(heroBase)) {
        fail();
        return;
      }
      if (document.querySelector('script[data-monumental-hero-bridge]')) return;
      const script = document.createElement('script');
      script.type = 'module';
      script.src = bridge.href;
      script.dataset.monumentalHeroBridge = '';
      script.addEventListener('error', fail, { once: true });
      document.head.append(script);
    } catch {
      fail();
    }
  }

  view.addEventListener('message', receive, { signal: abort.signal });
  frame.addEventListener('load', installBridge, { signal: abort.signal });
  frame.src = source.href;
  report('loading');
  deadline = setTimeout(fail, 35000);
  container.append(frame);

  return {
    setActive(value) {
      if (active === value) return;
      active = value;
      send(active ? 'resume' : 'suspend');
    },
    setReducedMotion(value) {
      reducedMotion = value;
      send('motion');
    },
    destroy() {
      clearTimeout(deadline);
      abort.abort();
      frame.remove();
    },
  };
}
