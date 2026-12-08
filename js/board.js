// رسومات السبورة (شاشة العرض ELM-006 عبر جهاز العرض): كل دالة تعيد رساماً fn(ctx, W, H, t).
import { FONT, wrapLines } from './textPanel.js';
import { CONFIG } from './config.js';

const C = {
  ink: '#0F172A',
  slate: '#4B515F',
  purple: '#7C3AED',
  amber: '#F59E0B',
  green: '#1F8F5A',
  red: '#C0392B',
  blue: '#2B6CB0',
  felt: '#1E7A4F',
};

function heading(g, W, top, main) {
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (top) {
    g.fillStyle = C.slate;
    g.font = `600 34px ${FONT}`;
    g.fillText(top, W / 2, 62);
    g.fillStyle = C.purple;
    g.fillRect(W * 0.32, 84, W * 0.36, 5);
  }
  if (main) {
    g.fillStyle = C.ink;
    g.font = `700 50px ${FONT}`;
    g.fillText(main, W / 2, 150);
  }
}

function caption(g, W, H, text, size = 40) {
  g.textAlign = 'center';
  g.fillStyle = C.ink;
  g.font = `700 ${size}px ${FONT}`;
  const lines = wrapLines(g, text, W - 160);
  lines.forEach((l, i) => g.fillText(l, W / 2, H - 40 - (lines.length - 1 - i) * size * 1.3));
}

/** سهم من (x1,y1) إلى (x2,y2) */
export function arrow(g, x1, y1, x2, y2, color, w = 12) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const hl = w * 3.2;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2 - Math.cos(a) * hl * 0.8, y2 - Math.sin(a) * hl * 0.8);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - Math.cos(a - 0.45) * hl, y2 - Math.sin(a - 0.45) * hl);
  g.lineTo(x2 - Math.cos(a + 0.45) * hl, y2 - Math.sin(a + 0.45) * hl);
  g.closePath();
  g.fill();
}

function label(g, text, x, y, color, size = 32, align = 'center') {
  g.textAlign = align;
  g.font = `700 ${size}px ${FONT}`;
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function ball(g, x, y, r, fill, stripe) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.25, fill);
  gr.addColorStop(1, shade(fill));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (stripe) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x, y, r * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.ink;
    g.font = `700 ${r * 0.5}px sans-serif`;
    g.textAlign = 'center';
    g.fillText(stripe, x, y + r * 0.18);
  }
}
const shade = (hex) => (hex === '#F5F5F0' ? '#B8B8B0' : '#5a1010');

/** كرة بيضاء تصطدم بكرة أخرى: تتباطأ الأولى وتتحرك الثانية (متحرك، 5 ث) */
export function billiards(title, text) {
  return (g, W, H, t) => {
    heading(g, W, title, null);
    const T = t % 5.2;
    const top = 130, bot = H - 140, left = 120, right = W - 120;
    g.fillStyle = '#6B4423';
    roundRect(g, left - 26, top - 26, right - left + 52, bot - top + 52, 30);
    g.fill();
    g.fillStyle = C.felt;
    roundRect(g, left, top, right - left, bot - top, 16);
    g.fill();
    const y = (top + bot) / 2, r = 40;
    const xHit = W * 0.55;
    const x0 = left + 90;
    const v = (xHit - 2 * r - x0) / 1.6;
    let xw, xr;
    if (T < 1.6) {
      xw = x0 + v * T;
      xr = xHit;
    } else {
      const tt = Math.min(T - 1.6, 3.0);
      xw = xHit - 2 * r + v * 0.12 * tt * (1 - tt / 6);
      xr = xHit + v * 0.85 * tt * (1 - tt / 6.5);
    }
    ball(g, Math.min(xr, right - r), y, r, '#B22222', '3');
    ball(g, xw, y, r, '#F5F5F0');
    if (T > 1.6 && T < 3.2) {
      g.strokeStyle = 'rgba(255,255,255,.7)';
      g.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(xHit - r, y, r + 12 + i * 14 + (T - 1.6) * 30, -0.6, 0.6);
        g.stroke();
      }
    }
    if (text) caption(g, W, H, text, 42);
  };
}

