/* ============================================================
   AI智能镜 · 应用外壳（shell.js）
   5 视图导航 + 底部 Tab Bar + 引导页 + 登录/注册 + 学员档案 + 首页 + 历史筛选
   普通 <script> 顺序加载（位于 config.js / scoring.js / 主脚本之后）
   单一全局命名空间 window.AIM.SHELL；双击 index.html（file://）即可运行
   第 3 轮：果冻活力配色 + 小柠陪伴联动 + 四维度对比图
   ============================================================ */
window.AIM = window.AIM || {};
(function (AIM) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var LS = {
    user: 'aimirror_user',
    onboarded: 'aimirror_onboarded',
    histFilter: 'aimirror_hist_filter'
  };
  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(msg) {
    if (window.toast) { window.toast(msg); return; }
    var el = $('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  var VIEWS = ['home', 'measure', 'report', 'growth', 'mine'];
  var S = {
    view: 'home',
    user: get(LS.user, null),
    filter: get(LS.histFilter, 'all'),
    authMode: 'login'
  };

  /* ---------- 视图切换 ---------- */
  function go(view) {
    if (VIEWS.indexOf(view) < 0) view = 'home';
    S.view = view;
    VIEWS.forEach(function (v) {
      var el = $('view-' + v);
      if (el) el.classList.toggle('on', v === view);
    });
    var tabs = $('tabBar');
    if (tabs) Array.prototype.forEach.call(tabs.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.dataset.view === view);
    });
    var dp = $('dataPanel');
    if (dp && view !== 'measure') dp.style.display = 'none';
    if (view === 'home') renderHome();
    if (view === 'mine') renderMine();
    if (view === 'growth') {
      renderHistFilter();
      if (window.renderHist) window.renderHist();
      if (window.renderTrend) window.renderTrend();
      if (AIM.CHARTS) { AIM.CHARTS.renderCompare('last'); AIM.CHARTS.enhanceTrend(); }
    }
    if (view === 'report') { if (window.renderScore) window.renderScore(); if (window.renderDims) window.renderDims(); }
    if (AIM.PET) AIM.PET.refresh();
    window.scrollTo && window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------- 引导 / 登录 ---------- */
  function showOnboard() { $('onboard').classList.add('show'); $('authView').classList.remove('show'); }
  function showAuth(mode) {
    S.authMode = mode || 'login';
    $('onboard').classList.remove('show');
    $('authView').classList.add('show');
    var reg = S.authMode === 'register';
    $('authRegFields').style.display = reg ? 'block' : 'none';
    $('authTitle').textContent = reg ? '注册学员档案' : '登录 AI 智能镜';
    $('authSub').textContent = reg ? '建立档案后，首页将按你的训练目标推荐对标课例' : '本地保存训练记录，支持游客体验';
    $('authSubmit').textContent = reg ? '完成注册并开始' : '登录';
    $('authPwdLabel').textContent = reg ? '设置密码' : '密码';
    $('authTabs').querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', (b.dataset.mode === 'register') === reg);
    });
    $('authErr').textContent = '';
  }
  function enterApp() {
    $('onboard').classList.remove('show');
    $('authView').classList.remove('show');
    set(LS.onboarded, true);
    renderAvatar();
    go(S.view || 'home');
  }
  function renderAvatar() {
    var av = $('userAvatar'); if (!av) return;
    var u = S.user;
    av.textContent = u && u.name ? u.name.charAt(0) : '游';
    av.classList.toggle('guest', !u || u.isGuest);
    av.title = u ? (u.name + (u.isGuest ? '（游客）' : '')) : '未登录';
  }
  function loginOrRegister() {
    var account = $('authAccount').value.trim();
    var pwd = $('authPwd').value;
    var reg = S.authMode === 'register';
    if (!account) { $('authErr').textContent = '请输入学号或手机号'; return; }
    if (!pwd) { $('authErr').textContent = '请输入密码'; return; }
    if (reg && pwd.length < 4) { $('authErr').textContent = '密码至少 4 位'; return; }
    var u = {
      account: account,
      name: reg ? ($('authName').value.trim() || account.slice(-4)) : (account.length > 7 ? '学员' + account.slice(-4) : account),
      school: reg ? $('authSchool').value.trim() : '',
      major: reg ? $('authMajor').value.trim() : '',
      grade: reg ? $('authGrade').value.trim() : '',
      goal: reg ? $('authGoal').value : '日常试讲',
      isGuest: false
    };
    S.user = u; set(LS.user, u);
    $('authPwd').value = '';
    enterApp();
    toast(reg ? '注册成功，已建立学员档案' : '欢迎回来，' + u.name);
  }
  function guestLogin() {
    S.user = { account: '', name: '游客学员', school: '', major: '', grade: '', goal: '日常试讲', isGuest: true };
    set(LS.user, S.user);
    enterApp();
    toast('已进入游客体验 · 记录仅保存在本机，不可跨设备同步');
  }
  function logout() {
    S.user = null;
    try { localStorage.removeItem(LS.user); } catch (e) {}
    renderAvatar();
    showAuth('login');
    toast('已退出登录');
  }

  /* ---------- 首页 ---------- */
  function recommendByGoal(goal) {
    var M = AIM.CONFIG.MASTERS;
    if (goal === '教资面试') return [M.S[0], M.I[0]];
    if (goal === '师范生技能大赛') return [M.I[0], M.L[0], M.T[0]];
    if (goal === '求职面试') return [M.S[0], M.T[1]];
    return [M.S[0], M.L[0]];
  }
  function renderHome() {
    var u = S.user || { name: '同学', goal: '日常试讲' };
    var h = window.STATE ? window.STATE.hist : [];
    var now = new Date();
    var weekAgo = new Date(now.getTime() - 7 * 86400000);
    var weekDays = {}, weekCount = 0;
    h.forEach(function (s) {
      var d = new Date(s.time.replace(/-/g, '/'));
      if (!isNaN(d) && d >= weekAgo) {
        var key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        if (!weekDays[key]) { weekDays[key] = 1; weekCount++; }
      }
    });
    var last = h.length ? h[h.length - 1] : null;
    var avg = h.length ? Math.round(h.reduce(function (a, b) { return a + b.total; }, 0) / h.length) : '--';
    $('homeHiName').textContent = '你好，' + u.name;
    $('homeSub').textContent = u.goal ? '训练目标：' + u.goal : '小学教育专业 · 无生试讲训练';
    $('homeGoal').textContent = u.goal || '日常试讲';
    $('statCount').textContent = h.length;
    $('statWeek').textContent = weekCount;
    $('statAvg').textContent = avg;

    var lastBox = $('homeLast');
    if (last) {
      var lv = AIM.SCORING.bandOf(last.total);
      var R = 34, C = 2 * Math.PI * R, off = C * (1 - last.total / 100);
      var tags = (last.issues || []).slice(0, 4).map(function (c) {
        return '<span>' + esc(c) + '</span>'; }).join('');
      lastBox.innerHTML = '<div class="hm-score">' +
        '<div class="ring"><svg width="78" height="78" viewBox="0 0 78 78">' +
        '<circle cx="39" cy="39" r="' + R + '" fill="none" stroke="#E4F8ED" stroke-width="7"/>' +
        '<circle cx="39" cy="39" r="' + R + '" fill="none" stroke="var(--mist)" stroke-width="7" stroke-linecap="round" ' +
        'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
        '<b>' + last.total + '</b></div>' +
        '<div class="info"><div class="t">' + esc(last.name) + ' · ' + lv.cn + '</div>' +
        '<div class="d">' + esc(last.time) + ' · 时长 ' + fmtT(last.duration) + '</div>' +
        '<div class="tags"><span>S ' + last.dims.S + '</span><span>I ' + last.dims.I + '</span>' +
        '<span>L ' + last.dims.L + '</span><span>T ' + last.dims.T + '</span>' + tags + '</div></div></div>';
    } else {
      lastBox.innerHTML = '<div class="home-empty"><div class="em-ico">◈</div>' +
        '还没有测评记录<br>完成第一次试讲测评，这里会显示你的最近成绩卡</div>';
    }
    var motto = !last ? '从一次 10 分钟无生试讲开始，让每一次表达都被看见。' :
      last.total >= 85 ? '上一轮表现很稳，保持这份松弛，下一轮试着让手势更贴合语义。' :
      last.total >= 70 ? '整体已经很自然，选一个最想打磨的动作，这一轮只改它就好。' :
      '别急，教态是一次次练出来的，先稳住重心与呼吸，再慢慢加细节。';
    $('homeMotto').textContent = '成长寄语 · ' + motto;

    var recs = recommendByGoal(u.goal);
    $('homeRec').innerHTML = recs.map(function (m) {
      return '<div class="rec-row"><span class="tag">' + esc(m.tag) + '</span>' +
        '<span>' + esc(m.who) + '</span></div>';
    }).join('');
  }
  function fmtT(s) {
    s = Math.max(0, Math.floor(s || 0));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  /* ---------- 我的页 ---------- */
  function renderMine() {
    var u = S.user || { name: '未登录', isGuest: true };
    $('mineAv').textContent = u.name ? u.name.charAt(0) : '游';
    $('mineName').textContent = u.name;
    $('mineSub').textContent = u.isGuest ? '游客体验 · 记录仅保存在本机' : (u.account || '本地学员');
    $('pfName').value = u.name || '';
    $('pfSchool').value = u.school || '';
    $('pfMajor').value = u.major || '';
    $('pfGrade').value = u.grade || '';
    $('pfGoal').value = u.goal || '日常试讲';
    var ver = window.STATE ? window.STATE.ver : 1;
    $('verOptsMine').querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', parseInt(b.dataset.v, 10) === ver);
    });
    $('mineLogout').style.display = S.user ? 'inline-flex' : 'none';
  }
  function saveProfile() {
    var u = S.user || { account: '', isGuest: true };
    u.name = $('pfName').value.trim() || u.name || '学员';
    u.school = $('pfSchool').value.trim();
    u.major = $('pfMajor').value.trim();
    u.grade = $('pfGrade').value.trim();
    u.goal = $('pfGoal').value;
    S.user = u; set(LS.user, u);
    renderAvatar(); renderMine(); renderHome();
    toast('学员档案已保存到本地');
  }
  function syncVer(v) {
    var el = $('verOptsMine'); if (!el) return;
    el.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', parseInt(b.dataset.v, 10) === v);
    });
  }

  /* ---------- 历史筛选 ---------- */
  function renderHistFilter() {
    var el = $('histFilter'); if (!el) return;
    el.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.f === S.filter);
    });
  }
  function getHistFilter() { return S.filter; }
  function filterHist(list) {
    if (S.filter === 'all') return list;
    return list.filter(function (s) {
      if (S.filter === 'warn') return (s.issues || []).length > 0;
      var code = S.filter;
      return (s.issues || []).some(function (c) { return c.indexOf(code) === 0; });
    });
  }
  function showDetail(id) {
    var h = window.STATE ? window.STATE.hist : [];
    var s = h.find(function (x) { return x.id == id; });
    if (!s) return;
    var lv = AIM.SCORING.bandOf(s.total);
    $('detailTitle').textContent = '训练场次 #' + s.id + ' · ' + (s.name || '试讲视频');
    $('detailSub').textContent = esc(s.time) + ' · 时长 ' + fmtT(s.duration) + ' · 有效教学时长 ' + fmtT(s.effDuration);
    $('detailGrid').innerHTML =
      '<div class="detail-cell"><span>综合得分</span><b>' + s.total + ' · ' + lv.cn + '</b></div>' +
      '<div class="detail-cell"><span>训练改进度</span><b>' + (s.dims && s.dims.M != null ? s.dims.M : '--') + '</b></div>' +
      '<div class="detail-cell"><span>面部神态 S</span><b>' + s.dims.S + '</b></div>' +
      '<div class="detail-cell"><span>教学交互 I</span><b>' + s.dims.I + '</b></div>' +
      '<div class="detail-cell"><span>肢体手势 L</span><b>' + s.dims.L + '</b></div>' +
      '<div class="detail-cell"><span>躯体姿态 T</span><b>' + s.dims.T + '</b></div>';
    var issues = s.issues || [];
    $('detailTags').innerHTML = issues.length ? issues.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('')
      : '<span style="background:var(--mist-soft);color:var(--mist-deep)">本轮无预警标签</span>';
    $('detailMask').classList.add('show');
  }

  /* ---------- 初始化与事件绑定 ---------- */
  function init() {
    /* Tab Bar */
    var bar = $('tabBar');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) go(b.dataset.view);
    });
    /* 引导页 */
    $('obStart').addEventListener('click', function () { showAuth('login'); });
    /* 登录注册 */
    $('authTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (b) showAuth(b.dataset.mode);
    });
    $('authSubmit').addEventListener('click', loginOrRegister);
    $('authGuest').addEventListener('click', guestLogin);
    $('authPwd').addEventListener('keydown', function (e) { if (e.key === 'Enter') loginOrRegister(); });
    /* 头像点击 → 我的 */
    $('userAvatar').addEventListener('click', function () { go('mine'); });
    /* 我的页：保存档案 / 退出 / 话术版本 */
    $('pfSave').addEventListener('click', saveProfile);
    $('mineLogout').addEventListener('click', logout);
    $('verOptsMine').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = parseInt(b.dataset.v, 10);
      if (window.STATE) window.STATE.ver = v;
      syncVer(v);
      if (window.renderAll) window.renderAll();
      var top = $('verOpts');
      if (top) Array.prototype.forEach.call(top.children, function (x) { x.classList.toggle('on', parseInt(x.dataset.v, 10) === v); });
      toast(['已切换：简洁版话术', '已切换：温和引导版话术（内测默认）', '已切换：鼓励版话术'][v]);
    });
    /* 首页快捷入口 */
    $('homeStartBtn').addEventListener('click', function () { go('measure'); });
    $('homeLastMore').addEventListener('click', function () { go('report'); });
    $('homeRecMore').addEventListener('click', function () { go('report'); });
    /* 历史筛选 */
    $('histFilter').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.filter = b.dataset.f;
      set(LS.histFilter, S.filter);
      renderHistFilter();
      if (window.renderHist) window.renderHist();
    });
    /* 场次详情 */
    $('detailClose').addEventListener('click', function () { $('detailMask').classList.remove('show'); });
    $('detailMask').addEventListener('click', function (e) {
      if (e.target === $('detailMask')) $('detailMask').classList.remove('show');
    });

    renderAvatar();
    renderHistFilter();
    var onboarded = get(LS.onboarded, false);
    if (!onboarded && !S.user) showOnboard();
    else if (!S.user) showAuth('login');
    else enterApp();
  }

  function getUser() { return S.user; }

  AIM.SHELL = {
    init: init, go: go, toast: toast,
    getHistFilter: getHistFilter, filterHist: filterHist,
    syncVer: syncVer, renderHome: renderHome, showDetail: showDetail, getUser: getUser
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.AIM);
