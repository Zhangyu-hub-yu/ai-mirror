/* ============================================================
   AI智能镜 · 计分逻辑（scoring.js）
   依赖 config.js 挂在 window.AIM.CONFIG 上的 4 表数据
   加载方式：普通 <script> 顺序加载，单一全局命名空间 window.AIM
   ============================================================ */
window.AIM = window.AIM || {};
(function (AIM) {
  'use strict';
  var CFG = AIM.CONFIG;
  var TABLES = CFG.TABLES, FIXES = CFG.FIXES, LEVEL = CFG.LEVEL, TH_DEFAULT = CFG.TH_DEFAULT;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

function bandOf(v) {
  if (v === null || v === undefined) return { cn: '待积累数据', cls: 'lv-na' };
  for (let i = 0; i < LEVEL.length; i++) if (v >= LEVEL[i].min) return LEVEL[i];
  return LEVEL[LEVEL.length - 1];
}

const r1 = (v) => Math.round(v * 10) / 10;

/* 按实测值落入哪一档直接取档位分，连续取档不叠加扣分 */
function tierScore(v, item) {
  const ts = item.tiers;
  for (let i = 0; i < ts.length; i++) {
    const bound = ts[i][0];
    if (item.dir === 'up' ? v >= bound : v <= bound) {
      return { val: ts[i][1], desc: ts[i][2], tierIdx: i };
    }
  }
  const last = ts[ts.length - 1];
  return { val: last[1], desc: last[2], tierIdx: ts.length - 1 };
}

/* 计分维度：S / I / L / T —— 满分 100 */
function scoreDim(dimKey, g) {
  const items = TABLES[dimKey];
  const rows = items.map((it) => {
    const v = g[it.key];
    const t = tierScore(v, it);
    const gap = Math.max(0, it.weight - t.val);
    return { code: it.code, nm: it.nm, weight: it.weight, val: t.val, gap: gap,
             real: v, unit: it.unit, desc: t.desc, sig: it.sig, it: it,
             status: gap === 0 ? 'good' : gap <= it.weight * 0.35 ? 'warn' : 'bad' };
  });
  let base = rows.reduce((s, x) => s + x.val, 0);
  const fixes = (FIXES[dimKey] || []).map((fx) => {
    const d = fx.calc(g);
    return { code: fx.code, nm: fx.nm, delta: d, desc: fx.desc(g), sig: fx.sig };
  });
  const fixSum = fixes.reduce((s, x) => s + x.delta, 0);
  const score = clamp(base + fixSum, 0, 100);
  /* 扣分来源明细（用于分项得分明细 TOP3） */
  const losses = rows.filter((x) => x.gap > 0).map((x) => [x.code + ' ' + x.nm, x.gap, x.desc]);
  fixes.filter((x) => x.delta < 0).forEach((x) => losses.push([x.code + ' ' + x.nm, -x.delta, x.desc]));
  return { score: Math.round(score), rows: rows, fixes: fixes, base: base, fixSum: fixSum, losses: losses };
}

function riskIndex(g) {
  return Math.round(
    g.headDown * 0.26 + g.tense * 0.16 + g.badPosture * 0.18 +
    g.jitter * 0.12 + g.bodySway * 0.14 + g.swayCm * 1.2 + g.stepCount * 1.5
  );
}

function scoreImprove(hist, cur, TH) {
  TH = TH || TH_DEFAULT;
  if (!hist || hist.length < 1) {
    return { available: false, reason: '需要至少 2 次训练记录，才可生成改进度分析，请继续录制训练视频。' };
  }
  const prev = hist[hist.length - 1];
  const curRisk = riskIndex(cur.raw);
  const dropRate = Math.round((prev.risk - curRisk) * 10) / 10;
  const scoreDelta = Math.round((cur.total - prev.total) * 10) / 10;
  const prevIssues = prev.issues || [], curIssues = cur.issues || [];
  const stillOpen = prevIssues.filter((c) => curIssues.indexOf(c) >= 0);
  const fixed = prevIssues.filter((c) => curIssues.indexOf(c) < 0);
  const newIssue = curIssues.filter((c) => prevIssues.indexOf(c) < 0);
  const fixRate = prevIssues.length ? Math.round(fixed.length / prevIssues.length * 100) : 100;

  const series = hist.map((h) => h.total).concat([cur.total]);
  const tail = series.slice(-3);
  let trendUp = false, fluctuate = false;
  if (tail.length >= 3) {
    trendUp = tail[0] < tail[1] && tail[1] < tail[2];
    const avg = tail.reduce((a, b) => a + b, 0) / tail.length;
    const sd = Math.sqrt(tail.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / tail.length);
    fluctuate = sd > 6 && !trendUp;
  } else if (tail.length === 2) { trendUp = scoreDelta > 0; }

  const cmp = { dropRate, scoreDelta, fixRate, relapse: stillOpen.length, newIssue: newIssue.length,
                fixed: fixed, stillOpen: stillOpen, newList: newIssue,
                trendUp, fluctuate, prevId: prev.id, prevName: prev.name,
                prevTotal: prev.total, curTotal: cur.total, curRisk, prevRisk: prev.risk };

  let s = 60;
  if (dropRate >= TH.improveStep * 2) s += 22;
  else if (dropRate >= TH.improveStep) s += 14;
  else if (dropRate >= 3) s += 7;
  else if (dropRate <= -TH.improveStep) s -= 16;
  s += clamp(scoreDelta * 1.1, -14, 16);
  if (fixRate >= 70) s += 10; else if (fixRate >= 40) s += 5; else if (fixRate < 25) s -= 8;
  if (stillOpen.length > TH.relapseMax) s -= Math.min(14, (stillOpen.length - TH.relapseMax) * 4);
  if (newIssue.length >= 4) s -= 5;
  if (trendUp) s += 6;
  if (fluctuate) s -= 8;
  s = clamp(s, 20, 98);

  let band = '基本无变化', cls = 'lv-ps';
  if (s >= 85) { band = '显著进步'; cls = 'lv-ex'; }
  else if (s >= 70) { band = '小幅进步'; cls = 'lv-gd'; }
  else if (s >= 55) { band = '基本无变化'; cls = 'lv-ps'; }
  else if (s >= 40) { band = '小幅倒退'; cls = 'lv-ps'; }
  else { band = '明显倒退'; cls = 'lv-wk'; }
  return { available: true, score: Math.round(s), band, cls, cmp };
}

  /* 综合教态得分 = 前四项等权平均（各 25%），改进度不计入总分 */
  function scoreTotal(sc) {
    var vals = ['S', 'I', 'L', 'T'].map(function (k) { return sc[k].score; });
    return Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / 4);
  }

  /* 给 ?debug=1 自测页与验算调用的统一入口 */
  function evaluate(g, th) {
    var cfg = th || TH_DEFAULT;
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('aimirror_th') || 'null'); } catch (e) {}
    var TH = Object.assign({}, cfg, saved || {});
    var sc = {
      S: scoreDim('S', g), I: scoreDim('I', g),
      L: scoreDim('L', g), T: scoreDim('T', g)
    };
    var total = scoreTotal(sc);
    return { sc: sc, total: total, level: bandOf(total), TH: TH };
  }

  AIM.SCORING = {
    clamp: clamp, r1: r1, bandOf: bandOf,
    tierScore: tierScore, scoreDim: scoreDim, scoreTotal: scoreTotal,
    riskIndex: riskIndex, scoreImprove: scoreImprove, evaluate: evaluate
  };
})(window.AIM);
