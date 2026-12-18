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
  document.addEventListener('pointermove',e=>{
    const el=e.target.closest?.('[data-tip]');
    if (!el) { $('tip').style.display='none';return; }
    const t=$('tip');t.textContent=el.dataset.tip;t.style.display='block';
    t.style.left=Math.max(8,Math.min(e.clientX+12,window.innerWidth-t.offsetWidth-12))+'px';
    t.style.top=Math.max(8,Math.min(e.clientY+12,window.innerHeight-t.offsetHeight-12))+'px';
  });
  window.addEventListener('error',e=>{$('errd').textContent='页面加载异常：'+e.message;});
  try {
    if (window.WQStock) window.WQStock.render($('stock'));
    const rows=renderRhythm(),entries=renderSeries();
    renderProv();renderTypes();renderZone();kpis(rows,entries);
    document.body.dataset.ready='true';
  } catch(e) { $('errd').textContent='全国总览渲染异常：'+e.message; }
})();
