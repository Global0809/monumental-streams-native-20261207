// Draw the contact print on the native scanner canvas, in its CSS-pixel coordinate system.
const clamp = (value, lo, hi) => Math.min(Math.max(value, lo), hi);
const mix = (from, to, amount) => from + (to - from) * amount;
const ease = value => value * value * (3 - 2 * value);

const tiles = [
  [0, 0, .32, .45, 4], [.32, 0, .40, .45, 1], [.72, 0, .28, .45, 5],
  [0, .45, .23, .55, 7], [.23, .45, .39, .55, 2], [.62, .45, .38, .55, 6],
];

function printableImage(source, still) {
  if (source?.video && !still && !source.video.paused && source.video.readyState >= 2) return source.video;
  if (source?.image?.naturalWidth > 0) return source.image;
  return null;
}

function frameFor(bounds, aspect) {
  const short = innerWidth < 680;
  const pad = short ? 21 : 42;
  const top = Math.min(68, innerHeight * .15);
  const bottom = Math.min(80, innerHeight * .17);
  const availableHeight = Math.max(36, innerHeight - top - bottom - 35);
  const width = Math.min(innerWidth - 2 * pad, availableHeight * aspect, short ? innerWidth * .84 : Math.min(650, Math.max(310, innerWidth * .43)));
  const height = width / aspect;
  // Bias the developed plate towards the middle without losing the selected tape's position.
  const cx = mix(bounds.left + bounds.width / 2, innerWidth / 2, .42);
  const cy = mix(bounds.top + bounds.height / 2, innerHeight / 2, .44);
  return {
    left: Math.round(clamp(cx - width / 2, pad, innerWidth - pad - width)),
    top: Math.round(clamp(cy - height / 2, top, innerHeight - bottom - height - 35)),
    width: Math.round(width), height: Math.round(height),
  };
}

function inside(rect, x, y) {
  return rect && x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height + 34;
}

function corners(ctx, f) {
  const pad = 6, tick = 7;
  ctx.strokeStyle = 'rgba(249,248,238,.76)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [x, y, dx, dy] of [[f.left-pad,f.top-pad,1,1], [f.left+f.width+pad,f.top-pad,-1,1], [f.left-pad,f.top+f.height+pad,1,-1], [f.left+f.width+pad,f.top+f.height+pad,-1,-1]]) {
    ctx.moveTo(x + dx * tick + .5, y + .5);
    ctx.lineTo(x + .5, y + .5);
    ctx.lineTo(x + .5, y + dy * tick + .5);
  }
  ctx.stroke();
}

// This is a single sheet of film, printed through six measured windows on the physical case.
// Every window samples the same source at the same video time. Once they meet, a single
// drawImage call displays the original composition without seams or redundant compositing.
export class ScannerExposure {
  constructor(canvas) {
    this.canvas = canvas;
    this.clear();
  }

  clear() {
    if (this.target === null) return;
    this.target = null;
    this.frame = null;
    this.tapeBounds = null;
    this.progress = 0;
    this.inspectedAt = 0;
    if (this.phase) delete this.canvas.dataset.exposure;
    this.phase = null;
  }

  update(target, bounds, active, still) {
    if (!active || !bounds || bounds.width < 1 || bounds.height < 1) {
      this.clear();
      return;
    }
    if (this.target !== target) {
      this.clear();
      this.target = target;
      this.inspectedAt = performance.now();
    }
    this.tapeBounds = bounds;
    const source = target.source;
    const image = printableImage(source, still);
    if (!image) return;
    const width = source.image.naturalWidth || image.videoWidth;
    const height = source.image.naturalHeight || image.videoHeight;
    if (!width || !height) return;
    const elapsed = performance.now() - this.inspectedAt;
    this.progress = still ? 1 : clamp((elapsed - 1020) / 760, 0, 1);
    this.frame = frameFor(bounds, width / height);
    const phase = this.progress === 1 ? 'print' : this.progress > 0 ? 'developing' : 'scan';
    if (this.phase !== phase) {
      this.phase = phase;
      this.canvas.dataset.exposure = phase;
    }
  }

  boundsFor(id) {
    if (this.target?.project.id !== id) return null;
    return this.progress > .5 ? this.frame : this.tapeBounds;
  }

  hit(x, y) {
    return this.progress >= .95 && inside(this.frame, x, y) ? this.target.instance : null;
  }

  paint(ctx, rects, still) {
    const t = this.progress;
    if (!t) return;
    const film = printableImage(this.target.source, still);
    if (!film) return;
    const sw = film.videoWidth || film.naturalWidth, sh = film.videoHeight || film.naturalHeight;
    const f = this.frame;
    ctx.save();
    const opacity = ctx.globalAlpha;
    ctx.globalAlpha = opacity * ease(t) * .53;
    ctx.fillStyle = '#030403';
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.globalAlpha = opacity * ease(t);
    ctx.fillStyle = '#090a09';
    ctx.fillRect(f.left-2, f.top-2, f.width+4, f.height+4);

    if (t === 1) {
      ctx.drawImage(film, f.left, f.top, f.width, f.height);
    } else {
      for (const [u, v, w, h, index] of tiles) {
        const from = rects[index] || this.tapeBounds;
        const lag = (index % 3) * .065;
        const progress = ease(clamp((t - lag) / (1 - lag), 0, 1));
        const x = mix(from.left, f.left + u * f.width, progress);
        const y = mix(from.top, f.top + v * f.height, progress);
        const width = mix(from.width, w * f.width, progress);
        const height = mix(from.height, h * f.height, progress);
        ctx.globalAlpha = opacity * Math.min(1, t * 4);
        ctx.drawImage(film, u*sw, v*sh, w*sw, h*sh, x, y, width, height);
        if (t < .92) {
          ctx.strokeStyle = 'rgba(252,252,244,.42)';
          ctx.lineWidth = .6;
          ctx.strokeRect(x, y, width, height);
        }
      }
    }

    if (t > .66) {
      ctx.globalAlpha = opacity * ease(clamp((t - .66) / .34, 0, 1));
      corners(ctx, f);
      const y = f.top + f.height + 11;
      const number = String(this.target.instance.cassette.project + 1).padStart(3,'0');
      ctx.fillStyle = '#101110';
      ctx.fillRect(f.left, y, f.width, 25);
      ctx.fillStyle = '#d2d2ca';
      ctx.font = '10px ui-monospace, Consolas, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(number, f.left + 8, y + 13);
      ctx.fillStyle = '#f6f5ef';
      ctx.font = '500 13px "Helvetica Neue", Helvetica, Arial, sans-serif';
      ctx.fillText(this.target.project.name, f.left + 39, y + 13, Math.max(1,f.width - 71));
      ctx.textAlign = 'right';
      ctx.fillText('↗', f.left + f.width - 7, y + 13);
    }
    ctx.restore();
  }
}
