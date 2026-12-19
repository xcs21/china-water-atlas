/* 存量与结构图表渲染器：供首页图表切换与全国总览页共用，只读取 WQD.national.stock。 */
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
    const C = {teal:'#7ac8b0', teal2:'#3e9a90', teal3:'#a9d3c8', gold:'#d7b370', ink:'#eef3ee', mute:'#a7bbb5', faint:'#7b938d', track:'#143033', line:'rgba(182,214,202,.16)'};
    const pct = (a, b) => (a / b * 100).toFixed(1);
    const chg = (a, b) => (a - b) / b * 100;
    const sp = v => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
    const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;
    const R = S.reservoirs;
    const r16 = R.find(d => d.y === 2016) || R[0];
    const r17 = R.find(d => d.y === 2017) || R[0];
    const r25 = R[R.length - 1];

    function vbars(data, color) {
      const w = 306, h = 240, l = 10, r = 10, top = 34, bottom = h - 26;
      const vmax = Math.max(...data.map(d => d.v)) * 1.16;
      const step = (w - l - r) / data.length, bw = Math.min(38, step * .56);
      let s = `<line x1="${l}" y1="${bottom}" x2="${w - r}" y2="${bottom}" stroke="${C.line}"/>`;
      data.forEach((d, i) => {
        const cx = l + step * (i + .5), bh = Math.max(1, d.v / vmax * (bottom - top)), y = bottom - bh;
        s += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="2" fill="${color}" data-tip="${esc(d.tip)}"/>`;
        s += `<text class="tn" x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" style="fill:#eef3ee;font-size:11px;font-weight:600">${fmt(d.v)}</text>`;
        s += `<text x="${cx.toFixed(1)}" y="${bottom + 16}" text-anchor="middle" style="fill:${C.mute};font-size:10.5px">${d.k}</text>`;
      });
      return svg(w, h, s, '柱状图');
    }
    const c1 = `<div class="stock-card">
      <h3 class="stock-title">水库数量见顶回落，总库容继续增长</h3>
      <div class="stock-pair">
        <div><div class="stock-sub">水库数量（座）<span>2017→2025 ${sp(chg(r25.n, r17.n))}</span></div>${vbars(R.map(d => ({k:d.y, v:d.n, tip:`${d.y} 年 · 水库 ${fmt(d.n)} 座`})), C.teal)}</div>
        <div><div class="stock-sub">总库容（亿 m³）<span>2017→2025 ${sp(chg(r25.cap, r17.cap))}</span></div>${vbars(R.map(d => ({k:d.y, v:d.cap, tip:`${d.y} 年 · 总库容 ${fmt(d.cap)} 亿 m³`})), C.gold)}</div>
      </div>
      <div class="stock-note">2017 年为已披露年度数据中的高点。“十四五”以来水库降等报废约 4,000 座。</div>
    </div>`;

    const sizes = [
      {k:'2017 库容', a:r17.lc, b:r17.mc, c:r17.sc, tot:r17.cap},
      {k:'2025 库容', a:r25.lc, b:r25.mc, c:r25.sc, tot:r25.cap},
      {k:'2025 座数', a:r25.ln, b:r25.mn, c:r25.sn, tot:r25.n}
    ];
    const w2 = 640, lx = 78, bw2 = w2 - lx - 8, rowH = 58, top2 = 30;
    let s2 = '';
    sizes.forEach((d, i) => {
      const y = top2 + i * rowH, bh = 30, isCount = d.k.endsWith('座数');
      const segs = [{n:'大型', v:d.a, color:C.gold, txt:'#081416'}, {n:'中型', v:d.b, color:C.teal2, txt:'#f5f9f6'}, {n:'小型', v:d.c, color:C.teal3, txt:'#0d2426'}];
      const ps = segs.map(g => g.v / d.tot * 100);
      s2 += `<text x="${lx - 10}" y="${y + 20}" text-anchor="end" style="fill:${C.mute};font-size:11.5px">${d.k}</text>`;
      s2 += `<rect x="${lx}" y="${y}" width="${bw2}" height="${bh}" rx="3" fill="${C.track}"/>`;
      let x = lx;
      segs.forEach((g, j) => {
        const w = Math.max(1.5, bw2 * ps[j] / 100 - (j < 2 ? 1.2 : 0));
        s2 += `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${bh}" rx="2" fill="${g.color}" data-tip="${esc(d.k + ' · ' + g.n + ' ' + ps[j].toFixed(1) + '%')}"/>`;
        if (ps[j] >= 5.5 && !(isCount && j === 2)) s2 += `<text class="tn" x="${(x + w / 2).toFixed(1)}" y="${y + 19.5}" text-anchor="middle" style="fill:${g.txt};font-size:11.5px;font-weight:600">${ps[j].toFixed(1)}%</text>`;
        x += bw2 * ps[j] / 100;
      });
      if (isCount) {
        s2 += `<text x="${lx}" y="${y - 7}" style="fill:${C.mute};font-size:10.5px">大型 ${ps[0].toFixed(1)}% · 中型 ${ps[1].toFixed(1)}%</text>`;
        s2 += `<text x="${(lx + bw2 - 10).toFixed(1)}" y="${y + 19.5}" text-anchor="end" style="fill:#0b2021;font-size:11.5px;font-weight:600">小型 ${ps[2].toFixed(1)}%</text>`;
      }
    });
    const h2 = top2 + sizes.length * rowH + 2;
    const c2 = `<div class="stock-card">
      <h3 class="stock-title">${pct(r25.ln, r25.n)}% 的座数，装着 ${pct(r25.lc, r25.cap)}% 的库容</h3>
      <div class="stock-legend">
        <span><i style="background:${C.gold}"></i>大型 ${fmt(r25.ln)} 座 · ${fmt(r25.lc)} 亿 m³</span>
        <span><i style="background:${C.teal2}"></i>中型 ${fmt(r25.mn)} 座 · ${fmt(r25.mc)} 亿 m³</span>
        <span><i style="background:${C.teal3}"></i>小型 ${fmt(r25.sn)} 座 · ${fmt(r25.sc)} 亿 m³</span>
      </div>
      ${svg(w2, h2, s2, '水库座数与库容结构')}
    </div>`;

    const h16 = S.hydro[0], h25 = S.hydro[1];
    const hrows = [
      {name:'座数', unit:'座', a:h16.n, b:h25.n},
      {name:'装机', unit:'万 kW', a:h16.cap, b:h25.cap},
      {name:'单站平均', unit:'kW', a:Math.round(h16.cap * 10000 / h16.n), b:Math.round(h25.cap * 10000 / h25.n)}
    ];
    const w3 = 640, h3 = 220, x3 = 178, maxW3 = 336;
    let s3 = '';
    hrows.forEach((d, i) => {
      const y0 = 18 + i * 76, mx = Math.max(d.a, d.b), wa = d.a / mx * maxW3, wb = d.b / mx * maxW3;
      s3 += `<text x="0" y="${y0 + 16}" style="fill:${C.ink};font-size:12.5px;font-weight:600">${d.name}</text>`;
      s3 += `<text x="0" y="${y0 + 32}" style="fill:${C.faint};font-size:10.5px">${d.unit}</text>`;
      s3 += `<text x="${x3 - 8}" y="${y0 + 15}" text-anchor="end" style="fill:${C.mute};font-size:10.5px">${h16.y}</text>`;
      s3 += `<rect x="${x3}" y="${y0 + 3}" width="${wa.toFixed(1)}" height="15" rx="2" fill="${C.teal3}" data-tip="${esc(h16.y + ' 年 · ' + d.name + ' ' + fmt(d.a) + ' ' + d.unit)}"/>`;
      s3 += `<text class="tn" x="${(x3 + wa + 7).toFixed(1)}" y="${y0 + 15}" style="fill:${C.mute};font-size:11px">${fmt(d.a)}</text>`;
      s3 += `<text x="${x3 - 8}" y="${y0 + 39}" text-anchor="end" style="fill:${C.mute};font-size:10.5px">${h25.y}</text>`;
      s3 += `<rect x="${x3}" y="${y0 + 27}" width="${wb.toFixed(1)}" height="15" rx="2" fill="${C.teal}" data-tip="${esc(h25.y + ' 年 · ' + d.name + ' ' + fmt(d.b) + ' ' + d.unit)}"/>`;
      s3 += `<text class="tn" x="${(x3 + wb + 7).toFixed(1)}" y="${y0 + 39}" style="fill:${C.ink};font-size:11px;font-weight:600">${fmt(d.b)}</text>`;
      s3 += `<text class="tn" x="${w3 - 2}" y="${y0 + 27}" text-anchor="end" style="fill:${C.gold};font-size:15px;font-weight:600">${sp(chg(d.b, d.a))}</text>`;
    });
    const c3 = `<div class="stock-card">
      <h3 class="stock-title">农村小水电：数量 ${sp(chg(h25.n, h16.n))}，装机 ${sp(chg(h25.cap, h16.cap))}</h3>
      ${svg(w3, h3, s3, '农村水电站数量、装机与单站平均')}
      <div class="stock-note">2016 至 2025 年，单站平均装机 = 装机 ÷ 座数。</div>
    </div>`;

    const P = S.plan145, ratio = P.reinforced / P.built;
    const w4 = 640, h4 = 168, maxW4 = 606;
    let s4 = `<text x="0" y="22" style="fill:${C.mute};font-size:11.5px">新建大中型水库（座）</text>`;
    s4 += `<rect x="0" y="32" width="${maxW4}" height="30" rx="3" fill="${C.track}"/>`;
    s4 += `<rect x="0" y="32" width="6" height="30" rx="2" fill="${C.gold}" data-tip="新建大中型水库 ${fmt(P.built)} 座"/>`;
    s4 += `<text class="tn" x="16" y="52" style="fill:${C.ink};font-size:13px;font-weight:600">${fmt(P.built)} 座</text>`;
    s4 += `<text class="tn" x="${w4}" y="52" text-anchor="end" style="fill:${C.gold};font-size:16px;font-weight:600">${fmt(P.reinforced)} ÷ ${fmt(P.built)} ≈ ${Math.round(ratio)}</text>`;
    s4 += `<text x="0" y="102" style="fill:${C.mute};font-size:11.5px">实施病险水库除险加固（座）</text>`;
    s4 += `<rect x="0" y="112" width="${maxW4}" height="30" rx="3" fill="${C.teal}" data-tip="实施病险水库除险加固 ${fmt(P.reinforced)} 座"/>`;
    s4 += `<text class="tn" x="${maxW4 - 10}" y="132" text-anchor="end" style="fill:#fff;font-size:13px;font-weight:600">${fmt(P.reinforced)} 座</text>`;
    s4 += `<text x="0" y="162" style="fill:${C.faint};font-size:10.5px">“十四五”期间（2021—2025 年）</text>`;
    const c4 = `<div class="stock-card">
      <h3 class="stock-title">“十四五”：新建大中型水库 ${fmt(P.built)} 座，除险加固 ${fmt(P.reinforced)} 座</h3>
      ${svg(w4, h4, s4, '十四五新建与除险加固对比')}
    </div>`;

    const F = S.reinforce, ftot = F.reduce((a, d) => a + d.n, 0), f2 = F.filter(d => d.years >= 2).reduce((a, d) => a + d.n, 0);
    const w5 = 640, h5 = 244, l5 = 46, r5 = 8, top5 = 24, bottom5 = h5 - 32, max5 = 1600;
    let s5 = '';
    [0, 500, 1000, 1500].forEach(v => {
      const y = bottom5 - v / max5 * (bottom5 - top5);
      s5 += `<line x1="${l5}" y1="${y.toFixed(1)}" x2="${w5 - r5}" y2="${y.toFixed(1)}" stroke="rgba(182,214,202,.10)"/>`;
      s5 += `<text class="tn" x="${l5 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" style="fill:${C.faint};font-size:10px">${fmt(v)}</text>`;
    });
    const slot = (w5 - l5 - r5) / F.length, bw5 = 52;
    F.forEach((d, i) => {
      const cx = l5 + slot * (i + .5), bh = d.n / max5 * (bottom5 - top5), y = bottom5 - bh, col = d.years === 6 ? C.gold : C.teal;
      s5 += `<rect x="${(cx - bw5 / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw5}" height="${bh.toFixed(1)}" rx="2" fill="${col}" data-tip="${esc('列入 ' + d.years + ' 年 · ' + fmt(d.n) + ' 座')}"/>`;
      s5 += `<text class="tn" x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" style="fill:${d.years === 6 ? C.gold : C.ink};font-size:11px;font-weight:600">${fmt(d.n)}</text>`;
      s5 += `<text x="${cx.toFixed(1)}" y="${bottom5 + 18}" text-anchor="middle" style="fill:${C.mute};font-size:11px">${d.years} 年</text>`;
    });
    s5 += `<line x1="${l5}" y1="${bottom5}" x2="${w5 - r5}" y2="${bottom5}" stroke="${C.line}"/>`;
    s5 += `<text x="${w5 - r5}" y="${top5}" text-anchor="end" style="fill:${C.gold};font-size:10.5px">连续 6 年：${fmt(F[5] ? F[5].n : 0)} 座</text>`;
    const c5 = `<div class="stock-card">
      <h3 class="stock-title">除险加固名单：${pct(f2, ftot)}% 的水库不止一次上榜</h3>
      ${svg(w5, h5, s5, '除险加固名单列入年数分布')}
      <div class="stock-note">2021—2026 年年度名单按水库名称去重，共 ${fmt(ftot)} 座。列入年度计划不等于完工。</div>
    </div>`;

    const I = S.invest2025, pNew = I.build / I.total * 100, pExp = I.expand / I.total * 100;
    const w6 = 640, h6 = 224, cx = 160, cy = 116, ro = 82, ri = 52;
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * pNew / 100, a2 = a0 + Math.PI * 2;
    let s6 = `<path d="${arcPath(cx, cy, ri, ro, a0, a1)}" fill="${C.teal}" data-tip="${esc('新建 ' + fmt(I.build) + ' 亿元 · ' + pNew.toFixed(1) + '%')}"/>`;
    s6 += `<path d="${arcPath(cx, cy, ri, ro, a1, a2)}" fill="${C.gold}" data-tip="${esc('改扩建等 ' + fmt(I.expand) + ' 亿元 · ' + pExp.toFixed(1) + '%')}"/>`;
    s6 += `<text class="tn" x="${cx}" y="${cy + 2}" text-anchor="middle" style="fill:${C.ink};font-size:21px;font-weight:600">${fmt(I.total)}</text>`;
    s6 += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" style="fill:${C.mute};font-size:11px">亿元</text>`;
    s6 += `<text x="${cx}" y="${cy + 38}" text-anchor="middle" style="fill:${C.faint};font-size:10.5px">2025 年水利投资</text>`;
    const lx6 = 300;
    s6 += `<rect x="${lx6}" y="56" width="10" height="10" rx="2" fill="${C.teal}"/><text x="${lx6 + 18}" y="66" style="fill:${C.mute};font-size:12.5px">新建</text>`;
    s6 += `<text class="tn" x="${lx6}" y="98" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.build)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="98" text-anchor="end" style="fill:${C.teal};font-size:20px;font-weight:600">${pNew.toFixed(1)}%</text>`;
    s6 += `<rect x="${lx6}" y="132" width="10" height="10" rx="2" fill="${C.gold}"/><text x="${lx6 + 18}" y="142" style="fill:${C.mute};font-size:12.5px">改扩建等</text>`;
    s6 += `<text class="tn" x="${lx6}" y="174" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.expand)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="174" text-anchor="end" style="fill:${C.gold};font-size:20px;font-weight:600">${pExp.toFixed(1)}%</text>`;
    const c6 = `<div class="stock-card">
      <h3 class="stock-title">2025 年水利投资：新建 ${pNew.toFixed(1)}%，改扩建等 ${pExp.toFixed(1)}%</h3>
      ${svg(w6, h6, s6, '2025 年水利投资新建与改扩建等构成')}
    </div>`;

    host.innerHTML = c1 + c2 + c3 + c4 + c5 + c6;
  }

  window.WQStock = {render};
})();
