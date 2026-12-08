import * as THREE from 'three';

export const FONT = '"Cairo", "Noto Sans Arabic", "Segoe UI", Tahoma, sans-serif';

const COLORS = {
  bg: 'rgba(12, 24, 40, 0.97)',
  border: '#5fb3ff',
  text: '#ffffff',
  muted: '#9fb6cf',
  speaker: '#ffd479',
  title: '#ffffff',
  option: '#1f3a5c',
  optionHover: '#2d5684',
  action: '#2f80ed',
  actionHover: '#4a97ff',
  correct: '#1f8f5a',
  wrong: '#a83a3a',
  selected: '#6b4fd1',
  disabled: '#2a3442',
  note: '#ffe9a8',
};

export function wrapLines(ctx, text, maxWidth) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = w;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** لوحة نصوص عربية تفاعلية تُرسم على Canvas وتُعرض كسطح في المشهد. */
export class Panel {
  constructor({ width = 0.9, height = 1.1, px = 1024 } = {}) {
    this.W = px;
    this.H = Math.round(px * (height / width));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false })
    );
    this.mesh.userData.panel = this;
    this.buttons = [];
    this.hover = null;
    this.content = null;
    this.onButton = null;
  }

  set(content) {
    this.content = content;
    this.hover = null;
    this.draw();
  }

  update(patch) {
    this.content = { ...this.content, ...patch };
    this.draw();
  }

  setButtonState(id, state) {
    const b = this.content?.buttons?.find((x) => x.id === id);
    if (b) b.state = state;
    this.draw();
  }

  layout(scale) {
    const ctx = this.ctx;
    const pad = 44 * scale;
    const right = this.W - pad;
    const maxW = this.W - pad * 2;
    const ops = [];
    let y = pad;
    const c = this.content || {};
    const text = (str, size, color, weight = 400, gap = 0.45) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      for (const line of wrapLines(ctx, str, maxW)) {
        y += size * 1.15;
        ops.push({ t: 'text', str: line, x: right, y, size, color, weight });
        y += size * 0.35;
      }
      y += size * gap;
    };
    if (c.header) text(c.header, 26 * scale, COLORS.muted, 600, 0.3);
    if (c.title) text(c.title, 42 * scale, COLORS.title, 700, 0.4);
    if (c.speaker) text(c.speaker, 26 * scale, COLORS.speaker, 700, 0.1);
    if (c.voice) text(c.voice, 32 * scale, COLORS.text, 500, 0.6);
    for (const b of c.body || []) text(b, 30 * scale, COLORS.text, 500, 0.4);
    if (c.note) {
      ctx.font = `600 ${28 * scale}px ${FONT}`;
      const lines = wrapLines(ctx, c.note, maxW - 40 * scale);
      const h = lines.length * 28 * scale * 1.5 + 30 * scale;
      ops.push({ t: 'box', x: pad, y, w: maxW, h, color: c.noteColor || 'rgba(255, 212, 121, 0.14)', border: COLORS.speaker });
      let ly = y + 12 * scale;
      for (const line of lines) {
        ly += 28 * scale * 1.2;
        ops.push({ t: 'text', str: line, x: right - 20 * scale, y: ly, size: 28 * scale, color: COLORS.note, weight: 600 });
        ly += 28 * scale * 0.3;
      }
      y += h + 22 * scale;
    }
    const btns = [];
    const options = (c.buttons || []).filter((b) => b.kind !== 'action');
    const actions = (c.buttons || []).filter((b) => b.kind === 'action');
    for (const b of options) {
      const size = 30 * scale;
      ctx.font = `500 ${size}px ${FONT}`;
      const label = (b.badge ? b.badge + '  ' : '') + b.label;
      const lines = wrapLines(ctx, label, maxW - 50 * scale);
      const h = lines.length * size * 1.45 + 30 * scale;
      btns.push({ ...b, x: pad, y, w: maxW, h, lines, size });
      y += h + 14 * scale;
    }
    if (actions.length) {
      y += 10 * scale;
      const gap = 18 * scale;
      const w = (maxW - gap * (actions.length - 1)) / actions.length;
      const h = 78 * scale;
      actions.forEach((b, i) => {
        // من اليمين لليسار
        const x = right - (i + 1) * w - i * gap;
        btns.push({ ...b, x, y, w, h, lines: [b.label], size: 32 * scale });
      });
      y += h + pad;
    } else y += pad * 0.6;
    return { ops, btns, bottom: y };
  }

  draw() {
    const ctx = this.ctx;
    ctx.direction = 'rtl';
    // المقاسات مكتوبة لعرض 1024 بكسل؛ نكبّرها بنسبة دقة اللوحة، مع تكبير 10% للوضوح
    const base = (this.W / 1024) * 1.1;
    let scale = base;
    let res = this.layout(scale);
    while (res.bottom > this.H - 10 && scale > 0.6 * base) {
      scale -= 0.06;
      res = this.layout(scale);
    }
    this.buttons = res.btns;
    // اللوحة بطول النص: يُرسم الجزء العلوي فقط ويُعرض وحده، ويبقى مركز اللوحة في مكانه
    const h = Math.min(this.H, Math.max(Math.round(res.bottom), 180));
    this.visH = h;
    const k = h / this.H;
    this.texture.repeat.set(1, k);
    this.texture.offset.set(0, 1 - k);
    this.mesh.scale.y = k;
    ctx.clearRect(0, 0, this.W, this.H);
    roundRect(ctx, 4, 4, this.W - 8, h - 8, 36);
    ctx.fillStyle = COLORS.bg;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = COLORS.border;
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    for (const op of res.ops) {
      if (op.t === 'text') {
        ctx.font = `${op.weight} ${op.size}px ${FONT}`;
        ctx.fillStyle = op.color;
        ctx.fillText(op.str, op.x, op.y);
      } else if (op.t === 'box') {
        roundRect(ctx, op.x, op.y, op.w, op.h, 18);
        ctx.fillStyle = op.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = op.border;
        ctx.stroke();
      }
    }
    for (const b of this.buttons) {
      const hov = this.hover === b.id && b.state !== 'disabled';
      let fill = b.kind === 'action' ? (hov ? COLORS.actionHover : COLORS.action) : hov ? COLORS.optionHover : COLORS.option;
      if (b.state === 'correct') fill = COLORS.correct;
      else if (b.state === 'wrong') fill = COLORS.wrong;
      else if (b.state === 'selected') fill = COLORS.selected;
      else if (b.state === 'disabled') fill = COLORS.disabled;
      roundRect(ctx, b.x, b.y, b.w, b.h, 20);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = hov ? 5 : 2;
      ctx.strokeStyle = hov ? '#ffffff' : 'rgba(255,255,255,0.25)';
      ctx.stroke();
      ctx.font = `${b.kind === 'action' ? 700 : 500} ${b.size}px ${FONT}`;
      ctx.fillStyle = b.state === 'disabled' ? '#6f7f93' : '#ffffff';
      if (b.kind === 'action') {
        ctx.textAlign = 'center';
        ctx.fillText(b.lines[0], b.x + b.w / 2, b.y + b.h / 2 + b.size * 0.35);
        ctx.textAlign = 'right';
      } else {
        let ly = b.y + 15 * (b.size / 30);
        for (const line of b.lines) {
          ly += b.size * 1.2;
          ctx.fillText(line, b.x + b.w - 25 * (b.size / 30), ly);
          ly += b.size * 0.25;
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  /** uv من نتيجة raycast => زر */
  buttonAt(uv) {
    if (!uv) return null;
    const x = uv.x * this.W;
    const y = (1 - uv.y) * (this.visH || this.H);
    const b = this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!b || b.state === 'disabled') return null;
    return b.id;
  }

  setHover(id) {
    if (this.hover === id) return;
    this.hover = id;
    this.draw();
  }
}

/** بطاقة نص صغيرة تواجه المستخدم دائماً */
export function makeLabel(text, { size = 0.035, color = '#ffffff', bg = 'rgba(10,20,35,0.85)', border = '#5fb3ff' } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fs = 56;
  ctx.font = `700 ${fs}px ${FONT}`;
  const w = Math.ceil(ctx.measureText(text).width) + 50;
  const h = fs + 36;
  canvas.width = w;
  canvas.height = h;
  ctx.direction = 'rtl';
  ctx.font = `700 ${fs}px ${FONT}`;
  roundRect(ctx, 3, 3, w - 6, h - 6, 22);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, h / 2 + fs * 0.35);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
  sprite.renderOrder = 10;
  sprite.scale.set((size * w) / h, size, 1);
  return sprite;
}

/** شاشة عرض بنص كبير (ELM-006) */
export class ScreenText {
  constructor(width, height, px = 1024, theme = 'dark') {
    this.theme = theme;
    this.W = px;
    this.H = Math.round(px * (height / width));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false })
    );
    this.set('', '');
  }
  /** رسم مخصص (ثابت أو متحرك): fn(ctx, W, H, t) */
  setDrawer(fn, animated = false) {
    this.drawer = fn;
    this.animated = animated;
    this.time = 0;
    this.acc = 0;
    this.renderDrawer();
  }
  renderDrawer() {
    const ctx = this.ctx;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, this.W, this.H);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(1, '#EEF1F3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.direction = 'rtl';
    this.drawer(ctx, this.W, this.H, this.time);
    ctx.restore();
    this.texture.needsUpdate = true;
  }
  update(dt) {
    if (!this.drawer || !this.animated) return;
    this.time += dt;
    this.acc += dt;
    if (this.acc < 1 / 30) return; // 30 إطاراً في الثانية تكفي للسبورة
    this.acc = 0;
    this.renderDrawer();
  }
  set(top, main) {
    this.drawer = null;
    const ctx = this.ctx;
    const board = this.theme === 'board';
    const g = ctx.createLinearGradient(0, 0, this.W, this.H);
    g.addColorStop(0, board ? '#FFFFFF' : '#0b2a4a');
    g.addColorStop(1, board ? '#EEF1F3' : '#06182b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = board ? '#4B515F' : '#8fc4ff';
    ctx.font = `600 34px ${FONT}`;
    ctx.fillText(top || '', this.W / 2, 70);
    if (board && top) {
      ctx.fillStyle = '#7C3AED';
      ctx.fillRect(this.W * 0.3, 96, this.W * 0.4, 5);
    }
    ctx.fillStyle = board ? '#0F172A' : '#ffffff';
    let size = 64;
    ctx.font = `700 ${size}px ${FONT}`;
    let lines = wrapLines(ctx, main || '', this.W - 120);
    while (lines.length > 3 && size > 36) {
      size -= 6;
      ctx.font = `700 ${size}px ${FONT}`;
      lines = wrapLines(ctx, main || '', this.W - 120);
    }
    const startY = this.H / 2 - ((lines.length - 1) * size * 1.3) / 2 + size * 0.35;
    lines.forEach((l, i) => ctx.fillText(l, this.W / 2, startY + i * size * 1.3));
    this.texture.needsUpdate = true;
  }
}
