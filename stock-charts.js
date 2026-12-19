/* 存量与结构图表渲染器：供首页与全国总览页共用，只读取 WQD.national.stock。 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = v => typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('zh-CN', {maximumFractionDigits: 3}) : '—';

  function arcPath(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
  }

  function render(host) {
    if (!host) return;
    const S = (window.WQD && window.WQD.national && window.WQD.national.stock) || null;
    if (!S || !Array.isArray(S.reservoirs) || !S.reservoirs.length) {
      host.innerHTML = '<div class="empty">存量统计序列未提供</div>';
      return;
    }
    const V = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const C = {teal:V('--st1'), teal2:V('--st2'), teal3:V('--st3'), gold:V('--st4'), ink:V('--tx'), mute:V('--tx-2'), faint:V('--tx-3'), track:V('--st-track'), line:V('--line'), on1:V('--on1'), on2:V('--on2'), on3:V('--on3'), on4:V('--on4'), surface:V('--surface')};    const pct = (a, b) => (a / b * 100).toFixed(1);
    const chg = (a, b) => (a - b) / b * 100;
    const sp = v => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
    const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;
    const R = S.reservoirs;
    const r16 = R.find(d => d.y === 2016) || R[0];
    const r17 = R.find(d => d.y === 2017) || R[0];
    const r25 = R[R.length - 1];

    /* 折线小图：比大柱形轻得多，只标首、峰、末三点，避免满屏柱子 */
    function spark(data, color) {
      const w = 306, h = 178, l = 12, r = 12, top = 32, bottom = h - 26;
      const vals = data.map(d => d.v);
      const mn = Math.min(...vals), mx = Math.max(...vals);
      const pad = (mx - mn) || mx * .1;
      const lo = mn - pad * .55, hi = mx + pad * .75;
      const x0 = 2013, x1 = 2025;
      const X = yr => l + (yr - x0) / (x1 - x0) * (w - l - r);
      const Y = v => top + (1 - (v - lo) / (hi - lo)) * (bottom - top);
      let s = `<line x1="${l}" y1="${bottom}" x2="${w - r}" y2="${bottom}" stroke="${C.line}"/>`;
      const pts = data.map(d => [X(d.y), Y(d.v)]);
      const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${bottom} L${pts[0][0].toFixed(1)} ${bottom} Z`;
      s += `<path d="${area}" fill="${color}" fill-opacity=".07"/>`;
      s += `<path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      data.forEach((d, i) => {
        const [x, y] = pts[i];
        if (d.label) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${C.surface}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="${C.surface}" stroke="${color}" stroke-width="2"/>`;
        else s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="${color}"/>`;
        if (d.label) {
          const lx = i === 0 ? x - 2 : i === data.length - 1 ? x + 2 : x;
          const anc = i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle';
          s += `<text class="tn" x="${lx.toFixed(1)}" y="${(y - 11).toFixed(1)}" text-anchor="${anc}" style="fill:${C.ink};font-size:13px;font-weight:650">${fmt(d.v)}</text>`;
        }
        if (d.xlab) {
          const lx = i === 0 ? x : i === data.length - 1 ? x : x;
          const anc = i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle';
          s += `<text class="tn" x="${lx.toFixed(1)}" y="${bottom + 17}" text-anchor="${anc}" style="fill:${C.faint};font-size:10.5px">${d.y}</text>`;
        }
      });
      return svg(w, h, s, '趋势折线图');
    }
    const keyYears = [2013, 2017, 2025];
    const c1 = `<div class="stock-card">
      <h3 class="stock-title">水库数量见顶回落，总库容继续增长</h3>
      <div class="stock-pair">
        <div><div class="stock-sub">水库数量（座）<span>2017→2025 ${sp(chg(r25.n, r17.n))}</span></div>${spark(R.map(d => ({y:d.y, v:d.n, label:keyYears.includes(d.y), xlab:keyYears.includes(d.y)})), C.teal)}</div>
        <div><div class="stock-sub">总库容（亿 m³）<span>2017→2025 ${sp(chg(r25.cap, r17.cap))}</span></div>${spark(R.map(d => ({y:d.y, v:d.cap, label:keyYears.includes(d.y), xlab:keyYears.includes(d.y)})), C.gold)}</div>
      </div>
      <div class="stock-note">2017 年为已披露年度数据中的高点。“十四五”以来水库降等报废约 4,000 座。</div>
    </div>`;

    const sizes = [
      {k:'2017 库容', a:r17.lc, b:r17.mc, c:r17.sc, tot:r17.cap},
      {k:'2025 库容', a:r25.lc, b:r25.mc, c:r25.sc, tot:r25.cap},
      {k:'2025 座数', a:r25.ln, b:r25.mn, c:r25.sn, tot:r25.n}
    ];
    const w2 = 640, lx = 78, bw2 = w2 - lx - 8, rowH = 52, top2 = 28;
    let s2 = '';
    sizes.forEach((d, i) => {
      const y = top2 + i * rowH, bh = 24, isCount = d.k.endsWith('座数');
      const segs = [{n:'大型', v:d.a, color:C.gold, txt:C.on4}, {n:'中型', v:d.b, color:C.teal2, txt:C.on2}, {n:'小型', v:d.c, color:C.teal, txt:C.on1}];
      const ps = segs.map(g => g.v / d.tot * 100);
      s2 += `<text x="${lx - 10}" y="${y + 16.5}" text-anchor="end" style="fill:${C.mute};font-size:11.5px">${d.k}</text>`;
      s2 += `<rect x="${lx}" y="${y}" width="${bw2}" height="${bh}" rx="4" fill="${C.track}"/>`;
      let x = lx;
      segs.forEach((g, j) => {
        const w = Math.max(1.5, bw2 * ps[j] / 100 - (j < 2 ? 1.2 : 0));
        s2 += `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${bh}" rx="3" fill="${g.color}" data-tip="${esc(d.k + ' · ' + g.n + ' ' + ps[j].toFixed(1) + '%')}"/>`;
        if (ps[j] >= 5.5 && !(isCount && j === 2)) s2 += `<text class="tn" x="${(x + w / 2).toFixed(1)}" y="${y + 16.5}" text-anchor="middle" style="fill:${g.txt};font-size:11px;font-weight:600">${ps[j].toFixed(1)}%</text>`;
        x += bw2 * ps[j] / 100;
      });
      if (isCount) {
        s2 += `<text x="${lx}" y="${y - 6}" style="fill:${C.mute};font-size:10.5px">大型 ${ps[0].toFixed(1)}% · 中型 ${ps[1].toFixed(1)}%</text>`;
        s2 += `<text x="${(lx + bw2 - 10).toFixed(1)}" y="${y + 16.5}" text-anchor="end" style="fill:${C.on1};font-size:11px;font-weight:600">小型 ${ps[2].toFixed(1)}%</text>`;
      }
    });
    const h2 = top2 + sizes.length * rowH + 2;
    const c2 = `<div class="stock-card">
      <h3 class="stock-title">${pct(r25.ln, r25.n)}% 的座数，装着 ${pct(r25.lc, r25.cap)}% 的库容</h3>
      <div class="stock-legend">
        <span><i style="background:${C.gold}"></i>大型 ${fmt(r25.ln)} 座 · ${fmt(r25.lc)} 亿 m³</span>
        <span><i style="background:${C.teal2}"></i>中型 ${fmt(r25.mn)} 座 · ${fmt(r25.mc)} 亿 m³</span>
        <span><i style="background:${C.teal}"></i>小型 ${fmt(r25.sn)} 座 · ${fmt(r25.sc)} 亿 m³</span>
      </div>
      ${svg(w2, h2, s2, '水库座数与库容结构')}
    </div>`;

    const h16 = S.hydro[0], h25 = S.hydro[1];
    const hrows = [
      {name:'座数', unit:'座', a:h16.n, b:h25.n},
      {name:'装机', unit:'万 kW', a:h16.cap, b:h25.cap},
      {name:'单站平均', unit:'kW', a:Math.round(h16.cap * 10000 / h16.n), b:Math.round(h25.cap * 10000 / h25.n)}
    ];
    const w3 = 640, h3 = 206, x3 = 172, maxW3 = 318;
    let s3 = '';
    hrows.forEach((d, i) => {
      const y0 = 16 + i * 68, mx = Math.max(d.a, d.b), wa = d.a / mx * maxW3, wb = d.b / mx * maxW3;
      s3 += `<text x="0" y="${y0 + 13}" style="fill:${C.ink};font-size:12.5px;font-weight:600">${d.name}</text>`;
      s3 += `<text x="0" y="${y0 + 29}" style="fill:${C.faint};font-size:10.5px">${d.unit}</text>`;
      s3 += `<text x="${x3 - 8}" y="${y0 + 12}" text-anchor="end" style="fill:${C.faint};font-size:10.5px">${h16.y}</text>`;
      s3 += `<rect x="${x3}" y="${y0 + 2}" width="${wa.toFixed(1)}" height="11" rx="3" fill="${C.teal3}" data-tip="${esc(h16.y + ' 年 · ' + d.name + ' ' + fmt(d.a) + ' ' + d.unit)}"/>`;
      s3 += `<text class="tn" x="${(x3 + wa + 7).toFixed(1)}" y="${y0 + 11.5}" style="fill:${C.mute};font-size:11px">${fmt(d.a)}</text>`;
      s3 += `<text x="${x3 - 8}" y="${y0 + 30}" text-anchor="end" style="fill:${C.faint};font-size:10.5px">${h25.y}</text>`;
      s3 += `<rect x="${x3}" y="${y0 + 20}" width="${wb.toFixed(1)}" height="11" rx="3" fill="${C.teal}" data-tip="${esc(h25.y + ' 年 · ' + d.name + ' ' + fmt(d.b) + ' ' + d.unit)}"/>`;
      s3 += `<text class="tn" x="${(x3 + wb + 7).toFixed(1)}" y="${y0 + 29.5}" style="fill:${C.ink};font-size:11px;font-weight:600">${fmt(d.b)}</text>`;
      s3 += `<text class="tn" x="${w3 - 2}" y="${y0 + 20}" text-anchor="end" style="fill:${C.gold};font-size:15px;font-weight:600">${sp(chg(d.b, d.a))}</text>`;
    });
    const c3 = `<div class="stock-card">
      <h3 class="stock-title">农村小水电：数量 ${sp(chg(h25.n, h16.n))}，装机 ${sp(chg(h25.cap, h16.cap))}</h3>
      ${svg(w3, h3, s3, '农村水电站数量、装机与单站平均')}
      <div class="stock-note">2016 至 2025 年，单站平均装机 = 装机 ÷ 座数。</div>
    </div>`;

    const P = S.plan145, ratio = P.reinforced / P.built;
    const w4 = 640, h4 = 136, maxW4 = 606;
    let s4 = `<text x="0" y="17" style="fill:${C.mute};font-size:11.5px">新建大中型水库（座）</text>`;
    s4 += `<rect x="0" y="25" width="${maxW4}" height="20" rx="4" fill="${C.track}"/>`;
    s4 += `<rect x="0" y="25" width="6" height="20" rx="2" fill="${C.gold}" data-tip="新建大中型水库 ${fmt(P.built)} 座"/>`;
    s4 += `<text class="tn" x="16" y="40" style="fill:${C.ink};font-size:13px;font-weight:600">${fmt(P.built)} 座</text>`;
    s4 += `<text class="tn" x="${w4}" y="40" text-anchor="end" style="fill:${C.gold};font-size:15px;font-weight:600">${fmt(P.reinforced)} ÷ ${fmt(P.built)} ≈ ${Math.round(ratio)}</text>`;
    s4 += `<text x="0" y="80" style="fill:${C.mute};font-size:11.5px">实施病险水库除险加固（座）</text>`;
    s4 += `<rect x="0" y="88" width="${maxW4}" height="20" rx="4" fill="${C.teal}" data-tip="实施病险水库除险加固 ${fmt(P.reinforced)} 座"/>`;
    s4 += `<text class="tn" x="${maxW4 - 10}" y="103" text-anchor="end" style="fill:${C.on1};font-size:13px;font-weight:600">${fmt(P.reinforced)} 座</text>`;
    s4 += `<text x="0" y="130" style="fill:${C.faint};font-size:10.5px">“十四五”期间（2021—2025 年）</text>`;
    const c4 = `<div class="stock-card">
      <h3 class="stock-title">“十四五”：新建大中型水库 ${fmt(P.built)} 座，除险加固 ${fmt(P.reinforced)} 座</h3>
      ${svg(w4, h4, s4, '十四五新建与除险加固对比')}
    </div>`;

    const F = S.reinforce, ftot = F.reduce((a, d) => a + d.n, 0), f2 = F.filter(d => d.years >= 2).reduce((a, d) => a + d.n, 0);
    const w5 = 640, h5 = 206, l5 = 46, r5 = 10, top5 = 30, bottom5 = h5 - 34, max5 = 1600;
    let s5 = '';
    [0, 500, 1000, 1500].forEach(v => {
      const y = bottom5 - v / max5 * (bottom5 - top5);
      s5 += `<line x1="${l5}" y1="${y.toFixed(1)}" x2="${w5 - r5}" y2="${y.toFixed(1)}" stroke="rgba(24,34,44,.08)"/>`;
      s5 += `<text class="tn" x="${l5 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" style="fill:${C.faint};font-size:10px">${fmt(v)}</text>`;
    });
    const slot = (w5 - l5 - r5) / F.length;
    F.forEach((d, i) => {
      const cx = l5 + slot * (i + .5), y = bottom5 - d.n / max5 * (bottom5 - top5);
      const hi = d.years === 6, col = hi ? C.teal : C.gold;
      s5 += `<line x1="${cx.toFixed(1)}" y1="${bottom5}" x2="${cx.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-opacity=".38" stroke-width="1.5"/>`;
      s5 += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="${hi ? 5.4 : 4.6}" fill="${C.surface}" stroke="${col}" stroke-width="2"/>`;
      if (hi) s5 += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="${col}"/>`;
      s5 += `<text class="tn" x="${cx.toFixed(1)}" y="${(y - 12).toFixed(1)}" text-anchor="middle" style="fill:${hi ? C.ink : C.mute};font-size:${hi ? 12 : 11}px;font-weight:${hi ? 650 : 500}">${fmt(d.n)}</text>`;
      s5 += `<text x="${cx.toFixed(1)}" y="${bottom5 + 19}" text-anchor="middle" style="fill:${C.mute};font-size:11px">${d.years} 年</text>`;
    });
    s5 += `<line x1="${l5}" y1="${bottom5}" x2="${w5 - r5}" y2="${bottom5}" stroke="${C.line}"/>`;
    s5 += `<text x="${w5 - r5}" y="${top5 - 2}" text-anchor="end" style="fill:${C.gold};font-size:10.5px">连续 6 年：${fmt(F[5] ? F[5].n : 0)} 座</text>`;
    const c5 = `<div class="stock-card">
      <h3 class="stock-title">除险加固名单：${pct(f2, ftot)}% 的水库不止一次上榜</h3>
      ${svg(w5, h5, s5, '除险加固名单列入年数分布')}
      <div class="stock-note">2021—2026 年年度名单按水库名称去重，共 ${fmt(ftot)} 座。列入年度计划不等于完工。</div>
    </div>`;

    const I = S.invest2025, pNew = I.build / I.total * 100, pExp = I.expand / I.total * 100;
    const w6 = 640, h6 = 218, cx = 160, cy = 110, ro = 78, ri = 49;
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * pNew / 100, a2 = a0 + Math.PI * 2;
    let s6 = `<path d="${arcPath(cx, cy, ri, ro, a0, a1)}" fill="${C.teal}" data-tip="${esc('新建 ' + fmt(I.build) + ' 亿元 · ' + pNew.toFixed(1) + '%')}"/>`;
    s6 += `<path d="${arcPath(cx, cy, ri, ro, a1, a2)}" fill="${C.gold}" data-tip="${esc('改扩建等 ' + fmt(I.expand) + ' 亿元 · ' + pExp.toFixed(1) + '%')}"/>`;
    s6 += `<text class="tn" x="${cx}" y="${cy + 2}" text-anchor="middle" style="fill:${C.ink};font-size:21px;font-weight:600">${fmt(I.total)}</text>`;
    s6 += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" style="fill:${C.mute};font-size:11px">亿元</text>`;
    s6 += `<text x="${cx}" y="${cy + 38}" text-anchor="middle" style="fill:${C.faint};font-size:10.5px">2025 年水利投资</text>`;
    const lx6 = 300;
    s6 += `<rect x="${lx6}" y="52" width="10" height="10" rx="2" fill="${C.teal}"/><text x="${lx6 + 18}" y="62" style="fill:${C.mute};font-size:12.5px">新建</text>`;
    s6 += `<text class="tn" x="${lx6}" y="94" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.build)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="94" text-anchor="end" style="fill:${C.teal};font-size:20px;font-weight:600">${pNew.toFixed(1)}%</text>`;
    s6 += `<rect x="${lx6}" y="126" width="10" height="10" rx="2" fill="${C.gold}"/><text x="${lx6 + 18}" y="136" style="fill:${C.mute};font-size:12.5px">改扩建等</text>`;
    s6 += `<text class="tn" x="${lx6}" y="168" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.expand)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="168" text-anchor="end" style="fill:${C.gold};font-size:20px;font-weight:600">${pExp.toFixed(1)}%</text>`;
    const c6 = `<div class="stock-card">
      <h3 class="stock-title">2025 年水利投资：新建 ${pNew.toFixed(1)}%，改扩建等 ${pExp.toFixed(1)}%</h3>
      ${svg(w6, h6, s6, '2025 年水利投资新建与改扩建等构成')}
    </div>`;

    host.innerHTML = c1 + c2 + c3 + c4 + c5 + c6;
  }

  window.WQStock = {render};
})();
