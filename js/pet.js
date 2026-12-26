/* ============================================================
   AI智能镜 · 果冻小精灵「小柠」陪伴模块（pet.js）
   SVG 小柠 + 呼吸/眨眼/蹦跳/撒花动效 + 情境化话术引擎
   只做陪伴与提醒，不碰计分、不改写 93 条逐字评语
   普通 <script> 顺序加载，单一全局命名空间 window.AIM.PET
   双击 index.html（file://）即可运行
   ============================================================ */
window.AIM = window.AIM || {};
(function (AIM) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var LS = 'aimirror_pet';
  var reduced = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  function load() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; }
  }
  function save(o) { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }
  var P = load();
  if (!P.name) P.name = '小柠';
  if (!P.hat) P.hat = 'leaf';

  var DIM_CN = { S: '面部神态', I: '教学交互', L: '肢体手势', T: '躯体姿态' };
  var DIM_HINT = {
    S: '多给自己一个浅浅的微笑，眼神会更有亲和力',
    I: '试着把目光分给不同的方位，环视再自然一点',
    L: '手势跟着语义走，幅度放开一点点就更好看',
    T: '先稳住重心和站位，脚下踏实了整个人就稳了'
  };

  /* ---------- 情境化话术引擎：只根据真实数据说话 ----------
     ctx = { total, level, dims:{S,I,L,T}, prevTotal, streak, hasToday, hasResult, name }
     返回 { text, mood:'cheer'|'praise'|'encourage'|'remind', stars:bool } */
  function say(ctx) {
    var name = ctx.name || '';
    var hello = name ? name + '，' : '';
    var total = ctx.total;

    /* 1. 今天还没练：温柔提醒，不催命 */
    if (!ctx.hasToday) {
      return {
        text: ctx.hasResult
          ? hello + '今天还没开口哦，昨天练得挺稳的，来一局热热身吧～'
          : hello + '今天还没开口练呢，来试讲一小段，我坐第一排听着～',
        mood: 'remind', stars: false
      };
    }
    /* 2. 还没有测评结果：开练打气 */
    if (!ctx.hasResult || total == null) {
      return { text: hello + '深呼吸，我陪着你，放开讲就好～', mood: 'encourage', stars: false };
    }

    var dims = ctx.dims || {};
    var pairs = ['S', 'I', 'L', 'T'].filter(function (k) { return dims[k] != null; })
      .map(function (k) { return { k: k, v: dims[k] }; });
    var best = pairs.slice().sort(function (a, b) { return b.v - a.v; })[0];
    var weak = pairs.slice().sort(function (a, b) { return a.v - b.v; })[0];
    var diff = ctx.prevTotal != null ? (total - ctx.prevTotal) : null;

    /* 3. 有明显进步：优先夸进步 */
    if (diff != null && diff >= 5) {
      return {
        text: hello + '比上一轮足足高了 ' + Math.round(diff) + ' 分！' +
          (best ? DIM_CN[best.k] + '尤其亮眼，' : '') + '这份进步我全看见啦，给你点个大大的赞～',
        mood: 'praise', stars: true
      };
    }
    /* 4. 优秀：真心夸，点出最强项 */
    if (total >= 85) {
      return {
        text: hello + '哇，这次特别稳！' +
          (best ? DIM_CN[best.k] + '状态在线，' : '') +
          '整个讲台都是你的节奏，给你撒花～',
        mood: 'praise', stars: true
      };
    }
    /* 5. 良好：肯定亮点 + 一个够得着的小改进 */
    if (total >= 70) {
      var tip = weak && weak.v < 85 ? DIM_HINT[weak.k] : '再打磨一个小动作就更出彩啦';
      return {
        text: hello + '整体已经很自然了，' +
          (best ? DIM_CN[best.k] + '做得真不错，' : '') + tip + '，我陪你再练一版～',
        mood: 'cheer', stars: false
      };
    }
    /* 6. 合格 / 待改进：先护情绪，再指一个最关键动作 */
    if (diff != null && diff <= -5) {
      return {
        text: hello + '这一轮状态有点起伏，没关系的，教态本来就是一次次磨出来的。' +
          (weak ? '我们先把' + DIM_CN[weak.k] + '稳住，' : '') + '我陪你慢慢来～',
        mood: 'encourage', stars: false
      };
    }
    return {
      text: hello + '敢站上讲台就已经很棒啦！' +
        (weak ? '这一轮先专注' + DIM_CN[weak.k] + '：' + DIM_HINT[weak.k] : '先稳住呼吸和重心') +
        '，一次改一点点就好～',
      mood: 'encourage', stars: false
    };
  }

  /* ---------- 陪伴打招呼（点一下小柠） ---------- */
  var IDLE = [
    '我一直在第一排陪着你哦～',
    '累了就歇会儿，想练了随时叫我～',
    '每一次开口，都是一次变好呀',
    '要不要来一局？我给你数着节奏～'
  ];
  var idleIdx = 0;

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function streakOf(hist) {
    var days = {};
    (hist || []).forEach(function (s) {
      var d = new Date(String(s.time || '').replace(/-/g, '/'));
      if (!isNaN(d)) days[d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()] = 1;
    });
    var n = 0, cur = new Date();
    if (!days[todayKey()]) cur.setDate(cur.getDate() - 1);
    for (var i = 0; i < 60; i++) {
      var k = cur.getFullYear() + '-' + (cur.getMonth() + 1) + '-' + cur.getDate();
      if (days[k]) { n++; cur.setDate(cur.getDate() - 1); } else break;
    }
    return n;
  }

  /* ---------- 由最新档案构造上下文 ---------- */
  function contextFromHist(hist) {
    var h = hist || (window.STATE && window.STATE.hist) || [];
    var last = h.length ? h[h.length - 1] : null;
    var prev = h.length > 1 ? h[h.length - 2] : null;
    var streak = streakOf(h);
    var hasToday = false;
    if (last) {
      var d = new Date(String(last.time || '').replace(/-/g, '/'));
      if (!isNaN(d)) hasToday = (d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()) === todayKey();
    }
    var u = (AIM.SHELL && AIM.SHELL.getUser) ? AIM.SHELL.getUser() : null;
    return {
      total: last ? last.total : null,
      level: last ? (AIM.SCORING ? AIM.SCORING.bandOf(last.total).cn : '') : '',
      dims: last ? last.dims : null,
      prevTotal: prev ? prev.total : null,
      streak: streak,
      hasToday: hasToday,
      hasResult: !!last,
      name: u && !u.isGuest ? (u.name || '') : ''
    };
  }

  /* ---------- 渲染气泡 ---------- */
  function bubble(text, mood, stars) {
    var el = $('petBubble');
    if (!el) return;
    var bg = { praise: '#FFF0D6', cheer: '#E4F8ED', encourage: '#E4F5FF', remind: '#FFF0D6' }[mood] || '#FFF0D6';
    var fg = { praise: '#8A5600', cheer: '#1B7A4B', encourage: '#1E6FA3', remind: '#8A5600' }[mood] || '#8A5600';
    el.style.background = bg;
    el.style.color = fg;
    el.textContent = text;
    if (!reduced()) {
      el.classList.remove('pet-pop');
      void el.offsetWidth;
      el.classList.add('pet-pop');
    }
    var st = $('petStars');
    if (st) st.setAttribute('opacity', stars && !reduced() ? '1' : '0');
  }
  function hop() {
    var svg = $('petSvg');
    if (!svg || reduced()) return;
    svg.classList.remove('pet-hop');
    void svg.offsetWidth;
    svg.classList.add('pet-hop');
  }
  function moodMouth(mood) {
    var m = $('petMouth');
    if (!m) return;
    m.setAttribute('d', mood === 'praise'
      ? 'M52 68 Q60 80 68 68'
      : mood === 'encourage' ? 'M55 72 Q60 70 65 72' : 'M54 70 Q60 76 66 70');
  }

  /* ---------- 对外：刷新到情境化话术 ---------- */
  function refresh(extraCtx) {
    var ctx = contextFromHist();
    if (extraCtx) ctx = Object.assign(ctx, extraCtx);
    /* 连续打卡 >=2 且今天已练，在话术后缀一句勋章 */
    var s = say(ctx);
    if (ctx.streak >= 2 && ctx.hasToday) {
      s.text += '（连着第 ' + ctx.streak + ' 天啦，小柠给你攒了颗星星）';
      s.stars = true;
    }
    bubble(s.text, s.mood, s.stars);
    moodMouth(s.mood);
    var lb = $('petNameLbl');
    if (lb) lb.textContent = P.name + ' · 你的陪练搭子';
    var badge = $('petStreak');
    if (badge) badge.textContent = ctx.streak >= 2 ? '连续 ' + ctx.streak + ' 天' : '';
    return s;
  }

  /* ---------- 报告出来后：按本次得分即时夸/鼓励 ---------- */
  function onResult(r) {
    if (!r) return;
    var h = (window.STATE && window.STATE.hist) || [];
    var prev = h.length > 1 ? h[h.length - 2] : null;
    var ctx = contextFromHist(h);
    ctx.total = r.overall;
    ctx.dims = { S: r.sc.S.score, I: r.sc.I.score, L: r.sc.L.score, T: r.sc.T.score };
    ctx.prevTotal = prev ? prev.total : null;
    ctx.hasToday = true;
    ctx.hasResult = true;
    var s = say(ctx);
    bubble(s.text, s.mood, s.stars);
    moodMouth(s.mood);
    hop();
    /* 报告视图的小柠回应条 */
    var rb = $('reportPetSay');
    if (rb) rb.textContent = s.text;
    var rc = $('reportPetCard');
    if (rc) rc.classList.add('show');
  }

  function pat() {
    var ctx = contextFromHist();
    var s = say(ctx);
    if (s.mood === 'praise' || s.mood === 'cheer') {
      bubble(s.text, s.mood, s.stars);
      moodMouth(s.mood);
    } else {
      bubble(IDLE[idleIdx % IDLE.length], 'cheer', false);
      idleIdx++;
      moodMouth('cheer');
    }
    hop();
  }

  function rename() {
    var v = window.prompt('给陪练搭子起个名字吧', P.name);
    if (v == null) return;
    v = String(v).trim().slice(0, 8);
    if (!v) return;
    P.name = v; save(P);
    var lb = $('petNameLbl');
    if (lb) lb.textContent = P.name + ' · 你的陪练搭子';
    bubble('好呀，以后我就叫「' + P.name + '」啦～', 'cheer', false);
    hop();
  }

  function init() {
    var pet = $('petCard');
    if (!pet) return;
    var lb = $('petNameLbl');
    if (lb) lb.textContent = P.name + ' · 你的陪练搭子';
    var svg = $('petSvg');
    if (svg) svg.addEventListener('click', pat);
    var rn = $('petRename');
    if (rn) rn.addEventListener('click', function (e) { e.stopPropagation(); rename(); });
    refresh();
  }

  AIM.PET = {
    init: init, refresh: refresh, onResult: onResult, pat: pat, say: say,
    contextFromHist: contextFromHist, streakOf: streakOf
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.AIM);
