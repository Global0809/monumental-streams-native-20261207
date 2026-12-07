import { railStops } from './signal-catalog.mjs';

export async function makeBoardingPass(stamps) {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1320;
  canvas.height = 660;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#080c11';
  ctx.fillRect(0, 0, 1320, 660);

  const glow = ctx.createRadialGradient(1030, 165, 0, 1030, 165, 630);
  glow.addColorStop(0, '#324653');
  glow.addColorStop(1, '#080c11');
  ctx.fillStyle = glow;
  ctx.fillRect(6, 6, 1308, 648);
  ctx.save();
  ctx.strokeStyle = '#8da9be29';
  for (let i = -560; i < 1900; i += 42) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 570, 660);
    ctx.stroke();
  }
  for (let i = 62; i < 670; i += 34) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1320, i);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#bd986a';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 1260, 600);
  ctx.fillStyle = '#efc799';
  ctx.font = '25px "IBM Plex Mono", monospace';
  ctx.fillText('AICANFEEL  /  MONUMENTAL STREAMS', 73, 100);
  ctx.font = '240 98px Manrope, sans-serif';
  ctx.fillStyle = '#e7eef4';
  ctx.fillText('MO JOBS', 67, 215);
  ctx.font = '22px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#efc799';
  ctx.fillText('JOURNEY PASSPORT', 75, 264);

  ctx.strokeStyle = '#7b8d94';
  ctx.beginPath();
  ctx.moveTo(117, 382);
  ctx.lineTo(1200, 382);
  ctx.stroke();

  railStops.forEach((name, index) => {
    const stop = index + 1;
    const x = 126 + 177 * index;
    const stamped = Boolean(stamps[stop]);
    ctx.beginPath();
    ctx.arc(x, 382, 13, 0, Math.PI * 2);
    ctx.fillStyle = stamped ? '#efc799' : '#0b131a';
    ctx.strokeStyle = stamped ? '#efc799' : '#88a1b1';
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = stamped ? '#efc799' : '#c2cfd7';
    ctx.font = '22px "IBM Plex Mono", monospace';
    ctx.fillText(String(stop).padStart(2, '0'), x, 344);
    ctx.font = '20px Manrope, sans-serif';
    ctx.fillText(name, x, 435, 170);
    ctx.font = '17px "IBM Plex Mono", monospace';
    ctx.fillText(stamped ? 'STAMPED' : 'OPEN', x, 475);
  });

  ctx.textAlign = 'left';
  ctx.font = '23px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#efc799';
  ctx.fillText(Object.keys(stamps).length + ' / 7 STOPS STAMPED', 73, 576);
  ctx.fillStyle = '#bfcbd4';
  ctx.textAlign = 'right';
  ctx.fillText('LINE 05  ·  LONDON PILOT', 1247, 576);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}
