// Plates are drawn directly into the physical label atlas, in cassette millimetres.
// A single atlas serves the whole archive on both renderers.
const mono = 'Consolas, "Courier New", monospace';
const sans = '"Arial", sans-serif';
const serif = '"Georgia", "Times New Roman", serif';

function legend(ctx, value, x, y, size, width, align = 'left') {
  ctx.font = 'bold ' + size + 'px ' + mono;
  ctx.textAlign = align;
  ctx.fillText(value, x, y, width);
}

function rule(ctx, x, y, width, height = .14) {
  ctx.fillRect(x, y, width, height);
}

function waveplate(ctx, variant, x, y, width, height, ink) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.strokeStyle = ink;
  const rows = variant % 2 ? 20 : 17;
  for (let line = 0; line < rows; line++) {
    ctx.beginPath();
    for (let i = 0; i <= 105; i++) {
      const u = i / 105;
      const shift = line / rows;
      const swell = Math.pow(Math.sin(Math.PI * u), 2);
      const rhythm = variant % 3 + 1;
      const displacement = swell * (.8 * Math.sin(u * rhythm * 4.4 + shift * 4.8) + .28 * Math.sin(11 * u - shift * 8));
      const h = y + (shift + .3 * displacement) * height;
      if (i === 0) ctx.moveTo(x, h);
      else ctx.lineTo(x + u * width, h);
    }
    ctx.lineWidth = line % 5 === 0 ? .24 : .11;
    ctx.stroke();
  }
  ctx.restore();
}

function orbits(ctx, x, y, radius, ink, phase) {
  ctx.strokeStyle = ink;
  for (let i=0;i<8;i++) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * (.13 + i * .106), -.23, 0, Math.PI * 2);
    ctx.lineWidth = i === 7 ? .42 : .18;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(x, y, radius * .28, radius * 1.17, phase % 2 ? .61 : -.61, 0, Math.PI * 2);
  ctx.stroke();
}

function editionTitle(ctx, title, x, y, width, lightStock, size = 8.8) {
  ctx.font = (lightStock ? 'italic ' : 'bold ') + size + 'px ' + (lightStock ? serif : sans);
  ctx.textAlign = 'left';
  const natural = ctx.measureText(title).width;
  // Keep narrow uppercase titles and long place names typographically balanced.
  if (natural > width * 1.26) ctx.font = (lightStock ? 'italic ' : 'bold ') + (size * .82) + 'px ' + (lightStock ? serif : sans);
  ctx.fillText(title, x, y, width);
}

export function paintArchiveEdition(ctx, entry, index, spindleX, spindleY) {
  const serial = String(index + 1).padStart(3, '0');
  const signature = entry.id === 'starseeds-arcturian';
  const issue = signature ? 0 : index % 5;
  const isClear = issue === 3;
  const isCarmine = issue === 1;
  const dark = issue === 2 || issue === 4 || isClear;
  const paper = isCarmine ? '#c52f39' : dark ? '#221b1e' : '#ed463a';
  const ink = dark ? '#ff8170' : '#200e11';
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.beginPath();
  ctx.roundRect(-44, -25, 88, 50, 1.15);
  ctx.clip();
  if (isClear) {
    ctx.fillStyle = '#21181b';
    ctx.fillRect(-44,-25,88,16.3);
    ctx.fillRect(-44,13,88,12);
  } else {
    const stock = ctx.createLinearGradient(-40, -23, 42, 16);
    stock.addColorStop(0,paper);
    stock.addColorStop(.64,isCarmine?'#ea5050':dark?'#292024':'#ff5945');
    stock.addColorStop(1,isCarmine?'#a92231':dark?'#181519':'#d43831');
    ctx.fillStyle = stock;
    ctx.fillRect(-44,-25,88,50);
  }
  ctx.fillStyle = ink;
  legend(ctx,'MONUMENTAL STREAMS',-40,-21.1,2.0,29);
  legend(ctx,'MO ENERGY   /   P·03', 26,-21.1,1.8,31,'right');
  rule(ctx,-40,-19.3,66,.2);
  editionTitle(ctx, entry.name, -40,-10.2,66,!dark);

  // Tear-off inventory tab: a strong vertical division readable even across a room.
  ctx.fillStyle = dark ? '#ef5549' : '#29171b';
  ctx.fillRect(29.4,-25,14.6,16.4);
  ctx.fillStyle = dark ? '#200e11' : '#ffad96';
  legend(ctx,'NO.',31.1,-21.2,1.8,9);
  ctx.font = 'bold 7.2px ' + sans;
  ctx.textAlign = 'right';
  ctx.fillText(serial,42,-11.4,11.5);

  if (!isClear) {
    ctx.fillStyle = dark ? '#43252b' : '#ae3639';
    ctx.fillRect(-44,-7.5,88,18.4);
    if(signature) {
      ctx.save();
      ctx.beginPath();ctx.rect(-44,-7.5,88,18.4);ctx.clip();
      ctx.fillStyle='#51262e';ctx.fillRect(-44,-7.5,88,18.4);
      ctx.strokeStyle='#fa8672';
      for (let n=0;n<16;n++){
        ctx.beginPath();ctx.ellipse(-9,2.8,10+n*2.8,3+n*1.1,-.27,0,Math.PI*2);
        ctx.lineWidth=(n%4===0)?.28:.14;ctx.stroke();
      }
      ctx.strokeStyle='#ff9c82';ctx.lineWidth=.18;
      for(const x of [-36,11,33]){
        ctx.beginPath();ctx.moveTo(x,-7.5);ctx.lineTo(x,10.9);ctx.stroke();
        ctx.beginPath();ctx.arc(x,2.7-(x%3),.62,0,Math.PI*2);ctx.fillStyle='#ffd1b9';ctx.fill();
      }
      ctx.restore();
    } else if(isCarmine || issue === 4) {
      waveplate(ctx, index, -44,-7.5,88,18.4, dark?'#c86b63':'#6d202e');
    } else {
      for (let n = -48; n < 53; n += 2.7){
        ctx.strokeStyle = dark ? '#914951' : '#74282d';
        ctx.lineWidth = .28;
        ctx.beginPath();ctx.moveTo(n,-7.5);ctx.lineTo(n-5.6,10.9);ctx.stroke();
      }
    }
    ctx.fillStyle = ink;
    rule(ctx,-44,-7.8,88,.37);
    rule(ctx,-44,11.15,88,.37);
  }
  ctx.fillStyle = ink;
  legend(ctx,(entry.client || 'Field guide').toUpperCase(),-40,15.2,2.2,60);
  rule(ctx,-40,16.75,66,.18);
  waveplate(ctx,index,-40,18.1,29,5.6,ink);
  legend(ctx,'ARCHIVE  /  '+String(entry.date || '').slice(0,4),-7,20.2,1.9,29);
  legend(ctx,'MS·' + serial, -7,23.1,1.9,18);
  orbits(ctx,34.9,17.95,5.1,ink,index);
  // Small cutter marks, an optically readable side mark, and exposed reel windows.
  ctx.fillStyle=ink;
  for(let x=-42; x<=42; x+=2) rule(ctx,x,-8.45,.17,(x+42)%10===0?.68:.34);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const x of [-spindleX,spindleX]) {
    ctx.beginPath();ctx.arc(x,spindleY,7.4,0,2*Math.PI);ctx.fill();
  }
  const slot = isCarmine || isClear ? 23 : 17;
  ctx.beginPath();ctx.roundRect(-slot/2,spindleY-4.4,slot,8.8,1.25);ctx.fill();
  ctx.restore();
  ctx.restore();
}
