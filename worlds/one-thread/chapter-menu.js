// Leave the full chapter index visible on large screens. On a phone it opens on demand.
const compact = matchMedia('(max-width:740px)');
const button = document.getElementById('index-btn');
const menu = document.getElementById('index');
let expanded = false;
function show(value) {
  expanded = compact.matches && value;
  document.body.classList.toggle('phase-index-expanded',expanded);
  button.setAttribute('aria-expanded',String(compact.matches ? expanded : true));
  const hidden = compact.matches && !expanded;
  menu.inert = hidden;
  menu.setAttribute('aria-hidden', String(hidden));
  if (!compact.matches) menu.classList.add('open');
}
document.addEventListener('click',event=>{
  if (!compact.matches) return;
  if (event.target.closest('#index-btn')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    show(!expanded);
    if (expanded && event.detail===0) menu.querySelector('a.on, a')?.focus({preventScroll:true});
    return;
  }
  if (expanded && !menu.contains(event.target)) show(false);

},true);
menu.addEventListener('click',event=>{
  if (compact.matches && event.target.closest('[data-jump]')) {
    queueMicrotask(()=>{
      show(false);
      if(event.detail===0) button.focus({preventScroll:true});
    });
  }
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && expanded) {show(false);button.focus({preventScroll:true});}
});
compact.addEventListener('change',()=>show(false));
window.addEventListener('phase2:ready',()=>show(false),{once:true});
show(false);
