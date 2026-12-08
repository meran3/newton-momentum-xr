// منطق التصحيح حسب nasij-scoring/v1 — ملف مستقل بدون three.js حتى يُختبر في node.
//
// تفسيرات اخترناها حيث القواعد ما تحدد (كلها قابلة للتعديل من config.js):
// - درجة البند = max × نسبة الإنجاز × معامل المحاولة × (1 − خصم التلميح).
// - خصم التلميح: أول تلميح 10%، تلميحان أو أكثر 25% (غير تراكمي). لا خصم في مشهد hints_allowed=false.
// - البند الحرج "مفتوح" إذا انتهى بدرجة صفر أو لم يُسجَّل أصلاً.
// - بنود مشهد لا يدخل في الدرجة (counts_in_score=false) لا تفتح بنداً حرجاً إلا إذا فُعّل baselineCriticalCounts.
// - البنود recorded_only تُسجَّل للمقارنة (قبلي/بعدي) ولا تدخل في أي مجموع.

export function attemptFactor(scene, attempt) {
  const f = scene.attempt_factors || [1];
  return f[Math.min(Math.max(attempt, 1) - 1, f.length - 1)];
}

export function hintPenalty(config, scene, hintsUsed) {
  if (!scene.hints_allowed || !hintsUsed) return 0;
  const p = config.hint_penalties || [];
  if (!p.length) return 0;
  return p[Math.min(hintsUsed - 1, p.length - 1)];
}

/**
 * درجة نمط "اكتشف الأخطاء" (AM-03): نسبة الأهداف المكتشفة، ثم خصم على الإنذارات الكاذبة
 * بعد عدد مسموح = floor(false_alarm_free_ratio × عدد العناصر المعروضة).
 * كل إنذار كاذب زائد يخصم نسبة false_alarm_free_ratio من الدرجة.
 */
export function findErrorsFraction(config, { found, targets, falseAlarms, shown }) {
  const ratio = config.false_alarm_free_ratio ?? 0.25;
  const free = Math.floor(ratio * shown);
  const extra = Math.max(0, falseAlarms - free);
  return Math.max(0, Math.min(1, found / targets - extra * ratio));
}

export function createScorer(rules, opts = {}) {
  const config = rules.config;
  const options = { baselineCriticalCounts: false, ...opts };
  const itemIndex = new Map();
  for (const scene of rules.scenes) {
    for (const item of scene.items) itemIndex.set(item.id, { item, scene });
  }
  const results = new Map(); // itemId -> {score, fraction, attempt, hintsUsed, response, correct}
  const statements = [];

  function record(itemId, { fraction = 0, attempt = 1, hintsUsed = 0, response = null, correct = null } = {}) {
    const entry = itemIndex.get(itemId);
    if (!entry) throw new Error('بند غير معروف: ' + itemId);
    const { item, scene } = entry;
    const raw = item.recorded_only
      ? 0
      : item.max * fraction * attemptFactor(scene, attempt) * (1 - hintPenalty(config, scene, hintsUsed));
    const score = Math.round(raw * 100) / 100;
    const res = { score, fraction, attempt, hintsUsed, response, correct };
    results.set(itemId, res);
    statements.push({
      verb: 'answered',
      timestamp: new Date().toISOString(),
      object: { id: itemId, name: item.label, method: item.method, scene: scene.id },
      result: {
        score: { raw: score, min: 0, max: item.recorded_only ? 0 : item.max },
        success: correct,
        response,
        extensions: { attempt, hintsUsed, recorded_only: item.recorded_only, critical: item.critical },
      },
    });
    return res;
  }

  function sumScenes(filter) {
    let got = 0, max = 0;
    for (const scene of rules.scenes.filter(filter)) {
      max += scene.max;
      for (const item of scene.items) {
        if (item.recorded_only) continue;
        got += results.get(item.id)?.score ?? 0;
      }
    }
    return { got, max, ratio: max ? got / max : 0 };
  }

  function summary() {
    const perf = sumScenes((s) => s.counts_in_score && s.purpose !== 'summative');
    const quiz = sumScenes((s) => s.counts_in_score && s.purpose === 'summative');
    const openCritical = [];
    for (const scene of rules.scenes) {
      if (!scene.counts_in_score && !options.baselineCriticalCounts) continue;
      for (const item of scene.items) {
        if (!item.critical) continue;
        const r = results.get(item.id);
        if (!r || r.score <= 0) openCritical.push(item.label);
      }
    }
    const criticalOpen = openCritical.length > 0;
    let composite = config.performance_weight * perf.ratio + config.quiz_weight * quiz.ratio;
    if (criticalOpen) composite = Math.min(composite, config.critical_cap);
    const passed =
      composite >= config.pass_composite &&
      perf.ratio >= config.min_performance &&
      quiz.ratio >= config.min_quiz &&
      !criticalOpen;
    const prePost = [];
    for (const scene of rules.scenes) {
      for (const item of scene.items) {
        if (item.recorded_only) prePost.push({ id: item.id, label: item.label, correct: results.get(item.id)?.correct ?? null });
      }
    }
    return {
      performance: perf,
      quiz,
      composite,
      criticalOpen,
      openCritical,
      passed,
      prePost,
      scoreRaw: Math.round(perf.got + quiz.got),
      scoreMax: perf.max + quiz.max,
    };
  }

  function finalStatements() {
    const s = summary();
    const now = new Date().toISOString();
    return [
      ...statements,
      { verb: 'completed', timestamp: now, object: { id: rules.project.id, name: rules.project.title } },
      {
        verb: s.passed ? 'passed' : 'failed',
        timestamp: now,
        object: { id: rules.project.id, name: rules.project.title },
        result: {
          score: { raw: s.scoreRaw, min: 0, max: s.scoreMax, scaled: Math.round(s.performance.ratio * 1000) / 1000 },
          success: s.passed,
          extensions: { composite: s.composite, quiz: s.quiz.ratio, critical_open: s.criticalOpen },
        },
      },
    ];
  }

  return { record, summary, finalStatements, results, get: (id) => results.get(id) };
}
