const toView = new URLSearchParams(location.search).get('view');
const guidance = document.getElementById('view-note');
if (toView === 'reduced' || toView === 'basic') {
  guidance.hidden = false;
  guidance.textContent = toView === 'reduced'
    ? 'Your reduced-motion setting opened this reading view. You can choose to enter the cinematic view.'
    : 'This browser opened the reading view because 3D graphics are unavailable.';
  if (toView === 'basic') {
    for (const link of document.querySelectorAll('a[href*="motion=full"]')) link.hidden = true;
  }
}
const download = document.getElementById('download-note');
const status = document.getElementById('note-status');
const form = document.getElementById('note-form');
download.hidden = false;
download.addEventListener('click',() => {
  const notes = [...form.querySelectorAll('textarea')].map(el=>({name:el.name,text:el.value.trim()})).filter(entry=>entry.text);
  if (!notes.length) {status.textContent='Write one thought above to download your field note.';form.querySelector('textarea').focus();return;}
  const text = ['MONUMENTAL STREAMS','One Thread · Perspective Studio','',...notes.flatMap(note=>[note.name,note.text,'']),'AICANFEEL'].join('\n');
  const fileURL = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a');a.href=fileURL;a.download='Monumental-Streams-Field-Note.txt';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(fileURL),10000);
  status.textContent='Your field note is ready in your downloads.';
});
const chapters = [...document.querySelectorAll('[data-chapter]')];
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) document.dispatchEvent(new CustomEvent('phase2:read-chapter',{detail:{index:Number(entry.target.dataset.chapter)}}));
  },{rootMargin:'-22% 0px -55% 0px'});
  chapters.forEach(section=>observer.observe(section));
}