/** يد تدفع حائطاً وسهمان متعاكسان */
export function handWall(title, ask) {
  return (g, W, H) => {
    heading(g, W, title, null);
    const wx = W * 0.62, top = 150, bot = H - 120;
    // الحائط
    g.fillStyle = '#D9DDE1';
    g.fillRect(wx, top, 120, bot - top);
    g.strokeStyle = '#9AA2AB';
    g.lineWidth = 3;
    for (let y = top; y < bot; y += 44) {
      g.beginPath();
      g.moveTo(wx, y);
      g.lineTo(wx + 120, y);
      g.stroke();
      const off = ((y - top) / 44) % 2 ? 60 : 0;
      for (let x = wx + off; x < wx + 120; x += 120) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 44);
        g.stroke();
      }
    }
    // الذراع واليد
    const hy = (top + bot) / 2 + 10;
    g.fillStyle = '#C89A74';
    g.strokeStyle = '#8C6A4F';
    g.lineWidth = 4;
    roundRect(g, wx - 460, hy - 34, 400, 68, 34);
    g.fill();
    g.stroke();
    roundRect(g, wx - 92, hy - 70, 88, 140, 30);
    g.fill();
    g.stroke();
    for (let i = 0; i < 4; i++) {
      roundRect(g, wx - 30, hy - 64 + i * 32, 28, 26, 10);
      g.fill();
    }
    g.fillStyle = '#EEE8DF';
    roundRect(g, wx - 640, hy - 46, 200, 92, 20);
    g.fill();
    // السهمان
    arrow(g, wx - 160, hy - 110, wx - 2, hy - 110, C.purple, 14);
    label(g, 'قوة يدك على الحائط', wx - 90, hy - 140, C.purple, 34);
    arrow(g, wx - 2, hy + 120, wx - (ask ? 160 : 160), hy + 120, C.amber, 14);
    label(g, ask ? 'قوة الحائط على يدك؟' : 'قوة الحائط على يدك', wx - 90, hy + 182, '#B7791F', 34);
    if (ask) label(g, '؟', wx - 240, hy + 136, '#B7791F', 70);
  };
}

/** جدولا الزمن وحساب الزخم (المشهد 4) */
export function tables(rows, hypothesis) {
  return (g, W, H) => {
    heading(g, W, 'الاستنتاج · بيانات تجربتك', null);
    const col = [W * 0.86, W * 0.66, W * 0.46];
    const top = 130, rh = 70, x0 = W * 0.36, x1 = W - 60;
    g.fillStyle = '#1F3A5C';
    g.fillRect(x0, top, x1 - x0, rh);
    label(g, 'العلامة', col[0], top + 47, '#FFD479', 32);
    label(g, 'المتزلج الأول', col[1], top + 47, '#FFD479', 32);
    label(g, 'المتزلج الأثقل', col[2], top + 47, '#FFD479', 32);
    [5, 10, 15].forEach((m, i) => {
      const y = top + rh * (i + 1);
      g.fillStyle = i % 2 ? '#F1F4F8' : '#E3E9F1';
      g.fillRect(x0, y, x1 - x0, rh);
      label(g, m + ' م', col[0], y + 47, C.ink, 34);
      label(g, rows.light[m] == null ? '—' : rows.light[m] + ' ث', col[1], y + 47, C.ink, 34);
      label(g, rows.heavy[m] == null ? '—' : rows.heavy[m] + ' ث', col[2], y + 47, C.ink, 34);
    });
    label(g, `القوة نفسها في المحاولتين: ${CONFIG.FORCE_N} نيوتن`, (x0 + x1) / 2, top + rh * 4 + 52, C.slate, 30);
    // الزخم
    const B = CONFIG.CATCH;
    const bx = W * 0.17;
    g.fillStyle = '#F7F3FF';
    roundRect(g, 50, top, W * 0.28, rh * 4 + 10, 20);
    g.fill();
    g.strokeStyle = C.purple;
    g.lineWidth = 3;
    g.stroke();
    label(g, 'التقاط الكرة', bx, top + 50, C.purple, 34);
    label(g, `قبل: ${B.ballMass} × ${B.ballSpeed} = ${B.ballMass * B.ballSpeed}`, bx, top + 120, C.ink, 32);
    label(g, `بعد: ${B.ballMass + B.skaterMass} × ${(B.ballMass * B.ballSpeed) / (B.ballMass + B.skaterMass)} = ${B.ballMass * B.ballSpeed}`, bx, top + 175, C.ink, 32);
    label(g, 'كجم.م/ث شرقاً', bx, top + 228, C.slate, 28);
    if (hypothesis) {
      g.fillStyle = '#FFF6DB';
      roundRect(g, 60, H - 190, W - 120, 120, 20);
      g.fill();
      g.strokeStyle = C.amber;
      g.lineWidth = 3;
      g.stroke();
      g.textAlign = 'center';
      g.fillStyle = C.ink;
      g.font = `700 38px ${FONT}`;
      g.fillText('فرضيتك: «' + hypothesis + '»', W / 2, H - 116);
    }
  };
}

