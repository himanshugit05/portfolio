/* Portfolio interactions. No framework; ECharts for the explorer chart. */
(function () {
  'use strict';
  var root = document.documentElement;
  var R = window.REGIME;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function css(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function pct(x, d) { return (x * 100).toFixed(d == null ? 1 : d) + '%'; }
  function inr(x) { return '₹' + Math.round(x).toLocaleString('en-IN'); }
  function lakh(x) { return x >= 1e7 ? '₹' + (x / 1e7).toFixed(2) + ' Cr' : '₹' + (x / 1e5).toFixed(1) + ' L'; }

  /* ---------------- Theme ---------------- */
  var themeListeners = [];
  $('#themeToggle').addEventListener('click', toggleTheme);
  function toggleTheme() {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    themeListeners.forEach(function (f) { f(); });
  }

  /* ---------------- Nav: menu, indicator, progress ---------------- */
  var menuBtn = $('#menuBtn'), links = $('#navlinks');
  menuBtn.addEventListener('click', function () {
    var open = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', open);
  });
  links.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  });
  var indicator = $('#navIndicator'), navAs = $$('.nav__links a');
  function moveIndicator(a) {
    if (!a) { indicator.style.opacity = 0; return; }
    indicator.style.left = a.offsetLeft + 'px'; indicator.style.width = a.offsetWidth + 'px'; indicator.style.opacity = 1;
  }
  var progress = $('#progress');
  window.addEventListener('scroll', function () {
    var h = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')';
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var hit = null;
        navAs.forEach(function (a) { var on = a.getAttribute('href') === '#' + en.target.id; a.classList.toggle('is-active', on); if (on) hit = a; });
        moveIndicator(hit);
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { spy.observe(s); });
  }

  /* ---------------- Cursor glow + spotlight cards ---------------- */
  var glow = $('#bgGlow');
  if (!reduceMotion && matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', function (e) {
      glow.style.setProperty('--gx', e.clientX + 'px'); glow.style.setProperty('--gy', e.clientY + 'px');
    }, { passive: true });
  }
  document.addEventListener('pointermove', function (e) {
    var el = e.target.closest && e.target.closest('.spot'); if (!el) return;
    var r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  /* ---------------- Role rotator ---------------- */
  var roles = ['Data Analyst', 'Quant Researcher', 'Business Analyst', 'Risk Analyst'], ri = 0, roleEl = $('#role');
  if (!reduceMotion) setInterval(function () {
    roleEl.classList.add('out');
    setTimeout(function () { ri = (ri + 1) % roles.length; roleEl.textContent = roles[ri]; roleEl.classList.remove('out'); }, 300);
  }, 2600);

  /* ---------------- Count-up + reveal ---------------- */
  function countUp(el) {
    var to = +el.getAttribute('data-count'), t0 = null, dur = 1400;
    if (reduceMotion) { el.textContent = to.toLocaleString('en-IN'); return; }
    function step(t) {
      if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e).toLocaleString('en-IN');
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (ents) {
    ents.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target; io.unobserve(el);
      if (el.hasAttribute('data-count')) countUp(el);
      else if (el.id === 'auditList') tickAudit(el);
      else el.classList.add('is-visible');
    });
  }, { threshold: .15, rootMargin: '0px 0px -40px 0px' }) : null;
  $$('.reveal, [data-count], #auditList').forEach(function (el) {
    if (io) io.observe(el); else { el.classList.add('is-visible'); if (el.hasAttribute('data-count')) el.textContent = el.getAttribute('data-count'); }
  });
  function tickAudit(list) {
    $$('li', list).forEach(function (li, i) { setTimeout(function () { li.classList.add('done'); }, reduceMotion ? 0 : 200 + i * 260); });
  }

  /* ---------------- Hero replay terminal ---------------- */
  (function hero() {
    var cv = $('#heroChart'); if (!cv || !R) return;
    var ctx = cv.getContext('2d'), N = R.dates.length, S = R.windows['3m'].strat, B = R.nifty;
    var lo = Math.min(Math.min.apply(null, S), Math.min.apply(null, B)) * .95, hi = Math.max(Math.max.apply(null, S), Math.max.apply(null, B)) * 1.03;
    var i = 0, playing = !reduceMotion, last = 0, hold = 0, W, H, dpr;
    var el = { date: $('#tDate'), reg: $('#tRegime'), s: $('#tStrat'), n: $('#tNifty'), pb: $('#pBull'), ps: $('#pSide'), pr: $('#pBear'), vb: $('#vBull'), vs: $('#vSide'), vr: $('#vBear') };
    function size() { dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
    function X(k) { return 4 + (W - 8) * k / (N - 1); }
    function Y(v) { return (H - 16) - (H - 26) * (v - lo) / (hi - lo); }
    function regimeAt(k) { var b = R.regimes.Bull[k], s = R.regimes.Sideways[k], r = R.regimes.Bear[k]; return b >= s && b >= r ? 'Bull' : (r >= s ? 'Bear' : 'Sideways'); }
    function draw() {
      if (!W) return;
      var colS = css('--accent'), colB = css('--nifty'), cols = { Bull: css('--bull'), Sideways: css('--side'), Bear: css('--bear') };
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = css('--line'); ctx.lineWidth = 1;
      for (var g = 1; g < 4; g++) { var gy = Math.round((H - 16) * g / 4) + .5; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      // regime strip
      for (var k = 0; k <= i; k++) { ctx.fillStyle = cols[regimeAt(k)]; ctx.fillRect(X(k), H - 7, Math.max(1, (W - 8) / N + .6), 5); }
      // nifty
      ctx.beginPath(); for (k = 0; k <= i; k++) { k ? ctx.lineTo(X(k), Y(B[k])) : ctx.moveTo(X(k), Y(B[k])); }
      ctx.strokeStyle = colB; ctx.globalAlpha = .7; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
      // strategy with fill
      ctx.beginPath(); for (k = 0; k <= i; k++) { k ? ctx.lineTo(X(k), Y(S[k])) : ctx.moveTo(X(k), Y(S[k])); }
      ctx.strokeStyle = colS; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.lineTo(X(i), H - 16); ctx.lineTo(X(0), H - 16); ctx.closePath();
      var gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, colS + '40'); gr.addColorStop(1, colS + '00');
      ctx.fillStyle = gr; ctx.fill();
      // head dot
      ctx.beginPath(); ctx.arc(X(i), Y(S[i]), 4, 0, 7); ctx.fillStyle = colS; ctx.fill();
      ctx.beginPath(); ctx.arc(X(i), Y(S[i]), 8, 0, 7); ctx.fillStyle = colS + '33'; ctx.fill();
      // labels
      var rg = regimeAt(i);
      el.date.textContent = R.dates[i]; el.reg.textContent = rg; el.reg.setAttribute('data-r', rg);
      el.s.textContent = '₹' + S[i].toFixed(1) + 'L'; el.n.textContent = '₹' + B[i].toFixed(1) + 'L';
      [['Bull', el.pb, el.vb], ['Sideways', el.ps, el.vs], ['Bear', el.pr, el.vr]].forEach(function (a) {
        var v = R.regimes[a[0]][i]; a[1].style.width = (v * 100) + '%'; a[2].textContent = Math.round(v * 100) + '%';
      });
    }
    function loop(t) {
      if (!last) last = t;
      var steps = Math.floor((t - last) / 22);
      if (playing && steps > 0) {
        last += steps * 22;
        if (i < N - 1) i = Math.min(N - 1, i + steps); else if ((hold += steps) > 110) { i = 0; hold = 0; }
        draw();
      } else if (!playing) last = t;
      requestAnimationFrame(loop);
    }
    if (reduceMotion) i = N - 1;
    var btn = $('#replayToggle');
    btn.addEventListener('click', function () { playing = !playing; btn.textContent = playing ? '❚❚' : '▶'; btn.setAttribute('aria-label', playing ? 'Pause replay' : 'Play replay'); });
    // scrub on hover
    cv.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); i = Math.max(0, Math.min(N - 1, Math.round((e.clientX - r.left - 4) / (r.width - 8) * (N - 1)))); playing = false; btn.textContent = '▶'; draw(); });
    window.addEventListener('resize', size); themeListeners.push(draw);
    size(); requestAnimationFrame(loop);
  })();

  /* ---------------- Regime explorer (ECharts) ---------------- */
  var state = { view: 'growth', win: '3m' };
  var chart = null;
  function fmtKpis() {
    var m = R.windows[state.win].metrics;
    var map = { cagr: pct(m.cagr, 2), vol: pct(m.vol, 1), max_dd: pct(m.max_dd, 1), sharpe: m.sharpe.toFixed(2), beta: m.beta.toFixed(2),
      b_cagr: pct(m.b_cagr, 2), b_vol: pct(m.b_vol, 1), b_dd: pct(m.b_dd, 1), b_sharpe: m.b_sharpe.toFixed(2) };
    $$('[data-kpi]').forEach(function (el) {
      var v = map[el.getAttribute('data-kpi')];
      if (el.textContent !== v) { el.textContent = v; if (el.tagName === 'B' && !reduceMotion) { el.animate([{ opacity: .2, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' }); } }
    });
  }
  function baseOpt() {
    var ink2 = css('--ink-2'), dim = css('--dim'), line = css('--line');
    return {
      animationDuration: 700, animationEasing: 'cubicOut',
      textStyle: { fontFamily: 'Geist, system-ui, sans-serif', color: ink2 },
      grid: { left: 52, right: 18, top: 36, bottom: 64 },
      legend: { top: 0, left: 0, icon: 'roundRect', itemWidth: 12, itemHeight: 4, textStyle: { color: ink2, fontSize: 12 } },
      tooltip: { trigger: 'axis', backgroundColor: css('--solid'), borderColor: css('--line-2'), textStyle: { color: css('--ink'), fontSize: 12 }, axisPointer: { type: 'line', lineStyle: { color: dim, type: 'dashed' } } },
      xAxis: { type: 'category', boundaryGap: false, axisLine: { lineStyle: { color: line } }, axisTick: { show: false }, axisLabel: { color: dim, formatter: function (v) { return v.slice(0, 4); } } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: line } }, axisLabel: { color: dim } },
      dataZoom: [{ type: 'inside', start: 0, end: 100 }, { type: 'slider', height: 22, bottom: 10, borderColor: line, fillerColor: css('--accent-soft'), handleStyle: { color: css('--accent') }, moveHandleStyle: { color: css('--accent') }, dataBackground: { lineStyle: { color: dim }, areaStyle: { color: line } }, textStyle: { color: dim }, brushSelect: false }]
    };
  }
  function grad(c) { return new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: c + '55' }, { offset: 1, color: c + '00' }]); }
  function renderChart() {
    if (!chart) return;
    var o = baseOpt(), W = R.windows[state.win], acc = css('--accent'), nif = css('--nifty'), lbl = state.win.replace('m', 'M');
    var covid = R.dates.findIndex(function (d) { return d >= '2020-03-20'; });
    $('#chartHint').textContent = (state.view === 'regimes' || state.view === 'alloc')
      ? 'Shown for the 3-month model · drag the slider or scroll to zoom'
      : 'Drag the slider or scroll on the chart to zoom · hover for exact values';
    if (state.view === 'growth') {
      o.xAxis.data = R.dates;
      o.yAxis.axisLabel.formatter = '₹{value}L'; o.yAxis.scale = true;
      o.tooltip.valueFormatter = function (v) { return '₹' + (+v).toFixed(2) + ' L'; };
      o.series = [
        { name: 'Strategy (' + lbl + ' rebalance)', type: 'line', data: W.strat, showSymbol: false, lineStyle: { width: 2.4, color: acc }, itemStyle: { color: acc }, areaStyle: { color: grad(acc) }, z: 3,
          markPoint: { symbol: 'pin', symbolSize: 44, itemStyle: { color: css('--bear') }, label: { fontSize: 10, color: '#fff', formatter: 'COVID' }, data: [{ coord: [R.dates[covid], R.nifty[covid]] }] } },
        { name: 'Nifty 50', type: 'line', data: R.nifty, showSymbol: false, lineStyle: { width: 1.6, color: nif }, itemStyle: { color: nif } }
      ];
    } else if (state.view === 'drawdown') {
      o.xAxis.data = R.dates;
      o.yAxis.axisLabel.formatter = '{value}%'; o.yAxis.max = 0;
      o.tooltip.valueFormatter = function (v) { return (+v).toFixed(1) + '%'; };
      o.series = [
        { name: 'Nifty 50', type: 'line', data: R.nifty_dd, showSymbol: false, lineStyle: { width: 1, color: nif }, itemStyle: { color: nif }, areaStyle: { color: nif, opacity: .25 } },
        { name: 'Strategy (' + lbl + ')', type: 'line', data: W.dd, showSymbol: false, lineStyle: { width: 2, color: acc }, itemStyle: { color: acc }, areaStyle: { color: acc, opacity: .18 }, z: 3,
          markLine: { symbol: 'none', label: { color: css('--ink-2'), formatter: '{b}', position: 'insideStartTop' }, lineStyle: { type: 'dashed' },
            data: [{ name: 'Strategy worst ' + pct(W.metrics.max_dd, 1), yAxis: +(W.metrics.max_dd * 100).toFixed(1), lineStyle: { color: acc } }, { name: 'Nifty worst ' + pct(W.metrics.b_dd, 1), yAxis: +(W.metrics.b_dd * 100).toFixed(1), lineStyle: { color: css('--bear') } }] } }
      ];
    } else if (state.view === 'regimes') {
      o.xAxis.data = R.dates;
      o.yAxis = [{ type: 'value', max: 100, axisLabel: { color: css('--dim'), formatter: '{value}%' }, splitLine: { lineStyle: { color: css('--line') } } },
                 { type: 'value', scale: true, axisLabel: { color: css('--dim'), formatter: '₹{value}L' }, splitLine: { show: false } }];
      o.grid.right = 58;
      o.tooltip.valueFormatter = function (v) { return (+v).toFixed(v > 100 ? 1 : 0) + (v > 100 ? ' L' : '%'); };
      function stack(name, key, col) { return { name: name, type: 'line', stack: 'p', data: R.regimes[key].map(function (v) { return +(v * 100).toFixed(1); }), showSymbol: false, lineStyle: { width: 0 }, itemStyle: { color: col }, areaStyle: { color: col, opacity: .75 }, step: 'end' }; }
      o.series = [stack('Bull', 'Bull', css('--bull')), stack('Sideways', 'Sideways', css('--side')), stack('Bear', 'Bear', css('--bear')),
        { name: 'Nifty 50', type: 'line', yAxisIndex: 1, data: R.nifty, showSymbol: false, lineStyle: { width: 1.8, color: css('--ink') }, itemStyle: { color: css('--ink') }, tooltip: { valueFormatter: function (v) { return '₹' + v + ' L'; } } }];
      o.tooltip.valueFormatter = undefined;
      o.tooltip.formatter = function (ps) {
        var s = ps[0].axisValue + '<br/>';
        ps.forEach(function (p) { s += p.marker + p.seriesName + ': <b>' + (p.seriesName === 'Nifty 50' ? '₹' + p.value + ' L' : p.value + '%') + '</b><br/>'; });
        return s;
      };
    } else {
      var A = R.alloc.assets, sectors = ['bank', 'it', 'auto', 'pharma', 'fmcg', 'energy', 'infra', 'metal', 'realty', 'consumer'];
      var n = R.alloc.dates.length, sec = [], idx = [];
      for (var k = 0; k < n; k++) { var t = 0; sectors.forEach(function (s) { t += A[s][k]; }); sec.push(+(t * 100).toFixed(1)); }
      function col(key) { return A[key].map(function (v) { return +(v * 100).toFixed(1); }); }
      o.xAxis.data = R.alloc.dates; o.xAxis.boundaryGap = true;
      o.yAxis.max = 100; o.yAxis.axisLabel.formatter = '{value}%';
      o.tooltip.valueFormatter = function (v) { return (+v).toFixed(1) + '%'; };
      o.tooltip.axisPointer = { type: 'shadow' };
      function bar(name, data, c) { return { name: name, type: 'bar', stack: 'a', data: data, barCategoryGap: '18%', itemStyle: { color: c }, emphasis: { focus: 'series' } }; }
      o.series = [bar('Sector indices', sec, css('--side')), bar('Nifty 50', col('nifty50'), css('--nifty')), bar('Gold', col('gold'), '#e8b04a'), bar('Silver', col('silver'), '#c9ced8'), bar('Cash', col('cash'), css('--good'))];
    }
    var xs = o.xAxis.data;
    o.xAxis.axisLabel.interval = function (i, v) { return i > 0 && v.slice(0, 4) !== xs[i - 1].slice(0, 4) && +v.slice(0, 4) % (innerWidth < 700 ? 3 : 1) === 0; };
    chart.setOption(o, true);
  }
  function initChart() {
    var el = $('#regimeChart');
    if (!window.echarts || !R) {
      el.innerHTML = '<div class="chart-fallback"><img src="assets/img/fig_equity.png" alt="Growth of ₹10 lakh: strategy vs Nifty 50" /></div>';
      return;
    }
    chart = echarts.init(el, null, { renderer: 'canvas' });
    renderChart();
    window.addEventListener('resize', function () { chart.resize(); });
    themeListeners.push(renderChart);
  }
  $$('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-view]').forEach(function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
      state.view = b.getAttribute('data-view'); renderChart();
    });
  });
  $$('[data-win]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-win]').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      state.win = b.getAttribute('data-win'); fmtKpis(); renderChart(); calc();
    });
  });

  /* ---------------- Calculator ---------------- */
  var amt = $('#amt');
  function crashLoss(series) {
    // peak-to-trough fall in lakh during the 2020 COVID crash (Jan–Jun 2020)
    var peak = 0, worst = 0;
    for (var k = 0; k < R.dates.length; k++) {
      var d = R.dates[k]; if (d < '2019-10-01' || d > '2020-06-30') continue;
      peak = Math.max(peak, series[k]); worst = Math.max(worst, (peak - series[k]) / peak);
    }
    return worst;
  }
  function calc() {
    if (!R) return;
    var a = +amt.value, W = R.windows[state.win];
    amt.style.setProperty('--fill', ((a - amt.min) / (amt.max - amt.min) * 100) + '%');
    $('#amtOut').textContent = inr(a);
    var s = a * W.end_value / 1e6, n = a * W.b_end_value / 1e6;
    $('#cStrat').textContent = lakh(s); $('#cNifty').textContent = lakh(n);
    var lossS = crashLoss(W.strat), lossN = crashLoss(R.nifty);
    // value at the 2020 peak, scaled to the chosen amount
    var peakS = 0, peakN = 0;
    R.dates.forEach(function (d, k) { if (d >= '2019-10-01' && d <= '2020-03-01') { peakS = Math.max(peakS, W.strat[k]); peakN = Math.max(peakN, R.nifty[k]); } });
    var rs = peakS * 1e5 * a / 1e6 * lossS, rn = peakN * 1e5 * a / 1e6 * lossN;
    $('#cDdS').textContent = '−' + lakh(rs).slice(1) + ' (' + Math.round(lossS * 100) + '%)';
    $('#cDdN').textContent = '−' + lakh(rn).slice(1) + ' (' + Math.round(lossN * 100) + '%)';
    $('#cPainDiff').textContent = lakh(rn - rs);
  }
  amt.addEventListener('input', calc);

  /* ---------------- Pipeline stepper ---------------- */
  var steps = [
    { h: 'Data: 15 market series, cleaned carefully', p: 'Yahoo Finance: 10 NSE sector indices, Nifty 50, gold & silver ETFs, India and US VIX, the dollar index, Brent crude and USD/INR. Glitches that reverse the next day are removed; real crashes are kept.', t: ['yfinance', 'pandas', '1,200-day warm-up'] },
    { h: 'Features: 16 signals per day', p: 'Returns over 5, 21 and 63 days, a volatility ratio, 12-minus-1 momentum and percentile-ranked fear gauges (VIX, DXY, crude). US data is lagged one day, so nothing comes from the future.', t: ['feature engineering', 'no look-ahead'] },
    { h: 'Regime: HMM + GMM ensemble', p: 'A Hidden Markov Model captures how regimes persist; a Gaussian Mixture reacts faster to sudden change. Bayesian model averaging weights them by out-of-sample likelihood, giving P(Bull), P(Sideways), P(Bear) each day.', t: ['hmmlearn', 'scikit-learn', 'Bayesian averaging'] },
    { h: 'Allocate: blend by probability', p: 'Bull and Bear "recipes" are blended by those probabilities. Within equities, sectors get max-Sharpe weights (SLSQP) using a Black-Litterman prior, capped at 45% each.', t: ['SciPy SLSQP', 'Black-Litterman', '45% cap'] },
    { h: 'Validate: walk-forward, then try to break it', p: 'Retrains at every rebalance on past data only, with 15 bps/side costs, holdings drift and 3 staggered tranches. Deflated Sharpe and a "scramble the future" test confirm there is no leakage.', t: ['walk-forward', 'Deflated Sharpe', 'pytest'] }
  ];
  var panel = $('#pipePanel');
  function showStep(i) {
    var s = steps[i];
    panel.innerHTML = '<h4>' + s.h + '</h4><p>' + s.p + '</p><span class="tags">' + s.t.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</span>';
    panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
    $$('.pipe__btn').forEach(function (b) { b.classList.toggle('is-on', +b.getAttribute('data-step') === i); });
  }
  $$('.pipe__btn').forEach(function (b) { b.addEventListener('click', function () { showStep(+b.getAttribute('data-step')); }); });
  showStep(0);

  /* ---------------- Churn segments ---------------- */
  var churn = {
    plan: { rows: [['Basic', 60], ['Standard', 22.2], ['Premium', 14.3]], note: '<b>Basic-plan customers churn 4× more than Premium.</b> An upgrade nudge, or better onboarding for Basic, is the first lever to test.' },
    channel: { rows: [['Referral', 83.3], ['Paid', 16.7], ['Organic', 0]], note: '<b>Referral customers churn the most (83%).</b> They may join for the referral reward, not the product, so the referral incentive deserves a review.' },
    state: { rows: [['Karnataka', 100], ['Meghalaya', 66.7], ['Telangana', 50], ['Delhi', 25], ['5 others', 0]], note: 'State-level splits rest on 1–4 customers each, so <b>I flag them as noise, not insight</b>. Knowing when <i>not</i> to conclude is part of the job.' }
  };
  var bars = $('#churnBars');
  function showChurn(k) {
    var d = churn[k];
    bars.innerHTML = d.rows.map(function (r) {
      var c = r[1] >= 50 ? 'hi' : (r[1] >= 20 ? 'mid' : '');
      return '<div class="hbar"><span class="hbar__l">' + r[0] + '</span><span class="hbar__t"><span class="hbar__f ' + c + '" data-w="' + Math.max(r[1], .6) + '"></span></span><b class="hbar__v mono">' + (r[1] % 1 ? r[1].toFixed(1) : r[1]) + '%</b></div>';
    }).join('');
    requestAnimationFrame(function () { requestAnimationFrame(function () { $$('.hbar__f', bars).forEach(function (f) { f.style.width = f.getAttribute('data-w') + '%'; }); }); });
    $('#churnInsight').innerHTML = d.note;
    $$('[data-churn]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-churn') === k); });
  }
  $$('[data-churn]').forEach(function (b) { b.addEventListener('click', function () { showChurn(b.getAttribute('data-churn')); }); });
  showChurn('plan');

  /* ---------------- Fraud threshold ---------------- */
  var FR = { // threshold: [precision, recall, f1, TP, FP, FN]  (test set: 95 fraud, 56,651 legit)
    '0.1': [.2030, .8526, .3279, 81, 318, 14], '0.2': [.2614, .8421, .3990, 80, 226, 15], '0.3': [.3123, .8316, .4540, 79, 174, 16],
    '0.4': [.3641, .8316, .5064, 79, 138, 16], '0.5': [.3970, .8316, .5374, 79, 120, 16], '0.6': [.4365, .8316, .5725, 79, 102, 16],
    '0.7': [.4699, .8211, .5977, 78, 88, 17], '0.8': [.5200, .8211, .6367, 78, 72, 17], '0.9': [.5821, .8211, .6812, 78, 56, 17]
  };
  var thr = $('#thr'), prevFr = null;
  function setCell(id, v) {
    var el = $(id), s = v.toLocaleString('en-IN');
    if (el.textContent !== s) { el.textContent = s; var c = el.parentNode; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }
  function fraud() {
    var t = (+thr.value).toFixed(1), r = FR[t];
    thr.style.setProperty('--fill', ((thr.value - .1) / .8 * 100) + '%');
    $('#thrOut').textContent = t + (t === '0.5' ? ' (default)' : '');
    setCell('#cmTP', r[3]); setCell('#cmFN', r[5]); setCell('#cmFP', r[4]); setCell('#cmTN', 56651 - r[4]);
    [['#mRec', '#vRec', r[1]], ['#mPre', '#vPre', r[0]], ['#mF1', '#vF1', r[2]]].forEach(function (m) { $(m[0]).style.width = (m[2] * 100) + '%'; $(m[1]).textContent = Math.round(m[2] * 100) + '%'; });
    prevFr = t;
  }
  thr.addEventListener('input', fraud); fraud();

  /* ---------------- Donut ---------------- */
  (function donut() {
    var data = [['Gold ETF', 46.79, '#e8b04a'], ['Nifty 50 ETF', 43.44, 'var(--side)'], ['Nifty Next 50', 8.68, 'var(--good)'], ['Bank ETF', 1.09, 'var(--bear)'], ['IT ETF', 0, 'var(--nifty)']];
    var svg = $('#donut'), leg = $('#donutLegend'), C = 2 * Math.PI * 46, off = 0, NS = 'http://www.w3.org/2000/svg';
    data.forEach(function (d, i) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 60); c.setAttribute('cy', 60); c.setAttribute('r', 46);
      c.style.stroke = d[2]; var len = C * d[1] / 100;
      c.setAttribute('stroke-dasharray', Math.max(len - 1.2, 0) + ' ' + C); c.setAttribute('stroke-dashoffset', -off); off += len;
      c.dataset.i = i; svg.appendChild(c);
      var li = document.createElement('li'); li.dataset.i = i;
      li.innerHTML = '<i style="background:' + d[2] + '"></i>' + d[0] + '<b>' + d[1].toFixed(1) + '%</b>'; leg.appendChild(li);
    });
    function hl(i) {
      svg.classList.toggle('hovering', i != null);
      $$('circle', svg).forEach(function (c) { c.classList.toggle('on', +c.dataset.i === i); });
      $$('li', leg).forEach(function (l) { l.classList.toggle('on', +l.dataset.i === i); });
      var d = data[i == null ? 0 : i]; $('#donutVal').textContent = d[1].toFixed(1) + '%'; $('#donutLbl').textContent = d[0];
    }
    [svg, leg].forEach(function (el) {
      el.addEventListener('pointerover', function (e) { var t = e.target.closest('[data-i]'); if (t) hl(+t.dataset.i); });
      el.addEventListener('pointerleave', function () { hl(null); });
    });
  })();

  /* ---------------- Skills with proof ---------------- */
  var SK = [
    ['Data & BI', 'SQL', 'Relational joins & KPI queries', [['Customer Churn Analysis', 'Joined 3 SQLite tables; found and fixed a one-to-many join that was duplicating customers.']]],
    ['Data & BI', 'Pandas', 'Daily driver', [['Churn Analysis', 'Cleaning, type fixes, dedup and KPI aggregation.'], ['Regime project', '12 years of daily prices, resampling and walk-forward splits.'], ['Fraud Detection', 'EDA across 284,807 transactions.']]],
    ['Data & BI', 'EDA & data cleaning', 'Every project starts here', [['Fraud Detection', 'Removed 1,081 duplicate transactions; studied the 578:1 class imbalance.'], ['Regime project', 'Glitch filter that drops data errors but keeps real crashes.']]],
    ['Data & BI', 'KPI design', 'Turning data into business numbers', [['Churn Analysis', 'Churn rate, ARPU, monthly revenue at risk, escalation rate.'], ['Regime project', 'CAGR, volatility, drawdown, Sharpe, Sortino, beta.']]],
    ['Data & BI', 'Excel & Power BI', 'Toolkit', [['Coursework & practice', 'Pivots, lookups and dashboards. No public repo yet; happy to walk you through my work.']]],
    ['Stats & ML', 'scikit-learn', 'Core ML library', [['Regime project', 'Gaussian Mixture Models for regime detection.'], ['Javelin project', 'Random Forest regression on pose features.']]],
    ['Stats & ML', 'HMM / GMM', 'Probabilistic models', [['Regime project', 'HMM + GMM ensemble with Bayesian model averaging; fixed a state-label mismatch bug.']]],
    ['Stats & ML', 'Time series', 'ARIMA & regimes', [['ARIMA BTC', 'Stationarity tests, differencing, ARIMA(4,1,2) vs auto_arima, 1.4% MAPE.'], ['Regime project', 'Multi-horizon returns, rolling volatility, walk-forward validation.']]],
    ['Stats & ML', 'Imbalanced learning', 'Rare-event detection', [['Fraud Detection', 'Class weights vs SMOTE; threshold tuning; PR-AUC 0.69 (415× random).']]],
    ['Stats & ML', 'Deep learning', 'TensorFlow / Keras', [['Fraud Detection', 'Regularised neural network (BatchNorm, Dropout, L2); compared Adam, SGD and RMSprop.']]],
    ['Stats & ML', 'Regression & inference', 'statsmodels', [['Regime project', 'Oil-shock decomposition with Newey–West standard errors; event studies; honest negative result.']]],
    ['Finance', 'Portfolio optimisation', 'Mean-variance & beyond', [['Mean-Variance Optimizer', 'Max-Sharpe across 5 NSE ETFs with SLSQP and weight caps.'], ['Regime project', 'Black-Litterman prior with a 45% sector cap.']]],
    ['Finance', 'Backtesting', 'Walk-forward, leak-free', [['Regime project', '20 bias sources fixed, 15 bps costs, tranching, Deflated Sharpe.']]],
    ['Finance', 'Risk metrics', 'Measuring the pain', [['Regime project', 'Drawdown, VaR/CVaR, Sharpe, Sortino, beta, alpha, Monte Carlo.']]],
    ['Engineering', 'Python', 'Primary language', [['All projects', 'From notebooks to a tested package with 150+ tests.']]],
    ['Engineering', 'pytest & Git', 'Reproducible work', [['Regime project', '150+ tests, including a "scramble the future" leakage test.']]],
    ['Engineering', 'FastAPI + React', 'Shipping it', [['Regime project', 'Web dashboard over a FastAPI backend; run time cut from 21 min to ~1 min.']]],
    ['Engineering', 'Computer vision', 'YOLOv8 pose', [['Javelin project', 'Extracted wrist speed, elbow angle and release height from throw videos.']]]
  ];
  var chips = $('#chips'), proof = $('#proof'), lastG = '';
  SK.forEach(function (s, i) {
    if (s[0] !== lastG) { lastG = s[0]; var g = document.createElement('div'); g.className = 'chip-group'; g.textContent = s[0]; chips.appendChild(g); }
    var b = document.createElement('button'); b.className = 'chip'; b.textContent = s[1]; b.setAttribute('role', 'option'); b.dataset.i = i;
    b.addEventListener('click', function () { showSkill(i); });
    b.addEventListener('mouseenter', function () { if (matchMedia('(pointer:fine)').matches) showSkill(i); });
    chips.appendChild(b);
  });
  function showSkill(i) {
    var s = SK[i];
    proof.innerHTML = '<h4>' + s[1] + '</h4><p class="proof__lvl mono">' + s[2] + '</p><ul>' + s[3].map(function (p) { return '<li><b>' + p[0] + '</b>' + p[1] + '</li>'; }).join('') + '</ul>';
    proof.classList.remove('swap'); void proof.offsetWidth; proof.classList.add('swap');
    $$('.chip', chips).forEach(function (c) { var on = +c.dataset.i === i; c.classList.toggle('is-on', on); c.setAttribute('aria-selected', on); });
  }
  showSkill(0);

  /* ---------------- Copy email + toast ---------------- */
  var toast = $('#toast');
  function showToast(msg) { toast.textContent = msg; toast.classList.add('show'); clearTimeout(showToast.t); showToast.t = setTimeout(function () { toast.classList.remove('show'); }, 1800); }
  function copyEmail() {
    var e = 'himanshu17apr@gmail.com';
    if (navigator.clipboard) navigator.clipboard.writeText(e).then(function () { showToast('Email copied ✓'); }, function () { showToast(e); });
    else showToast(e);
  }
  $('#copyEmail').addEventListener('click', copyEmail);

  /* ---------------- Command palette ---------------- */
  function go(id) { return function () { document.getElementById(id).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }; }
  function view(v) { return function () { go('work')(); var b = $('[data-view="' + v + '"]'); if (b) b.click(); }; }
  var CMDS = [
    ['↗', 'Featured case study', 'section', go('work')], ['◷', 'Show drawdown chart', 'chart', view('drawdown')], ['◐', 'Show regime probabilities', 'chart', view('regimes')],
    ['▦', 'Show allocation over time', 'chart', view('alloc')], ['◆', 'Projects', 'section', go('projects')], ['✦', 'Skills', 'section', go('skills')],
    ['☺', 'About', 'section', go('about')], ['✉', 'Contact', 'section', go('contact')],
    ['⇩', 'Download resume', 'action', function () { window.open('assets/Himanshu_Gupta_Resume.pdf', '_blank'); }],
    ['⧉', 'Copy email address', 'action', copyEmail],
    ['⌥', 'Open GitHub', 'link', function () { window.open('https://github.com/himanshugit05', '_blank'); }],
    ['in', 'Open LinkedIn', 'link', function () { window.open('https://linkedin.com/in/himanshu-gupta-46b7b0282', '_blank'); }],
    ['◑', 'Toggle light / dark theme', 'action', toggleTheme]
  ];
  var cmdk = $('#cmdk'), cin = $('#cmdInput'), clist = $('#cmdList'), sel = 0, shown = [], lastFocus = null;
  function renderCmds() {
    var q = cin.value.toLowerCase().trim();
    shown = CMDS.filter(function (c) { return !q || c[1].toLowerCase().indexOf(q) > -1 || c[2].indexOf(q) > -1; });
    sel = Math.min(sel, Math.max(shown.length - 1, 0));
    clist.innerHTML = shown.length ? shown.map(function (c, i) { return '<li role="option" data-i="' + i + '" class="' + (i === sel ? 'sel' : '') + '"><span class="k">' + c[0] + '</span>' + c[1] + '<span class="h mono">' + c[2] + '</span></li>'; }).join('') : '<li>No results</li>';
  }
  function openCmd() { lastFocus = document.activeElement; cmdk.hidden = false; cin.value = ''; sel = 0; renderCmds(); setTimeout(function () { cin.focus(); }, 10); }
  function closeCmd() { cmdk.hidden = true; if (lastFocus) lastFocus.focus(); }
  function runCmd(i) { var c = shown[i]; if (!c) return; closeCmd(); setTimeout(c[3], 60); }
  $('#cmdOpen').addEventListener('click', openCmd);
  cin.addEventListener('input', function () { sel = 0; renderCmds(); });
  clist.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) runCmd(+li.dataset.i); });
  clist.addEventListener('mousemove', function (e) { var li = e.target.closest('li[data-i]'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; renderCmds(); } });
  cmdk.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) closeCmd(); });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdk.hidden ? openCmd() : closeCmd(); return; }
    if (cmdk.hidden) return;
    if (e.key === 'Escape') closeCmd();
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(shown.length, 1); renderCmds(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(shown.length, 1); renderCmds(); }
    else if (e.key === 'Enter') { e.preventDefault(); runCmd(sel); }
  });

  /* ---------------- Init ---------------- */
  if (R) { fmtKpis(); calc(); }
  initChart();
})();
