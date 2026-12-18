/* Independent overview. Reads only data/national.js; never loads county/map assets. */
(() => {
  'use strict';
  const N = window.WQD?.national || window.national || {};
  const O = N.overview || N;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  const fmt = v => num(v) === null ? '—' : v.toLocaleString('zh-CN', {maximumFractionDigits: 3});
  const pick = (o, keys) => { for (const k of keys) if (o?.[k] !== undefined && o[k] !== null) return o[k]; return null; };
  const empty = (id, text) => { $(id).innerHTML = `<div class="empty">${text}</div>`; };
  const plans = [['一五',1953,1957],['二五',1958,1962],['调整期',1963,1965],['三五',1966,1970],['四五',1971,1975],['五五',1976,1980],['六五',1981,1985],['七五',1986,1990],['八五',1991,1995],['九五',1996,2000],['十五',2001,2005],['十一五',2006,2010],['十二五',2011,2015],['十三五',2016,2020],['十四五',2021,2025]];
  const metrics = {
    water_investment_100m_yuan: ['水利建设投资','亿元','gold'],
    reservoirs_count: ['水库数量（存量）','座','cyan'],
    hydro_power_capacity_gw: ['水电装机容量（存量）','GW','cyan'],
    irrigated_area_1000ha: ['有效灌溉面积','千公顷','cyan'],
    irrigated_area_wan_mu: ['有效灌溉面积','万亩','cyan']
  };
  function wrapSVG(w, h, body, label) {
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;
  }
  function bands(x, dx, top, height, labels = true) {
    return plans.map(([label, a, b], i) => `<rect x="${x(a)}" y="${top}" width="${dx*(b-a+1)}" height="${height}" fill="${i%2?'#1d6f7c':'#996a12'}" opacity="${i%2?'.045':'.05'}"/>${labels?`<text class="band-lbl" x="${x((a+b+1)/2)}" y="${top+15}" text-anchor="middle">${label}</text>`:''}`).join('');
  }
  function yearAxis(x, bottom, start = 1949, end = 2026) {
    const years = [start];
    const gap = Math.max(3, Math.round((end-start)/25));
    for (let y = Math.ceil((start+1)/10)*10; y < end; y += 10) if (y-start >= gap && end-y >= gap) years.push(y);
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
      const tooltip = opts.invest ? `${label} · 仅统计源文件披露值，非全国总量` : label;
      s += `<rect class="bar ${opts.color==='gold'?'gold':''}" x="${tx}" y="${bh===0?bottom-1:yy(d.v)}" width="${bw}" height="${bh===0?1:bh}" data-tip="${esc(tooltip)}"><title>${esc(tooltip)}</title></rect>`;
    }
    if (!valid.length) s += `<text x="${w/2}" y="${(top+bottom)/2}" text-anchor="middle" class="no-series">未提供年度事件分布 · 空白不代表零</text>`;
    return wrapSVG(w,h,s,opts.label || '按年柱状图；缺失年份留空');
  }
  function toRows(raw, labelKeys, valueKeys) {
    if (Array.isArray(raw)) return raw.map(d => ({raw:d,label:pick(d,labelKeys),value:num(pick(d,valueKeys))}));
    if (raw && typeof raw==='object') return Object.entries(raw).map(([label,d]) => ({raw:typeof d==='object'?d:{},label,value:num(typeof d==='object'?pick(d,valueKeys):d)}));
    return [];
  }
  function renderRhythm() {
    const raw = pick(O,['by_year','year_counts','yearCounts','years','annual_events']);
    const rows = toRows(raw,['year','y'],['records','count','events','n','v']).map(d => ({y:Number(d.label),v:d.value,s:pick(d.raw,['source','s'])})).filter(d => Number.isInteger(d.y) && num(d.v)!==null);
    $('rhythm').innerHTML = yearBars(rows,{label:'建成或事件记录数；五年计划分段背景；数据缺年留空'});
    $('rhythm-sub').textContent = rows.length ? '源文件建成 / 开工 / 列入年 · 单位：条' : '年度事件数未提供';
    $('plan-legend').innerHTML = '<span>底色色带为规划时期，不表示建设量</span><span>一五 / 二五 / 调整期 / 三五—十四五</span><span>1949—1952、2026 不归入上述时期</span>';
    if (!rows.length) $('rhythm').insertAdjacentHTML('beforeend','<p class="note">当前全国文件只有统计序列，不能从水库数量（存量）或披露年份推算当年新增建设数。待年度记录汇总补齐后显示柱体；不平滑、不补值。</p>');
    return rows;
  }
  function renderSeries() {
    const all = [...(Array.isArray(N.all)?N.all:[]),...(Array.isArray(N.invest)?N.invest:[])];
    const groups = new Map();
    const seen = new Set();
    for (const d of all) {
      if (num(d.v)===null || !Number.isInteger(d.y) || !d.m) continue;
      const key = `${d.m}|${d.y}|${d.v}|${d.u}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!groups.has(d.m)) groups.set(d.m,[]);
      groups.get(d.m).push(d);
    }
    const order = ['water_investment_100m_yuan','reservoirs_count','hydro_power_capacity_gw','irrigated_area_1000ha','irrigated_area_wan_mu'];
    const entries = [...groups.entries()].sort((a,b) => (order.indexOf(a[0])<0?99:order.indexOf(a[0]))-(order.indexOf(b[0])<0?99:order.indexOf(b[0])));
    entries.sort((a,b) => (a[1].length<3) - (b[1].length<3));
    $('series').innerHTML = entries.map(([key,rows]) => {
      rows.sort((a,b) => a.y-b.y);
      const m = metrics[key] || [key, rows[0].u || '', 'cyan'];
      const invest = key.includes('invest');
      const latest = rows[rows.length-1];
      if (rows.length < 3) return `<article class="series-item sparse"><h3>${esc(m[0])}<small>${esc(rows[0].u || m[1])}</small></h3><ul class="pts">${rows.map(d=>`<li><span class="tn">${d.y}</span><b class="tn">${fmt(d.v)}</b><em>${esc(d.u||m[1])}</em><i>${esc(d.s||'')}</i></li>`).join('')}</ul><p class="note">仅 ${rows.length} 个披露年份，按点列出，不连线、不画趋势${invest?' · <span class="warn">仅统计源文件披露值，非全国总量</span>':''}</p></article>`;
      return `<article class="series-item"><h3>${esc(m[0])}<small>${esc(rows[0].u || m[1])}</small></h3><div class="series-latest"><b class="tn">${fmt(latest.v)}</b><span>${latest.y} 年披露值 · 共 ${rows.length} 个披露年份</span></div>${yearBars(rows,{w:570,h:205,start:rows[0].y,end:Math.max(rows[0].y+1,latest.y),plans:false,color:m[2],unit:rows[0].u || m[1],invest,label:m[0]})}<p class="note">${rows[0].y}—${latest.y}，缺年留空${invest?' · <span class="warn">仅统计源文件披露值，非全国总量</span>':''}${key==='reservoirs_count'?' · 存量不可视作当年建成数':''}</p></article>`;
    }).join('');
    if (!entries.length) empty('series','全国统计序列尚未提供，请检查 <code>data/national.js</code> 是否加载成功。');
    const sources = [...new Set(all.map(d=>d.s).filter(Boolean))];
    $('srcs').innerHTML = `<div>数据入口：web/data/national.js。所有数据值从字段实时读取；不代表名录完整覆盖，也不作地区建设成效排名。</div><details><summary>查看统计序列来源</summary><ul>${sources.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>`;
    return entries;
  }
  function renderProv() {
    const raw = pick(O,['provinces','by_province','province_stats']);
    const rows = toRows(raw,['province','name','p','label'],['records','record_count','count','n']).filter(d=>d.label);
    if (!rows.length) { empty('prov','未提供省级汇总。需要每省的记录数或有数据县数；不使用统计序列条数替代省级建设记录。'); return; }
    const columns = [
      {key:'records',title:'记录数',keys:['records','record_count','count','n']},
      {key:'counties',title:'有数据县数',keys:['counties_with_data','county_count','counties','covered_counties']}
    ].filter(c=>rows.some(r=>num(pick(r.raw,c.keys))!==null || c.key==='records'&&r.value!==null));
    if (!columns.length) { empty('prov','省级条目存在，但未提供可排序的记录数或有数据县数字段。'); return; }
    let active = columns[0];
    const value = (r,c) => num(pick(r.raw,c.keys)) ?? (c.key==='records'?r.value:null);
    function draw() {
      const sorted = [...rows].sort((a,b)=>(value(b,active)??-1)-(value(a,active)??-1)||String(a.label).localeCompare(String(b.label),'zh-CN'));
      const max = Math.max(1,...sorted.map(r=>value(r,active)??0));
      $('prov').innerHTML = `<table class="pt"><thead><tr><th scope="col">省份</th><th scope="col">${active.title}比例尺</th>${columns.map(c=>`<th scope="col" aria-sort="${c.key===active.key?'descending':'none'}"><button type="button" data-sort="${c.key}" class="${c.key===active.key?'on':''}">${c.title}${c.key===active.key?' ↓':''}</button></th>`).join('')}</tr></thead><tbody>${sorted.map(r=>`<tr><td>${esc(r.label)}</td><td class="barc">${value(r,active)!==null?`<div class="hb" style="width:${Math.max(0,value(r,active))/max*100}%"></div>`:''}</td>${columns.map(c=>`<td class="n">${fmt(value(r,c))}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">未披露值显示 —，不记为 0；条长使用当前排序指标。</p>`;
      $('prov').querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{active=columns.find(c=>c.key===b.dataset.sort);draw();}));
    }
    draw();
  }
  function renderTypes() {
    const raw = pick(O,['types','by_type','facility_types','type_counts']);
    const rows = toRows(raw,['type','name','kind','label'],['records','count','n','v']).filter(d=>d.label&&d.value!==null&&d.value>=0).sort((a,b)=>b.value-a.value);
    if (!rows.length) { empty('types','未提供设施类型分布。水库数量、水电装机与灌溉面积单位不同，不能拼成类型占比。'); return; }
    const max = Math.max(1,...rows.map(d=>d.value));
    const w=580,h=rows.length*38+12;
    $('types').innerHTML=wrapSVG(w,h,rows.map((d,i)=>`<text x="0" y="${i*38+20}">${esc(d.label)}</text><rect x="132" y="${i*38+8}" width="${d.value/max*350}" height="16" class="bar" data-tip="${esc(d.label+' · '+fmt(d.value)+' 条')}"/><text x="565" y="${i*38+20}" text-anchor="end" class="tn">${fmt(d.value)}</text>`).join(''),'设施类型记录数横向条形图');
    $('type-sub').textContent=O.types_note||'有年份记录条数 · 非去重设施数';
  }
  function renderZone() {
    const raw = pick(O,['climate_matrix','moisture_matrix','precipitation_matrix']);
    if (!raw) { $('sec-zone').hidden=true; return; }
    // Contract: {rows:[zone labels], columns:[column labels], values:[[number|null]], unit:string}.
    if (!Array.isArray(raw.rows)||!Array.isArray(raw.columns)||!Array.isArray(raw.values)) { $('sec-zone').hidden=true; return; }
    const w=1200, cellw=(w-160)/Math.max(1,raw.columns.length),cellh=52,h=raw.rows.length*cellh+52;
    const vals=raw.values.flat().filter(v=>num(v)!==null&&v>=0),max=Math.max(1,...vals);
    let s=raw.columns.map((c,j)=>`<text x="${160+cellw*(j+.5)}" y="18" text-anchor="middle">${esc(c)}</text>`).join('');
    raw.rows.forEach((r,i)=>{
      s+=`<text x="144" y="${40+cellh*i+26}" text-anchor="end">${esc(r)}</text>`;
      raw.columns.forEach((c,j)=>{
        const v=num(raw.values[i]?.[j]),x=160+j*cellw,y=40+i*cellh;
        s+=`<rect x="${x}" y="${y}" width="${cellw-3}" height="${cellh-3}" fill="${v===null?'#eef1f4':'#1d6f7c'}" fill-opacity="${v===null?'1':.12+Math.max(0,v)/max*.68}"/><text class="tn" x="${x+cellw/2}" y="${y+28}" text-anchor="middle" style="fill:#16212b">${fmt(v)}</text>`;
      });
    });
    $('zone').innerHTML=wrapSVG(w,h,s,'源文件干湿分区记录覆盖矩阵');
    $('zone-sub').textContent=`${raw.unit||'源文件值'} · 浅—深：低—高；只表示覆盖，不表示建设强度`;
  }
  function kpis(rows, entries) {
    const list=[];
    if (rows.length) list.push(['有年度值年份',rows.length,'仅已披露年份']);
    for (const key of ['reservoirs_count','water_investment_100m_yuan']) {
      const pair=entries.find(([k])=>k===key);
      if (!pair) continue;
      const d=pair[1][pair[1].length-1];
      list.push([`${d.y} 年 · ${metrics[key][0]}`,d.v,d.u||metrics[key][1],key.includes('invest')]);
    }
    $('kpis').innerHTML=list.map(([title,v,unit,inv])=>`<div class="kpi"><span>${esc(title)}</span><b class="tn">${fmt(v)} <small>${esc(unit)}</small></b>${inv?'<i>仅统计源文件披露值，非全国总量</i>':''}</div>`).join('');
  }
  function arcPath(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0,y0] = p(r1,a0), [x1,y1] = p(r1,a1), [x2,y2] = p(r0,a1), [x3,y3] = p(r0,a0);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r1} ${r1} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r0} ${r0} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
  }
  function renderStock() {
    const S = N.stock, host = $('stock');
    if (!host) return;
    if (!S || !Array.isArray(S.reservoirs) || !S.reservoirs.length) { host.innerHTML = '<div class="empty">存量统计序列未提供</div>'; return; }
    const C = {teal:'#1f5f6b', teal2:'#4f9199', teal3:'#b7d6d1', gold:'#a8732e', ink:'#16212b', mute:'#4d5d64', faint:'#829096', track:'#eef3f2', line:'rgba(20,42,50,.12)'};
    const pct = (a,b) => (a / b * 100).toFixed(1);
    const chg = (a,b) => (a - b) / b * 100;
    const sp = v => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
    const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${body}</svg>`;
    const R = S.reservoirs, r10 = R[0], r16 = R.find(d => d.y === 2016) || R[Math.max(0, R.length - 2)], r25 = R[R.length - 1];

    function vbars(data, color) {
      const w = 306, h = 240, l = 10, r = 10, top = 34, bottom = h - 26;
      const vmax = Math.max(...data.map(d => d.v)) * 1.16;
      const step = (w - l - r) / data.length, bw = Math.min(38, step * .56);
      let s = `<line x1="${l}" y1="${bottom}" x2="${w - r}" y2="${bottom}" stroke="${C.line}"/>`;
      data.forEach((d, i) => {
        const cx = l + step * (i + .5), bh = Math.max(1, d.v / vmax * (bottom - top)), y = bottom - bh;
        s += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="2" fill="${color}" data-tip="${esc(d.tip)}"/>`;
        s += `<text class="tn" x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" style="fill:#16212b;font-size:11px;font-weight:600">${fmt(d.v)}</text>`;
        s += `<text x="${cx.toFixed(1)}" y="${bottom + 16}" text-anchor="middle" style="fill:${C.mute};font-size:10.5px">${d.k}</text>`;
      });
      return svg(w, h, s, '柱状图');
    }
    const c1 = `<div class="stock-card">
      <h3 class="stock-title">水库数量见顶回落，总库容继续增长</h3>
      <div class="stock-pair">
        <div><div class="stock-sub">水库数量（座）<span>2016→2025 ${sp(chg(r25.n, r16.n))}</span></div>${vbars(R.map(d => ({k:d.y, v:d.n, tip:`${d.y} 年 · 水库 ${fmt(d.n)} 座`})), C.teal)}</div>
        <div><div class="stock-sub">总库容（亿 m³）<span>2010→2025 ${sp(chg(r25.cap, r10.cap))}</span></div>${vbars(R.map(d => ({k:d.y, v:d.cap, tip:`${d.y} 年 · 总库容 ${fmt(d.cap)} 亿 m³`})), C.gold)}</div>
      </div>
    </div>`;

    const sizes = [
      {k:'2010 库容', a:r10.lc, b:r10.mc, c:r10.sc, tot:r10.cap},
      {k:'2025 库容', a:r25.lc, b:r25.mc, c:r25.sc, tot:r25.cap},
      {k:'2025 座数', a:r25.ln, b:r25.mn, c:r25.sn, tot:r25.n}
    ];
    const w2 = 640, lx = 78, bw2 = w2 - lx - 8, rowH = 58, top2 = 30;
    let s2 = '';
    sizes.forEach((d, i) => {
      const y = top2 + i * rowH, bh = 30, isCount = d.k.endsWith('座数');
      const segs = [{n:'大型', v:d.a, color:C.gold, txt:'#fff'}, {n:'中型', v:d.b, color:C.teal2, txt:'#fff'}, {n:'小型', v:d.c, color:C.teal3, txt:'#243b3f'}];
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
        s2 += `<text x="${(lx + bw2 - 10).toFixed(1)}" y="${y + 19.5}" text-anchor="end" style="fill:#123;font-size:11.5px;font-weight:600">小型 ${ps[2].toFixed(1)}%</text>`;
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
      <div class="stock-note">2016 → 2025 年；单站平均装机 = 装机 ÷ 座数。</div>
    </div>`;

    const P = S.plan145, ratio = P.reinforced / P.built;
    const w4 = 640, h4 = 168, maxW4 = 606;
    let s4 = `<text x="0" y="22" style="fill:${C.mute};font-size:11.5px">新建大中型水库（座）</text>`;
    s4 += `<rect x="0" y="32" width="${maxW4}" height="30" rx="3" fill="${C.track}"/>`;
    s4 += `<rect x="0" y="32" width="6" height="30" rx="2" fill="${C.gold}" data-tip="新建大中型水库 ${fmt(P.built)} 座"/>`;
    s4 += `<text class="tn" x="16" y="52" style="fill:${C.ink};font-size:13px;font-weight:600">${fmt(P.built)} 座</text>`;
    s4 += `<text class="tn" x="${w4}" y="52" text-anchor="end" style="fill:${C.gold};font-size:16px;font-weight:600">${fmt(P.reinforced)} ÷ ${fmt(P.built)} ≈ ${Math.round(ratio)}</text>`;
    s4 += `<text x="0" y="102" style="fill:${C.mute};font-size:11.5px">除险加固水库（座）</text>`;
    s4 += `<rect x="0" y="112" width="${maxW4}" height="30" rx="3" fill="${C.teal}" data-tip="除险加固水库 ${fmt(P.reinforced)} 座"/>`;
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
      s5 += `<line x1="${l5}" y1="${y.toFixed(1)}" x2="${w5 - r5}" y2="${y.toFixed(1)}" stroke="rgba(20,42,50,.08)"/>`;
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
      <div class="stock-note">2021—2026 年年度名单按水库去重，共 ${fmt(ftot)} 座；列入年度计划不等于完工。</div>
    </div>`;

    const I = S.invest2025, pNew = I.build / I.total * 100, pExp = I.expand / I.total * 100;
    const w6 = 640, h6 = 224, cx = 160, cy = 116, ro = 82, ri = 52;
    const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * pNew / 100, a2 = a0 + Math.PI * 2;
    let s6 = `<path d="${arcPath(cx, cy, ri, ro, a0, a1)}" fill="${C.teal}" data-tip="${esc('新建 ' + fmt(I.build) + ' 亿元 · ' + pNew.toFixed(1) + '%')}"/>`;
    s6 += `<path d="${arcPath(cx, cy, ri, ro, a1, a2)}" fill="${C.gold}" data-tip="${esc('改扩建 ' + fmt(I.expand) + ' 亿元 · ' + pExp.toFixed(1) + '%')}"/>`;
    s6 += `<text class="tn" x="${cx}" y="${cy + 2}" text-anchor="middle" style="fill:${C.ink};font-size:21px;font-weight:600">${fmt(I.total)}</text>`;
    s6 += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" style="fill:${C.mute};font-size:11px">亿元</text>`;
    s6 += `<text x="${cx}" y="${cy + 38}" text-anchor="middle" style="fill:${C.faint};font-size:10.5px">2025 年水利投资</text>`;
    const lx6 = 300;
    s6 += `<rect x="${lx6}" y="56" width="10" height="10" rx="2" fill="${C.teal}"/><text x="${lx6 + 18}" y="66" style="fill:${C.mute};font-size:12.5px">新建</text>`;
    s6 += `<text class="tn" x="${lx6}" y="98" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.build)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="98" text-anchor="end" style="fill:${C.teal};font-size:20px;font-weight:600">${pNew.toFixed(1)}%</text>`;
    s6 += `<rect x="${lx6}" y="132" width="10" height="10" rx="2" fill="${C.gold}"/><text x="${lx6 + 18}" y="142" style="fill:${C.mute};font-size:12.5px">改扩建</text>`;
    s6 += `<text class="tn" x="${lx6}" y="174" style="fill:${C.ink};font-size:18px;font-weight:600">${fmt(I.expand)} <tspan style="font-size:11.5px;font-weight:400;fill:${C.mute}">亿元</tspan></text>`;
    s6 += `<text class="tn" x="${w6 - 4}" y="174" text-anchor="end" style="fill:${C.gold};font-size:20px;font-weight:600">${pExp.toFixed(1)}%</text>`;
    const c6 = `<div class="stock-card">
      <h3 class="stock-title">2025 年水利投资：新建 ${pNew.toFixed(1)}%，改扩建 ${pExp.toFixed(1)}%</h3>
      ${svg(w6, h6, s6, '2025 年水利投资新建与改扩建构成')}
    </div>`;

    host.innerHTML = c1 + c2 + c3 + c4 + c5 + c6;
  }
  document.addEventListener('pointermove',e=>{
    const el=e.target.closest?.('[data-tip]');
    if (!el) { $('tip').style.display='none';return; }
    const t=$('tip');t.textContent=el.dataset.tip;t.style.display='block';
    t.style.left=Math.max(8,Math.min(e.clientX+12,window.innerWidth-t.offsetWidth-12))+'px';
    t.style.top=Math.max(8,Math.min(e.clientY+12,window.innerHeight-t.offsetHeight-12))+'px';
  });
  window.addEventListener('error',e=>{$('errd').textContent='页面加载异常：'+e.message;});
  try {
    renderStock();
    const rows=renderRhythm(),entries=renderSeries();
    renderProv();renderTypes();renderZone();kpis(rows,entries);
    document.body.dataset.ready='true';
  } catch(e) { $('errd').textContent='全国总览渲染异常：'+e.message; }
})();