function skaterIcon(g, x, y, s, color = '#2B6CB0') {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y - 120 * s, 22 * s, 0, Math.PI * 2);
  g.fill();
  roundRect(g, x - 24 * s, y - 95 * s, 48 * s, 80 * s, 14 * s);
  g.fill();
  g.fillRect(x - 18 * s, y - 20 * s, 12 * s, 18 * s);
  g.fillRect(x + 6 * s, y - 20 * s, 12 * s, 18 * s);
  g.fillStyle = '#333';
  roundRect(g, x - 34 * s, y - 4 * s, 68 * s, 10 * s, 4 * s);
  g.fill();
  g.fillStyle = '#8AC926';
  for (const dx of [-24, -8, 8, 24]) {
    g.beginPath();
    g.arc(x + dx * s, y + 10 * s, 6 * s, 0, Math.PI * 2);
    g.fill();
  }
}

function rocket(g, x, y, s, t) {
  g.fillStyle = '#E5E7EB';
  g.strokeStyle = C.slate;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x, y - 110 * s);
  g.quadraticCurveTo(x + 32 * s, y - 70 * s, x + 28 * s, y);
  g.lineTo(x - 28 * s, y);
  g.quadraticCurveTo(x - 32 * s, y - 70 * s, x, y - 110 * s);
  g.fill();
  g.stroke();
  g.fillStyle = C.red;
  g.beginPath();
  g.moveTo(x - 28 * s, y - 30 * s);
  g.lineTo(x - 52 * s, y + 10 * s);
  g.lineTo(x - 28 * s, y);
  g.fill();
  g.beginPath();
  g.moveTo(x + 28 * s, y - 30 * s);
  g.lineTo(x + 52 * s, y + 10 * s);
  g.lineTo(x + 28 * s, y);
  g.fill();
  const f = 0.8 + 0.2 * Math.sin(t * 20);
  g.fillStyle = C.amber;
  g.beginPath();
  g.moveTo(x - 18 * s, y);
  g.lineTo(x, y + 70 * s * f);
  g.lineTo(x + 18 * s, y);
  g.fill();
}

/** الاستنتاج: زوج القوى، ثم انتقال الزخم، ثم الصاروخ (متحرك) */
export function conclusion(text) {
  return (g, W, H, t) => {
    heading(g, W, 'أين تذهب القوة والزخم؟', null);
    const cy = H * 0.52;
    const p = 0.75 + 0.25 * Math.sin(t * 3);
    // 1) الساحب والمتزلج
    const x1 = W * 0.83;
    skaterIcon(g, x1 - 70, cy + 60, 1, '#2B6CB0');
    skaterIcon(g, x1 + 90, cy + 60, 1, '#6B7280');
    g.strokeStyle = '#F2B705';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(x1 - 40, cy - 10);
    g.lineTo(x1 + 60, cy - 10);
    g.stroke();
    arrow(g, x1 - 20, cy - 60, x1 - 20 + 110 * p, cy - 60, C.green, 10);
    arrow(g, x1 + 40, cy + 120, x1 + 40 - 110 * p, cy + 120, '#E36414', 10);
    label(g, 'فعل = رد فعل', x1, cy - 120, C.ink, 34);
    // 2) الكرة والمتزلج
    const x2 = W * 0.5;
    const k = (t % 4) / 4;
    const bx = k < 0.5 ? x2 - 170 + k * 2 * 200 : x2 + 30 + (k - 0.5) * 30;
    const sx = k < 0.5 ? x2 + 60 : x2 + 60 + (k - 0.5) * 30;
    skaterIcon(g, sx, cy + 60, 1, '#2B6CB0');
    ball(g, bx, cy - 20, 22, '#B22222');
    label(g, 'قبل = 10', x2 - 60, cy + 150, C.ink, 30);
    label(g, 'بعد = 10', x2 + 110, cy + 150, C.ink, 30);
    label(g, 'الزخم الكلي ثابت', x2, cy - 120, C.ink, 34);
    // 3) الصاروخ
    const x3 = W * 0.17;
    rocket(g, x3, cy + 50 - ((t * 25) % 30), 1, t);
    arrow(g, x3 + 90, cy + 60, x3 + 90, cy + 60 + 90 * p, '#E36414', 10);
    arrow(g, x3 + 90, cy - 20, x3 + 90, cy - 20 - 90 * p, C.green, 10);
    label(g, 'الغازات ↓  الصاروخ ↑', x3, cy - 120, C.ink, 34);
    g.strokeStyle = '#D1D5DB';
    g.lineWidth = 3;
    for (const x of [W * 0.335, W * 0.665]) {
      g.beginPath();
      g.moveTo(x, 200);
      g.lineTo(x, H - 150);
      g.stroke();
    }
    if (text) caption(g, W, H, text, 38);
  };
}

