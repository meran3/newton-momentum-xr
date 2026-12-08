import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SHOTS, DEFAULT_SHOT, TOOL_NAMES, SCENE_STAND } from './shots.js';
import { findErrorsFraction } from './scoring.js';
import { LAYOUT } from './lab.js';
import { makeLabel } from './textPanel.js';
import * as BOARD from './board.js';
if (CONFIG.DEBUG) window.BOARDX = BOARD;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

class Narration {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.token = 0;
  }
  play(id) {
    return this.playSeq([id]);
  }
  /** تشغيل عدة ملفات متتالية (لقطتان مقسومتان في الحزمة) */
  async playSeq(ids) {
    this.stop();
    const token = ++this.token;
    for (const id of ids) {
      if (token !== this.token) return;
      await new Promise((resolve) => {
        const a = this.audio;
        const done = () => {
          a.onended = a.onerror = null;
          resolve();
        };
        a.onended = done;
        a.onerror = done;
        a.src = CONFIG.AUDIO_DIR + id + '.mp3';
        this.onStart?.();
        a.play().catch(done);
      });
    }
    if (token === this.token) this.onEnd?.();
  }
  stop() {
    this.token++;
    if (!this.audio.paused) this.audio.pause();
    this.onEnd?.();
  }
}

/** إبراز أداة بلون انبعاث (تُنسخ الخامات مرة واحدة حتى لا يتأثر غيرها) */
function highlight(obj, color) {
  obj.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.visible) return;
    if (!o.userData.ownMat) {
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      o.userData.ownMat = true;
    }
    for (const m of [].concat(o.material)) if (m.emissive) m.emissive.setHex(color ?? 0x000000);
  });
}

export class Flow {
  constructor({ pkg, scorer, panel, lab, lane, figure, input, panelHandler, loco }) {
    Object.assign(this, { pkg, scorer, panel, lab, lane, figure, input, panelHandler, loco });
    this.cards = new Map(pkg.knowledge_cards.map((c) => [c.id, c]));
    this.rulesScenes = new Map(pkg.scoring.scenes.map((s) => [s.id, s]));
    this.items = new Map(pkg.scoring.scenes.flatMap((s) => s.items.map((i) => [i.id, i])));
    this.shotById = new Map(pkg.scenes.flatMap((s) => s.shots.map((sh) => [sh.id, sh])));
    this.title = CONFIG.TITLE || pkg.project.title;
    this.memory = {};
    this.narration = new Narration();
    this.narration.onStart = () => {
      this.lab.talking = this.currentSpeakerIsTeacher;
      this.lab.narrating = true;
    };
    this.narration.onEnd = () => {
      this.lab.talking = false;
      this.lab.narrating = false;
    };
    this.extraHandlers = [];
    this.timers = [];
  }

  // ---------- أدوات عامة ----------
  setHandlers(...extra) {
    this.extraHandlers = extra;
    this.input.setHandlers([this.panelHandler, ...extra]);
  }

  /** يعرض محتوى ويعيد معرف أول زر يُضغط من قائمة المعرفات المقبولة */
  ask(content, accept = null) {
    this.panel.set(content);
    return new Promise((resolve) => {
      this.panel.onButton = (id) => {
        if (accept && !accept.includes(id)) return;
        resolve(id);
      };
    });
  }

  header(scene, shot) {
    const total = this.pkg.scenes.length;
    return `المشهد ${scene.index} من ${total} · ${scene.title}` + (shot ? `  —  ${shot.title}` : '');
  }

  speaker(shot) {
    return shot.speaker?.kind === 'character' ? 'معلم العلوم' : 'الراوي';
  }

  orb(where) {
    const t = this.lab.orbTarget;
    const env = this.lab.env;
    const L = env.LANE;
    if (where === 'teacher') t.copy(LAYOUT.teacher).add(new THREE.Vector3(0.45, 2.0, 0.25));
    else if (where === 'lane') t.set(env.markX(7.5), 2.2, L.z);
    else if (where === 'cart') t.set(CONFIG.CART.x, 1.32, CONFIG.CART.z);
    else if (where === 'skater') t.set(env.markX(0) + 0.6, 2.15, L.z - 0.9);
    else if (where === 'data') t.set(CONFIG.DATA_BOARD.x - 0.2, CONFIG.DATA_BOARD.y + 0.1, CONFIG.DATA_BOARD.z + 1.3);
    else if (where === 'figure') t.copy(this.figure.mesh.position).add(new THREE.Vector3(0, 0.38, -0.55));
    else t.copy(LAYOUT.screen).add(new THREE.Vector3(1.75, 0.55, 0.3));
  }

