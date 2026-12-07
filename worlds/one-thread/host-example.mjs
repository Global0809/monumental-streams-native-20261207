// Copy this module into a same-origin host. The host owns all routing.
const channel = 'monumental.phase2';
export function attachPhase2(frame, {onEvent = () => {}, onContinue} = {}) {
  const targetOrigin = new URL(frame.src,location.href).origin;
  if (targetOrigin !== location.origin) throw new Error('Mount Phase 2 on the host origin.');
  const connect = () => frame.contentWindow?.postMessage({channel,version:1,type:'connect',canContinue:typeof onContinue === 'function'},targetOrigin);
  const receive = event => {
    const data = event.data;
    if (event.origin !== targetOrigin || event.source !== frame.contentWindow || !data || data.channel !== channel || data.version !== 1) return;
    if (data.type === 'ready') connect();
    if (data.type === 'continue' && data.from === 2 && data.to === 3) onContinue?.();
    onEvent(data);
  };
  window.addEventListener('message',receive);
  frame.addEventListener('load',connect);
  connect();
  return () => {window.removeEventListener('message',receive);frame.removeEventListener('load',connect);};
}

