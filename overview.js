/* 全国统计总览渲染器：供首页内嵌总览区块使用，读取 data/national.js。
   只保留两块全国口径的内容：年代节奏（记录数按年分布）与全国统计序列（公报披露值）。 */
(() => {
  'use strict';
  const N = window.WQD?.national || window.national || {};
  const O = N.overview || N;
  const $ = id => document.getElementById('ov-' + id);
  const V = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  const fmt = v => num(v) === null ? '—' : v.toLocaleString('zh-CN', {maximumFractionDigits: 3});
  const pick = (o, keys) => { for (const k of keys) if (o?.[k] !== undefined && o[k] !== null) return o[k]; return null; };
  const empty = (id, text) => { $(id).innerHTML = `<div class="empty">${text}</div>`; };
  const plans = [['一五',1953,1957],['二五',1958,1962],['调整期',1963,1965],['三五',1966,1970],['四五',1971,1975],['五五',1976,1980],['六五',1981,1985],['七五',1986,1990],['八五',1991,1995],['九五',1996,2000],['十五',2001,2005],['十一五',2006,2010],['十二五',2011,2015],['十三五',2016,2020],['十四五',2021,2025]];
  /* 只展示口径明确的全国序列。原“有效灌溉面积（万亩）”仅 1976 年一个点、且与“千公顷”同指标重复，不再展示。 */
  const metrics = {
    water_investment_100m_yuan: ['水利建设投资','亿元','gold'],
    reservoirs_count: ['水库数量（存量）','座','cyan'],
    hydro_power_capacity_gw: ['水电装机容量（存量）','GW','cyan'],
    irrigated_area_1000ha: ['有效灌溉面积','千公顷','cyan']
  };
  const HIDDEN_METRICS = new Set(['irrigated_area_wan_mu']);
  function wrapSVG(w, h, body, label) {
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;
  }
  function bands(x, dx, top, height, labels = true) {
    const b1=V('--ch-band'), b2=V('--ch-band2');
    return plans.map(([label, a, b], i) => `<rect x="${x(a)}" y="${top}" width="${dx*(b-a+1)}" height="${height}" fill="${i%2?b1:b2}" opacity=".9"/>${labels?`<text class="band-lbl" x="${x((a+b+1)/2)}" y="${top+15}" text-anchor="middle">${label}</text>`:''}`).join('');
  }
  function yearAxis(x, bottom, start = 1949, end = 2026) {
    const years = [start];
    const gap = Math.max(3, Math.round((end-start)/25));
    for (let y = Math.ceil((start+1)/10)*10; y < end; y += 10) if (y-start >= gap && end-y >= gap && Math.abs(x(end)-x(y)) >= 46) years.push(y);
    if (end !== start) years.push(end);
    return years.map(y => `<text class="tn" x="${x(y)}" y="${bottom+20}" text-anchor="middle">${y}</text>`).join('');
  }
  // Axis scale only (rounded gridlines); never alters data values.
  function niceStep(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v/p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10)*p;
  }
  // Missing years stay missing. A source-supplied zero is a distinct baseline mark.
  function yearBars(rows, opts = {}) {
    const w = opts.w || 1240, h = opts.h || 245, l = 58, r = 20, top = 35, bottom = h-34;
    const start = opts.start ?? 1949, end = opts.end ?? 2026, dx = (w-l-r)/(end-start+1);
    const x = y => l+(y-start)*dx;
    const valid = rows.filter(d => Number.isInteger(d.y) && d.y >= start && d.y <= end && num(d.v) !== null && d.v >= 0);
    const rawMax = Math.max(0, ...valid.map(d => d.v));
    const step = niceStep(rawMax/4), max = rawMax > 0 ? step*Math.ceil(rawMax/step) : 0;
    const scaleMax = max > 0 ? max : 1;
    const yy = v => bottom-v/scaleMax*(bottom-top-22);
    let s = opts.plans === false ? '' : bands(x, dx, top-20, bottom-top+20, w > 900);
    if (valid.length) {
      for (let v = 0; v <= max + step*1e-9; v += step) {
        const y = yy(v);
        s += `<line class="gl" x1="${l}" y1="${y}" x2="${w-r}" y2="${y}"/><text class="tn" x="${l-10}" y="${y+4}" text-anchor="end">${fmt(v)}</text>`;
      }
    }
    s += `<line class="ax" x1="${l}" y1="${bottom}" x2="${w-r}" y2="${bottom}"/>`;
    s += yearAxis(y => x(y)+dx/2, bottom, start, end);
    for (const d of valid) {
      const bh = bottom-yy(d.v), bw = Math.max(1, dx*.66), tx = x(d.y)+(dx-bw)/2;
      const label = `${d.y} 年 · ${fmt(d.v)} ${opts.unit || '条'}${d.s?' · '+d.s:''}`;
      const tooltip = opts.invest ? `${label} · 公报披露值` : label;
      s += `<rect class="bar ${opts.color==='gold'?'gold':''}" x="${tx}" y="${bh===0?bottom-1:yy(d.v)}" width="${bw}" height="${bh===0?1:bh}" data-tip="${esc(tooltip)}"><title>${esc(tooltip)}</title></rect>`;
    }
    if (!valid.length) s += `<text x="${w/2}" y="${(top+bottom)/2}" text-anchor="middle" class="no-series">未提供年度事件分布 · 空白不代表零</text>`;
    return wrapSVG(w,h,s,opts.label || '按年柱状图；缺失年份留空');
  }
  /* 存量型序列（水库数量、水电装机）：披露年份之间才连线，隔年断开，单点只画圆点 */
  function yearLine(rows, opts = {}) {
    const w = opts.w || 570, h = opts.h || 205, l = 58, r = 24, top = 35, bottom = h - 34;
    const start = rows[0].y, end = Math.max(start + 1, rows[rows.length - 1].y), dx = (w - l - r) / (end - start);
    const x = y => l + (y - start) * dx;
    const valid = rows.filter(d => Number.isInteger(d.y) && num(d.v) !== null && d.v >= 0);
    const rawMax = Math.max(0, ...valid.map(d => d.v));
    const step = niceStep(rawMax / 4), max = rawMax > 0 ? step * Math.ceil(rawMax / step) : 0;
    const scaleMax = max > 0 ? max : 1;
    const yy = v => bottom - v / scaleMax * (bottom - top - 22);
    const col = opts.color === 'gold' ? V('--ch-hl') : V('--ch-line');
    let s = '';
    for (let v = 0; v <= max + step * 1e-9; v += step) {
      const y = yy(v);
      s += `<line class="gl" x1="${l}" y1="${y}" x2="${w - r}" y2="${y}"/><text class="tn" x="${l - 10}" y="${y + 4}" text-anchor="end">${fmt(v)}</text>`;
    }
    s += `<line class="ax" x1="${l}" y1="${bottom}" x2="${w - r}" y2="${bottom}"/>`;
    s += yearAxis(y => x(y), bottom, start, end);
    s += `<defs><linearGradient id="ovArea${start}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".15"/><stop offset="1" stop-color="${col}" stop-opacity=".01"/></linearGradient></defs>`;
    const segs = [];
    let cur = [];
    valid.forEach(d => {
      if (cur.length && d.y !== cur[cur.length - 1].y + 1) { segs.push(cur); cur = []; }
      cur.push(d);
    });
    if (cur.length) segs.push(cur);
    segs.forEach(seg => {
      if (seg.length > 1) {
        const pts = seg.map(d => `${x(d.y).toFixed(1)},${yy(d.v).toFixed(1)}`).join(' ');
        s += `<polygon points="${x(seg[0].y).toFixed(1)},${bottom} ${pts} ${x(seg[seg.length - 1].y).toFixed(1)},${bottom}" fill="url(#ovArea${start})"/>`;
        s += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
    });
    valid.forEach(d => {
      const label = `${d.y} 年 · ${fmt(d.v)} ${opts.unit || ''}`;
      s += `<circle cx="${x(d.y).toFixed(1)}" cy="${yy(d.v).toFixed(1)}" r="3.2" fill="${V('--surface')}" stroke="${col}" stroke-width="1.8" data-tip="${esc(label)}"><title>${esc(label)}</title></circle>`;
    });
    return wrapSVG(w, h, s, opts.label || '按年折线图；缺失年份留空');
  }
  function toRows(raw, labelKeys, valueKeys) {
    if (Array.isArray(raw)) return raw.map(d => ({raw:d,label:pick(d,labelKeys),value:num(pick(d,valueKeys))}));
    if (raw && typeof raw=='object') return Object.entries(raw).map(([label,d]) => ({raw:typeof d==='object'?d:{},label,value:num(typeof d==='object'?pick(d,valueKeys):d)}));
    return [];
  }
  function renderRhythm() {
    const raw = pick(O,['by_year','year_counts','yearCounts','years','annual_events']);
    const rows = toRows(raw,['year','y'],['records','count','events','n','v']).map(d => ({y:Number(d.label),v:d.value,s:pick(d.raw,['source','s'])})).filter(d => Number.isInteger(d.y) && num(d.v)!==null);
    $('rhythm').innerHTML = yearBars(rows,{label:'每年有明确年份的记录数；五年计划分段背景；数据缺年留空'});
    $('rhythm-sub').textContent = rows.length ? '每年有明确年份的记录数（含名单列入年）· 单位：条' : '年度事件数未提供';
    $('plan-legend').innerHTML = '<span>底色为五年计划时期，只作时间参照，不表示建设量；1949—1952、2026 不在上述时期</span>';
    if (!rows.length) $('rhythm').insertAdjacentHTML('beforeend','<p class="note">当前全国文件只有统计序列，不能从水库数量（存量）或披露年份推算当年新增建设数。待年度记录汇总补齐后显示柱体；不平滑、不补值。</p>');
    return rows;
  }
  /* 只有 1—2 个披露年份的序列：不做柱状图、不连线，只把“年份 → 年份”的两个数并排对比。 */
  function twoPointItem(rows, m) {
    const first = rows[0], last = rows[rows.length - 1];
    const pct = rows.length === 2 && first.v > 0 ? (last.v / first.v - 1) * 100 : null;
    const cells = rows.map((d, i) => `${i ? '<span class="pp-arrow" aria-hidden="true">→</span>' : ''}<div class="pp-cell"><b class="tn">${fmt(d.v)}</b><span>${d.y} 年</span></div>`).join('');
    return `<article class="series-item pp-item"><h3>${esc(m[0])}<small>${esc(first.u || m[1])}</small></h3>` +
      `<div class="pp-compare">${cells}${pct !== null ? `<div class="pp-delta"><b class="tn">${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</b><span>${first.y} → ${last.y}</span></div>` : ''}</div>` +
      `<p class="note">目前只收录这 ${rows.length} 个披露年份，按点列出，不连线、不画趋势。</p></article>`;
  }
  function renderSeries() {
    const all = [...(Array.isArray(N.all)?N.all:[]),...(Array.isArray(N.invest)?N.invest:[])];
    const groups = new Map();
    const seen = new Set();
    for (const d of all) {
      if (HIDDEN_METRICS.has(d.m) || !d.m || num(d.v)===null || !Number.isInteger(d.y)) continue;
      const key = `${d.m}|${d.y}|${d.v}|${d.u}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!groups.has(d.m)) groups.set(d.m,[]);
      groups.get(d.m).push(d);
    }
    const order = ['water_investment_100m_yuan','reservoirs_count','hydro_power_capacity_gw','irrigated_area_1000ha'];
    const entries = [...groups.entries()].sort((a,b) => (order.indexOf(a[0])<0?99:order.indexOf(a[0]))-(order.indexOf(b[0])<0?99:order.indexOf(b[0])));
    entries.sort((a,b) => (a[1].length<3) - (b[1].length<3));
    $('series').innerHTML = entries.map(([key,rows]) => {
      rows.sort((a,b) => a.y-b.y);
      const m = metrics[key] || [key, rows[0].u || '', 'cyan'];
      const invest = key.includes('invest');
      const latest = rows[rows.length-1];
      if (rows.length < 3) return twoPointItem(rows, m);
      const unit = rows[0].u || m[1];
      const chart = invest
        ? yearBars(rows,{w:570,h:205,start:rows[0].y,end:Math.max(rows[0].y+1,latest.y),plans:false,color:m[2],unit,invest,label:m[0]})
        : yearLine(rows,{w:570,h:205,color:m[2],unit,label:m[0]});
      return `<article class="series-item"><h3>${esc(m[0])}<small>${esc(unit)}</small></h3><div class="series-latest"><b class="tn">${fmt(latest.v)}</b><span>${latest.y} 年披露值 · 共 ${rows.length} 个披露年份</span></div>${chart}<p class="note">${rows[0].y}—${latest.y}，缺年留空${invest?' · 只画公报披露年份':''}${key==='reservoirs_count'?' · 存量为年末数，不等于当年建成数':''}</p></article>`;
    }).join('');
    if (!entries.length) empty('series','全国统计序列尚未提供，请检查 <code>data/national.js</code> 是否加载成功。');
    const sources = [...new Set(entries.flatMap(([,rows]) => rows.map(d => d.s)).filter(Boolean))];
    $('srcs').innerHTML = `<div>统计序列来自水利部历年全国水利发展统计公报及全国水利建设统计分析，只列公报披露年份，缺年留空，不插值、不补数。</div><details><summary>查看统计序列来源</summary><ul>${sources.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>`;
    return entries;
  }
  function renderOverview() {
    const rows = renderRhythm();
    const entries = renderSeries();
    return {rows, entries};
  }
  window.WQOverview = {render: renderOverview};
  try { renderOverview(); } catch (e) {
    const el = document.getElementById('ov-srcs');
    if (el) el.textContent = '全国统计总览渲染异常：' + e.message;
  }
})();
