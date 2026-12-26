/* ============================================================
   AI智能镜 · 成长可视化（charts.js）
   纯 SVG：四维度对比柱图 + 综合分趋势曲线（带描线动画）
   无外部依赖、双击可跑、尊重 prefers-reduced-motion
   普通 <script> 顺序加载，单一全局命名空间 window.AIM.CHARTS
   ============================================================ */
window.AIM = window.AIM || {};
(function (AIM) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var DIM = [
    { k: 'S', nm: '神态 S', c: '#38C976' },
    { k: 'I', nm: '交互 I', c: '#3EBFF5' },
    { k: 'L', nm: '手势 L', c: '#FF786B' },
    { k: 'T', nm: '姿态 T', c: '#F5B73B' }
  ];
  function reduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 四维度对比柱图（取最近一次，或历史均值） ---------- */
  function renderCompare(mode) {
    var el = $('dimCompareSvg');
    if (!el) return;
    var h = (window.STATE && window.STATE.hist) || [];
    var tip = $('dimCompareTip');
    var src = null, label = '';
    if (mode === 'avg' && h.length) {
      var acc = { S: 0, I: 0, L: 0, T: 0 };
      h.forEach(function (s) { DIM.forEach(function (d) { acc[d.k] += (s.dims && s.dims[d.k]) || 0; }); });
      src = {}; DIM.forEach(function (d) { src[d.k] = Math.round(acc[d.k] / h.length); });
      label = '近 ' + h.length + ' 次平均';
    } else if (h.length) {
      src = h[h.length - 1].dims;
      label = '最近一次 #' + h[h.length - 1].id;
    }
    if (tip) tip.textContent = label;
    if (!h.length || !src) {
      el.innerHTML = '<text x="160" y="88" text-anchor="middle" fill="#A6C0CC" font-size="12">完成 1 次测评后显示四维度对比</text>';
      return;
    }
    var W = 320, H = 176, base = 140, top = 22, bw = 34, gap = 34, x0 = 38;
    var g = '';
    [0, 25, 50, 75, 100].forEach(function (v) {
      var y = base - v / 100 * (base - top);
      g += '<line x1="' + x0 + '" y1="' + y + '" x2="' + (W - 10) + '" y2="' + y + '" stroke="#E4F3F8" stroke-width="1"/>' +
        '<text x="' + (x0 - 6) + '" y="' + (y + 3) + '" text-anchor="end" fill="#A6C0CC" font-size="9">' + v + '</text>';
    });
    DIM.forEach(function (d, i) {
      var v = src[d.k] == null ? 0 : src[d.k];
      var x = x0 + 18 + i * (bw + gap);
      var bh = v / 100 * (base - top);
      var y = base - bh;
      g += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh.toFixed(1) + '" rx="7" fill="' + d.c + '"/>';
      g += '<text x="' + (x + bw / 2) + '" y="' + (y - 6) + '" text-anchor="middle" fill="#173B4A" font-size="11" font-weight="500">' + v + '</text>';
      g += '<text x="' + (x + bw / 2) + '" y="' + (base + 16) + '" text-anchor="middle" fill="#7C9AA6" font-size="10">' + d.nm + '</text>';
    });
    el.innerHTML = g;
    if (!reduced() && el.querySelectorAll) {
      var bars = el.querySelectorAll('rect');
      for (var i = 0; i < bars.length; i++) {
        bars[i].style.transformOrigin = 'center bottom';
        bars[i].style.transform = 'scaleY(0)';
        (function (bar) {
          setTimeout(function () { bar.style.transition = 'transform .55s cubic-bezier(.34,1.56,.64,1)'; bar.style.transform = 'scaleY(1)'; }, 40);
        })(bars[i]);
      }
    }
  }

  /* ---------- 趋势曲线增强（描线动画 + 果冻配色） ---------- */
  function enhanceTrend() {
    var svg = $('trendSvg');
    if (!svg) return;
    var line = svg.querySelector('polyline');
    if (line && !reduced()) {
      try {
        var len = line.getTotalLength();
        line.style.strokeDasharray = len;
        line.style.strokeDashoffset = len;
        line.getBoundingClientRect();
        line.style.transition = 'stroke-dashoffset 1s ease';
        line.style.strokeDashoffset = '0';
      } catch (e) {}
    }
  }

  function init() {
    renderCompare('last');
    var btns = $('dimCompareMode');
    if (btns) btns.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      btns.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
      renderCompare(b.dataset.m);
    });
  }

  AIM.CHARTS = { init: init, renderCompare: renderCompare, enhanceTrend: enhanceTrend };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.AIM);