/** من المختبر إلى الحياة: طائر، صاروخ، كرات بلياردو تتباطأ بالاحتكاك (متحرك) */
export function life(text) {
  return (g, W, H, t) => {
    heading(g, W, 'أزواج القوى في حياتنا', null);
    const cy = H * 0.5;
    // طائر
    const x1 = W * 0.83;
    const flap = Math.sin(t * 6);
    g.fillStyle = '#4B5563';
    g.beginPath();
    g.ellipse(x1, cy, 60, 30, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(x1 + 60, cy - 18, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.amber;
    g.beginPath();
    g.moveTo(x1 + 78, cy - 20);
    g.lineTo(x1 + 104, cy - 12);
    g.lineTo(x1 + 78, cy - 8);
    g.fill();
    g.fillStyle = '#6B7280';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x1 - 20, cy - 6);
      g.quadraticCurveTo(x1 - 10 + s * 10, cy - 70 * flap - 10, x1 + 30, cy - 90 * flap);
      g.lineTo(x1 + 20, cy - 4);
      g.fill();
    }
    arrow(g, x1 - 40, cy + 60, x1 - 40, cy + 150, '#E36414', 9);
    arrow(g, x1 + 40, cy - 70, x1 + 40, cy - 160, C.green, 9);
    label(g, 'يدفع الهواء ↓ فيدفعه ↑', x1, cy + 200, C.ink, 30);
    // صاروخ
    const x2 = W * 0.5;
    rocket(g, x2, cy + 40, 1, t);
    label(g, 'يدفع غازاته فتدفعه', x2, cy + 200, C.ink, 30);
    // بلياردو مع الاحتكاك
    const x3 = W * 0.17;
    const T = t % 5;
    g.fillStyle = C.felt;
    roundRect(g, x3 - 200, cy - 70, 400, 140, 14);
    g.fill();
    const v0 = 160, dec = 60;
    const tt = Math.min(T, v0 / dec);
    const d = v0 * tt - 0.5 * dec * tt * tt;
    ball(g, x3 - 160 + d * 0.9, cy, 22, '#B22222');
    arrow(g, x3 + 140, cy + 100, x3 + 40, cy + 100, '#6B7280', 8);
    label(g, 'الاحتكاك قوة خارجية تبطئها', x3, cy + 200, C.ink, 30);
    if (text) caption(g, W, H, text, 36);
  };
}

/** السلامة في التزلج */
export function safety(title) {
  return (g, W, H) => {
    heading(g, W, title || 'السلامة في التزلج', null);
    const items = [
      ['خوذة', (x, y) => {
        g.fillStyle = C.blue;
        g.beginPath();
        g.arc(x, y + 20, 70, Math.PI, 0);
        g.fill();
        g.fillRect(x - 78, y + 14, 156, 14);
      }],
      ['واقيات الذراع والساق', (x, y) => {
        g.fillStyle = '#1F2937';
        roundRect(g, x - 70, y - 30, 60, 100, 20);
        g.fill();
        roundRect(g, x + 10, y - 50, 60, 120, 20);
        g.fill();
        g.fillStyle = '#F2B705';
        g.beginPath();
        g.ellipse(x - 40, y + 10, 22, 30, 0, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.ellipse(x + 40, y + 0, 22, 34, 0, 0, Math.PI * 2);
        g.fill();
      }],
      ['أرضية مستوية ملساء بلا عوائق', (x, y) => {
        g.fillStyle = '#9CA3AF';
        g.fillRect(x - 110, y + 40, 220, 16);
        g.strokeStyle = C.green;
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(x - 40, y - 10);
        g.lineTo(x - 10, y + 20);
        g.lineTo(x + 50, y - 50);
        g.stroke();
      }],
      ['زلاجتان متوازيتان', (x, y) => {
        for (const dx of [-35, 35]) {
          g.fillStyle = '#2D3748';
          roundRect(g, x + dx - 20, y - 60, 40, 110, 10);
          g.fill();
          g.fillStyle = '#8AC926';
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            g.arc(x + dx, y - 45 + k * 30, 8, 0, Math.PI * 2);
            g.fill();
          }
        }
      }],
    ];
    items.forEach(([name, draw], i) => {
      const x = W * (0.86 - i * 0.24), y = H * 0.5;
      g.fillStyle = '#F1F5F9';
      roundRect(g, x - 150, y - 150, 300, 330, 26);
      g.fill();
      draw(x, y - 10);
      label(g, name, x, y + 150, C.ink, 30);
    });
  };
}

/** سؤال على السبورة بخط كبير */
export function question(top, main) {
  return (g, W, H) => {
    heading(g, W, top, null);
    g.textAlign = 'center';
    g.fillStyle = C.ink;
    let size = 70;
    g.font = `700 ${size}px ${FONT}`;
    let lines = wrapLines(g, main || '', W - 160);
    while (lines.length > 3 && size > 40) {
      size -= 6;
      g.font = `700 ${size}px ${FONT}`;
      lines = wrapLines(g, main || '', W - 160);
    }
    const y0 = H / 2 - ((lines.length - 1) * size * 1.3) / 2 + size * 0.35;
    lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * size * 1.3));
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