  /** ما يُعرض على السبورة في هذه اللقطة */
  drawBoard(scene, shot, cfg) {
    const S = this.lab.screen;
    const top = scene.title;
    switch (cfg.board) {
      case 'billiards':
        return S.setDrawer(BOARD.billiards(top, shot.on_screen_text), true);
      case 'handWall':
        return S.setDrawer(BOARD.handWall('القانون الثالث لنيوتن · الفعل ورد الفعل', false));
      case 'handWallAsk':
        return S.setDrawer(BOARD.handWall(shot.on_screen_text, true));
      case 'momentum':
        return S.setDrawer(BOARD.question('الزخم وحفظه', 'الزخم = الكتلة × السرعة المتجهة (كجم.م/ث) · ويبقى الزخم الكلي ثابتاً ما لم تؤثر قوى خارجية'));
      case 'tables':
        return S.setDrawer(BOARD.tables(this.lane.data.state.rows, this.memory.hypothesis));
      case 'conclusion':
        return S.setDrawer(BOARD.conclusion(shot.on_screen_text), true);
      case 'life':
        return S.setDrawer(BOARD.life(null), true);
      case 'safety':
        return S.setDrawer(BOARD.safety());
      case 'question':
        return S.setDrawer(BOARD.question(shot.on_screen_text || scene.title, shot.voice));
      default:
        S.set(top, shot.on_screen_text || shot.title);
    }
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  async prepareShot(scene, shot, cfg) {
    this.clearTimers();
    this.narration.stop();
    this.setHandlers();
    this.panel.onButton = null;
    // المحطة: المشي إليها قبل أن يبدأ الكلام
    const stand = cfg.stand || SCENE_STAND[scene.index] || 'bench';
    if (this.loco && stand !== this.loco.station) {
      this.panel.set({ header: this.header(scene, shot), body: ['…'] });
      await this.loco.goTo(stand);
    }
    this.currentSpeakerIsTeacher = shot.speaker?.kind === 'character';
    this.drawBoard(scene, shot, cfg);
    this.orb(cfg.orb);
    if (cfg.lane) this.lane.setup(cfg.lane);
    this.figure.mesh.visible = !!cfg.figure;
    if (cfg.figure === 'handWallAsk') this.figure.setDrawer(BOARD.handWall(shot.on_screen_text, true));
    this.lab.setPush(false);
    if (cfg.push) {
      // يضع المعلم يده على الحائط مع «حين أدفع هذا الحائط»، ثم يلتفت إلى المتعلم
      this.timers.push(setTimeout(() => this.lab.setPush(true), 2200), setTimeout(() => this.lab.setPush(false), 7600));
    }
    const ids = [shot.id, ...(cfg.mergeNext ? [cfg.mergeNext] : [])];
    this.narration.playSeq(ids);
  }

  base(scene, shot, extra = {}) {
    let voice = shot.voice;
    const cfg = SHOTS[shot.id] || {};
    if (cfg.mergeNext) voice = voice.replace(/[،,]\s*$/, '، ') + this.shotById.get(cfg.mergeNext)?.voice;
    return { header: this.header(scene, shot), speaker: this.speaker(shot), voice, ...extra };
  }

  // ---------- التشغيل ----------
  async run(startScene = 1) {
    this.lab.screen.set('المختبر العلمي التطبيقي الغامر', this.title);
    await this.ask(
      {
        header: 'تحدي الأمد · مختبر العلوم الغامر',
        title: this.title,
        body: [
          CONFIG.SUBJECT_LINE,
          'ستسحب متزلجاً بقوة ثابتة في ممر التزلج وتقيس الزمن عند العلامات، وتكرر بمتزلج أثقل، ثم ترى كيف ينتقل الزخم حين يلتقط متزلج ساكن كرة.',
          'المدة قرابة 12 دقيقة. استعمل الشعاع والزناد في النظارة، أو الفأرة في المتصفح.',
        ],
        note: 'حقوق النماذج: أسطوانة الغاز — Alexander Troianovskyi، والمجهر — VeeRuby Technologies (CC BY 4.0، بتعديل الخامات). بقية النماذج CC0 أو من مكتبة الأمد.',
        buttons: [{ id: 'start', label: 'ابدأ التجربة', kind: 'action' }],
      },
      ['start']
    );
    await this.loco?.goTo('bench'); // يمشي المتعلم من الباب إلى طاولة العمل أمام السبورة
    for (const scene of this.pkg.scenes) {
      if (scene.index < startScene) continue;
      await this.sceneIntro(scene);
      for (const shot of scene.shots) await this.playShot(scene, shot);
    }
    this.narration.stop();
    this.clearTimers();
    await this.results();
  }

  async sceneIntro(scene) {
    this.lab.screen.set('المشهد ' + scene.index, scene.title);
    this.figure.mesh.visible = false;
    this.setHandlers();
    const rules = this.rulesScenes.get(scene.id);
    const body = [scene.environment?.delta].filter(Boolean);
    if (rules?.purpose === 'summative') body.push('في هذا المشهد إجابة واحدة لكل سؤال، بدون تلميحات.');
    await this.ask(
      {
        header: `المشهد ${scene.index} من ${this.pkg.scenes.length}`,
        title: scene.title,
        body,
        buttons: [{ id: 'go', label: 'متابعة', kind: 'action' }],
      },
      ['go']
    );
  }

  async playShot(scene, shot) {
    const cfg = { ...DEFAULT_SHOT, ...(SHOTS[shot.id] || {}) };
    if (cfg.skip) return;
    await this.prepareShot(scene, shot, cfg);
    const track = shot.track?.[0];
    const item = track ? this.items.get(track.item_id) : null;
    const rules = this.rulesScenes.get(scene.id);

    if (cfg.kind === 'findErrors') await this.findErrors(scene, shot, cfg, item);
    else if (cfg.kind === 'inspect') await this.inspect(scene, shot, cfg);
    else if (cfg.kind === 'order') await this.order(scene, shot, cfg, item, rules);
    else if (cfg.kind === 'pull' || cfg.kind === 'catch') {
      await this.demo(scene, shot, cfg);
      await this.mcq(scene, shot, item, rules, cfg);
      if (cfg.kind === 'catch') this.lane.data.set({ solved: true });
    } else if (cfg.kind === 'selfExplain') await this.selfExplain(scene, shot, cfg, item);
    else if (shot.options?.length) await this.mcq(scene, shot, item, rules, cfg);
    else await this.learn(scene, shot, cfg);
    this.narration.stop();
    this.lab.setPush(false);
  }

  /** لقطة عرض أو تعلّم: النص وبطاقة المعرفة ومصدرها */
  async learn(scene, shot) {
    const kc = shot.knowledge_card_ids?.map((k) => this.cards.get(k)).find(Boolean);
    const note = kc ? `المصدر: ${kc.source.title}، ${/^\d/.test(kc.source.page) ? 'ص ' : ''}${kc.source.page}` : null;
    await this.ask(this.base(scene, shot, { note, buttons: [{ id: 'next', label: 'متابعة', kind: 'action' }] }), ['next']);
  }

  // ---------- سؤال اختيار من متعدد ----------
  async mcq(scene, shot, item, rules, cfg) {
    const opts = shot.options;
    const correctId = opts.find((o) => o.value === 1)?.id;
    const recordOnly = item?.recorded_only;
    const prediction = !recordOnly && opts.filter((o) => o.value !== 1).every((o) => o.feedback.startsWith('ستختبر'));
    const summative = rules?.purpose === 'summative';
    const factors = rules?.attempt_factors || [1];
    const zeroAt = factors.findIndex((f) => f === 0);
    const maxAttempts = recordOnly || prediction || summative ? 1 : Math.max(1, zeroAt === -1 ? factors.length : zeroAt);
    const hintsAllowed = rules?.hints_allowed && !recordOnly && !prediction;

    let attempt = 1;
    let hintsUsed = 0;
    let note = null;
    const states = {};
    const body = [];
    if (cfg.recall && this.memory[cfg.recall]) body.push('فرضيتك كانت: «' + this.memory[cfg.recall] + '»');
    const draw = (finished) => {
      const buttons = opts.map((o, i) => ({
        id: o.id,
        label: o.text,
        badge: LETTERS[i] + ')',
        state: states[o.id] || (finished ? 'disabled' : undefined),
      }));
      if (!finished && hintsAllowed && hintsUsed < 2) buttons.push({ id: 'hint', label: hintsUsed ? 'تلميح آخر' : 'تلميح', kind: 'action' });
      if (finished) buttons.push({ id: 'next', label: 'متابعة', kind: 'action' });
      this.panel.set(this.base(scene, shot, { body, note: note?.text, noteColor: note?.color, buttons }));
    };
    draw(false);

    return new Promise((resolve) => {
      let finished = false;
      this.panel.onButton = (id) => {
        if (id === 'next' && finished) return resolve();
        if (finished) return;
        if (id === 'hint') {
          hintsUsed++;
          if (hintsUsed === 1) {
            const kc = shot.knowledge_card_ids?.map((k) => this.cards.get(k)).find(Boolean);
            note = { text: cfg.hint || (kc ? 'تلميح: ' + kc.text : 'تلميح: راجع ما لاحظته في التجربة.') };
          } else {
            const wrong = opts.find((o) => o.id !== correctId && !states[o.id]);
            if (wrong) states[wrong.id] = 'disabled';
            note = { text: 'تلميح: استبعدنا خياراً غير صحيح.' };
          }
          return draw(false);
        }
        const opt = opts.find((o) => o.id === id);
        if (!opt) return;
        const ok = opt.value === 1;
        if (recordOnly || prediction) {
          states[id] = 'selected';
          note = { text: opt.feedback };
          if (item) this.scorer.record(item.id, { fraction: ok ? 1 : 0, attempt, hintsUsed, response: opt.text, correct: ok });
          if (cfg.remember) this.memory[cfg.remember] = opt.text;
          this.input.haptic?.('press');
          finished = true;
          return draw(true);
        }
        this.input.haptic?.(ok ? 'ok' : 'no');
        if (ok) {
          states[id] = 'correct';
          note = { text: opt.feedback, color: 'rgba(31, 143, 90, 0.25)' };
          if (item) this.scorer.record(item.id, { fraction: 1, attempt, hintsUsed, response: opt.text, correct: true });
          finished = true;
          return draw(true);
        }
        states[id] = 'wrong';
        if (attempt >= maxAttempts) {
          states[correctId] = 'correct';
          note = { text: opt.feedback + (summative ? '' : ' الإجابة الصحيحة مظللة بالأخضر.'), color: 'rgba(168, 58, 58, 0.25)' };
          if (item) this.scorer.record(item.id, { fraction: 0, attempt, hintsUsed, response: opt.text, correct: false });
          finished = true;
          return draw(true);
        }
        attempt++;
        note = { text: opt.feedback + ' حاول مرة أخرى.', color: 'rgba(168, 58, 58, 0.25)' };
        draw(false);
      };
    });
  }

  // ---------- اكتشف خطأين (IP-03) ----------
  async findErrors(scene, shot, cfg, item) {
    await this.lane.ready;
    if (!this.lane.people) this.lane.setup('errors');
    const groups = this.lane.errorTargets();
    const found = new Set();
    let falseAlarms = 0;
    let note = null;
    const shown = cfg.targets.length + cfg.distractors.length;
    const marks = [];
    const draw = (done) =>
      this.panel.set(
        this.base(scene, shot, {
          body: [`اكتشفت ${found.size} من ${cfg.targets.length}. أشر إلى موضع الخطأ في الممر.`],
          note,
          buttons: done ? [{ id: 'next', label: 'متابعة', kind: 'action' }] : [],
        })
      );
    draw(false);
    const hintTimer = setTimeout(() => {
      if (found.size < cfg.targets.length) {
        note = cfg.hint;
        draw(false);
      }
    }, CONFIG.FIND_ERRORS_HINT_SECONDS * 1000);
    const eye = new THREE.Vector3(CONFIG.LANE_EYE.x, 1.6, CONFIG.LANE_EYE.z);
    const markAt = (point, text, color) => {
      // حجم البطاقة يتناسب مع بعدها حتى تُقرأ القريبة والبعيدة
      const s = makeLabel(text, { size: THREE.MathUtils.clamp(point.distanceTo(eye) * 0.016, 0.06, 0.16), border: color });
      s.position.copy(point).add(new THREE.Vector3(0, 0.2, 0));
      this.lane.root.add(s);
      marks.push(s);
      return s;
    };
    const anchor = (key, hit) => {
      const P = this.lane.people;
      if (key === 'gear' && P) return P.skater.local(0, 0.62, 0);
      if (key === 'slope') return this.lane.girl.local(0, 0.95, 0);
      return hit.point.clone();
    };

    await new Promise((resolve) => {
      const handlers = Object.entries(groups).map(([key, objects]) => ({
        objects,
        click: (hit) => {
          const target = cfg.targets.find((t) => t.key === key);
          if (target) {
            if (found.has(key)) return;
            found.add(key);
            this.input.haptic?.('ok');
            markAt(anchor(key, hit), '✓ ' + target.found, '#3ddc84');
            if (found.size === cfg.targets.length) {
              clearTimeout(hintTimer);
              const kc = this.cards.get(shot.knowledge_card_ids?.[0]);
              note = kc ? kc.text : null;
              draw(true);
              this.panel.onButton = (id) => id === 'next' && resolve();
            } else draw(false);
          } else {
            falseAlarms++;
            this.input.haptic?.('no');
            const s = markAt(hit.point.clone(), 'ليس خطأ سلامة', '#ff6b6b');
            setTimeout(() => {
              this.lane.root.remove(s);
            }, 1500);
          }
        },
      }));
      this.setHandlers(...handlers);
    });
    clearTimeout(hintTimer);
    const fraction = findErrorsFraction(this.pkg.scoring.config, { found: found.size, targets: cfg.targets.length, falseAlarms, shown });
    if (item) this.scorer.record(item.id, { fraction, response: { found: [...found], falseAlarms }, correct: fraction > 0 });
    for (const m of marks) this.lane.root.remove(m);
    // يلبس المتزلج معداته وينتقل الزميل إلى الأرضية المستوية: تبدأ التجربة بأمان
    this.lane.setup('idle');
  }

  // ---------- افحص الأدوات (IP-04) ----------
  async inspect(scene, shot, cfg) {
    const seen = new Set();
    const tools = this.lane.tools;
    const labels = [];
    const draw = () => {
      const done = seen.size === cfg.parts.length;
      this.panel.set(
        this.base(scene, shot, {
          body: [`المس كل أداة على العربة لتعرف اسمها (${seen.size} من ${cfg.parts.length}).`],
          buttons: [
            ...cfg.parts.map((k) => ({ id: 'p:' + k, label: TOOL_NAMES[k], badge: seen.has(k) ? '✓' : '○', state: seen.has(k) ? 'correct' : undefined })),
            ...(done ? [{ id: 'next', label: 'متابعة', kind: 'action' }] : []),
          ],
        })
      );
    };
    const reveal = (k) => {
      highlight(tools[k], 0x1c4f7a);
      if (seen.has(k)) return;
      seen.add(k);
      this.input.haptic?.('ok');
      const p = new THREE.Box3().setFromObject(tools[k]).getCenter(new THREE.Vector3());
      const l = makeLabel(TOOL_NAMES[k].split(':')[0], { size: 0.045 });
      l.position.copy(p).add(new THREE.Vector3(0, 0.14 + labels.length * 0.0, 0));
      this.lane.root.add(l);
      labels.push(l);
      draw();
    };
    draw();
    await new Promise((resolve) => {
      this.panel.onButton = (id) => {
        if (id === 'next' && seen.size === cfg.parts.length) return resolve();
        if (id.startsWith('p:')) reveal(id.slice(2));
      };
      this.setHandlers(
        ...cfg.parts.map((k) => ({
          objects: [tools[k]],
          hover: (hit) => highlight(tools[k], hit ? 0x2a5577 : seen.has(k) ? 0x1c4f7a : null),
          click: () => reveal(k),
        }))
      );
    });
    for (const k of cfg.parts) highlight(tools[k], null);
    for (const l of labels) this.lane.root.remove(l);
  }

  // ---------- رتب الخطوات (IP-06) ----------
  async order(scene, shot, cfg, item, rules) {
    const factors = rules.attempt_factors;
    let attempt = 1;
    let picked = [];
    let note = null;
    let finished = false;
    const draw = () =>
      this.panel.set(
        this.base(scene, shot, {
          body: ['اختر البطاقات بالترتيب: الأولى ثم الثانية ثم...'],
          note,
          buttons: [
            ...cfg.shuffle.map((i) => {
              const pos = picked.indexOf(i);
              return {
                id: 's:' + i,
                label: cfg.steps[i],
                badge: pos >= 0 ? `(${pos + 1})` : '•',
                state: finished ? (pos >= 0 ? 'correct' : 'disabled') : pos >= 0 ? 'selected' : undefined,
              };
            }),
            ...(finished ? [{ id: 'next', label: 'متابعة', kind: 'action' }] : []),
          ],
        })
      );
    draw();
    await new Promise((resolve) => {
      this.panel.onButton = (id) => {
        if (finished) return id === 'next' && resolve();
        if (!id.startsWith('s:')) return;
        const i = Number(id.slice(2));
        if (picked.includes(i)) return;
        if (i !== picked.length) {
          this.input.haptic?.('no');
          // خطأ واحد يعيد البطاقات مع تلميح؛ وبعد آخر محاولة مسموحة يُعرض الترتيب الصحيح
          if (factors[Math.min(attempt, factors.length - 1)] === 0) {
            picked = cfg.steps.map((_, k) => k);
            finished = true;
            note = 'هذا هو الترتيب الصحيح كما في كراسة التجارب.';
            if (item) this.scorer.record(item.id, { fraction: 0, attempt, correct: false });
            return draw();
          }
          attempt++;
          picked = [];
          note = cfg.retryHint;
          return draw();
        }
        this.input.haptic?.('press');
        picked.push(i);
        if (picked.length === cfg.steps.length) {
          finished = true;
          note = 'أحسنت، هذا هو الترتيب الصحيح.';
          this.input.haptic?.('ok');
          if (item) this.scorer.record(item.id, { fraction: 1, attempt, correct: true });
        }
        draw();
      };
    });
  }

  // ---------- السحب والالتقاط في الممر ----------
  async demo(scene, shot, cfg) {
    await this.lane.ready;
    const isPull = cfg.kind === 'pull';
    const actLabel = isPull ? (cfg.run === 'heavy' ? 'اسحب المتزلج الأثقل' : 'اسحب المتزلج') : 'اقذف الكرة';
    let runs = 0;
    let busy = false;
    const draw = () =>
      this.panel.set(
        this.base(scene, shot, {
          body: [cfg.instruction],
          note: busy ? (isPull ? 'السحب جارٍ… راقب لوحة القياس.' : 'راقب المتزلج والكرة…') : null,
          buttons: busy
            ? []
            : runs
              ? [{ id: 'again', label: 'أعد العرض', kind: 'action' }, { id: 'next', label: 'أجب عن السؤال', kind: 'action' }]
              : [{ id: 'go', label: actLabel, kind: 'action' }],
        })
      );
    const go = async () => {
      if (busy) return;
      busy = true;
      this.input.haptic?.('press');
      draw();
      if (isPull) await this.lane.pull(cfg.run);
      else await this.lane.throwBall();
      busy = false;
      runs++;
      draw();
    };
    this.lane.ping = () => this.input.haptic?.('ok');
    draw();
    const P = this.lane.people;
    const clickables = P ? (isPull ? [P.puller.wrap, this.lane.scale] : [P.helper.wrap, this.lane.ball]) : [];
    this.setHandlers({ objects: clickables, click: () => go() });
    await new Promise((resolve) => {
      this.panel.onButton = (id) => {
        if (id === 'go' || id === 'again') go();
        else if (id === 'next' && runs && !busy) resolve();
      };
    });
    // تبقى الإعادة متاحة بالإشارة إلى الساحب أو القاذف أثناء السؤال
  }

  // ---------- اشرح بلسانك (AM-11) ----------
  async selfExplain(scene, shot, cfg, item) {
    await this.ask(
      this.base(scene, shot, {
        voice: cfg.prompt,
        body: ['قلها بصوت مسموع أو في نفسك، ثم اعرض الإجابة النموذجية وقيّم شرحك.'],
        buttons: [{ id: 'show', label: 'اعرض الإجابة النموذجية', kind: 'action' }],
      }),
      ['show']
    );
    const id = await this.ask(
      this.base(scene, shot, {
        voice: cfg.prompt,
        note: cfg.model,
        body: ['كيف كان شرحك مقارنة بالإجابة النموذجية؟'],
        buttons: cfg.ratings.map((r) => ({ id: r.id, label: r.label })),
      }),
      cfg.ratings.map((r) => r.id)
    );
    const fraction = cfg.ratings.find((r) => r.id === id).fraction;
    if (item) this.scorer.record(item.id, { fraction, response: id, correct: fraction === 1 });
    this.narration.play(shot.id + '-closing'); // «أحسنت...» بعد أن يشرح الطالب، لا قبله
    await this.ask(this.base(scene, shot, { voice: cfg.closing, buttons: [{ id: 'next', label: 'عرض النتيجة', kind: 'action' }] }), ['next']);
  }

  // ---------- النتيجة ----------
  async results() {
    const s = this.scorer.summary();
    const pct = (x) => Math.round(x * 100) + '%';
    const statements = this.scorer.finalStatements();
    const payload = { type: 'nasij-result', project: this.pkg.project, summary: s, statements };
    window.nasijResult = payload;
    try {
      window.parent?.postMessage(payload, '*');
      localStorage.setItem('nasij-result-' + this.pkg.project.id, JSON.stringify(payload));
    } catch {}
    console.log('[nasij] result', payload);
    this.lab.screen.set(this.title, s.passed ? 'اجتزت التجربة' : 'أكمل التدريب وحاول مجدداً');
    const pre = s.prePost.find((p) => p.label.startsWith('القبلي'));
    const post = s.prePost.find((p) => p.label.startsWith('البعدي'));
    const mark = (v) => (v === true ? 'صحيحة' : v === false ? 'غير صحيحة' : '—');
    const body = [
      `الأداء في التجربة: ${pct(s.performance.ratio)}  (${Math.round(s.performance.got)} من ${s.performance.max})`,
      `الاختبار الختامي: ${pct(s.quiz.ratio)}  (${Math.round(s.quiz.got)} من ${s.quiz.max})`,
      `الدرجة المركبة: ${pct(s.composite)}`,
      `سؤال البداية: قبل التجربة ${mark(pre?.correct)}، وبعدها ${mark(post?.correct)}`,
    ];
    const note = s.passed
      ? 'أحسنت! اجتزت التجربة.'
      : s.criticalOpen
        ? 'لم تكتمل بنود أساسية: ' + s.openCritical.join('، ')
        : 'لم تصل إلى حد الاجتياز بعد (70% مركبة، 60% أداء، 50% اختبار).';
    for (;;) {
      const id = await this.ask(
        {
          header: 'النتيجة',
          title: s.passed ? 'اجتزت التجربة' : 'لم تجتز التجربة بعد',
          body,
          note,
          noteColor: s.passed ? 'rgba(31, 143, 90, 0.25)' : 'rgba(168, 58, 58, 0.25)',
          buttons: [
            { id: 'again', label: 'إعادة التجربة', kind: 'action' },
            ...(CONFIG.DEBUG && !this.input.renderer.xr.isPresenting ? [{ id: 'save', label: 'تنزيل النتيجة', kind: 'action' }] : []), // للاختبار فقط: ?debug
          ],
        },
        ['again', 'save']
      );
      if (id === 'again') return location.reload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'newton-momentum-result.json';
      a.click();
      await sleep(300);
    }
  }
}
