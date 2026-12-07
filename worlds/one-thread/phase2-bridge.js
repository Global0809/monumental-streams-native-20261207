// Same-origin integration. The cinematic scene also works alone.
const channel = 'monumental.phase2';
const version = 1;
const embedded = window.parent !== window;
const guide = document.documentElement.dataset.view === 'guide';
const onward = document.getElementById('phase2-onward');
let connected = false;
let canContinue = false;
let entered = false;
let previousIndex = -1;
const emit = (type, fields = {}) => {
  const detail = {channel,version,type,...fields};
  document.dispatchEvent(new CustomEvent('monumental:phase2',{detail}));
  if (embedded) window.parent.postMessage(detail,location.origin);
};
const announceChapter = index => {
  if (Number.isInteger(index) && index >= 0 && index <= 6 && index !== previousIndex) {
    previousIndex = index;
    emit('chapter',{index});
  }
};
window.addEventListener('message', event => {
  if (!embedded || event.origin !== location.origin || event.source !== window.parent) return;
  const m = event.data;
  if (!m || m.channel !== channel || m.version !== version || m.type !== 'connect') return;
  connected = true;
  canContinue = m.canContinue === true;
  if (onward && canContinue) {
    onward.replaceChildren(document.createTextNode('Continue to Phase 3 '));
    const arrow = document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent = '→';
    onward.append(arrow);
    onward.dataset.connected = 'true';
  }
  emit('connected',{view:guide ? 'guide':'thread',canContinue});
  if (previousIndex >= 0) emit('chapter',{index:previousIndex});
});
onward?.addEventListener('click',event => {
  if (connected && canContinue && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();emit('continue',{from:2,to:3});
  }
});
const counter = document.getElementById('count-now');
const sound = document.getElementById('sound-btn');
const modal = document.getElementById('work-modal');
if (counter) {
  new MutationObserver(() => announceChapter(Number(counter.textContent))).observe(counter,{subtree:true,characterData:true,childList:true});
}
if (sound) {
  new MutationObserver(() => emit('sound',{enabled:sound.getAttribute('aria-pressed') === 'true'})).observe(sound,{attributes:true,attributeFilter:['aria-pressed']});
}
if (modal) {
  new MutationObserver(() => {
    const open = modal.getAttribute('aria-hidden') === 'false';
    document.body.classList.toggle('phase2-dialog',open);
    emit('gallery',{open,title:open ? (document.getElementById('wm-title')?.textContent ?? '') : ''});
  }).observe(modal,{attributes:true,attributeFilter:['aria-hidden']});
}
document.addEventListener('click',event => {
  const gate = event.target.closest?.('[data-enter]');
  if (gate && !entered) {entered=true;emit('entered',{sound:gate.dataset.enter === 'sound'});}
});
document.addEventListener('phase2:read-chapter',event => announceChapter(event.detail?.index));
emit('ready',{view:guide ? 'guide':'thread'});
if (counter) announceChapter(Number(counter.textContent));

