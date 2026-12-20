/* 中国水利设施建设图集 · 县级 choropleth
   底：年降水量色带（沙→青→蓝）  overlay：建设强度定量→压暗  */
(function () {
"use strict";
const W = window.WQD, $ = s => document.querySelector(s);

/* ---------------- 颜色工具 ---------------- */
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const th = (a) => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; const l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, s, l];
}
function hsl2rgb([h, s, l]) {
  const f = n => { const k = (n + h / 30) % 12; const a = s * Math.min(l, 1 - l);
    return (l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))) * 255; };
  return [f(0), f(8), f(4)];
}
function mix(a, b, t) { const A = hx(a), B = hx(b); return th([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); }

/* 年降水量连续色带（与 data/make_precip_grid.py 的 RAMP 严格一致）。
   OKLCH 近等明度：L 0.80→0.68 单调缓降，色相 62°→268° 承载降水量，
   这样县与县之间的深浅差几乎只来自建设强度，跨干湿区比较才成立。 */
const PRAMP = [[0, "#edad74"], [200, "#deb56f"], [400, "#c4be72"], [600, "#9ac483"],
  [800, "#77c59c"], [1100, "#61bfb9"], [1400, "#5db3d3"], [1800, "#6aa3dd"], [2400, "#7a94db"]];
function precipHex(mm) {
  if (mm == null) return "#eef1f4";
  const v = Math.max(0, Math.min(2400, mm));
  for (let i = 1; i < PRAMP.length; i++) {
    if (v <= PRAMP[i][0]) {
      const [a0, c0] = PRAMP[i - 1], [a1, c1] = PRAMP[i];
      return mix(c0, c1, (v - a0) / (a1 - a0));
    }
  }
  return PRAMP[PRAMP.length - 1][1];
}
/* 干湿分区（中国通行 200/400/800mm 界线） */
const ZONES = [[200, "#d99d57", "干旱区 <200"], [400, "#c3b96c", "半干旱 200–400"],
  [800, "#79c68c", "半湿润 400–800"], [1e9, "#4faecf", "湿润区 >800"]];
function zoneHex(mm) {
  if (mm == null) return "#eef1f4";
  for (const z of ZONES) if (mm < z[0]) return z[1];
  return ZONES[3][1];
}
const IRAMP = ["#f7f2e6", "#e4e8d9", "#c4dbd3", "#95c5c8", "#5f9eb6", "#3a7397", "#245076", "#14324f"];
function intHex(s) {
  const t = Math.max(0, Math.min(0.9999, s)) * (IRAMP.length - 1);
  return mix(IRAMP[Math.floor(t)], IRAMP[Math.min(IRAMP.length - 1, Math.ceil(t))], t % 1);
}
/* 「墨洗」v2：建设强度不改变色相，而是把降水底色在 HSL 里压暗 + 同步提饱和。
   为什么放弃旧的「RGB 等比压暗」：sRGB 带 gamma，把 #84b073 乘到 0.43 得到 #384b31，
   HSL 饱和度从 0.279 掉到 0.210——落点不是「深森林绿」而是「脏灰绿」。县级面在全国
   尺度只有十几像素宽，再叠一层低缩放高斯，灰绿与灰绿的差别肉眼读不出来：dbg 实测
   旱区 medS=0.394 已经压掉 ΔL−38（数学上完全分得开），但图上仍读成一张平滑降水场。
   缺的不是明度差，是「同色相更浓」这个第二信号。压 L 的同时把 S 抬起来，强度通道从
   「变暗」升级为「变浓变深」，同等 ΔL 下可见度高得多，而色相严格守恒——橙—青—蓝的
   降水读数不受影响。压暗终点仍不到近黑：滇南高强度县一旦与「无数据」暗底同值，
   读图会把最密的核心区当成空白。 */
const INK_DEEP = 0.75;   /* α=1 时亮度保留 1−0.75 */
const INK_SAT = 1.22;    /* α=1 时饱和度 ×2.22，上限 0.92 以免变成荧光色。
   0.95→1.22：全国尺度湿区蓝底本征亮度低，ΔL 被 INK_FLOOR 截断后，「浓」是
   强度通道剩下的主要可见证据；提浓让高强度县在深蓝海里读成「藏青宝石」而非「更深的蓝」。 */
const INK_K = 0.13;      /* 旧等比参数，保留给极淡端兜底与图例引用 */
/* 落点亮度地板。湿区底色本身只有 108–128，α 顶格时合成亮度会掉到 37——
   和「无入库记录」的暗底（舞台渐变 34、纯底 17）只差几档，滇黔桂最密的核心区
   反而在图上变成一片「空白」，这正是初版把 α 上限压死的原因。现在给合成结果
   加一道 INK_FLOOR 的亮度地板：等比抬回 RGB（色相守恒，只牺牲一点浓度），
   保证「最深的县」永远明显亮于「没有数据的县」。 */
const INK_FLOOR = 48;
/* 地板从「硬截断」改成「软拐点」。硬截断是上一轮湿区读成一片匀蓝的真正原因：
   mm>1600 的县底色亮度只有 119，α≥.6 后合成亮度全部撞到 50，实测 s=.6/.8/1.0 三个
   落点完全同色（node 复算：mm1900 行 50/50/50/50），而湿区一半的县 s≥.53——也就是
   东南最密的那批县在图上共用一个颜色，「越多越深」在这一段直接消失。
   现在低于地板的部分按 INK_KNEE 压缩而不是抹平，顶格仍留在地板之上：单调、可分，
   又不会掉进海面暗底（舞台渐变 L≈20–34）里。 */
const INK_KNEE = 0.42;
function washRGB(base, a) {
  const B = hx(base || "#8fb37f"), t = Math.max(0, Math.min(1, a));
  if (t <= 0.02) return B.map(v => v * (1 - (1 - INK_K) * t));
  const hsl = rgb2hsl(B);
  const l = hsl[2] * (1 - INK_DEEP * t);
  const s = l < 0.03 ? 0 : Math.min(0.92, hsl[1] * (1 + INK_SAT * t));
  let C = hsl2rgb([hsl[0], s, l]);
  const L = .2126 * C[0] + .7152 * C[1] + .0722 * C[2];
  if (L < INK_FLOOR && L > 0) {
    const T = INK_FLOOR - (INK_FLOOR - L) * INK_KNEE;
    C = C.map(v => v * T / L);
  }
  /* 正片叠底只能压暗、不能提亮：out = B·(1−α+α·ink/255) 恒 <= B。
     所以目标色必须逐通道夹在底色之下，否则 inkOf 反解出的 ink 会被 255 截掉，
     地图落点和图例色带就对不上了（上一轮 ΔL 地板完全不生效就是这个原因）。 */
  return C.map((v, i) => Math.max(B[i] * (1 - t), Math.min(v, B[i])));
}
/* 县级面是「透明画布 + mix-blend-mode:multiply」，合成式 out = B·(1−α) + α·ink。
   想让 out 落在 washRGB 的目标色 T 上，就把 ink 反解出来：ink = (T − B·(1−α))/α。
   这样地图面、图例色带、dbg 实测三处走的是同一条曲线，卡上看到的深浅差就是
   图上真实的深浅差。 */
function inkOf(base, a) {
  const B = hx(base || "#8fb37f"), t = Math.max(.004, Math.min(1, a == null ? 1 : a));
  const T = washRGB(base, t);
  return th(T.map((v, i) => 255 * (v / Math.max(1, B[i]) - (1 - t)) / t));
}
function inkFor(s, mm) {
  const base = precipHex(mm);
  return inkOf(base, inkAlpha(s, base));
}
/* 起笔必须是 0：只要有县拿到哪怕 10% 的墨，2700 个有记录县就会把整个旱区的
   沙色底成片压暗，降水量分区就此消失。所以 s=0 直接不落墨。 */
/* 低段 gamma 从 0.95 降到 0.62：旧曲线在 s=0.2 只给 α=0.13（ΔL≈−16），
   全国尺度上「有设施的中等县」和「没设施的县」几乎同色——而这类中等县占了
   有记录县的一半以上，正是「越多越深」读不出来的主因。新曲线 s=0.2 给 α=0.34。
   亮度补偿指数 0.35→0.30：压 L 提 S 之后跨色相的明度差已经小得多，再补就过头。 */
function lum(hex) { const c = hx(hex); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function inkAlpha(s, base) {
  const t = Math.max(0, Math.min(1, s));
  if (t <= 0) return 0;
  const lb = Math.max(60, base ? lum(base) : 150);
  return Math.max(.075, Math.min(.95, .98 * Math.pow(t, .55) * Math.pow(160 / lb, .30)));
}
/* 预览「墨洗 × 降水底色」的合成结果，供图例使用 */
function mul(base, ink, a) {
  const B = hx(base), K = hx(ink);
  return th([0, 1, 2].map(i => B[i] * (1 - a + a * K[i] / 255)));
}
function wash(base, s) {
  const a = inkAlpha(s, base);
  return mul(base, inkOf(base, a), a);
}
const KINDC = {"水库": "#4f7291", "大坝": "#35516a", "水电站": "#6f8f83", "抽水蓄能电站": "#9bb5aa",
  "灌区": "#b99f7f", "运河/人工水道": "#b0a48f", "运河": "#b0a48f", "运河/灌渠": "#b0a48f",
  "船闸/水闸": "#7d8fa8", "水闸": "#7d8fa8", "堤防": "#969da6", "泵站": "#a87c7c",
  "泵站/水工建筑物": "#a87c7c", "拦河闸/堰": "#b5958b", "堰/拦河闸": "#b5958b",
  "机井/水井": "#a8a28f", "泉": "#7ba3a8", "蓄滞洪区": "#697584", "湖泊/人工湖": "#7fa1b5",
  "其他水体": "#6f8498", "河道": "#8fa69f", "河道岸线": "#8fa69f", "港池/锚地": "#938cae",
  "水利设施": "#8b95a4", "水库/水利枢纽": "#4f7291", "水库/水体": "#5c819d",
  "圩垸": "#9c9482", "其他": "#8a929c"};
const kindCol = k => KINDC[k] || "#5d6a78";

/* ---------------- 状态 ---------------- */
const MODES = [
  ["px", "降水场 × 建设强度", "连续降水场作底，县面按综合强度加深"],
  ["f", "仅连续降水场", "年降水 mm 气候平均场，看纯气候本底"],
  ["p", "降水量（县级面）", "干湿分区底图，200 / 400 / 800 mm 界线"],
  ["i", "仅建设强度", "忽略降水，纯按设施综合强度着色"],
  ["k", "主导设施类型", "按县内数量最多的设施类型着色"]];
let mode = "px", binIdx = 16, incr = false, zoneDisc = false;
/* 数据范围：dated=仅带时间点（默认，只统计有年份记录）；all=全量数据（含无年份设施，可选）。 */
let scope = "dated";
let KSEL = new Set(), BINS = [], counties = new Map(), layers = {}, feats = [], countyRnd = null;
let detailLoaded = false, overlayLayers = null;
/* 单幅中国地图 + 视图切换：timeline=时间线（只落有年份记录、随时间轴累计/新增）；
   all=全时段（固定为 1949—2026 全时段累计）。默认 time line，可随时切换另一张。 */
let viewMode = "timeline";
const viewNorm = () => viewMode === "all" ? normAll : norm;
/* 区域聚焦：pvAd=省代码(如 530000)，ctAd=地级市(如 530700)，ad=县/区(如 530722)。
   三者全 0 表示全国视图；聚焦后地图、降水场裁切与叠加层只渲染所选区域。 */
let focus = { pvAd: 0, ctAd: 0, ad: 0 };

/* ---------------- 数据装载（file:// 安全：注入 <script>） ---------------- */
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error(src));
    document.head.appendChild(s);
  });
}
const queue = (tasks, conc) => {
  let i = 0, live = 0;
  return new Promise(res => {
    const next = () => {
      if (i >= tasks.length && live === 0) return res();
      while (live < conc && i < tasks.length) {
        const t = tasks[i++]; live++;
        t().then(() => { live--; prog(); next(); }, () => { live--; next(); });
      }
    }; next();
  });
};
let doneN = 0, totalN = 0;
function prog() {
  doneN++;
  /* boot 遮罩在装载收尾后 700ms 就被 remove() 掉了，但省级瓦片是异步的，慢片
     （或 ?c= 深链触发的额外取数）可能在移除之后才 resolve。原先这里直接
     $("#barfill").style 会抛 "Cannot read properties of null"，变成未处理的
     promise rejection——地图本身照常渲染，所以只在控制台报错、很容易被漏掉。
     遮罩已经不在了就说明进度条没有读者，更新计数后直接返回。 */
  const fill = $("#barfill"), note = $("#bnote");
  if (!fill || !note) return;
  fill.style.width = (100 * doneN / totalN) + "%";
  note.textContent = "已载入 " + doneN + " / " + totalN + " 个省级单元";
}

function syncModeButtons() {
  [...document.querySelectorAll("#modes .mode")].forEach(x => x.classList.toggle("on", x.dataset.m === mode));
}
async function boot() {
  const S = W.summary || {};
  BINS = (W.provs && S.bins) || [];
  const provs = W.provs || [];
  totalN = provs.length;
  $("#bnote").textContent = "准备载入 " + provs.length + " 个省级单元…";
  const tasks = provs.map(p => () =>
    Promise.all([loadScript("geo/" + p.pad + ".js"), loadScript("data/m_" + p.pad + ".js")])
      .then(() => absorb(p.pad)));
  /* data/national.js 已由页面静态载入（总览区与地图共用），无需重复拉取；独立打开时才补载。 */
  const natP = (W.national ? Promise.resolve() : loadScript("data/national.js")).catch(() => {});
  /* 34 个省 × 2 个脚本（县级边界 + 县级指标）是首屏等待的大头；本机 http/file 下
     并发 10 比 5 快约三成，又不会把低速磁盘拖垮。 */
  const [, fieldOk] = await Promise.all([queue(tasks, 10), fieldReady, natP]);
  if (!fieldOk) {
    const bn = $("#bnote");
    if (bn) bn.textContent = "降水底图缺失：仅显示县级建设强度层";
    const n = document.createElement("div");
    n.id = "fielderr";
    n.textContent = "降水底图 geo/precip_field.png 载入失败：降水底色暂缺，县级建设强度仍可查看。请通过本地 HTTP 服务打开并确认该文件存在。";
    n.style.cssText = "position:absolute;left:50%;top:14px;transform:translateX(-50%);z-index:900;max-width:min(560px,90vw);padding:8px 14px;border-radius:8px;background:#fff3df;color:#6b4a12;border:1px solid #e8c98a;font:12px/1.5 system-ui,sans-serif;box-shadow:0 6px 20px rgba(60,40,10,.15)";
    ($("#stage") || document.body).appendChild(n);
    const ed = $("#errd"); if (ed) ed.textContent += "[fielderr] precip_field.png load failed; ";
  }
  buildLayers();
  initUI();
  recolor();
  frameChina();
  $("#boot").classList.add("done");
  const qs = new URLSearchParams(location.search);
  if (qs.get("mode")) { mode = qs.get("mode"); syncModeButtons(); recolor(); }
  /* 默认只展示带时间点的数据；?scope=all 直接进入全量口径；?view=all 直接看全时段地图 */
  if (qs.get("scope") === "all") setScope("all");
  if (qs.get("view") === "all") setViewMode("all");
  const vv = (qs.get("v") || "").split(",").map(Number);
  if (vv.length === 3 && vv.every(Number.isFinite)) {
    map.setView([vv[0], vv[1]], vv[2]);
    /* setView 在 zoomend 监听器挂上之前执行时，读数条会停在初始的 4.50，而图层已经按
       真实缩放选过阈值了——显示与实际不符。深链 ?v= 是截图回归的主要入口，必须补写。 */
    zoomReadout();
  }
  if (qs.get("c")) focusCounty(+qs.get("c"));
  /* 可分享的状态深链：?ov=Proj,Event&bin=6&incr=1 —— 也让无头截图能复现交互后的画面 */
  (qs.get("ov") || "").split(",").map(s => s.trim()).filter(Boolean).forEach(k => {
    const el = $("#ck" + k[0].toUpperCase() + k.slice(1));
    if (el) { el.checked = true; el.dispatchEvent(new Event("change")); }
  });
  if (qs.get("bin") && $("#tlRange")) {
    $("#tlRange").value = Math.min(+qs.get("bin"), +$("#tlRange").max);
    $("#tlRange").dispatchEvent(new Event("input"));
  }
  if (qs.get("incr") === "1" && $("#ckIncr")) {
    $("#ckIncr").checked = true; $("#ckIncr").dispatchEvent(new Event("change"));
  }
  /* 区域聚焦深链：?prov=430000|湖南省 &city=430700 &county=430722，可按层级逐级定位。 */
  const pq = (qs.get("prov") || "").trim();
  if (pq) {
    let ad = 0;
    if (/^\d+$/.test(pq)) ad = pvOf(+pq);
    else { const p = (W.provs || []).find(x => x.name === pq); ad = p ? +p.pad : 0; }
    if (ad) setFocus({ pvAd: ad });
  }
  const cq = (qs.get("city") || "").trim();
  if (/^\d+$/.test(cq) && +cq) setFocus({ ctAd: ctOf(+cq) });
  const yq = (qs.get("county") || "").trim();
  if (/^\d+$/.test(yq) && +yq) setFocus({ ad: +yq });
  if (qs.get("about") === "1") $("#btnAbout").click();
  /* ?dbg=1：无头复核钩子。dump-dom 只能看到 HTML，看不到 canvas 里到底画了什么，
     这里把降水场瓦片的实际像素回写进 #errd，抓图脚本就能直接报出来。 */
  if (qs.get("dbg") === "1") setTimeout(() => {
    const cs = document.querySelectorAll(".leaflet-layer.fld canvas");
    const T = (layers.field && layers.field._tiles) || {};
    const rep = Object.values(T).slice(0, 3).map(t => {
      const d = t.el.getContext("2d").getImageData(128, 128, 1, 1).data;
      const nw = map.unproject([t.coords.x * 256, t.coords.y * 256], t.coords.z);
      const se = map.unproject([(t.coords.x + 1) * 256, (t.coords.y + 1) * 256], t.coords.z);
      return "z" + t.coords.z + " " + nw.lat.toFixed(1) + "," + nw.lng.toFixed(1) +
        "→" + se.lat.toFixed(1) + "," + se.lng.toFixed(1) + " px=" + [d[0], d[1], d[2], d[3]];
    }).join(" ; ");
    const el = $("#errd");
    el.textContent = (el.textContent ? el.textContent + " | " : "") +
      "DBG natural=" + fieldImg.naturalWidth + " tiles=" + cs.length + " " + rep;
  }, 1500);
  W.dbg = { norm, normAll, counties, precipHex, styleFor, inkFor, inkAlpha, mode: () => mode,
    scope: () => scope, view: () => viewMode, map,
    overlay: () => ({ proj: ovInfo.proj, event: ovInfo.event, inv: ovInfo.inv, invCty: ovInfo.invCty,
      labels: ovInfo.lbl && ovInfo.lbl.n, labelsOn, zone: zoneDisc, zoneImgOk, busyP: ovBusy.proj, busyE: ovBusy.event,
      river: !!(layers.river && map.hasLayer(layers.river)) }),
    prov: () => provHover && provHover.name };
  setTimeout(() => $("#boot").remove(), 700);
}
/* 县级面的「对角尺度」（度）——全国尺度下闽浙赣的县只有 4–8 px 宽，
   给这种县画描边等于在底图上铺一张深色网格：填色的深浅差被网格吃掉，
   东南整片读成一团蓝灰噪点（r6 截图实测）。描边宽度改为按每县的实际像素
   尺寸缩放，装不下一根线的县就不描，只在大面的西部保留分块边界。 */
function featBB(f) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const walk = (c, d) => {
    if (d === 0) {
      if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0];
      if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1];
    } else for (let i = 0; i < c.length; i++) walk(c[i], d - 1);
  };
  const g = f.geometry;
  if (!g || !g.coordinates) return;
  walk(g.coordinates, g.type === "Polygon" ? 3 : g.type === "MultiPolygon" ? 4 : 1);
  f.__bb = Math.max(0.02, Math.sqrt(Math.max(1e-6, (x1 - x0) * (y1 - y0))));
}
function absorb(pad) {
  const g = W["g" + pad], m = W["m" + pad];
  if (!g) return;
  const mset = new Map();
  (m || []).forEach(x => { mset.set(x.ad, x); counties.set(x.ad, x); });
  for (const f of g.features) {
    const c = mset.get(f.properties.adcode);
    f.properties.nm = f.properties.name || (c && c.nm) || "";
    f.properties.pv = (c && c.pv) || f.properties.p || "";
    featBB(f);
    feats.push(f);
  }
}

/* ---------------- 评分 ---------------- */
function comps(c, from = null, to = null) {
  const dated = to != null, facs = new Map();
  let nev = 0;
  if (!dated) for (const k in c.ks) if (KSEL.has(k)) nev += c.ks[k][1];
  for (const a of dated ? c.yr : c.fs) {
    if (!KSEL.has(a[0]) || (dated && (a[1] > to || (from != null && a[1] <= from)))) continue;
    if (dated) nev++;
    const f = facs.get(a[2]) || { big: 0, inv: 0, cap: 0, maj: 0 };
    f.big = Math.max(f.big, a[3]); f.inv = Math.max(f.inv, a[4] || 0);
    f.cap = Math.max(f.cap, a[5] || 0); f.maj = Math.max(f.maj, a[6]);
    facs.set(a[2], f);
  }
  let big = 0, inv = 0, cap = 0, maj = 0;
  for (const f of facs.values()) { big += f.big; inv += f.inv; cap += f.cap; maj += f.maj; }
  return { n: facs.size, nev, big, inv, cap, maj };
}
/* 按当前数据范围取县指标：dated 走有年份记录（c.yr），all 走全部已收录设施（c.fs）。 */
const compsScope = c => scope === "dated" ? comps(c, null, 9999) : comps(c);
/* 各设施类型的去重座数（按当前数据范围）：环形图与省级卡片共用。 */
let kcCache = new Map(), kcScope = "";
function kindCounts(c) {
  if (kcScope !== scope) { kcCache = new Map(); kcScope = scope; }
  let m = kcCache.get(c.ad);
  if (m) return m;
  m = {};
  if (scope === "dated") {
    /* 按设施去重（一座设施只归入它首次出现的类型），环形图合计与「有年份设施 座」一致；
       旧写法按 (类型, 设施) 去重，一座水库兼记水电站会被算两座。 */
    const fk = new Map();
    for (const a of c.yr || []) if (!fk.has(a[2])) fk.set(a[2], a[0]);
    for (const k of fk.values()) m[k] = (m[k] || 0) + 1;
  } else for (const k in c.ks || {}) m[k] = c.ks[k][0];
  kcCache.set(c.ad, m);
  return m;
}
const RAWF = c => 0.26 * Math.log1p(c.n) + 0.20 * Math.log1p(c.nev) + 0.18 * Math.log1p(c.cap)
  + 0.18 * Math.log1p(c.inv / 10) + 0.18 * Math.log1p(c.big * 2 + c.maj * 3);
let norm = new Map();
/* 全时段标尺：同一把 P99.7 尺子，但每个县取「全部已收录」口径的强度。
   用于双图对比里那张不随时间轴变化的参照图。 */
let normAll = new Map();
function scoreAll() {
  const bin = BINS[binIdx], prev = binIdx ? BINS[binIdx - 1] : 1948;
  // 全部已收录包含无年份条目，不代表某年的在用设施存量。
  const lastBin = +binIdx === BINS.length - 1 && !incr;
  /* 归一化标尺固定取「当前类型筛选下的全部已收录视图」，不随时间档重算：
     累计播放时同一县纳入的设施与事件只增不减，指数只升不降，颜色只会加深；
     末档也不再因为换口径而跳变。用 ?t= 直接打开任一时间档，颜色仍对应同一把尺。 */
  const refs = [], vals = [], allVals = [];
  for (const c of counties.values()) {
    const vf = RAWF(compsScope(c));
    if (!AGG.has(c.ad)) refs.push(vf);
    allVals.push(vf);
    vals.push(lastBin ? vf : RAWF(comps(c, incr ? prev : 1948, bin)));
  }
  /* 关键修正：旧版把 1,200 个「零记录」县一起排序，导致只有 1 条记录的县
     分位就冲到 40%+，西部出现大片假深色。改为只对有记录县归一。 */
  const pos = refs.filter(v => v > 0).sort((a, b) => a - b);
  const q = f => pos.length ? pos[Math.min(pos.length - 1, Math.floor(f * (pos.length - 1)))] : 1;
  /* RAWF 内部已取过对数，再套一层对数会把「7 条记录」和「100 条记录」压成
     同样深，西部沙漠里就会出现与西南同级的假热点。改为线性对标 P99。 */
  const denom = Math.max(1e-6, q(0.997));
  /* 纯幅值对标分位点时，最密的那 1% 县会一起顶到 s=1 并成块发黑。
     掺入分位排名（同为单调增函数）把深色沿密度梯度铺开，读图关系不变。 */
  const rk = v => {
    let lo = 0, hi = pos.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (pos[m] <= v) lo = m + 1; else hi = m; }
    return pos.length > 1 ? (lo - 1) / (pos.length - 1) : 0;
  };
  let i = 0;
  for (const c of counties.values()) {
    const wv = vals[i], av = allVals[i];
    norm.set(c.ad, wv > 0 ? Math.pow(0.60 * Math.min(1, wv / denom) + 0.40 * rk(wv), 0.95) : 0);
    normAll.set(c.ad, av > 0 ? Math.pow(0.60 * Math.min(1, av / denom) + 0.40 * rk(av), 0.95) : 0);
    i++;
  }
  window.WQD.denom = denom; window.WQD.med = q(0.5); window.WQD.npos = pos.length;
  /* ?dbg=1 时把「每个省的中位强度 + 该省落点的实际亮度」写进一个隐藏节点。
     无头截图只能 dump-dom，拿不到运行时变量；而「东南一片匀蓝」到底是曲线问题
     还是数据分布问题，必须用页面真正算出的 s 来判断，Python 里重算容易和线上不一致。
     输出按降水带聚合，直接给出同一 α 曲线在干/湿底色上各自压掉多少明度。 */
  if (/[?&]dbg=1/.test(location.search)) {
    const band = {}, prov = {}, gh = [];
    for (const c of counties.values()) {
      const s = norm.get(c.ad) || 0, base = c.mm != null ? precipHex(c.mm) : null;
      if (!base) continue;
      const lb = lum(base);
      const dk = lum(mul(base, inkFor(s, c.mm), inkAlpha(s, base)));
      const key = lb > 150 ? "A旱>150" : lb > 128 ? "B 128-150" : lb > 108 ? "C 108-128" : "D湿<108";
      (band[key] = band[key] || []).push([s, lb, dk]);
      const p = c.pv || "?";
      const g = prov[p] = prov[p] || { s: [], rec: 0, ghost: 0 };
      g.s.push(s);
      if (comps(c).n > 0) { g.rec++; if (s <= 0) { g.ghost++; if (gh.length < 4) gh.push(c.nm + " n" + comps(c).n + "/nev" + comps(c).nev + "/cap" + comps(c).cap + "/big" + comps(c).big + "/maj" + comps(c).maj + "/ks" + Object.keys(c.ks || {}).join(",")); } }
    }
    const med = a => { const v = a.slice().sort((x, y) => x - y); return v[v.length >> 1] || 0; };
    const rows = Object.keys(band).sort().map(k => {
      const g = band[k].filter(x => x[0] > 0);
      const q = f => { const v = g.map(x => x[0]).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(f * (v.length - 1)))] : 0; };
      const pick = s => { let b = null; for (const x of g) if (!b || Math.abs(x[0] - s) < Math.abs(b[0] - s)) b = x; return b; };
      /* medΔL / vis% 是「肉眼层面」的指标，比单点 s50 更难自欺：vis% = 该带里压暗幅度
         超过 15 灰阶（约等于小色块上可辨的最小明度差）的县占比。旧曲线旱区 medΔL 只有
         −38、vis%≈60%，也就是四成有记录县和零记录县同色。 */
      const dl = g.map(x => x[2] - x[1]).sort((a, b) => a - b);
      const pct = (a, f) => a.length ? a[Math.min(a.length - 1, Math.floor(f * (a.length - 1)))] : 0;
      return k + " n=" + band[k].length + " pos=" + g.length + " medS=" + med(g.map(x => x[0])).toFixed(3) +
        " medΔL" + med(dl).toFixed(1) + " vis" + Math.round(100 * dl.filter(v => v <= -15).length / Math.max(1, dl.length)) + "%" +
        " Lp10/p50/p90=" + pct(g.map(x => x[2]).sort((a, b) => a - b), .1).toFixed(0) + "/" +
        pct(g.map(x => x[2]).sort((a, b) => a - b), .5).toFixed(0) + "/" +
        pct(g.map(x => x[2]).sort((a, b) => a - b), .9).toFixed(0) +
        " s50=" + q(0.5).toFixed(2) + "→ΔL" + (pick(q(0.5)) ? (pick(q(0.5))[2] - pick(q(0.5))[1]).toFixed(1) : "-") +
        " s90=" + q(0.9).toFixed(2) + "→ΔL" + (pick(q(0.9)) ? (pick(q(0.9))[2] - pick(q(0.9))[1]).toFixed(1) : "-") +
        " s99=" + q(0.99).toFixed(2) + "→ΔL" + (pick(q(0.99)) ? (pick(q(0.99))[2] - pick(q(0.99))[1]).toFixed(1) : "-");
    });
    const pr = Object.keys(prov).map(p => {
      const g = prov[p], z = g.s.filter(v => v > 0).sort((x, y) => x - y);
      return p + ":u" + g.s.length + "/rec" + g.rec + "/ghost" + g.ghost +
        "/med+" + (z.length ? med(z).toFixed(3) : "-") +
        "/p90+" + (z.length ? z[Math.floor(0.9 * (z.length - 1))].toFixed(3) : "-");
    }).sort();
    /* scoreAll 在初始化里会被调用多次（KSEL 填好之前那次全是 0）。只保留最后一次，
       否则 dump-dom 抓到的是首帧废数据——上一轮「16 个省 medS=0.000」就是这么来的。 */
    const old = document.getElementById("dbgout");
    if (old) old.remove();
    const d = document.createElement("div");
    d.id = "dbgout"; d.style.cssText = "position:absolute;left:-9999px;top:0";
    d.textContent = "KSEL=" + KSEL.size + " UNITS=" + counties.size +
      " BIN=" + bin + "/" + binIdx + "/" + BINS.length + " last=" + lastBin + " incr=" + incr +
      " BAND[" + rows.join(" | ") + "] GHOST[" + gh.join(" ;; ") + "] PROV[" + pr.join(" ") + "]";
    (document.body || document.documentElement).appendChild(d);
  }
}

/* ---------------- 图层 ---------------- */
/* 取景框：不含南海飞地的中国大陆主体。fitBounds 而非固定 zoom，
   这样无论视口比例如何，国土都能铺满舞台、四周留白恒定。
   左侧 320px 控制面板是浮在地图之上的，fitBounds 若按整块画布居中，国土就会被
   面板压掉西半部、东侧又空出一大条。用不对称 padding 把可视舞台当作真正的画框。 */
const HOME = [[16.4, 73.4], [54.4, 135.6]];
function frameChina() {
  map.invalidateSize({ animate: false });
  const mobile = matchMedia("(max-width:760px)").matches;
  /* 单幅大地图：四周留白收到最小（图名卡在西北角空白处，缩放按钮在右下角、比例尺在左下角，
     都远离国土）；1366/1440 宽度下国土可到约 700px 宽（缩放 4.0）。 */
  const padding = mobile
    ? { paddingTopLeft: [8, 12], paddingBottomRight: [8, 14] }
    : { paddingTopLeft: [18, 14], paddingBottomRight: [18, 16] };
  map.fitBounds(HOME, Object.assign({ animate: false }, padding));
}
const map = L.map("map", {
  center: [36.4, 104.5], zoom: 4, minZoom: 2.5, maxZoom: 11, zoomSnap: 0.25,
  renderer: L.canvas({ tolerance: 0.4, padding: 0.2 }),
  /* 版权与来源统一写在数据范围条（桌面）与读数条（手机），地图内不再叠 Leaflet 来源条；
     默认的左上角缩放按钮也关掉，只保留右下角一组，避免与左上角图名卡重叠。 */
  attributionControl: false, zoomControl: false,
  /* fadeAnimation:false —— 瓦片淡入会让降水场在聚焦动画那几百毫秒里整层透明，
     看上去像底图丢了（无头截图正好抓在这个窗口里）。关掉后瓦片一到位就是不透明。 */
  fadeAnimation: false,
  worldCopyJump: false, maxBounds: [[2, 70], [58, 148]], inertiaDeceleration: 1800
});
L.control.zoom({ position: "bottomright" }).addTo(map);
/* 比例尺放左下角，与右下角缩放按钮分居两角；手机上比例尺隐藏（窄屏没有空间）。 */
L.control.scale({ position: "bottomleft", imperial: false, maxWidth: 130 }).addTo(map);
/* 降水场底图：逐瓦片画，不用单张 imageOverlay。
   整张 PNG（631×513）铺在 [[3,73],[54.2,136]] 上，缩放到 z≈7 时元素会被拉到
   6819×6684 CSS px ≈ 182 MB 位图，超过 Chromium 单层合成上限，于是视口只剩一部分
   画得出来——湖南聚焦图上西南角那片「羽化黑洞」就是这么来的（县界还在，底色没了）。
   切成 256px canvas 瓦片后每块都很小，任意层级都画得满，放大时逐块双线性插值，
   比整张图一次性拉伸更平滑。 */
const FLD = { s: 3, n: 54.2, w: 73, e: 136 };
const fieldImg = new Image(), fieldZoneImg = new Image();
let zoneImgOk = false;
/* 连续降水场 + 干湿分区栅格（同一平滑场按 200/400/800 mm 离散着色，由 make_precip_grid.py 生成）；
   分区图缺失时仍可用连续场，只是「干湿分区」勾选后底图不切换。 */
const fieldReady = Promise.all([
  new Promise(r => { fieldImg.onload = () => r(true); fieldImg.onerror = () => r(false); fieldImg.src = "geo/precip_field.png"; }),
  new Promise(r => {
    fieldZoneImg.onload = () => { zoneImgOk = true; r(true); };
    fieldZoneImg.onerror = () => r(false);
    fieldZoneImg.src = "geo/precip_zone.png";
  })
]).then(a => a[0]);
const FieldTiles = L.GridLayer.extend({
  createTile(coords) {
    const cv = document.createElement("canvas"), z = coords.z;
    cv.width = cv.height = this.getTileSize().x;
    const srcImg = zoneDisc && zoneImgOk ? fieldZoneImg : fieldImg;
    if (!srcImg.naturalWidth) return cv;
    const sw = srcImg.naturalWidth, sh = srcImg.naturalHeight, ts = cv.width;
    const nw = this._map.unproject([coords.x * ts, coords.y * ts], z);
    const se = this._map.unproject([(coords.x + 1) * ts, (coords.y + 1) * ts], z);
    const fx = lon => (lon - FLD.w) / (FLD.e - FLD.w) * sw;
    const fy = lat => (FLD.n - lat) / (FLD.n - FLD.s) * sh;
    const x0 = fx(nw.lng), x1 = fx(se.lng), y0 = fy(nw.lat), y1 = fy(se.lat);
    if (!(x1 > x0 && y1 > y0) || x1 < 0 || x0 > sw || y1 < 0 || y0 > sh) return cv;
    const g = cv.getContext("2d"), ox = coords.x * ts, oy = coords.y * ts;
    g.beginPath();
    for (const ring of fieldRings()) {
      ring.forEach(([lon, lat], i) => {
        const p = this._map.project([lat, lon], z), x = p.x - ox, y = p.y - oy;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.closePath();
    }
    g.clip("evenodd");
    /* 源图是等经纬（纬度线性）栅格，瓦片是墨卡托投影：必须按纬度条带逐段取样。
       整块按瓦片四角做线性拉伸时，块内纬度误差在 z4 约 0.5°、z3 约 2°，
       降水场相对县界整体南北错位。外扩 pd 后在离屏画布合成，再统一模糊一次，
       条带之间不会因分别模糊出现接缝。 */
    /* 干湿分区图只做很轻的柔边（1.2px），让 200/400/800 mm 界线清晰可辨；连续降水场照旧随缩放加大模糊。 */
    const br = zoneDisc && zoneImgOk ? 1.2 : fieldBlur(z), pd = Math.ceil(br * 2), W = ts + 2 * pd;
    const latAt = dy => this._map.unproject([ox + ts / 2, oy + dy - pd], z).lat;
    const off = document.createElement("canvas"); off.width = off.height = W;
    const og = off.getContext("2d");
    og.imageSmoothingQuality = "high";
    const BAND = 8, padX = 2;
    for (let dy = 0; dy < W; dy += BAND) {
      const dh = Math.min(BAND, W - dy);
      const ya = Math.max(0, fy(latAt(dy))), yb = Math.min(sh, fy(latAt(dy + dh)));
      if (yb > ya) og.drawImage(srcImg, x0 - padX, ya, (x1 - x0) + 2 * padX, yb - ya, -padX, dy, W + 2 * padX, dh);
    }
    g.imageSmoothingQuality = "high";
    if (br) g.filter = "blur(" + br.toFixed(1) + "px)";
    g.drawImage(off, -pd, -pd, W, W);
    return cv;
  }
});
let fieldRingCache, focusRingCache = null;
function ringsOf(features) {
  const out = [];
  for (const f of features || []) {
    const g = f.geometry;
    const polys = g && g.type === "Polygon" ? [g.coordinates] : g && g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) for (const ring of poly) if (ring.length > 2) out.push(ring);
  }
  return out;
}
function fieldRings() {
  /* 聚焦到省/市/县时，降水场只在该区域的县界内裁切显示 */
  if (typeof focus !== "undefined" && focus.pvAd) return focusRingCache || [];
  if (fieldRingCache) return fieldRingCache;
  fieldRingCache = ringsOf(W.nation.features);
  return fieldRingCache;
}
/* 源栅格约 10 px/°，放大后需更大半径才能把网格糊成连续气候场。 */
function fieldBlur(z) {
  return z <= 5 ? 0.6 : Math.min(10, 0.6 * Math.pow(2, (z - 5) * 0.85));
}
function fieldLayer() {
  /* pane 必须是 overlayPane：县级面靠 .cnl{mix-blend-mode:multiply} 压在降水场上，
     而混合只在同一个堆叠上下文内发生。GridLayer 默认落 tilePane（自带 transform，
     是一个独立分组），县界墨层就再也乘不到场上了——整幅底图发黑。
     原来用 L.imageOverlay 时它默认就在 overlayPane，所以没这个问题。 */
  return new FieldTiles({ tileSize: 256, keepBuffer: 3, opacity: .97, pane: "overlayPane",
    className: "fld", interactive: false, updateWhenIdle: false });
}

function buildLayers() {
  layers.grid = graticule().addTo(map);
  layers.field = fieldLayer();
  if (mode === "px" || mode === "f") layers.field.addTo(map);
  countyRnd = L.canvas({ tolerance: 0.5, padding: 0.6, className: "cnl" });
  layers.county = L.geoJSON({ type: "FeatureCollection", features: feats }, {
    renderer: countyRnd,
    style: f => baseStyle(f), onEachFeature: onCounty
  }).addTo(map);
  layers.hi = L.geoJSON(null, {
    renderer: L.svg({ padding: .4 }), interactive: false,
    style: { weight: 2.2, color: "#0f1c26", opacity: 1, fill: false }
  }).addTo(map);
  /* 省级悬停高亮：只描边，不拦截鼠标（命中判断走点入多边形） */
  layers.provHi = L.geoJSON(null, {
    renderer: L.svg({ padding: .3, className: "phl" }), interactive: false,
    style: { weight: 2, color: "#1d6f7c", opacity: .95, fill: false }
  }).addTo(map);
  layers.prov = L.geoJSON(W.provinces, {
    interactive: false, style: provStyle
  }).addTo(map);
  layers.nation = L.geoJSON(W.nation, {
    interactive: false, style: { color: "rgba(96,70,24,.62)", weight: 1.5, fill: false }
  }).addTo(map);
  /* 汇总单元（台湾省）用深赭色虚线轮廓标出；地图上不叠加任何热点圆点 */
  layers.agg = L.geoJSON(null, {
    interactive: false, renderer: L.svg({ padding: .3, className: "aggl" }),
    style: { weight: 1.5, color: "rgba(108,74,20,.82)", fill: false, opacity: 1, dashArray: "5 4" }
  }).addTo(map);
  if (W.rivers) {
    layers.river = L.geoJSON(W.rivers, {
      interactive: false, renderer: L.svg({ padding: .3, className: "riv" }), style: rivStyle
    }).addTo(map);
    layers.river.bringToFront();
  }
}
function graticule() {
  const lines = [];
  for (let lng = 60; lng <= 150; lng += 10) {
    const c = []; for (let lat = -4; lat <= 66; lat += 3) c.push([lng, lat]);
    lines.push(c);
  }
  for (let lat = 0; lat <= 60; lat += 10) {
    const c = []; for (let lng = 55; lng <= 155; lng += 3) c.push([lng, lat]);
    lines.push(c);
  }
  return L.geoJSON({
    type: "FeatureCollection",
    features: lines.map(c => ({
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates: c }
    }))
  }, {
    interactive: false, renderer: L.svg({ padding: .5, className: "grdl" }),
    style: { color: "rgba(30,60,90,.08)", weight: .7, opacity: 1, fill: false }
  });
}
function rivStyle(f, z = map.getZoom()) {
  const big = ((f && f.properties && f.properties.km) || 0) > 1400;
  const k = Math.max(.55, (z - 3.4) / 1.6);
  return {
    color: big ? "rgba(52,124,160,.62)" : "rgba(70,134,164,.34)",
    weight: (big ? 1.45 : .95) * k, opacity: 1, fill: false
  };
}
/* 聚焦到省 / 市 / 县后，河流只保留落在所选区域内的线段：原来整幅全国的淡蓝河网还铺在
   区域四周，像是图层没加载完。按聚焦环（带包围盒预筛）裁切折线，越过边界的线段在
   出入点处截断，结果按聚焦键缓存。 */
let rivCache = { key: "", data: null };
function focusedRivers() {
  if (!W.rivers) return null;
  if (!focus.pvAd) return W.rivers;
  const key = focus.pvAd + "|" + focus.ctAd + "|" + focus.ad;
  if (rivCache.key === key) return rivCache.data;
  const bb = (focusRingCache || []).map(r => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    return { r, x0, y0, x1, y1 };
  });
  const inside = (x, y) => {
    for (const o of bb) {
      if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue;
      if (ptInRing(x, y, o.r)) return true;
    }
    return false;
  };
  const feats = [];
  for (const f of W.rivers.features || []) {
    const g = f.geometry; if (!g) continue;
    const lines = g.type === "MultiLineString" ? g.coordinates : g.type === "LineString" ? [g.coordinates] : [];
    const out = [];
    for (const line of lines) {
      let cur = [];
      for (let i = 0; i < line.length; i++) {
        const p = line[i], ok = inside(p[0], p[1]);
        if (ok) { if (!cur.length && i > 0) cur.push(line[i - 1]); cur.push(p); }
        else if (cur.length) { cur.push(p); out.push(cur); cur = []; }
      }
      if (cur.length > 1) out.push(cur);
    }
    if (out.length) feats.push({ type: "Feature", properties: f.properties, geometry: { type: "MultiLineString", coordinates: out } });
  }
  rivCache = { key, data: { type: "FeatureCollection", features: feats } };
  return rivCache.data;
}
function applyRivers() {
  if (!layers.river) return;
  const src = focusedRivers();
  layers.river.clearLayers();
  if (src && src.features && src.features.length) layers.river.addData(src);
  layers.river.eachLayer(l => l.setStyle(rivStyle(l.feature, map.getZoom())));
}
function strokeFor(z = map.getZoom()) {
  if (mode === "px" || mode === "f") {
    return z >= 7 ? { weight: .8, color: "rgba(18,32,46,.60)" }
      : z >= 5.5 ? { weight: .55, color: "rgba(18,32,46,.42)" }
        : { weight: .42, color: "rgba(18,32,46,.30)" };
  }
  return z >= 7 ? { weight: 1.0, color: "rgba(14,26,38,.64)" }
    : z >= 5.5 ? { weight: .65, color: "rgba(14,26,38,.44)" }
      : { weight: .3, color: "rgba(14,26,38,.26)" };
}
/* 当前地图视图对应的标度：时间线用随时段变化的 norm，全时段用固定的 normAll */
function baseStyle(f) { return Object.assign({}, styleFor(f, viewNorm()), strokeOf(f)); }
/* 描边按县的实际屏幕尺寸收放：px/度 = 256·2^z / 360（墨卡托纬度拉伸忽略，量级足够）。
   ≥9 px 的县（西部大县、任何尺度下的县城）保留完整描边；≤3.5 px 的直接不描。 */
function pxPerDeg(z = map.getZoom()) { return 256 * Math.pow(2, z) / 360; }
function strokeOf(f, z = map.getZoom()) {
  const st = strokeFor(z);
  if (!st.weight || !f || !f.__bb) return st;
  const px = f.__bb * pxPerDeg(z);
  const k = px >= 9 ? 1 : px <= 3.5 ? 0 : (px - 3.5) / 5.5;
  return k >= 1 ? st : { weight: +(st.weight * k).toFixed(2), color: st.color };
}
/* 省级界线：全国尺度整层隐去，见上方注释；z≥5.5 起淡入，z≥7 才用满强度。 */
function zoomReadout() { $("#ro3").innerHTML = "缩放 <b>" + map.getZoom().toFixed(2) + "</b>"; }
function provStyle(z = map.getZoom()) {
  return z >= 7 ? { color: "rgba(18,40,60,.55)", weight: 1.1, opacity: 1, fill: false }
    : z >= 5.5 ? { color: "rgba(18,40,60,.34)", weight: .8, opacity: 1, fill: false }
      : { weight: 0, opacity: 0, color: "rgba(18,40,60,0)", fill: false };
}
/* 「无入库记录」一律不填色，让 (12,22,32) 的暗底透出来（与 px 模式一致）。
   原来这里给的是 #cfd8d6@.34，合成后落在强度色阶的正中间——比最浅的奶油色深、
   比最深的蓝还亮，187 个西部大县在「仅建设强度」「主导设施类型」里被读成比最高级
   还高的值。上一版注释说要避免这种「黑洞」，但那个黑洞正是这个色值自己造的。 */
const EMPTY = { fill: false, fillOpacity: 0, fillColor: "#000" };
/* 汇总单元：台湾省用的是省级轮廓（DataV 无县级面，见报告附录 E.3 口径 7），
   一个面里装着 22 个县市的全部记录。若与县同标度上色，它必然顶到最深，
   在东南沿海伪造成一个「超级热点」。因此把它的视觉强度压到县级 P60 水平，
   并改用虚线轮廓 + 图例说明，让读者一眼看出这格不可与县格直接比较。 */
const AGG = new Set([710000]);
const paintS = (ad, nm = norm) => { const v = nm.get(ad) || 0; return AGG.has(ad) ? Math.min(v, .60) : v; };
function styleFor(f, nm = norm) {
  const ad = f.properties.adcode, c = counties.get(ad) || {};
  const mm = c.mm, s = paintS(ad, nm);
  if (mode === "p") {
    return { fillColor: zoneDisc ? zoneHex(mm) : precipHex(mm), fillOpacity: 1, fill: true };
  }
  if (mode === "f") return { fill: false, fillOpacity: 0, fillColor: "#000" };
  if (mode === "i") {
    /* 无数据县直接不填色：只要给它们一个色值（哪怕是暗中性），187 个西部大县
       就会在奶油色色阶旁边变成一堆「黑洞」，读图时被当成比最高级还高的值。 */
    return c.n ? { fillColor: intHex(s), fillOpacity: 1, fill: true } : EMPTY;
  }
  if (mode === "k") {
    if (!c.n) return EMPTY;
    let k = "其他", best = -1;
    for (const kk in c.ks || {}) { const num = c.ks[kk][0]; if (num > best) { best = num; k = kk; } }
    /* 色相=主导设施类型，明度=建设强度：低强度提亮、高强度压暗。
       压暗的终点用深蓝灰而非近黑——落到 #0a1521 时滇西南连成一片黑洞，
       既丢了类型色相，也和「无入库记录」的暗底混为一谈。 */
    const base = kindCol(k);
    const col = s <= .5 ? mix("#eef2f5", base, Math.min(1, .34 + 1.32 * s))
      : mix(base, "#123245", Math.min(.55, 1.10 * (s - .5)));
    return { fillColor: col, fillOpacity: 1, fill: true };
  }
  /* px：连续降水场透出，县级面只做「墨洗」加深 → 越多/越大/越密则越深 */
  if (!c.n || !s) return { fill: false, fillOpacity: 0, fillColor: "#000" };
  return { fillColor: inkFor(s, mm), fillOpacity: inkAlpha(s, precipHex(mm)), fill: true };
}
/* 汇总单元（台湾省）用深赭色虚线轮廓标出，提醒它是省级代位单元、不可与县格直接比较。 */
function drawAgg() {
  if (!layers.agg) return;
  const ag = feats.filter(f => inFocusAd(f.properties.adcode) && AGG.has(f.properties.adcode) && (counties.get(f.properties.adcode) || {}).n);
  layers.agg.clearLayers();
  if (ag.length) layers.agg.addData({ type: "FeatureCollection", features: ag });
}

let hoverAd = null;
/* 重绘：按当前视图标度（时间线 norm / 全时段 normAll）给县面上色，再联动图例、读数与 9 张图表 */
function recolor() {
  scoreAll();
  if (!layers.county) return;
  if (layers.field) {
    if (mode === "px" || mode === "f") { if (!map.hasLayer(layers.field)) layers.field.addTo(map); }
    else if (map.hasLayer(layers.field)) map.removeLayer(layers.field);
  }
  layers.county.eachLayer(l => l.setStyle(baseStyle(l.feature)));
  drawAgg();
  applySoft();
  drawLegend(); updateScopeUI(); updateReadout(); renderCharts();
}

/* ---------------- 交互 ---------------- */
/* 全国尺度（未聚焦、z<5.4）看的是省级：悬停出省卡片，点击聚焦本省；
   放大或已聚焦后回到县级卡片与点选抽屉。 */
const provHoverOn = () => !focus.pvAd && map.getZoom() < 5.4;
function onCounty(feature, layer) {
  layer.on({
    mouseover: e => {
      if (provHoverOn()) return;
      hoverAd = e.target.feature.properties.adcode; showTip(e); hi(e, true);
    },
    mousemove: e => { if (!provHoverOn()) moveTip(e); },
    mouseout: e => {
      if (provHoverOn()) return;
      hideTip(); hi(e, false);
    },
    click: e => {
      if (provHoverOn()) {
        const ph = provAt(e.latlng.lng, e.latlng.lat);
        if (ph) setFocus({ pvAd: ph.ad }, { drawerPv: true });
        return;
      }
      openDrawer(e.target.feature.properties.adcode);
    }
  });
}
function hi(e, on) {
  hoverAd = on ? e.target.feature.properties.adcode : null;
  if (!layers.hi) return;
  layers.hi.clearLayers();
  if (on) layers.hi.addData(e.target.feature);
}
/* 县级面在低缩放时做高斯柔化： mosaic → 连续「建设强度场」，
   既保留县级口径，又不会打断底图降水场的渐变。 */
function applySoft() {
  const el = countyRnd && (countyRnd.getContainer && countyRnd.getContainer()) ||
    (countyRnd && countyRnd._container) || null;
  if (!el) return;
  if (!el.classList.contains("cnl")) el.classList.add("cnl");
  const z = map.getZoom();
  const soft = mode === "px" || mode === "k";
  const r = !soft ? 0 : z >= 7.2 ? 0 : z >= 6 ? .85 : z >= 5 ? 1.25 : 1.55;
  el.style.filter = r ? "blur(" + r + "px) saturate(1.16) contrast(1.04)" : "";
}
map.on("zoomend", () => {
  if (layers.county) layers.county.eachLayer(l => l.setStyle(strokeOf(l.feature)));
  if (layers.prov) layers.prov.eachLayer(l => l.setStyle(provStyle()));
  if (layers.river) layers.river.eachLayer(l => l.setStyle(rivStyle(l.feature)));
  if (layers.agg) drawAgg();
  drawLegend();
  applySoft();
  zoomReadout();
  if (!provHoverOn() && provHover) { clearProv(); hideTip(); }
});
/* 县名标注跟随缩放与平移：缩放后显示/隐藏，平移后只标当前视口内的县 */
map.on("moveend", () => { if (labelsOn) refreshLabels(); });
const tip = $("#tip");
function showTip(e) {
  const p = e.target.feature.properties, c = counties.get(p.adcode) || {};
  const ks = c.kinds || [], tot = Math.max(1, c.n || 0);
  let bar = "", lab = ks.slice(0, 3).map(k => k[0] + " " + k[1]).join(" · ");
  bar = ks.slice(0, 6).map(k => '<i style="width:' + (100 * k[1] / tot) + "%;background:" + kindCol(k[0]) + '"></i>').join("");
  tip.innerHTML = '<div class="n">' + (c.nm || p.nm) + '</div><div class="p">' + (c.pv || "") +
    ' · 行政代码 ' + p.adcode + '</div>' +
    '<div class="r"><span>年降水量</span><b>' + (c.mm != null ? Math.round(c.mm) + " mm" : "—") + '</b></div>' +
    '<div class="r"><span>去重设施</span><b>' + (c.n || 0) + ' 座</b></div>' +
    '<div class="r"><span>有年份记录（不含名单列入年）</span><b>' + (c.nev || 0) + ' 条</b></div>' +
    (c.big ? '<div class="r"><span>已披露大型 / 重大</span><b>' + c.big + '</b></div>' : "") +
    (c.inv ? '<div class="r"><span>披露投资额</span><b class="em">' + fmt(c.inv) + ' 亿元</b></div>' : "") +
    (c.first ? '<div class="r"><span>年份跨度</span><b>' + c.first + '–' + c.last + '</b></div>' : "") +
    (ks.length ? '<div class="kb">' + bar + '</div><div class="kl">' + lab + '</div>' :
      '<div class="kl" style="margin-top:6px;color:#61768a">本县暂无可比核心记录</div>');
  tip.hidden = false; moveTip(e);
}
function moveTip(e) {
  /* 悬停卡定位在舞台（两张图 + 读数条）之内：按卡片的实际宽高夹取，
     不会被舞台右缘/下缘裁掉，也不会压到图名条上。 */
  const r = $("#stage").getBoundingClientRect();
  const tw = tip.offsetWidth || 270, th = tip.offsetHeight || 200;
  const mx = e.originalEvent.clientX - r.left, my = e.originalEvent.clientY - r.top;
  let x = mx + 16, y = my + 14;
  if (x + tw > r.width - 8) x = mx - tw - 14;
  if (y + th > r.height - 8) y = my - th - 12;
  x = Math.max(8, Math.min(x, r.width - tw - 8));
  y = Math.max(8, Math.min(y, r.height - th - 8));
  tip.style.left = x + "px"; tip.style.top = y + "px";
}
const hideTip = () => tip.hidden = true;
const fmt = v => v >= 10000 ? (v / 10000).toFixed(2) + "万" : (v >= 100 ? Math.round(v) : (Math.round(v * 10) / 10));

/* ---------------- 省级悬停卡片 ---------------- */
/* 省级面本身是描边图层，直接做交互会挡住县级画布；这里预存省界环与包围盒，
   用点入多边形判断命中，不改动任何图层的鼠标行为。 */
const PROV_HIT = (() => {
  const out = [];
  for (const f of ((W.provinces && W.provinces.features) || [])) {
    const g = f.geometry, polys = [];
    const add = ring => {
      if (!ring || ring.length < 4) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of ring) {
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
      }
      polys.push({ ring, x0, y0, x1, y1 });
    };
    if (!g) continue;
    if (g.type === "Polygon") g.coordinates.forEach(add);
    else if (g.type === "MultiPolygon") g.coordinates.forEach(p => p.forEach(add));
    out.push({ f, name: f.properties.name, ad: +f.properties.adcode, polys });
  }
  return out;
})();
function ptInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function provAt(lng, lat) {
  for (const p of PROV_HIT) {
    for (const r of p.polys) {
      if (lng < r.x0 || lng > r.x1 || lat < r.y0 || lat > r.y1) continue;
      if (ptInRing(lng, lat, r.ring)) return p;
    }
  }
  return null;
}
function clearProv() {
  provHover = null;
  if (layers.provHi) layers.provHi.clearLayers();
  if (map.getContainer()) map.getContainer().style.cursor = "";
}
let provCache = new Map(), provCacheKey = "";
function provAgg(pvAd) {
  const key = scope + "|" + binIdx + "|" + incr + "|" + [...KSEL].sort().join(",");
  if (key !== provCacheKey) { provCache = new Map(); provCacheKey = key; }
  let a = provCache.get(pvAd);
  if (a) return a;
  const w = chartWindow();
  a = { n: 0, nev: 0, inv: 0, big: 0, tot: 0, withN: 0, cts: new Set(), ks: new Map() };
  for (const c of counties.values()) {
    if (pvOf(c.ad) !== pvAd) continue;
    const co = w.lastBin ? compsScope(c) : comps(c, w.from, w.to);
    a.tot++; if (co.n > 0) a.withN++;
    if (c.ct) a.cts.add(c.ct);
    a.n += co.n; a.nev += co.nev; a.inv += co.inv; a.big += co.big;
    const kc = kindCounts(c);
    for (const k in kc) if (KSEL.has(k)) a.ks.set(k, (a.ks.get(k) || 0) + kc[k]);
  }
  provCache.set(pvAd, a);
  return a;
}
function showProvTip(ph, e) {
  const a = provAgg(ph.ad);
  const w = chartWindow();
  const types = [...a.ks.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3);
  const tsum = Math.max(1, types.reduce((s, t) => s + t[1], 0));
  tip.innerHTML = '<div class="n">' + esc(ph.name) + '</div>' +
    '<div class="p">' + a.cts.size + ' 个地级市 · ' + a.withN + '/' + a.tot + ' 个县级单元有记录</div>' +
    '<div class="r"><span>去重设施</span><b>' + a.n.toLocaleString() + ' 座</b></div>' +
    '<div class="r"><span>有年份记录</span><b>' + a.nev.toLocaleString() + ' 条</b></div>' +
    (a.inv ? '<div class="r"><span>披露投资</span><b class="em">' + fmt(a.inv) + ' 亿元</b></div>' : "") +
    (a.big ? '<div class="r"><span>已披露大型 / 重大</span><b>' + a.big.toLocaleString() + ' 座</b></div>' : "") +
    (types.length ? '<div class="kb">' + types.map(t => '<i style="width:' + (100 * t[1] / tsum) +
      "%;background:" + kindCol(t[0]) + '"></i>').join("") + '</div><div class="kl">' +
      types.map(t => t[0] + " " + t[1].toLocaleString()).join(" · ") + '</div>' : "") +
    '<div class="kl">' + (w.lastBin ? (scope === "dated" ? "全部有年份记录" : "全部已收录") : "本时段 " + binLabel()) + ' · 点击聚焦本省</div>';
  tip.hidden = false; moveTip(e);
}

let provHover = null, provMoveAt = 0;
map.on("mousemove", e => {
  $("#ro1").innerHTML = "经纬度 <b>" + e.latlng.lng.toFixed(2) + "°E " + e.latlng.lat.toFixed(2) + "°N</b>";
  if (!provHoverOn()) { if (provHover) clearProv(); return; }
  const now = performance.now();
  if (provHover && now - provMoveAt < 40) { moveTip(e); return; }
  provMoveAt = now;
  const ph = provAt(e.latlng.lng, e.latlng.lat);
  if (ph !== provHover) {
    provHover = ph;
    if (layers.provHi) {
      layers.provHi.clearLayers();
      if (ph) layers.provHi.addData(ph.f);
    }
    map.getContainer().style.cursor = ph ? "pointer" : "";
  }
  if (ph) showProvTip(ph, e); else hideTip();
});
map.on("mouseout", () => { if (provHover) { clearProv(); hideTip(); } });
/* 全国尺度点击整省：不依赖县面命中，省界内任意点都能下钻 */
map.on("click", e => {
  if (!provHoverOn()) return;
  const ph = provAt(e.latlng.lng, e.latlng.lat);
  if (ph) setFocus({ pvAd: ph.ad }, { drawerPv: true });
});

function updateReadout() {
  /* 全国总量在顶栏；这里只报当前视图状态，避免同一组数字出现两遍 */
  const all = !BINS.length || binIdx === BINS.length - 1;
  $("#ro2").innerHTML = viewMode === "all"
    ? "视图 <b>全时段 · 固定</b>"
    : "时段 <b>" + binLabel() + (incr ? " 新增" : (all ? "" : " 累计")) + "</b>";
}
const totRec = list => (list || [...counties.values()]).reduce((a, c) => a + c.nr, 0);
function binLabel() {
  if (!BINS.length) return "全部年份";
  const b = BINS[binIdx] || BINS[BINS.length - 1];
  const p = binIdx && BINS[binIdx - 1] ? BINS[binIdx - 1] : 1948;
  return incr ? (p + 1 + "–" + b) : (+binIdx === BINS.length - 1 ? "全部已收录" : "1949 年至 " + b + " 年");
}
const SRCZH = {
  reinforce: "除险加固名单", wikidata: "Wikidata", zhwiki: "中文维基", osm: "OSM",
  registry: "逐库档案", major: "重大工程名录", minglu: "省级名录", roster: "责任人名单",
  irrigation: "灌区名单", removal: "拆坝记录", fsa: "大坝安全档案", curated: "专项采集",
};
/* 滑块选档必须自带来源构成。2020 以后那一档的记录数是前面所有档之和的两倍多，
   但其中约九成是四份年度除险加固名单按「列入年度」记年的结果——不写出来的话，
   滑块一拖到 2020+ 就让读者读出一场并不存在的施工高峰，这属于口径级错误。 */
function setYearLbl() {
  const y = $("#yearLbl");
  if (y) y.textContent = viewMode === "all" ? "全时段 · 固定" : binLabel() + (incr ? " 新增" : " 累计");
  updateMapLabels();
  const n = $("#binNote");
  if (!n) return;
  if (viewMode === "all") { n.textContent = "全时段视图 · 固定累计，不随时间轴变化"; return; }
  const S = (W && W.summary) || {};
  const b = String(BINS[binIdx] || "");
  const list = ((incr ? S.bin_src_inc : S.bin_srcs) || {})[b] || [];
  const tot = list.reduce((a, x) => a + x[1], 0);
  if (!tot) { n.textContent = ""; return; }
  const top = list.filter(x => x[1] >= Math.max(3, 0.04 * tot)).slice(0, 3);
  const hasJg = list.some(x => x[0] === "reinforce" && x[1] > 0);
  n.innerHTML = "本段 " + tot.toLocaleString() + " 条构成：" +
    top.map(x => (SRCZH[x[0]] || x[0]) + " " + x[1].toLocaleString()).join(" · ") +
    (hasJg ? '<span class="warn"> · 注意：名单类年份是「列入年度」而非施工年度</span>' : "");
}

/* ---------------- 图例 ---------------- */
function drawLegend() {
  let h = "";
  if (mode !== "i") {
    h += '<div class="lg"><div class="cap">年降水量（mm）— 决定色相</div>';
    if (zoneDisc) {
      h += '<div class="steps">' + ZONES.map(z => '<div style="background:' + z[1] + '">' +
        z[2].replace(/</g, "&lt;") + '</div>').join("") + "</div>";
    } else {
      h += '<div class="ramp" style="background:linear-gradient(90deg,' + PRAMP.map(p => p[1] + " " +
        (100 * p[0] / 2400).toFixed(1) + "%").join(",") + ')"></div><div class="ticks"><span>0</span><span>600</span><span>1200</span><span>1800</span><span>2400+</span></div>';
      h += '<div class="darknote">干湿界线 200 · 400 · 800 mm（半湿润/湿润 ≈ 秦岭—淮河）</div>';
    }
    h += "</div>";
  }
  if (mode !== "p" && mode !== "f") {
    h += '<div class="lg"><div class="cap">建设强度综合指数 — 越深越强</div>';
    for (const [lbl, base] of [["半湿润 600mm", precipHex(600)], ["湿润 1400mm", precipHex(1400)]]) {
      h += '<div class="ramp" style="background:linear-gradient(90deg,' +
        [0, .25, .5, .75, 1].map(t => wash(base, t) + " " + (t * 100) + "%").join(",") +
        ')"></div><div class="ticks"><span>0</span><span>25</span><span>50</span><span>75</span>' +
        '<span>100 · ' + lbl + '</span></div>';
    }
    h += '<details class="more"><summary>口径 · 评分公式与读图须知</summary><div class="darknote"><b>有年份记录</b>：来源原文有明确年份的建设 / 扩建 / 除险加固 / 降等报废 / 拆除 / 垮坝等事件记录，按「设施＋年份＋动作」去重；年度除险加固名单的年份是列入年，不计入。<br>干湿界线参考：200 mm（干旱/半干旱）· 400 mm（半干旱/半湿润，与早期引黄灌溉与旱作农业分界高度吻合）· 800 mm（半湿润/湿润，即秦岭—淮河一线）。<br>指数 = 0.26·ln(1+设施数) + 0.20·ln(1+有年份记录数) + 0.18·ln(1+总库容) + 0.18·ln(1+投资额/10亿) + 0.18·ln(1+大型×2+重大×3)。<br>' +
      '上色指数 = 0.60 × min(1, 综合指数 ÷ P99.7) + 0.40 × 该县指数的分位排名，再取 0.95 次幂。<br>' +
      'P99.7 ≈ <b>' + ((window.WQD.denom || 0)).toFixed(2) +
      '</b>、中位数 ≈ <b>' + ((window.WQD.med || 0)).toFixed(2) + '</b>（' +
      ((window.WQD.npos || 0)) + ' 个有记录县）。综合指数内部用对数抑制极端值；掺入分位排名是为了让最密的头部县沿梯度分层，而不是齐刷刷顶到最深。<br>' +
      '县级墨洗在本县降水底色上压明度、提浓度，最后按正片叠底可达区间截取；合成色按县城点的年降水计算，底图是连续降水场，降水梯度大的县两者可能略有差异；图例使用同一合成公式。设施数、库容、投资、大型数及专项数均在县内按座去重取最大披露值；有年份记录按「设施＋年份＋动作」去重计。<br>' +
      '归一化标尺按当前类型筛选在「全部已收录」视图上固定计算：累计播放时同一县只加深不变浅，可直接看增长；切换类型会换标尺，不同类型画面不能直接比较总量。无年份工程只进入末档全部已收录视图；除险加固名单的列入年不计入时间轴与事件次数，仅在明细中标「列入年」。<br>' +
      '<b>读图须知</b>：深色墨洗在滇黔桂最密，但云南一省就占达标记录的 41%，抽验显示这批年份同引「云南河长制标准数据库」的批量导入——那是公开转录覆盖率的集中，不等于云南建设量占全国四成。<br>' +
      '<b>末档口径</b>：全部已收录视图包含无年份工程与历史工程，不能解释为 1949 年以来新增量。其他时段只统计 1949 年以后来源中明确有年份的记录。缺年不补年，缺金额不补金额。<br>' +
      '所以：本图深浅读的是<b>公开档案的转录密度</b>，不是建设量的物理排名。华北、四川盆地偏浅主要是缺逐县逐年的公开建成档案，不代表没有工程。<br>' +
      '<svg width="26" height="10" style="vertical-align:-1px"><rect x="1" y="1" width="24" height="8" fill="none" stroke="rgba(108,74,20,.82)" stroke-width="1.5" stroke-dasharray="5 4"/></svg> ' +
      '虚线轮廓 = <b>汇总单元</b>（台湾省无公开县级界线，全岛 22 个县市记为一格；其深浅为汇总值，视觉强度已下调，不可与县格直接比较）。</div></details></div>';
  }
  if (mode === "k") {
    h += '<div class="lg"><div class="cap">主导设施类型（色相）× 建设强度（明度：越深越强）</div><div class="chips">' +
      Object.keys(KINDC).slice(0, 14).map(k => '<span class="chip on"><i class="dot" style="background:' +
        kindCol(k) + '"></i>' + k + "</span>").join("") +
      '</div><div class="darknote">同一种类型内，浅=记录少/规模小，深=记录多/规模大。' +
      '<span style="display:inline-block;width:11px;height:11px;background:repeating-linear-gradient(45deg,#e9eef2,#e9eef2 2px,#ffffff 2px,#ffffff 4px);border:1px solid rgba(16,36,56,.35);vertical-align:-1px"></span> 该县暂无可比核心记录（名录在册水库另以青色圆圈叠加）。</div></div>';
  }
  if (mode === "i") {
    h += '<div class="lg"><div class="cap">建设强度分级（浅→深 = 少→多）</div><div class="steps">' +
      IRAMP.map((c, i) => '<div style="background:' + c + ';color:' + (i > 3 ? "#eaf2f7" : "#12202c") + '">' +
        Math.round(i * 100 / (IRAMP.length - 1)) + "</div>").join("") +
      '</div><div class="darknote">忽略降水量，只看建设强度综合指数。' +
      '<span style="display:inline-block;width:11px;height:11px;background:repeating-linear-gradient(45deg,#e9eef2,#e9eef2 2px,#ffffff 2px,#ffffff 4px);border:1px solid rgba(16,36,56,.35);vertical-align:-1px"></span> 无可比核心记录（不代表没有设施；名录在册水库以青色圆圈叠加）。</div></div>';
  }
  $("#legend").innerHTML = h;
}

﻿/* ---------------- 统计图表（折线 / 柱状 / 环形，共 9 张） ---------------- */
const shortProv = n => String(n || "").replace(/(壮族自治区|回族自治区|维吾尔自治区|特别行政区|自治区|省|市)$/, "");
const shortCity = n => String(n || "").replace(/(自治州|地区|市|盟)$/, "");
/* 去掉自治州名里的民族字样：“红河哈尼族彝族自治州”→“红河”，避免柱下标签挤成一团。
   维吾尔/哈萨克/柯尔克孜/蒙古 在州名里可能不带“族”，其余民族只在带“族”时剥离，避免误伤地名。 */
const ETHNIC = /(?:维吾尔|哈萨克|柯尔克孜|蒙古)族?$|(?:塔吉克|乌孜别克|俄罗斯|塔塔尔|鄂温克|鄂伦春|达斡尔|锡伯|裕固|撒拉|东乡|保安|土家|哈尼|傈僳|景颇|拉祜|布朗|布依|仡佬|毛南|仫佬|普米|阿昌|德昂|独龙|基诺|朝鲜|回|藏|壮|苗|侗|瑶|白|傣|彝|黎|畲|水|羌|土|满|京)族$/;
const shortArea = n => {
  let s = shortCity(n);
  for (let i = 0; i < 4 && ETHNIC.test(s); i++) s = s.replace(ETHNIC, "");
  return s || shortCity(n);
};
const trimNm = (x, k = 4) => { x = String(x || ""); return x.length > k ? x.slice(0, k) + "…" : x; };
/* 轴刻度 / 柱顶数值的紧凑写法：大数取整加千分位，小数保留 1–2 位有效数字 */
const numFmt = v => v >= 100 ? Math.round(v).toLocaleString("en-US") : v >= 10 ? (Math.round(v * 10) / 10) : (Math.round(v * 100) / 100);
const TV = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const CH = {grid:TV('--ch-grid'), axis:TV('--ch-axis'), band:TV('--ch-band2'), line:TV('--ch-line'), cum:TV('--ch-cum'), cap:TV('--ch-cap'),
  marker:TV('--ch-marker'), markerLine:TV('--ch-marker-line'), markerText:TV('--ch-marker-text'),
  bar1:TV('--ch-bar1'), bar2:TV('--ch-bar2'), hl:TV('--ch-hl'), hlText:TV('--ch-hl-text'), val:TV('--ch-val'), lab:TV('--ch-lab'),
  inv1:TV('--ch-inv1'), inv2:TV('--ch-inv2'), invVal:TV('--ch-inv-val'),
  city1:TV('--ch-city1'), city2:TV('--ch-city2'), dec1:TV('--ch-dec1'), dec2:TV('--ch-dec2'), zone1:TV('--ch-zone1'), zone2:TV('--ch-zone2'),
  pieOther:TV('--ch-pie-other'), pieText:TV('--ch-pie-text'), pieSub:TV('--ch-pie-sub')};
function chartWindow() {
  const bin = BINS[binIdx] || 2026, prev = binIdx ? BINS[binIdx - 1] : 1948;
  const lastBin = +binIdx === BINS.length - 1 && !incr;
  return { bin, prev, lastBin, from: incr ? prev : 1948, to: bin };
}
/* 按当前数据范围与时间窗取县汇总：末档或 full=true 时取全时段口径 */
function winC(c, full) {
  const w = chartWindow();
  return (full || w.lastBin) ? compsScope(c) : comps(c, w.from, w.to);
}
function winNev(c, full) { return winC(c, full).nev; }
function renderCharts() {
  const sub = $("#chSub");
  if (!sub || !$("#chLine")) return;
  const nm = focusName();
  sub.textContent = (nm ? "聚焦：" + nm : "全国") + " · " +
    (scope === "dated" ? "仅带时间点数据" : "全量数据（含无年份）") + " · 随聚焦 / 类型 / 时间轴联动";
  renderLineChart(); renderCumChart(); renderCapYearChart();
  renderGeoBars("nev"); renderGeoBars("inv");
  renderCityChart(); renderDecadeChart(); renderZoneChart(); renderPieChart();
}
const svgOpen = (CW, H, label) => '<svg viewBox="0 0 ' + CW + " " + H + '" width="' + CW + '" height="' + H + '" role="img" aria-label="' + label + '">';
const paintEmpty = (el, msg) => { el.innerHTML = '<div class="cempty">' + msg + "</div>"; };

/* 年度有年份记录趋势：1949..y1，按设施类型与聚焦范围过滤；年度趋势图与累计图共用一次扫描 */
function annualEvents(y1) {
  const y0 = 1949, ny = y1 - y0 + 1, by = new Array(ny).fill(0);
  let tot = 0;
  for (const c of counties.values()) {
    if (!inFocusAd(c.ad)) continue;
    for (const r of c.yr || []) {
      if (!KSEL.has(r[0])) continue;
      const y = r[1];
      if (y < y0 || y > y1) continue;
      by[y - y0]++; tot++;
    }
  }
  return { y0, ny, by, tot };
}
function renderLineChart() {
  const el = $("#chLine"), lab = $("#chLineN");
  if (!el) return;
  const w = chartWindow();
  /* 所选时段没有有年份记录时回退到 1949—2026 全年份，让折线图始终有内容可读 */
  let y1 = Math.max(1949, w.bin), fell = false;
  let d = annualEvents(y1);
  if (!d.tot && y1 < 2026) { y1 = 2026; d = annualEvents(y1); fell = d.tot > 0; }
  const { y0, ny, by, tot } = d;
  if (lab) lab.textContent = tot ? tot.toLocaleString() + " 条 · " +
    (fell ? "所选时段无记录，显示 1949—2026" : "不含名单列入年") : "不含名单列入年";
  if (!tot) { paintEmpty(el, "当前筛选下没有可统计的有年份记录 · 可放宽设施类型或区域"); return; }
  const CW = Math.max(240, Math.round(el.clientWidth || 320)), H = 146;
  const L = 40, R = 10, T = 12, B = 24, iw = CW - L - R, ih = H - T - B;
  let mx = 1; for (const v of by) if (v > mx) mx = v;
  const X = i => L + (iw * i) / Math.max(1, ny - 1);
  const Y = v => T + ih - (ih * v) / mx;
  const pts = by.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const area = pts + " L" + X(ny - 1).toFixed(1) + " " + (T + ih) + " L" + L + " " + (T + ih) + " Z";
  let g = "";
  for (const t of [0, Math.round(mx / 2), mx]) {
    const y = Y(t).toFixed(1);
    g += '<line x1="' + L + '" x2="' + (CW - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + CH.grid + '" stroke-width="1"/>' +
      '<text x="' + (L - 6) + '" y="' + (+y + 3.5) + '" text-anchor="end" font-size="10" fill="' + CH.axis + '">' + t + "</text>";
  }
  let xg = "";
  [y0, Math.round((y0 + y1) / 2), y1].forEach((yr, i) => {
    xg += '<text x="' + X(yr - y0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? "start" : i === 2 ? "end" : "middle") + '" font-size="10" fill="' + CH.axis + '">' + yr + "</text>";
  });
  let band = "";
  if (incr && w.prev >= y0) {
    const xa = X(Math.max(0, w.prev + 1 - y0)), xb = X(y1 - y0);
    band = '<rect x="' + xa.toFixed(1) + '" y="' + T + '" width="' + Math.max(1, xb - xa).toFixed(1) + '" height="' + ih + '" fill="' + CH.band + '"/>';
  }
  el.innerHTML = svgOpen(CW, H, "有年份记录年度趋势") +
    '<defs><linearGradient id="chArea" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + CH.line + '" stop-opacity=".20"/><stop offset="1" stop-color="' + CH.line + '" stop-opacity=".01"/></linearGradient></defs>' +
    band + g + '<path d="' + area + '" fill="url(#chArea)"/>' +
    '<path d="' + pts + '" fill="none" stroke="' + CH.line + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' + xg + "</svg>";
}
/* 年度序列折线（面积）通用绘制：给定 1949 起的逐年数值。
   opts.marker = 当前时间档年份（画竖线+圆点+数值）；opts.band = 新增模式的高亮时段 */
function drawYearSeries(el, y0, vals, o) {
  const ny = vals.length, y1 = y0 + ny - 1;
  const CW = Math.max(240, Math.round(el.clientWidth || 320)), H = 146;
  const L = 46, R = 10, T = 12, B = 24, iw = CW - L - R, ih = H - T - B;
  let mx = 1e-9; for (const v of vals) if (v > mx) mx = v;
  const f = o.fmt || numFmt, col = o.color || CH.line;
  const X = i => L + (iw * i) / Math.max(1, ny - 1);
  const Y = v => T + ih - (ih * v) / mx;
  const pts = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const area = pts + " L" + X(ny - 1).toFixed(1) + " " + (T + ih) + " L" + L + " " + (T + ih) + " Z";
  let g = "";
  for (const t of [0, mx / 2, mx]) {
    const y = Y(t).toFixed(1);
    g += '<line x1="' + L + '" x2="' + (CW - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + CH.grid + '" stroke-width="1"/>' +
      '<text x="' + (L - 6) + '" y="' + (+y + 3.5) + '" text-anchor="end" font-size="10" fill="' + CH.axis + '">' + f(t) + "</text>";
  }
  let xg = "";
  [y0, Math.round((y0 + y1) / 2), y1].forEach((yr, i) => {
    xg += '<text x="' + X(yr - y0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? "start" : i === 2 ? "end" : "middle") + '" font-size="10" fill="' + CH.axis + '">' + yr + "</text>";
  });
  let over = "";
  if (o.band && o.band.lastBin === false) {
    const a = Math.max(0, o.band.from - y0), b = Math.min(ny - 1, o.band.to - y0);
    if (b >= a) over += '<rect x="' + X(a).toFixed(1) + '" y="' + T + '" width="' + Math.max(1, X(b) - X(a)).toFixed(1) + '" height="' + ih + '" fill="' + CH.band + '"/>';
  }
  if (o.marker != null && o.marker >= y0 && o.marker <= y1 && !(o.skipZeroMarker && !(vals[Math.min(ny - 1, Math.max(0, o.marker - y0))] > 0))) {
    const i = Math.min(ny - 1, Math.max(0, o.marker - y0)), x = X(i), y = Y(vals[i]);
    const right = x + 4 < CW - R - 34;
    /* 靠右端时标签放到点下方（曲线以内的空白），并加底色描边，确保不压线 */
    const ly = right ? Math.max(T + 11, y - 6) : Math.min(T + ih - 5, y + 14);
    over += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + (T + ih) + '" stroke="' + CH.markerLine + '" stroke-width="1" stroke-dasharray="3 3"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.8" fill="' + CH.line + '"/>' +
      '<text x="' + (right ? x + 5 : x - 5).toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + (right ? "start" : "end") + '" font-size="9.5" fill="' + CH.line + '" font-weight="600" style="paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round">' + f(vals[i]) + "</text>";
  }
  const gid = "yl" + el.id;
  el.innerHTML = svgOpen(CW, H, o.aria || "年度序列") +
    '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + col + '" stop-opacity=".2"/><stop offset="1" stop-color="' + col + '" stop-opacity=".01"/></linearGradient></defs>' +
    g + over + '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
    '<path d="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>' + xg + "</svg>";
}
function renderCumChart() {
  const el = $("#chCum"), lab = $("#chCumN");
  if (!el) return;
  const d = annualEvents(2026);
  if (!d.tot) { if (lab) lab.textContent = "不含名单列入年"; paintEmpty(el, "当前筛选下没有可统计的有年份记录"); return; }
  const cum = []; let acc = 0;
  for (const v of d.by) { acc += v; cum.push(acc); }
  if (lab) lab.textContent = "累计 " + acc.toLocaleString("en-US") + " 次 · 1949—2026";
  drawYearSeries(el, 1949, cum, { aria: "累计有年份记录", marker: chartWindow().bin, band: chartWindow(), color: CH.cum });
}
function renderCapYearChart() {
  const el = $("#chCap"), lab = $("#chCapN");
  if (!el) return;
  /* 已披露库容按年度合计：同一设施同一年多条记录取最大披露值（与县指数口径一致） */
  const best = new Map();
  for (const c of counties.values()) {
    if (!inFocusAd(c.ad)) continue;
    for (const r of c.yr || []) {
      if (!KSEL.has(r[0])) continue;
      const y = r[1], v = +r[5] || 0;
      if (y < 1949 || y > 2026 || v <= 0) continue;
      const k = y + "|" + r[2];
      if (!(best.get(k) >= v)) best.set(k, v);
    }
  }
  const vals = new Array(2026 - 1949 + 1).fill(0); let tot = 0;
  for (const [k, v] of best) { vals[+k.slice(0, 4) - 1949] += v; tot += v; }
  if (!tot) { if (lab) lab.textContent = "未披露库容"; paintEmpty(el, "当前筛选下没有带年份的库容披露"); return; }
  if (lab) lab.textContent = "已披露 " + numFmt(tot) + " 亿m³ · 按年度去重";
  drawYearSeries(el, 1949, vals, { aria: "年度披露库容", marker: chartWindow().bin, skipZeroMarker: true, color: CH.cap });
}
/* 柱状图通用绘制：rows = [{nm, lab?, v, on?}]；on=true 用金色高亮（聚焦县） */
function drawBars(el, rows, o) {
  o = o || {};
  const CW = Math.max(230, Math.round(el.clientWidth || 300)), H = 146;
  const L = 34, R = 8, T = 20, B = 26, iw = CW - L - R, ih = H - T - B;
  const mx = Math.max(1e-9, ...rows.map(r => r.v));
  const slot = iw / rows.length, bw = Math.min(36, slot * 0.56);
  const f = o.fmt || numFmt, gid = "bg" + el.id, gc = o.colors || [CH.bar1, CH.bar2], col = o.color || ("url(#" + gid + ")");
  let g = "";
  /* 顶端网格线不标数字：柱顶已写具体值，左上再标一次最大值会紧挨着第一根柱的数值 */
  for (const fr of [0, .5, 1]) {
    const y = T + ih - ih * fr;
    g += '<line x1="' + L + '" x2="' + (CW - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + CH.grid + '"/>' +
      (fr < 1 ? '<text x="' + (L - 5) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" fill="' + CH.axis + '">' + f(mx * fr) + "</text>" : "");
  }
  rows.forEach((r, i) => {
    const x = L + slot * i + (slot - bw) / 2, h = r.v > 0 ? Math.max(2, ih * r.v / mx) : 0, y = T + ih - h;
    const on = !!r.on;
    if (h) g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' +
      (on ? CH.hl : col) + '"><title>' + esc(r.full || r.nm) + " · " + f(r.v) + " " + esc(o.unit || "") + "</title></rect>";
    if (r.v) g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle" font-size="9.5" fill="' + (on ? CH.hlText : (o.valColor || CH.val)) + '">' + f(r.v) + "</text>";
    g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="' + (on ? CH.hlText : (o.labColor || CH.lab)) + '"' + (on ? ' font-weight="600"' : "") + ">" + esc(r.lab || trimNm(r.nm, 4)) + "</text>";
  });
  el.innerHTML = svgOpen(CW, H, o.aria || "柱状图") +
    '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + gc[0] + '"/><stop offset="1" stop-color="' + gc[1] + '"/></linearGradient></defs>' + g + "</svg>";
}
/* 地理层级柱状：全国比省 → 省聚焦比地市 → 市聚焦比县域（本县金色）。metric = nev | inv */
const GEO_METRIC = {
  nev: { lab: "#chBarLab", cnt: "#chBarN", unit: "条有年份记录", cntDefault: "有年份记录（条）· 当前时段",
    titles: ["省级对比（前 8）", "地级市对比（前 8）", "同市县域对比（金色=本县）", "县域对比（前 8）"] },
  inv: { lab: "#chBarInvLab", cnt: "#chBarInvN", unit: "亿元已披露投资", cntDefault: "已披露投资（亿元）· 当前时段",
    titles: ["省级披露投资（前 8）", "地级市披露投资（前 8）", "同市县域披露投资（金色=本县）", "县域披露投资（前 8）"] }
};
function renderGeoBars(metric) {
  const cfg = GEO_METRIC[metric], el = $(metric === "nev" ? "#chBar" : "#chBarInv");
  const lab = $(cfg.lab), cnt = $(cfg.cnt);
  if (!el) return;
  let title = cfg.titles[0];
  const build = full => {
    const v = c => winC(c, full)[metric];
    let rows = [];
    if (!focus.pvAd) {
      title = cfg.titles[0];
      const m = new Map(), nm = {};
      (W.provs || []).forEach(p => { nm[+p.pad] = shortProv(p.name); });
      for (const c of counties.values()) { const k = pvOf(c.ad); m.set(k, (m.get(k) || 0) + v(c)); }
      rows = [...m.entries()].map(([ad, x]) => ({ nm: nm[ad] || String(ad), v: x, ad }));
    } else if (!focus.ctAd) {
      title = cfg.titles[1];
      const m = new Map(), nm = new Map();
      for (const c of counties.values()) {
        if (pvOf(c.ad) !== focus.pvAd) continue;
        const k = ctOf(c.ad);
        if (c.ct) nm.set(k, c.ct);
        m.set(k, (m.get(k) || 0) + v(c));
      }
      rows = [...m.entries()].map(([ad, x]) => {
        const fn = nm.get(ad) || String(ad);
        return { nm: fn, lab: trimNm(shortArea(fn), 4), v: x, ad };
      });
    } else {
      title = focus.ad ? cfg.titles[2] : cfg.titles[3];
      rows = [...counties.values()].filter(c => ctOf(c.ad) === focus.ctAd).map(c => ({ nm: c.nm, v: v(c), ad: c.ad }));
    }
    rows.sort((a, b) => b.v - a.v);
    rows = rows.slice(0, 8);
    if (focus.ad && !rows.some(r => r.ad === focus.ad) && counties.get(focus.ad)) {
      const me = counties.get(focus.ad);
      rows = rows.slice(0, 7).concat([{ nm: me.nm, v: v(me), ad: me.ad }]);
    }
    return rows;
  };
  let rows = build(false), fell = false;
  const any = rr => rr.some(r => r.v > 0.0001);
  if (!rows.length || !any(rows)) {
    const alt = build(true);
    if (any(alt)) { rows = alt; fell = true; }
  }
  if (lab) lab.textContent = "柱状图 · " + title;
  if (cnt) cnt.textContent = fell ? cfg.cntDefault.replace("当前时段", "所选时段无记录，显示 1949—2026") : cfg.cntDefault;
  if (!rows.length || !any(rows)) {
    paintEmpty(el, metric === "nev" ? (rows.length ? "当前筛选下暂无可统计的有年份记录" : "无可比区域") : "当前筛选下暂无披露投资");
    return;
  }
  rows.forEach(r => { r.on = !!(focus.ad && r.ad === focus.ad); });
  drawBars(el, rows, { aria: title, unit: cfg.unit, fmt: metric === "inv" ? numFmt : undefined,
    colors: metric === "inv" ? [CH.inv1, CH.inv2] : undefined, valColor: metric === "inv" ? CH.invVal : undefined });
}
/* 全国地级市 Top 8（有年份记录）：不随聚焦改变，提供「省 → 市 → 县」之外的独立视角 */
function renderCityChart() {
  const el = $("#chCity"), cnt = $("#chCityN");
  if (!el) return;
  const build = full => {
    const m = new Map(), nm = new Map();
    for (const c of counties.values()) {
      if (!c.ct) continue;
      const k = ctOf(c.ad);
      nm.set(k, c.ct);
      m.set(k, (m.get(k) || 0) + winNev(c, full));
    }
    return [...m.entries()].map(([ad, v]) => { const fn = nm.get(ad) || String(ad); return { nm: fn, lab: trimNm(shortArea(fn), 4), v, ad }; })
      .sort((a, b) => b.v - a.v).slice(0, 8);
  };
  let rows = build(false), fell = false;
  if (!rows.length || !rows.some(r => r.v > 0)) {
    const alt = build(true);
    if (alt.some(r => r.v > 0)) { rows = alt; fell = true; }
  }
  if (cnt) cnt.textContent = fell ? "有年份记录（条）· 所选时段无记录，显示 1949—2026" : "有年份记录（条）· 当前时段";
  if (!rows.length || !rows.some(r => r.v > 0)) { paintEmpty(el, "当前筛选下暂无可统计的有年份记录"); return; }
  drawBars(el, rows, { aria: "地级市对比（全国）", unit: "条有年份记录", colors: [CH.city1, CH.city2] });
}
/* 年代分布：全部年份（含 1949 及以前），不受时间窗影响，便于看长周期节奏 */
function renderDecadeChart() {
  const el = $("#chDec"), lab = $("#chDecN");
  if (!el) return;
  const defs = ["≤1949", "1950s", "1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"];
  const cnt = defs.map(() => 0); let tot = 0;
  for (const c of counties.values()) {
    if (!inFocusAd(c.ad)) continue;
    for (const r of c.yr || []) {
      if (!KSEL.has(r[0])) continue;
      const y = r[1];
      const i = y < 1950 ? 0 : Math.min(8, Math.floor(y / 10) - 194);
      if (i < 0 || i > 8) continue;
      cnt[i]++; tot++;
    }
  }
  if (lab) lab.textContent = tot ? "有年份记录 " + tot.toLocaleString("en-US") + " 条 · 全部年份（含 1949 前）" : "";
  if (!tot) { paintEmpty(el, "当前筛选下没有可统计的有年份记录"); return; }
  drawBars(el, defs.map((d, i) => ({ nm: d, lab: d, v: cnt[i] })), { aria: "年代分布", unit: "条有年份记录", colors: [CH.dec1, CH.dec2] });
}
/* 干湿分区：按县城年降水量 <200 / 200–400 / 400–800 / ≥800 mm 汇总有年份记录 */
function renderZoneChart() {
  const el = $("#chZone"), cnt = $("#chZoneN");
  if (!el) return;
  const BANDS = [["<200", 0, 200], ["200–400", 200, 400], ["400–800", 400, 800], ["≥800", 800, 1e9]];
  const build = full => {
    const v = BANDS.map(() => 0); let miss = 0;
    for (const c of counties.values()) {
      if (!inFocusAd(c.ad)) continue;
      const n = winNev(c, full);
      if (!n) continue;
      if (c.mm == null) { miss += n; continue; }
      let i = BANDS.findIndex(b => c.mm >= b[1] && c.mm < b[2]);
      if (i < 0) i = c.mm < 0 ? 0 : BANDS.length - 1;
      v[i] += n;
    }
    return { v, miss };
  };
  let d = build(false), fell = false;
  if (!d.v.some(x => x > 0) && !d.miss) {
    const alt = build(true);
    if (alt.v.some(x => x > 0) || alt.miss) { d = alt; fell = true; }
  }
  const tot = d.v.reduce((a, b) => a + b, 0) + d.miss;
  if (cnt) cnt.textContent = fell ? "有年份记录（条）· 所选时段无记录，显示 1949—2026" : "有年份记录（条）· 按县城年降水量";
  if (!tot) { paintEmpty(el, "当前筛选下暂无可统计的有年份记录"); return; }
  const rows = BANDS.map((b, i) => ({ nm: b[0] + " mm", lab: b[0], v: d.v[i] }));
  if (d.miss) rows.push({ nm: "未披露", lab: "未披露", v: d.miss });
  drawBars(el, rows, { aria: "干湿分区有年份记录", unit: "条有年份记录", colors: [CH.zone1, CH.zone2] });
}
function renderPieChart() {
  const el = $("#chPie"), cnt = $("#chPieN");
  if (!el) return;
  const m = new Map();
  let tot = 0;
  for (const c of counties.values()) {
    if (!inFocusAd(c.ad)) continue;
    const kc = kindCounts(c);
    for (const k in kc) {
      if (!KSEL.has(k)) continue;
      const v = kc[k]; if (!v) continue;
      m.set(k, (m.get(k) || 0) + v); tot += v;
    }
  }
  if (cnt) cnt.textContent = tot ? (scope === "dated"
    ? "有年份设施 " + tot.toLocaleString() + " 座 · 仅带时间点"
    : "去重设施 " + tot.toLocaleString() + " 座 · 全部已收录") : "去重设施 · 全部已收录";
  if (!tot) { el.innerHTML = '<div class="cempty">当前范围与筛选下暂无设施</div>'; return; }
  const rows = [...m.entries()].sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, 6);
  const rest = rows.slice(6).reduce((a, x) => a + x[1], 0);
  if (rest) top.push(["其他类型", rest]);
  const S = 122, C = S / 2, r = 41, sw = 17, len = 2 * Math.PI * r;
  let off = 0, g = "";
  for (const [k, v] of top) {
    const frac = v / tot, dash = Math.max(0, frac * len - 1.6);
    g += '<circle cx="' + C + '" cy="' + C + '" r="' + r + '" fill="none" stroke="' + (k === "其他类型" ? CH.pieOther : kindCol(k)) +
      '" stroke-width="' + sw + '" stroke-dasharray="' + dash.toFixed(2) + " " + len.toFixed(2) + '" stroke-dashoffset="' + (-off * len).toFixed(2) +
      '" transform="rotate(-90 ' + C + " " + C + ')"><title>' + esc(k) + " · " + v.toLocaleString() + " 座</title></circle>";
    off += frac;
  }
  const lg = top.map(([k, v]) => '<div class="plr"><i style="background:' + (k === "其他类型" ? CH.pieOther : kindCol(k)) + '"></i><span>' +
    esc(k) + "</span><em>" + (100 * v / tot).toFixed(1) + "%</em></div>").join("");
  el.innerHTML = '<div class="pieWrap"><svg viewBox="0 0 ' + S + " " + S + '" width="' + S + '" height="' + S + '" role="img" aria-label="设施类型构成">' + g +
    '<text x="' + C + '" y="' + (C - 1) + '" text-anchor="middle" font-size="15" font-weight="600" fill="' + CH.pieText + '">' +
    (tot >= 10000 ? (tot / 10000).toFixed(1) + "万" : tot.toLocaleString()) + "</text>" +
    '<text x="' + C + '" y="' + (C + 13) + '" text-anchor="middle" font-size="8.5" fill="' + CH.pieSub + '">座设施</text></svg>' +
    '<div class="pieLg">' + lg + "</div></div>";
}

/* ---------------- 控件 ---------------- */
/* 顶栏 5 项 KPI 随数据范围切换：默认「仅带时间点」只报有年份设施/事件，切到全量才报总记录数 */
let kpiCache = {}, kpiShown = "";
function scopeKpis(sc) {
  if (kpiCache[sc]) return kpiCache[sc];
  if (sc === "dated") {
    /* 独立于设施类型筛选（与全量口径的顶栏汇总一致，始终是全部类型的有年份记录合计）；
       也不能用 comps()：initUI 首次填 KPI 时 KSEL 还没灌入。 */
    let n = 0, nev = 0, inv = 0, big = 0, cty = 0;
    for (const c of counties.values()) {
      const facs = new Map();
      for (const a of c.yr || []) {
        nev++;
        const f = facs.get(a[2]) || { big: 0, inv: 0 };
        f.big = Math.max(f.big, a[3]); f.inv = Math.max(f.inv, a[4] || 0);
        facs.set(a[2], f);
      }
      if (!facs.size) continue;
      cty++; n += facs.size;
      for (const f of facs.values()) { big += f.big; inv += f.inv; }
    }
    kpiCache[sc] = [kpi(n.toLocaleString("en-US"), "有年份设施 座", 1),
      kpi(nev.toLocaleString("en-US"), "有年份记录 条", 0,
        "有年份记录：来源原文有明确年份的建设 / 扩建 / 除险加固 / 降等报废 / 拆除 / 垮坝等事件记录数（按设施+年份+动作去重）；年度除险加固名单的列入年不计入。"),
      kpi(cty.toLocaleString("en-US"), "有记录县级单元"),
      kpi(Math.round(inv).toLocaleString("en-US"), "披露投资 亿元"),
      kpi(big.toLocaleString("en-US"), "已披露大型 座")];
  } else {
    const SM = W.summary || {};
    kpiCache[sc] = [kpi(((SM.n_core || totRec()) + "").replace(/\B(?=(\d{3})+$)/g, ","), "条建设/事件记录", 1),
      kpi(counties.size, "县级单元"),
      kpi((SM.n_inv || 0).toLocaleString(), "名录在册水库", 1),
      kpi(Math.round([...counties.values()].reduce((a, c) => a + (c.inv || 0), 0)).toLocaleString(), "披露投资 亿元"),
      /* 单位写「座」不写「条」：库容/投资/大型判定按「县内同名同坝类只算一座」聚合。 */
      kpi([...counties.values()].reduce((a, c) => a + (c.big || 0), 0), "已披露大型 座")];
  }
  return kpiCache[sc];
}
function initUI() {
  kpiShown = scope;
  $("#kpis").innerHTML = scopeKpis(scope).join("");

  $("#modes").innerHTML = MODES.map(([k, t, d]) => {
    const sw = k === "i" ? "linear-gradient(135deg," + IRAMP[1] + "," + IRAMP[5] + ")" :
      k === "k" ? "conic-gradient(" + ["#2f7d8c", "#1f4e79", "#c98b2e", "#8a8a8a", "#2f7d8c"] + ")" :
        "linear-gradient(135deg,#c9905a,#84b073,#3f8fb8)";
    return '<button class="mode' + (k === mode ? " on" : "") + '" data-m="' + k + '"><span class="sw" style="background:' +
      sw + '"></span><span><span class="mt">' + t + '</span><span class="md">' + d + "</span></span></button>";
  }).join("");
  $("#modes").onclick = e => {
    const b = e.target.closest(".mode"); if (!b) return;
    mode = b.dataset.m;
    [...$("#modes").children].forEach(x => x.classList.toggle("on", x === b));
    recolor();
  };

  const seg = $("#scopeSeg");
  if (seg) seg.onclick = e => {
    const b = e.target.closest(".segb"); if (!b) return;
    setScope(b.dataset.s);
  };
  const vseg = $("#viewSeg");
  if (vseg) vseg.onclick = e => {
    const b = e.target.closest(".segb"); if (!b) return;
    setViewMode(b.dataset.v);
  };

  const allK = new Map();
  for (const c of counties.values()) for (const k in (c.ks || {})) allK.set(k, (allK.get(k) || 0) + c.ks[k][0]);
  const kk = [...allK.entries()].sort((a, b) => b[1] - a[1]);
  kk.forEach(([k]) => KSEL.add(k));
  $("#kinds").innerHTML = kk.map(([k, n]) =>
    '<button class="chip on" data-k="' + k + '"><i class="dot" style="background:' + kindCol(k) +
    '"></i>' + k + ' <span style="color:#61768a">' + n.toLocaleString() + "</span></button>").join("");
  $("#kinds").onclick = e => {
    const b = e.target.closest(".chip"); if (!b) return;
    const k = b.dataset.k;
    if (KSEL.has(k)) { KSEL.delete(k); b.classList.replace("on", "off"); }
    else { KSEL.add(k); b.classList.replace("off", "on"); }
    syncKindSel(); recolor();
  };
  $("#btnKindAll").onclick = () => { KSEL = new Set(allK.keys()); [...$("#kinds").children].forEach(x => x.classList.add("on")); syncKindSel(); recolor(); };
  $("#btnKindNone").onclick = () => { KSEL = new Set(); [...$("#kinds").children].forEach(x => x.classList.remove("on")); syncKindSel(); recolor(); };

  const r = $("#tlRange");
  /* binIdx 必须是数字：input.max 读回来是字符串，一旦直接赋给 binIdx，后面所有
     `binIdx === BINS.length - 1` 严格比较恒为 false，末档（累计）判定就失效。 */
  r.max = Math.max(0, BINS.length - 1); r.value = binIdx = +r.max;
  // 首屏标签原本只吃 HTML 里写死的字符串：滑块已经在 2026 档，标签却写「1949—2025」。
  // 接线时立刻按当前档刷一次，别让读者以为数据少采了一年。
  setYearLbl();
  /* 拖动时间轴 / 播放 / 勾选新增都会切回「时间线」视图（全时段视图是固定累计）；
     rAF 合并同一帧里的多次 input，拖起来不发涩。 */
  let tlRaf = 0;
  r.oninput = () => {
    binIdx = +r.value;
    if (viewMode !== "timeline") viewMode = "timeline";
    setYearLbl();
    if (tlRaf) return;
    tlRaf = requestAnimationFrame(() => { tlRaf = 0; recolor(); });
  };
  let playing = null;
  const setPlay = on => {
    const b = $("#btnPlay"); b.textContent = on ? "❚❚ 暂停" : "▶ 播放"; b.classList.toggle("on", on);
  };
  $("#btnPlay").onclick = () => {
    if (playing) { clearInterval(playing); playing = null; setPlay(false); return; }
    viewMode = "timeline"; binIdx = 0; r.value = 0; setPlay(true); setYearLbl(); recolor();
    playing = setInterval(() => {
      binIdx++; if (binIdx > +r.max) binIdx = 0;
      r.value = binIdx; setYearLbl(); recolor();
    }, 900);
  };
  $("#ckIncr").onchange = e => {
    incr = e.target.checked;
    if (viewMode !== "timeline") viewMode = "timeline";
    setYearLbl(); recolor();
  };
  $("#ckZone").onchange = e => {
    zoneDisc = e.target.checked;
    /* 干湿分区在 px / f 模式要换用离散分区栅格并重绘降水场瓦片（原先只换图例，底图没反应） */
    if (layers.field && (mode === "px" || mode === "f")) layers.field.redraw();
    recolor(); drawOvState();
  };
  $("#ckProj").onchange = e => e.target.checked ? showOverlay("proj") : hideOverlay("proj");
  $("#ckRiver").onchange = e => {
    if (!layers.river) { drawOvState(); return; }
    e.target.checked ? layers.river.addTo(map) : map.removeLayer(layers.river);
    drawOvState();
  };
  $("#ckEvent").onchange = e => e.target.checked ? showOverlay("event") : hideOverlay("event");
  $("#ckInv").onchange = e => e.target.checked ? showInv() : hideInv();
  $("#ckLabels").onchange = e => e.target.checked ? showLabels() : hideLabels();
  drawOvState();

  syncFocusUI();
  /* 级联下拉：选省 / 市 也直接打开对应的汇总侧边栏（原来只有选县才有） */
  $("#provSel").onchange = e => {
    const v = +e.target.value || 0;
    if (v) setFocus({ pvAd: v }, { drawerPv: true });
    else { closeDrawer(); setFocus({}); }
  };
  $("#citySel").onchange = e => {
    const v = +e.target.value || 0;
    if (v) setFocus({ pvAd: focus.pvAd, ctAd: v }, { drawerCity: true });
    else { closeDrawer(); setFocus({ pvAd: focus.pvAd }); }
  };
  $("#countySel").onchange = e => {
    const ad = +e.target.value || 0;
    if (ad) setFocus({ ad }, { drawer: true });
    else { closeDrawer(); setFocus({ pvAd: focus.pvAd, ctAd: focus.ctAd }); }
  };
  $("#btnFocusReset").onclick = () => { closeDrawer(); setFocus({}); };
  const fr = $("#fchipReset");
  if (fr) fr.onclick = () => { closeDrawer(); setFocus({}); };
  if (window.WQStock) window.WQStock.render($("#stock"));

  /* 侧边栏：可整栏隐藏 / 展开（记忆偏好），栏内四个面板用顶部标签切换（记忆所选标签） */
  const railEl = $("#rail"), btnRail = $("#btnRail"), railHide = $("#railHide"), shellEl = $("#shell");
  function setRailHidden(hidden, persist = true) {
    shellEl.classList.toggle("rail-min", hidden);
    if (btnRail) {
      btnRail.setAttribute("aria-expanded", String(!hidden));
      btnRail.classList.toggle("on", !hidden);
      btnRail.title = hidden ? "显示侧栏" : "隐藏侧栏";
    }
    if (persist) { try { localStorage.setItem("wqdRailHidden", hidden ? "1" : "0"); } catch (e) {} }
    if (typeof map !== "undefined" && map) {
      setTimeout(() => map.invalidateSize({ animate: false }), 40);
      setTimeout(() => map.invalidateSize({ animate: false }), 320);
    }
  }
  if (btnRail) btnRail.onclick = () => setRailHidden(!shellEl.classList.contains("rail-min"));
  if (railHide) railHide.onclick = () => setRailHidden(true);
  let railHiddenSaved = false;
  try { railHiddenSaved = localStorage.getItem("wqdRailHidden") === "1"; } catch (e) {}
  setRailHidden(railHiddenSaved, false);

  const railTabs = [...document.querySelectorAll(".rtab")];
  const railPanes = [...document.querySelectorAll("#rail .rpane")];
  function showRailPane(name, persist = true) {
    if (!railTabs.some(b => b.dataset.pane === name)) name = "color";
    railTabs.forEach(b => {
      const on = b.dataset.pane === name;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    railPanes.forEach(p => {
      const on = p.dataset.pane === name;
      p.hidden = !on;
      p.classList.toggle("on", on);
    });
    if (persist) { try { localStorage.setItem("wqdRailPane", name); } catch (e) {} }
    if (railEl) railEl.scrollTop = 0;
  }
  railTabs.forEach((b, i) => {
    b.onclick = () => showRailPane(b.dataset.pane);
    b.onkeydown = e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = railTabs[(i + (e.key === "ArrowRight" ? 1 : -1) + railTabs.length) % railTabs.length];
      next.focus();
      showRailPane(next.dataset.pane);
    };
  });
  let savedPane = "color";
  try { savedPane = localStorage.getItem("wqdRailPane") || "color"; } catch (e) {}
  showRailPane(savedPane, false);

  /* 搜索：县 / 区（按记录数排序）+ 地级市 / 省（直接聚焦），支持 ↑↓ 选择、Enter 确认、Esc 关闭。
     原来只匹配县名，输入「湖南」「长沙」只会得到一句「未匹配到县级单元」。 */
  const idx = [...counties.values()].map(c => ({ ad: c.ad, nm: c.nm || "", pv: c.pv || "", ct: c.ct || "", n: c.n || 0 }));
  const provIdx = (W.provs || []).map(p => ({ pvAd: +p.pad, nm: p.name }));
  const cityIdx = new Map();
  for (const c of counties.values()) if (c.ct) cityIdx.set(ctOf(c.ad), { ct: c.ct, pv: c.pv || "" });
  const countySub = x => x.pv + (x.ct && x.ct !== x.pv && x.ct !== x.nm ? " · " + x.ct : "") + " · " + x.n + " 座";
  const box = $("#hits");
  let hitRows = [], hitAct = 0;
  const closeHits = () => { box.classList.remove("on"); hitRows = []; };
  const drawHits = () => {
    box.innerHTML = hitRows.map((h, i) => '<div data-i="' + i + '" data-kind="' + h.kind + '" data-v="' + h.v + '"' +
      (i === hitAct ? ' class="act"' : "") + ">" + esc(h.nm) + "<span>" + esc(h.sub) + "</span></div>").join("");
    box.classList.add("on");
  };
  const pickHit = el => {
    if (!el) return;
    const h = hitRows[+el.dataset.i]; if (!h) return;
    closeHits(); $("#q").value = "";
    if (h.kind === "c") focusCounty(h.v);
    else if (h.kind === "ct") setFocus({ ctAd: h.v }, { drawerCity: true });
    else setFocus({ pvAd: h.v }, { drawerPv: true });
  };
  const runSearch = raw => {
    const v = String(raw || "").trim();
    if (!v) { closeHits(); return; }
    const rows = [];
    const add = h => { if (rows.length < 12 && !rows.some(r => r.kind === h.kind && r.v === h.v)) rows.push(h); };
    for (const p of provIdx) if (p.nm.indexOf(v) >= 0 || (v.length >= 2 && p.nm.slice(0, -1).indexOf(v) >= 0)) add({ kind: "p", v: p.pvAd, nm: p.nm, sub: "全省 · 点击聚焦" });
    for (const [ad, o] of cityIdx) if (o.ct.indexOf(v) >= 0) add({ kind: "ct", v: ad, nm: o.ct, sub: o.pv + " · 点击聚焦" });
    const hitC = idx.filter(x => x.nm.indexOf(v) >= 0).sort((a, b) => (b.nm.indexOf(v) === 0) - (a.nm.indexOf(v) === 0) || b.n - a.n);
    for (const x of hitC) add({ kind: "c", v: x.ad, nm: x.nm, sub: countySub(x) });
    hitRows = rows; hitAct = 0;
    if (!rows.length) { box.innerHTML = '<div class="none">未匹配到县 / 市 / 省</div>'; box.classList.add("on"); return; }
    drawHits();
  };
  $("#q").oninput = e => runSearch(e.target.value);
  $("#q").onkeydown = e => {
    if (!hitRows.length) { if (e.key === "Escape") closeHits(); return; }
    if (e.key === "ArrowDown") { hitAct = (hitAct + 1) % hitRows.length; drawHits(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { hitAct = (hitAct - 1 + hitRows.length) % hitRows.length; drawHits(); e.preventDefault(); }
    else if (e.key === "Enter") { e.preventDefault(); pickHit(box.querySelector(".act")); }
    else if (e.key === "Escape") { closeHits(); e.target.blur(); }
  };
  box.onclick = ev => { const d = ev.target.closest("[data-i]"); if (d) pickHit(d); };
  document.addEventListener("click", ev => { if (!ev.target.closest("#search")) closeHits(); });
  $("#q").onfocus = () => { if ($("#q").value.trim() && hitRows.length) box.classList.add("on"); else if ($("#q").value.trim()) runSearch($("#q").value); };

  $("#btnAbout").onclick = () => { $("#aboutBody").innerHTML = aboutHTML(); $("#about").hidden = false; };
  $("#aboutClose").onclick = () => $("#about").hidden = true;
  $("#about").onclick = e => { if (e.target.id === "about") $("#about").hidden = true; };
  $("#btnFull").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  $("#drawerClose").onclick = closeDrawer;
  /* 抽屉内下钻 / 返回：县行 → 县抽屉；市行或面包屑 → 市级汇总抽屉；省面包屑 → 省级汇总抽屉 */
  const db = $("#drawerBody");
  if (db) db.onclick = e => {
    const el = e.target.closest("[data-jump]"); if (!el) return;
    const ad = +el.dataset.ad || 0; if (!ad) return;
    e.preventDefault();
    const j = el.dataset.jump;
    if (j === "ad") setFocus({ ad }, { drawer: true });
    else if (j === "ct") setFocus({ ctAd: ad }, { drawerCity: true });
    else setFocus({ pvAd: ad }, { drawerPv: true });
  };
  /* 地图左上角标签里的「省/市/县明细」按钮：一键打开当前聚焦层级的侧边栏 */
  const md = $("#mlabDetail");
  if (md) md.onclick = () => {
    if (!focus.pvAd) return;
    if (focus.ad) openDrawer(focus.ad);
    else if (focus.ctAd) openRegionDrawer("ct");
    else openRegionDrawer("pv");
  };
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeDrawer(); $("#about").hidden = true; } });
}
/* 数值一律加千分位：表头里「39,996」和「2872」并排出现时，缺分隔符的那一格
   看起来像还没渲染完。传字符串的（已自行 toLocaleString）保持原样。 */
const kpi = (v, l, acc, tip) => '<div class="kpi' + (acc ? " acc" : "") + '"' +
  (tip ? ' title="' + esc(tip) + '"' : "") + '><b>' +
  (typeof v === "number" ? v.toLocaleString("en-US") : v) + "</b><i>" + l + "</i></div>";
function syncKindSel() { $("#kindSel").textContent = KSEL.size ? "(" + KSEL.size + "类)" : "(未选)"; }

/* ---------------- 叠加层 ---------------- */
async function ensureDetail() {
  if (detailLoaded) return;
  await queue((W.provs || []).map(p => () => loadScript("data/d_" + p.pad + ".js")), 8);
  detailLoaded = true;
}
/* 叠加层状态直接回显在勾选项下方：正在加载 / 0 处可显示 / 县名需放大 / 干湿分区已离散化，
   勾选任何一项都有可见反馈（原先无回显、空范围或需放大时看起来像点了没反应）。 */
const ovInfo = { proj: null, event: null, inv: null, invCty: 0, lbl: null };
const ovBusy = { proj: false, event: false };
const ovById = { proj: "#ckProj", event: "#ckEvent" };
function drawOvState() {
  const el = $("#ovState"); if (!el) return;
  const rows = [];
  const proj = $("#ckProj"), ev = $("#ckEvent"), inv = $("#ckInv"), lbl = $("#ckLabels"), zone = $("#ckZone"), riv = $("#ckRiver");
  if (proj && proj.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#b4531f"></i><span>重大工程气泡：' +
    (ovBusy.proj ? "正在加载逐条明细…" : ovInfo.proj == null ? "—" : ovInfo.proj ? "<b>" + ovInfo.proj.toLocaleString() + "</b> 处 · 圆越大披露投资越高" : "当前范围内没有带披露投资的项目点") + "</span></div>");
  if (ev && ev.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#14857c"></i><span>除险 / 事件点：' +
    (ovBusy.event ? "正在加载逐条明细…" : ovInfo.event == null ? "—" : ovInfo.event ? "<b>" + ovInfo.event.toLocaleString() + "</b> 处 · <i class=\"ovc\" style=\"background:#b07a1c\"></i>加固 <i class=\"ovc\" style=\"background:#b23a30\"></i>拆除·报废 <i class=\"ovc\" style=\"background:#14857c\"></i>其他" : "当前范围内没有除险 / 拆除 / 调水等事件点") + "</span></div>");
  if (inv && inv.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#2fbfa0"></i><span>名录在册水库：' +
    (ovInfo.inv == null ? "—" : ovInfo.inv ? "<b>" + ovInfo.inv.toLocaleString() + "</b> 座 / " + ovInfo.invCty + " 县 · 圆越大座数越多" : "当前范围没有在册名录（仅少数省公开）") + "</span></div>");
  if (lbl && lbl.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#1b2833"></i><span>县名标注：' +
    (ovInfo.lbl && ovInfo.lbl.n ? "当前显示 <b>" + ovInfo.lbl.n + "</b> 个县名" : "全国视图下放大到省级（或先聚焦某省 / 市 / 县、调高地图缩放）后自动显示") + "</span></div>");
  if (zone && zone.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#79c68c"></i><span>干湿分区：降水底图已按 200 / 400 / 800 mm 离散着色（连续降水场 → 干湿四区）</span></div>');
  if (riv && !riv.checked) rows.push('<div class="ovr"><i class="ovd" style="background:#7c9a86"></i><span>河流水系：已隐藏</span></div>');
  el.innerHTML = rows.join("");
  el.hidden = !rows.length;
}
async function showOverlay(which) {
  const cb = $(ovById[which]); if (!cb || !cb.checked) return;
  ovBusy[which] = true; drawOvState();
  await ensureDetail();
  ovBusy[which] = false;
  if (!cb.checked) { drawOvState(); return; }
  overlayLayers = overlayLayers || {};
  if (overlayLayers[which]) { overlayLayers[which].addTo(map); drawOvState(); return; }
  const mk = [];
  for (const c of counties.values()) {
    if (!inFocusAd(c.ad)) continue;
    const lst = (W["d" + String(c.ad).slice(0, 2) + "0000"] || {})[String(c.ad)] || [];
    for (const r of lst) {
      if (!r.xy) continue;
      if (which === "proj" && !(r.inv > 0)) continue;
      if (which === "event" && !/加固|拆除|报废|降等|垮坝|退建|行洪|还湖|补水|复流/.test(r.action || "")) continue;
      mk.push({ r, c, xy: r.xy });
    }
  }
  const lg = L.layerGroup(mk.map(o => {
    const r = o.r;
    if (which === "proj") {
      const rad = Math.max(3.4, Math.min(18, 2.6 + Math.sqrt(r.inv || 1) * 1.55));
      return L.circleMarker(o.xy, {
        radius: rad, color: "#ffffff", weight: 1.2, fillColor: "#b4531f", fillOpacity: .88
      }).bindTooltip(esc(r.name) + " · " + (r.year || "年份未披露") + " · " + r.inv + " 亿元", { direction: "top" });
    }
    const col = /加固/.test(r.action) ? "#b07a1c" : /拆除|报废|降等|垮坝/.test(r.action) ? "#b23a30" : "#14857c";
    return L.circleMarker(o.xy, { radius: 4.2, color: "#ffffff", weight: 1.5, fillColor: col, fillOpacity: .95 })
      .bindTooltip(esc(r.name) + " · " + (r.year ? (r.src === "reinforce" ? "列入年 " : "") + r.year : "年份未披露") + " · " + esc(r.action), { direction: "top" });
  })).addTo(map);
  overlayLayers[which] = lg;
  if (which === "proj") ovInfo.proj = mk.length; else ovInfo.event = mk.length;
  drawOvState();
}
function hideOverlay(w) {
  if (overlayLayers && overlayLayers[w]) map.removeLayer(overlayLayers[w]);
  drawOvState();
}

/* 名录通道（省水利厅逐座在册名录）不参与设色分数：目前只有个别省公开这种名录，
   把它混进「越多越深」会让有名录的省看起来比邻省多建一个数量级，那是数据可得性差异。
   这里按县单独画比例圆，明细在抽屉里逐座列出。 */
let invLayer = null, ccent = null;
function countyCentroids() {
  if (ccent) return ccent;
  ccent = new Map();
  for (const f of feats) {
    if (!f.geometry) continue;
    const c = centroid(f.geometry);
    if (c) ccent.set(f.properties.adcode, [c[1], c[0]]);
  }
  return ccent;
}
function showInv() {
  const cb = $("#ckInv"); if (!cb || !cb.checked) return;
  const cm = countyCentroids();
  const rows = [...counties.values()].filter(c => inFocusAd(c.ad) && c.mn > 0 && cm.get(c.ad));
  if (invLayer) { map.removeLayer(invLayer); invLayer = null; }
  if (!rows.length) { ovInfo.inv = 0; ovInfo.invCty = 0; drawOvState(); return; }
  const mx = Math.max(1, ...rows.map(c => Math.sqrt(c.mn)));
  invLayer = L.layerGroup(rows.map(c => L.circleMarker(cm.get(c.ad), {
    radius: 4 + 15 * Math.sqrt(c.mn) / mx, color: "#1d6f7c", weight: 1.3,
    fillColor: "#2fbfa0", fillOpacity: .24
  }).bindTooltip(esc(c.nm) + " · 名录在册 " + c.mn + " 座（大/中型 " + (c.mbig || 0) +
    "，合计库容 " + (+c.mcap || 0).toFixed(1) + " 亿m³）", { direction: "top" }))).addTo(map);
  ovInfo.inv = rows.reduce((a, c) => a + c.mn, 0);
  ovInfo.invCty = rows.length;
  drawOvState();
}
function hideInv() { if (invLayer) { map.removeLayer(invLayer); invLayer = null; } drawOvState(); }
/* 县名标注：只在聚焦某区域或放大到省级（z≥5.5）后显示，避免全国视图 178 个县名叠成一团。
   勾选后在缩放/聚焦时自动增减，并在叠加层状态里写明当前显示数量或为何未显示。 */
let labelLayer = null, labelsOn = false;
function refreshLabels() {
  if (!labelLayer) labelLayer = L.layerGroup();
  labelLayer.clearLayers();
  ovInfo.lbl = null;
  if (labelsOn) {
    const z = map.getZoom();
    const show = !!focus.pvAd || z >= 5.5;
    if (show) {
      const minN = focus.ad ? 0 : (z >= 6.5 ? 10 : 35);
      /* 未聚焦时只标当前视口内的县（否则全国 Top40 按记录数排序会标到视口外，看起来没几个标签） */
      const vb = focus.pvAd ? null : map.getBounds();
      const cand = [];
      for (const c of counties.values()) {
        if (!inFocusAd(c.ad) || c.n < minN) continue;
        const f = feats.find(x => x.properties.adcode === c.ad);
        const g = f && f.geometry; if (!g) continue;
        const c2 = centroid(g); if (!c2) continue;
        const ll = [c2[1], c2[0]];
        if (vb && !vb.contains(ll)) continue;
        cand.push({ c, ll });
      }
      cand.sort((a, b) => b.c.n - a.c.n);
      for (const o of cand.slice(0, focus.ad ? 1 : 36)) {
        labelLayer.addLayer(L.marker(o.ll, {
          interactive: false, icon: L.divIcon({ className: "clbl", html: esc(o.c.nm) + (o.c.n >= 100 ? " " + o.c.n : ""), iconSize: null })
        }));
      }
      const n = labelLayer.getLayers().length;
      if (n) { ovInfo.lbl = { n }; if (!map.hasLayer(labelLayer)) labelLayer.addTo(map); }
    }
  }
  if (!(ovInfo.lbl && ovInfo.lbl.n) && map.hasLayer(labelLayer)) map.removeLayer(labelLayer);
  drawOvState();
}
const showLabels = () => { labelsOn = true; refreshLabels(); };
const hideLabels = () => { labelsOn = false; refreshLabels(); };
function centroid(g) {
  let sx = 0, sy = 0, n = 0;
  const walk = a => { if (typeof a[0] === "number") { sx += a[0]; sy += a[1]; n++; } else a.forEach(walk); };
  walk(g.coordinates);
  return n ? [sx / n, sy / n] : null;
}

/* ---------------- 区域聚焦（省 / 地级市 / 县） ---------------- */
const pvOf = ad => Math.floor(ad / 10000) * 10000;
const ctOf = ad => Math.floor(ad / 100) * 100;
function inFocusAd(ad) {
  if (!focus.pvAd) return true;
  if (focus.ad) return ad === focus.ad;
  if (pvOf(ad) !== focus.pvAd) return false;
  return !focus.ctAd || ctOf(ad) === focus.ctAd;
}
function visibleFeats() { return focus.pvAd ? feats.filter(f => inFocusAd(f.properties.adcode)) : feats; }
function focusCts() {
  const m = new Map();
  if (!focus.pvAd) return [];
  for (const f of feats) {
    const ad = f.properties.adcode;
    if (pvOf(ad) !== focus.pvAd) continue;
    const c = counties.get(ad) || {};
    if (c.ct) m.set(ctOf(ad), c.ct);
  }
  return [...m.entries()].map(([ad, nm]) => ({ ad, nm })).sort((a, b) => a.ad - b.ad);
}
function focusCounties() {
  if (!focus.pvAd) return [];
  return feats.filter(f => pvOf(f.properties.adcode) === focus.pvAd && (!focus.ctAd || ctOf(f.properties.adcode) === focus.ctAd))
    .map(f => ({ ad: f.properties.adcode, nm: (counties.get(f.properties.adcode) || {}).nm || f.properties.nm }));
}
function focusName() {
  if (!focus.pvAd) return "";
  const pv = (W.provs || []).find(p => +p.pad === focus.pvAd);
  const parts = [pv ? pv.name : ""];
  if (focus.ctAd) {
    const c0 = [...counties.values()].find(c => c.ct && ctOf(c.ad) === focus.ctAd);
    parts.push(c0 ? c0.ct : "");
  }
  if (focus.ad) parts.push((counties.get(focus.ad) || {}).nm || "");
  return parts.filter(Boolean).join(" · ");
}
function syncFocusUI() {
  const ps = $("#provSel"), cs = $("#citySel"), ys = $("#countySel");
  if (!ps) return;
  if (ps.options.length <= 1) {
    ps.innerHTML = '<option value="0">全国（' + counties.size + " 个县级单元）</option>" +
      (W.provs || []).map(p => '<option value="' + p.pad + '">' + esc(p.name) + "</option>").join("");
  }
  ps.value = String(focus.pvAd || 0);
  const cts = focusCts();
  cs.innerHTML = '<option value="0">' + (focus.pvAd ? "全部地级市（" + cts.length + "）" : "请先选择省份") + "</option>" +
    cts.map(x => '<option value="' + x.ad + '">' + esc(x.nm) + "</option>").join("");
  cs.disabled = !focus.pvAd || !cts.length;
  cs.value = String(focus.ctAd || 0);
  const cys = focusCounties();
  ys.innerHTML = '<option value="0">' + (focus.pvAd ? "全部县 / 区（" + cys.length + "）" : "请先选择省份") + "</option>" +
    cys.map(x => '<option value="' + x.ad + '">' + esc(x.nm) + "</option>").join("");
  ys.disabled = !focus.pvAd;
  ys.value = String(focus.ad || 0);
  const st = $("#focusState");
  if (st) st.textContent = focus.pvAd ? "已聚焦：" + focusName() : "当前为全国视图";
  const hint = $("#focusHint");
  if (hint) hint.textContent = focus.pvAd ? "仅显示所选区域" : "省 / 市 / 县";
  /* 聚焦状态直接写进左图标题，不再单独浮一块标识 */
  updateMapLabels();
}
function focusPad() {
  /* 单幅地图：桌面只留少量四周余地，聚焦区域尽量放大；手机给底部控件留一点。
     桌面侧边抽屉打开时给右侧让出抽屉宽度（+10px 间隙），聚焦区域不被抽屉压住。 */
  if (matchMedia("(max-width:760px)").matches)
    return { paddingTopLeft: [8, 14], paddingBottomRight: [8, 22] };
  const dr = $("#drawer");
  const dw = dr && dr.classList.contains("on") ? dr.offsetWidth + 10 : 0;
  return { paddingTopLeft: [22, 18], paddingBottomRight: [22 + dw, 30] };
}
/* 程序化聚焦一律不做缩放动画：Leaflet 的 zoom 动画会把旧层级瓦片留在中间态 */
function fitFocus() {
  if (!focus.pvAd) { frameChina(); return; }
  const fs = visibleFeats();
  if (!fs.length) return;
  const b = L.geoJSON({ type: "FeatureCollection", features: fs }).getBounds();
  const o = Object.assign({ animate: false }, focusPad());
  if (focus.ad) o.maxZoom = 9;
  map.fitBounds(b, o);
}
function setFocus(next, opts) {
  const n = Object.assign({ pvAd: 0, ctAd: 0, ad: 0 }, next || {});
  if (n.ad) { n.pvAd = pvOf(n.ad); n.ctAd = ctOf(n.ad); }
  else if (n.ctAd) n.pvAd = pvOf(n.ctAd);
  focus.pvAd = n.pvAd | 0; focus.ctAd = n.ctAd | 0; focus.ad = n.ad | 0;
  syncFocusUI();
  applyFocus();
  if (opts && opts.drawer) openDrawer(focus.ad);
  else if (opts && opts.drawerPv) openRegionDrawer("pv");
  else if (opts && opts.drawerCity) openRegionDrawer("ct");
}
function applyFocus() {
  if (!layers.county) return;
  clearProv(); hideTip();
  const fs = visibleFeats();
  focusRingCache = focus.pvAd ? ringsOf(fs) : null;
  /* 聚焦后地图上只画所选区域的县面：其他县不进入图层，降水场也只在此区域轮廓内裁切 */
  layers.county.clearLayers();
  layers.county.addData({ type: "FeatureCollection", features: fs });
  const pf = (W.provinces && W.provinces.features) || [];
  const pfSel = focus.pvAd ? pf.filter(f => pvOf(f.properties.adcode) === focus.pvAd) : pf;
  if (layers.prov) {
    layers.prov.clearLayers();
    layers.prov.addData({ type: "FeatureCollection", features: pfSel });
    layers.prov.eachLayer(l => l.setStyle(provStyle()));
  }
  if (layers.nation) { if (focus.pvAd) map.removeLayer(layers.nation); else layers.nation.addTo(map); }
  applyRivers();
  if (layers.field && map.hasLayer(layers.field)) layers.field.redraw();
  rebuildOverlays();
  fitFocus();
  recolor();
}
/* 视图切换：同一幅地图在「时间线」（随时段变化的 norm）与「全时段」（固定 normAll）间换色 */
function setViewMode(v) {
  viewMode = v === "all" ? "all" : "timeline";
  setYearLbl();
  recolor();
}
function updateMapLabels() {
  const t = $("#mlabTlN");
  if (!t) return;
  const last = +binIdx === BINS.length - 1 && !incr;
  let tm;
  if (viewMode === "all") tm = scope === "dated" ? "1949—2026 全部有年份记录" : "1949—2026 全部已收录";
  else tm = BINS.length ? (last ? "1949—2026 累计" : binLabel() + (incr ? " 新增" : " 累计")) : "";
  t.textContent = focus.pvAd ? "已聚焦 · " + focusName() + " · " + tm : tm;
  const k = $("#mlabKind");
  if (k) k.textContent = viewMode === "all" ? "全时段 · 固定不变" : "时间线 · 随时间轴变化";
  const fr = $("#fchipReset");
  if (fr) fr.hidden = !focus.pvAd;
  const md = $("#mlabDetail");
  if (md) { md.hidden = !focus.pvAd; md.textContent = focus.ad ? "县明细" : focus.ctAd ? "市明细" : "省明细"; }
}
/* 顶部控制条与视图说明随状态刷新（recolor 每轮调用） */
function updateScopeUI() {
  const seg = $("#scopeSeg");
  if (seg) [...seg.children].forEach(b => {
    const on = b.dataset.s === scope;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  });
  const vseg = $("#viewSeg");
  if (vseg) [...vseg.children].forEach(b => {
    const on = b.dataset.v === viewMode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  });
  const kp = $("#kpis");
  if (kp && counties.size && kpiShown !== scope) { kpiShown = scope; kp.innerHTML = scopeKpis(scope).join(""); }
  const dt = $("#diffTxt"), tag = $("#viewTag");
  if (dt) {
    if (viewMode === "all") {
      if (tag) tag.textContent = "全时段视图";
      dt.textContent = scope === "dated"
        ? "固定为 1949—2026 全部有年份记录的累计，不随时间轴变化；拖动下方时间轴会切回时间线。"
        : "固定为 1949—2026 全部已收录设施的累计（含无年份），不随时间轴变化；拖动时间轴会切回时间线。";
    } else {
      if (tag) tag.textContent = "时间线视图";
      dt.textContent = scope === "dated"
        ? "只把有年份的记录落到各年，随时间轴累计；勾选「该时段新增」只看当前档新增。"
        : "把有年份的记录落到各年，并计入无年份设施；随时间轴累计，末档为全部已收录。";
    }
  }
  updateMapLabels();
}
function setScope(s) {
  scope = s === "dated" ? "dated" : "all";
  recolor();
}
/* 聚焦范围变化后按勾选状态重建叠加层（原来只在图层仍在图上时重建：一旦某区域里
   该叠加层为 0 个点，层对象变 null，之后再切到有数据的区域也不会恢复，勾选着却什么都没有）。 */
function rebuildOverlays() {
  if (overlayLayers) for (const w of ["proj", "event"]) {
    const lg = overlayLayers[w];
    if (lg && map.hasLayer(lg)) map.removeLayer(lg);
    overlayLayers[w] = null;
    const cb = $(ovById[w]);
    if (cb && cb.checked) showOverlay(w);
  }
  if (invLayer) { if (map.hasLayer(invLayer)) map.removeLayer(invLayer); invLayer = null; }
  if ($("#ckInv") && $("#ckInv").checked) showInv();
  else { ovInfo.inv = null; ovInfo.invCty = 0; }
  if (labelsOn) refreshLabels();
  drawOvState();
}

/* ---------------- 抽屉 ---------------- */
function focusCounty(ad) {
  setFocus({ ad: +ad }, { drawer: true });
}
async function openDrawer(ad) {
  const c = counties.get(ad); if (!c) return;
  await ensureDetail();
  const lst = (W["d" + String(ad).slice(0, 2) + "0000"] || {})[String(ad)] || [];
  let inv = [];
  if (c.mn > 0) {
    const pad = String(ad).slice(0, 2) + "0000";
    if (!W["i" + pad]) { try { await loadScript("data/i_" + pad + ".js"); } catch (e) { } }
    inv = (W["i" + pad] || {})[String(ad)] || [];
  }
  const ks = Object.entries(c.ks || {}).sort((a, b) => b[1][0] - a[1][0]);
  const mx = Math.max(1, ...ks.map(k => k[1][0]));
  const bins = BINS.map(b => ({ b, n: c.yr.filter(r => r[1] >= 1949 && r[1] <= b).length }));
  const mb = Math.max(1, ...bins.map(x => x.n));
  /* 面包屑：省 / 地级市可点，直接切到该级汇总抽屉（同款侧边栏） */
  const pvLink = '<a class="crumb" data-jump="pv" data-ad="' + pvOf(ad) + '" title="点击查看省级汇总明细">' + esc(c.pv || "") + "</a>";
  const ctLink = c.ct && c.ct !== c.pv
    ? ' · <a class="crumb" data-jump="ct" data-ad="' + ctOf(ad) + '" title="点击查看地级市汇总明细">' + esc(c.ct) + "</a>" : "";
  $("#drawerBody").innerHTML =
    '<div class="dhd"><h3>' + esc(c.nm || "") + '</h3><div class="meta">' + pvLink + ctLink + ' · 行政代码 ' + ad +
    ' · 当前强度指数 <b style="color:var(--gold)">' + Math.round((norm.get(ad) || 0) * 100) + '</b></div></div>' +
    '<div class="dgrid">' + cell(c.n, "去重设施 座") + cell(c.nev, "有年份记录 条") +
    cell(c.mm != null ? Math.round(c.mm) : "未披露", "年降水 mm") +
    cell(c.big, "已披露大型 座") + cell(c.inv_n ? fmt(c.inv) : "未披露", "披露投资 亿元·按座") +
    cell(c.cap_n ? fmt(c.cap) : "未披露", "披露库容 亿m³·按座") + "</div>" +
    '<div class="warnx">以上为全部已收录记录的县内汇总；地图指数随时段与类型筛选变化。未披露的规模、金额与库容按「未知」处理，不计为大型、也不计为 0 元：汇总只加总已披露值。除险加固名单的年份只是列入年，不进入时间轴与事件次数，也不表示当年实际施工。</div>' +
    (ad === 710000 ? '<div class="warnx">本单元是<b>台湾省省级轮廓</b>，不是县级面：DataV.GeoAtlas 未发布台湾的县级界线（<code>710000_full.json</code> 为 404），' +
      '下列 ' + c.n + ' 条记录覆盖全岛 22 个县市，因此「强度分位」是汇总值，不代表任何个别县市。</div>' : "") +
    '<div class="dsec"><h4>类型构成</h4>' + (ks.length ? ks.map(([k, a]) =>
      '<div class="kbar"><span class="kn">' + k + '</span><span class="ktrack"><span class="kt" style="width:' +
      Math.max(2, 100 * a[0] / mx) + '%;background:' + kindCol(k) + '"></span></span><span class="kv">' +
      a[0] + (a[1] ? " · 有年份记录 " + a[1] + " 条" : "") + "</span></div>").join("") :
      '<div style="color:var(--tx-3);font-size:12px">本县暂无可比核心记录</div>') + "</div>" +
    (c.first ? '<div class="dsec"><h4>累计有年份记录（至各时间点，不含名单列入年）</h4><div class="yr">' +
      bins.map(x => '<div class="' + (x.n === mb ? "hi" : "") + '" style="height:' +
        Math.max(2, 54 * x.n / mb) + '%"><span>' + String(x.b).slice(2) + "</span></div>").join("") +
      '</div><div style="height:16px"></div></div>' : "") +
    '<div class="dsec"><h4>明细记录（按规模与投资排序，最多 80 条）</h4>' +
    (lst.length ? '<table class="rec"><thead><tr><th>名称</th><th>类型 / 动作</th><th style="width:44px">年份</th>' +
      '<th style="width:56px">库容/投资</th></tr></thead><tbody>' + lst.map(r =>
        "<tr><td>" + (r.ref ? '<a href="' + r.ref + '" target="_blank">' + esc(r.name) + "</a>" : esc(r.name)) +
        (r.det ? '<div style="color:#61768a;font-size:10px">' + esc(r.det) + "</div>" : "") + "</td>" +
        '<td><span style="color:' + kindCol(r.kind) + '">' + r.kind + "</span>" +
        '<div>' + tagFor(r.action) + " · " + (SRC_NAME[r.src] || r.src) + "</div></td>" +
        '<td class="ycell">' + (r.year ? (r.src === "reinforce" ? "列入年 " : "") + r.year : "—") + (r.ye ? "→" + r.ye : "") +
        (r.yj ? '<span class="jm" title="年份由同名同地的权威条目连接而来，非该条记录原文">≈</span>' : "") + "</td>" +
        '<td style="font-variant-numeric:tabular-nums">' + (r.cap ? fmtCap(r.cap) + "亿m³" : "") +
        (r.inv ? '<span style="color:var(--gold)">' + r.inv + "亿元</span>" : "") + "</td></tr>").join("") +
      "</tbody></table>" : "") + "</div>" + invBlock(inv, c);
  const dr = $("#drawer"); dr.classList.add("on"); dr.scrollTop = 0;
  if (focus.pvAd) setTimeout(() => fitFocus(), 30);
}
/* ---------------- 省 / 地级市 汇总抽屉（与县级明细同款侧边栏） ---------------- */
const MUNI_PV = new Set(["北京市", "上海市", "天津市", "重庆市"]);
const SRC_NAME = { wikidata: "Wikidata", osm: "OpenStreetMap", major: "重大水利工程名录",
  fsa: "蓄滞洪区名录", irrigation: "灌区/灌溉遗产", removal: "加固·拆除·溃坝",
  zhwiki: "维基百科 infobox", minglu: "省级官方水库名录（在册清单）",
  registry: "深圳市水库名录（含建成日期）",
  reinforce: "年度水库·水闸除险加固名单", roster: "省级大坝安全责任人名单（在册）" };
/* 地级市名：县级数据里直辖市与省直辖县的 ct 为空，用省名 / 「省直辖县级单位」兜底 */
function cityOfCounty(c) { return c.ct || (MUNI_PV.has(c.pv) ? c.pv : "省直辖县级单位"); }
function regionAgg(inR) {
  const ksSum = new Map(), bins = BINS.map(b => ({ b, n: 0 }));
  const a = { n: 0, nev: 0, big: 0, inv: 0, cap: 0, mn: 0, mbig: 0, mcap: 0, cty: 0, ctyWith: 0,
    mmSum: 0, mmN: 0, mm: null, ksSum, bins };
  for (const c of counties.values()) {
    if (!inR(c.ad)) continue;
    a.cty++; if (c.n > 0) a.ctyWith++;
    a.n += c.n || 0; a.nev += c.nev || 0; a.big += c.big || 0;
    a.inv += c.inv || 0; a.cap += c.cap || 0;
    a.mn += c.mn || 0; a.mbig += c.mbig || 0; a.mcap += c.mcap || 0;
    if (c.mm != null) { a.mmSum += c.mm; a.mmN++; }
    for (const k in (c.ks || {})) {
      const v = c.ks[k], g = ksSum.get(k) || [0, 0];
      g[0] += v[0] || 0; g[1] += v[1] || 0; ksSum.set(k, g);
    }
    if (c.yr && c.yr.length) for (const r of c.yr) {
      const y = r[1]; if (y == null || y < 1949) continue;
      for (const bin of bins) if (y <= bin.b) { bin.n++; break; }
    }
  }
  if (a.mmN) a.mm = a.mmSum / a.mmN;
  return a;
}
/* 子级汇总：byCity=true 按地级市分组，false 按县级单元 */
function regionChildren(inR, byCity) {
  const m = new Map();
  for (const c of counties.values()) {
    if (!inR(c.ad)) continue;
    const ad = byCity ? ctOf(c.ad) : c.ad;
    const nm = byCity ? cityOfCounty(c) : (c.nm || String(ad));
    const g = m.get(ad) || { ad, nm, cty: 0, ctyWith: 0, n: 0, nev: 0, inv: 0, big: 0 };
    g.cty++; if (c.n > 0) g.ctyWith++;
    g.n += c.n || 0; g.nev += c.nev || 0; g.inv += c.inv || 0; g.big += c.big || 0;
    m.set(ad, g);
  }
  return [...m.values()].sort((x, y) => y.nev - x.nev || y.n - x.n || x.ad - y.ad);
}
async function regionRecords(inR, pvAd, limit) {
  const p2 = String(pvAd).slice(0, 2) + "0000";
  if (!W["d" + p2]) { try { await loadScript("data/d_" + p2 + ".js"); } catch (e) { } }
  const D = W["d" + p2] || {};
  const out = [];
  for (const c of counties.values()) {
    if (!inR(c.ad)) continue;
    for (const r of (D[String(c.ad)] || [])) out.push({ r, c });
  }
  out.sort((x, y) => (y.r.inv || 0) - (x.r.inv || 0) || (y.r.cap || 0) - (x.r.cap || 0) || (y.r.year || 0) - (x.r.year || 0));
  return out.slice(0, limit);
}
function recRow(r, c) {
  return "<tr><td>" + (r.ref ? '<a href="' + esc(r.ref) + '" target="_blank">' + esc(r.name) + "</a>" : esc(r.name)) +
    (c ? '<div style="color:var(--acc);font-size:10px">' + esc(c.nm || "") + "</div>" : "") +
    (r.det ? '<div style="color:#61768a;font-size:10px">' + esc(r.det) + "</div>" : "") + "</td>" +
    '<td><span style="color:' + kindCol(r.kind) + '">' + esc(r.kind) + "</span>" +
    "<div>" + tagFor(r.action) + " · " + (SRC_NAME[r.src] || esc(r.src)) + "</div></td>" +
    '<td class="ycell">' + (r.year ? (r.src === "reinforce" ? "列入年 " : "") + r.year : "—") + (r.ye ? "→" + r.ye : "") +
    (r.yj ? '<span class="jm" title="年份由同名同地的权威条目连接而来，非该条记录原文">≈</span>' : "") + "</td>" +
    '<td style="font-variant-numeric:tabular-nums">' + (r.cap ? fmtCap(r.cap) + "亿m³" : "") +
    (r.inv ? '<span style="color:var(--gold)">' + r.inv + "亿元</span>" : "") + "</td></tr>";
}
/* level: "pv" 省级 | "ct" 地级市 */
async function openRegionDrawer(level) {
  const isPv = level !== "ct";
  const pvAd = focus.pvAd, ctAd = focus.ctAd;
  if (!pvAd || (!isPv && !ctAd)) return;
  const pvObj = (W.provs || []).find(p => +p.pad === pvAd) || {};
  const pvName = pvObj.name || "";
  const inR = isPv ? (ad => pvOf(ad) === pvAd) : (ad => ctOf(ad) === ctAd);
  const cc = isPv ? null : [...counties.values()].find(c => ctOf(c.ad) === ctAd);
  const title = isPv ? pvName : (cc ? cityOfCounty(cc) : String(ctAd));
  const code = isPv ? pvAd : ctAd;
  const A = regionAgg(inR);
  const cityN = new Set(); for (const c of counties.values()) if (inR(c.ad)) cityN.add(ctOf(c.ad));
  let groups = regionChildren(inR, isPv);
  let childBy = isPv ? "ct" : "ad";
  let childTitle = isPv ? "下辖地级市 / 州" : "下辖县级单元";
  /* 直辖市只有 1 个「市」分组：省级抽屉直接列出区县 */
  if (isPv && groups.length <= 1) { groups = regionChildren(inR, false); childBy = "ad"; childTitle = "下辖县级单元"; }
  const ks = [...A.ksSum.entries()].sort((a, b) => b[1][0] - a[1][0]);
  const mx = Math.max(1, ...ks.map(k => k[1][0]));
  const mb = Math.max(1, ...A.bins.map(x => x.n));
  const lvlLab = cc && cc.ct ? "地级市汇总" : "省直辖县级单位汇总";
  const meta = isPv
    ? '省级汇总 · 行政代码 ' + code + ' · ' + cityN.size + ' 个地级市 / 州 · ' + A.cty + ' 个县级单元（' + A.ctyWith + ' 个有记录）'
    : '<a class="crumb" data-jump="pv" data-ad="' + pvAd + '">' + esc(pvName) + '</a> · ' + lvlLab + ' · 行政代码 ' + code + ' · ' + A.cty + ' 个县级单元（' + A.ctyWith + ' 个有记录）';
  const headCells = childBy === "ct" ? '<th style="width:34px">县数</th>' : "";
  const rowCells = g => (childBy === "ct" ? '<td class="n">' + g.cty + "</td>" : "");
  let html = '<div class="dhd"><h3>' + esc(title) + '</h3><div class="meta">' + meta + '</div></div>' +
    '<div class="dgrid">' + cell(A.n, "去重设施 座·县加总") + cell(A.nev, "有年份记录 条") +
    cell(A.mm != null ? Math.round(A.mm) : "未披露", "年降水 mm·县均") +
    cell(A.big, "已披露大型 座") + cell(A.inv ? fmt(A.inv) : "未披露", "披露投资 亿元") +
    cell(A.cap ? fmtCap(A.cap) : "未披露", "披露库容 亿m³") + "</div>" +
    '<div class="warnx">本页为' + (isPv ? "省级" : "地级市") + '汇总：指标按下辖县级单元加总（设施、有年份记录、披露投资与库容为各县之和；跨县工程可能按受益县分别计入，年降水为各县均值）。未披露的规模、金额与库容按「未知」处理，不计为大型、也不计为 0 元。除险加固名单的年份只是列入年，不进入时间轴与有年份记录条数。点下表任意一行可继续聚焦并打开下一级明细，点击标题下方地名可返回上一级。</div>' +
    (A.mn ? '<div class="warnx">下辖县级单元另有省级在册名录水库 <b>' + A.mn.toLocaleString() + ' 座</b>（仅少数省公开、不参与设色；点进各县可逐座查看）。</div>' : "") +
    '<div class="dsec"><h4>' + childTitle + '（' + groups.length + ' · 点击行查看并聚焦）</h4>' +
    '<table class="rgn"><thead><tr><th>' + (childBy === "ct" ? "地级市 / 州" : "县级单元") + "</th>" + headCells +
    '<th style="width:42px">设施</th><th style="width:40px">事件</th><th style="width:52px">投资</th><th style="width:32px">大型</th></tr></thead><tbody>' +
    groups.map(g => '<tr data-jump="' + childBy + '" data-ad="' + g.ad + '" title="点击查看 ' + esc(g.nm) + ' 并聚焦地图"><td>' + esc(g.nm) + "</td>" + rowCells(g) +
      '<td class="n">' + (g.n || 0).toLocaleString() + '</td><td class="n">' + (g.nev || 0).toLocaleString() + '</td><td class="n">' +
      (g.inv ? fmt(g.inv) : "—") + '</td><td class="n">' + (g.big || 0) + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<div class="dsec"><h4>类型构成（按县加总）</h4>' + (ks.length ? ks.map(([k, a]) =>
      '<div class="kbar"><span class="kn">' + esc(k) + '</span><span class="ktrack"><span class="kt" style="width:' +
      Math.max(2, 100 * a[0] / mx) + '%;background:' + kindCol(k) + '"></span></span><span class="kv">' +
      (a[0] || 0) + (a[1] ? " · 有年份记录 " + a[1] + " 条" : "") + "</span></div>").join("") :
      '<div style="color:var(--tx-3);font-size:12px">当前区域暂无可比核心记录</div>') + "</div>" +
    (A.nev ? '<div class="dsec"><h4>累计有年份记录（至各时间点，不含名单列入年）</h4><div class="yr">' +
      A.bins.map(x => '<div class="' + (x.n === mb ? "hi" : "") + '" style="height:' +
        Math.max(2, 54 * x.n / mb) + '%"><span>' + String(x.b).slice(2) + "</span></div>").join("") +
      '</div><div style="height:16px"></div></div>' : "") +
    '<div class="dsec"><h4>明细记录（按规模与投资排序，最多 40 条）</h4>';
  const rows = await regionRecords(inR, pvAd, 40);
  html += rows.length
    ? '<table class="rec"><thead><tr><th>名称 / 所在县</th><th>类型 / 动作</th><th style="width:44px">年份</th><th style="width:56px">库容/投资</th></tr></thead><tbody>' +
      rows.map(o => recRow(o.r, o.c)).join("") + "</tbody></table>"
    : '<div class="warnx">该区域暂未加载到逐条明细（上方汇总与县级行仍可下钻查看）。</div>';
  html += "</div>";
  $("#drawerBody").innerHTML = html;
  const dr = $("#drawer"); dr.classList.add("on"); dr.scrollTop = 0;
  if (focus.pvAd) setTimeout(() => fitFocus(), 30);
}
const openProvinceDrawer = () => openRegionDrawer("pv");
const openCityDrawer = () => openRegionDrawer("ct");

/* 名录明细：逐座给出规模、库容、乡镇与管理单位，并说明它为何不进设色分数 */
function invBlock(inv, c) {
  if (!inv || !inv.length) return "";
  const src = ((W.mingluMeta && W.mingluMeta.sources) || [])[0] || {};
  const yy = inv.filter(r => r.y).length;
  return '<div class="dsec"><h4>官方水库名录在册 ' + inv.length + ' 座' +
    (c.mbig ? '（大/中型 ' + c.mbig + ' 座）' : '') + '</h4>' +
    '<div class="warnx">本节来自水利部／国家能源局与省水利厅逐座登记的<b>在册名录</b>，不是「哪年建成」的建设事件；' +
    '只有少数省公开这种名录，计入设色会让本县看起来比邻县多建一个数量级。' +
    '因此这些条目<b>不参与颜色深浅</b>，只在抽屉与「名录在册」叠加层里体现。' +
    (yy ? '其中 ' + yy + ' 座经同名同地权威条目连到建成年份。' : '') + '</div>' +
    '<table class="rec"><thead><tr><th>水库名称</th><th>规模</th><th style="width:64px">总库容</th>' +
    '<th style="width:40px">年份</th></tr></thead><tbody>' + inv.map(r =>
      "<tr><td>" + esc(r.n) + (r.t ? '<div style="color:#61768a;font-size:10px">' + esc(r.t) +
      (r.o ? " · " + esc(r.o) : "") + "</div>" : (r.o ? '<div style="color:#61768a;font-size:10px">' +
        esc(r.o) + "</div>" : "")) + "</td>" +
      "<td>" + tagFor("在册") + " " + esc(r.s || "—") + "</td>" +
      '<td style="font-variant-numeric:tabular-nums">' + (r.c ? fmtCap(r.c) + "亿m³" : "—") + "</td>" +
      '<td class="ycell">' + (r.y || "—") + "</td></tr>").join("") + "</tbody></table>" +
    (src.url ? '<div style="margin-top:8px;font-size:11px;color:var(--tx-3)">名录来源：<a href="' +
      src.url + '" target="_blank">' + esc((src.n || 0).toLocaleString() + " 条") + "</a></div>" : "") +
    "</div>";
}
const tagFor = a => /拆除|报废|降等|垮坝|退建|平垸|还湖/.test(a || "") ? '<span class="tag demo">' + a + "</span>" :
  /加固/.test(a || "") ? '<span class="tag jiagu">' + a + "</span>" :
    /扩建|扩建|治理|补水|复流/.test(a || "") ? '<span class="tag da">' + a + "</span>" :
      '<span class="tag">' + (a || "建成") + "</span>";
const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* 库容来自不同单位换算，小数位参差不齐；按量级统一有效数字，表格里才不会长短不一 */
const fmtCap = v => v >= 100 ? Math.round(v) : v >= 1 ? +(+v).toFixed(1) : +(+v).toFixed(3);
function cell(v, l) { return "<div><b>" + (v || 0) + "</b><i>" + l + "</i></div>"; }
const closeDrawer = () => {
  const dr = $("#drawer"); if (!dr.classList.contains("on")) return;
  dr.classList.remove("on");
  /* 抽屉关掉后把让出的右侧宽度还给地图（聚焦状态下重新取景） */
  if (focus.pvAd) setTimeout(() => fitFocus(), 30);
};

/* ---------------- 说明 ---------------- */
function aboutHTML() {
  const s = W.summary || {};
  const rows = Object.entries(s.by_source || {}).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => "<tr><td>" + ({ wikidata: "Wikidata（水库/大坝/水电站/灌区等条目）",
      osm: "OpenStreetMap（具名水利要素）", major: "国家重大水利工程名录", fsa: "国家/省级蓄滞洪区名录",
      irrigation: "灌区与世界灌溉工程遗产名录", removal: "除险加固·降等报废·溃坝·小水电清退",
      zhwiki: "中文/英文维基百科infobox（Category 遍历抓取）",
      minglu: "省水利厅逐座在册水库名录（<b>不计入设色分数</b>，见下）",
      registry: "深圳市水务局《深圳市水库名录》——逐座载有「建成日期(年.月)」，故作为有年份的建设事件计入设色",
      reinforce: "水利部及省级年度水库、水闸除险加固项目责任人名单——逐座给出县名与列入年度，非实际施工年" }[k] || k) +
      "</td><td>" + v.toLocaleString() + "</td></tr>").join("");
  const dec = s.decades || {};
  const dy = Object.entries(dec).filter(([k]) => +k >= 1950).map(([k, v]) => [+k, v]);
  const dmax = Math.max(1, ...dy.map(d => d[1]));
  const decbar = '<div class="yr" style="height:70px">' + dy.map(([k, v]) =>
    '<div style="height:' + Math.max(2, 66 * v / dmax) + '%"><span>' + String(k).slice(0, 4) + "</span></div>").join("") + "</div>";
  const acts = Object.entries(s.actions || {}).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => '<span class="tag">' + k + " " + v.toLocaleString() + "</span>").join(" ");
  return "<p>本图集把 <b>1949 年以来中国各地水利设施的建设、加固、降等报废与拆除事件</b>落到 <b>" +
    (s.counties_total || counties.size) + " 个县级行政区</b>上。归一化后的可回溯记录共 <b>" +
    ((s.universe_records || s.total_records || 0)).toLocaleString() + " 条</b>，其中 <b>" +
    (s.total_records || 0).toLocaleString() + " 条</b>已判定到具体县/区并进入本图集；这 " +
    (s.total_records || 0).toLocaleString() + " 条里 <b>" + ((s.n_core || 0).toLocaleString()) +
    " 条</b>是核心工程及事件记录（含无年份工程与加固名单列入记录，决定颜色深浅），另有 <b>" +
    ((s.n_inv || 0).toLocaleString()) + " 条</b>来自省水利厅逐座在册名录，只作叠加层与抽屉明细，<b>不参与设色</b>。" +
    "核心记录里 <b>" + ((s.n_year || 0).toLocaleString()) + " 条（" + (s.year_pct_core || s.year_pct || 0) + "%）带明确年份</b>" +
    "（年份区间 " + (s.ymin || "—") + "—" + (s.ymax || "—") + "，含 1949 年前的历史工程）。" +
    "底图为连续年降水量气候场（NASA POWER / MERRA-2 长期气候态，逐县取县城位置），建设强度以「墨色压深」的方式叠在气候色相之上。</p>" +
    "<h5>记录来源与条数</h5><table><tr><th>来源</th><th>已落县记录条数</th></tr>" + rows + "</table>" +
    "<h5>动作与年份分布</h5><p>" + acts + "</p>" + decbar +
    '<div style="height:18px"></div><p style="font-size:11.5px;color:var(--tx-3)">柱高仅为已收录的有年份建设/事件记录数，含建设、退出与拆除溃坝等事件；除险加固名单的列入年不计入。来源覆盖与动作口径不一致，不能据此断言全国实际施工的历史高峰或下降趋势。</p>' +
    "<h5>年份从何而来</h5><p>年份只取来源字面记载，绝不推测。建设与退出记录取其开工、建成或事件年；<b>除险加固名单的年份是列入年，只在明细中单独标注，不计入时间轴、事件次数、年份跨度或时间滑块筛选</b>。" +
    "其中 <b>" + ((W.summary && W.summary.n_join) || 0).toLocaleString() + " 条</b>是用「同名 + 同地（实坐标 40 km 内 / 借用县中心点 130 km 内）+ 候选年份不冲突」的严格条件，" +
    "把无年份条目连到同名的 Wikidata／中文维基／英文维基／名录条目上补得的，明细表里以 <span class=\"jm\">≈</span> 标记；其余年份为该条记录原文所载。</p>" +
    "<h5>建设强度指数（决定深浅）</h5><p><code>raw = 0.26·ln(1+n) + 0.20·ln(1+n_events) + 0.18·ln(1+总库容) + 0.18·ln(1+投资额/10亿) + 0.18·ln(1+大型数×2+重大名录数×3)</code>，" +
    "指数内部已取过对数，因此归一时不再二次取对数——否则西部沙漠里会出现与西南同级的假热点。" +
    "最终深浅 = <code>0.60·min(1, raw ÷ P99.7) + 0.40·分位排名</code> 取 0.95 次幂；掺入分位排名是为了让最密的头部县沿梯度分层，而不是齐刷刷顶到最深。" +
    "n 为按县、规范设施名与类型组去重后的设施数（无名 Wikidata 条目按 QID 区分）；n_events 为有年份记录数，按「设施＋年份＋动作」去重且不含名单列入年。同一设施的库容、投资额、大型与重大标记只取已披露最大值、不重复相加；未披露值按未知处理，不计为 0，因此「大型 0 座」只表示没有已知大型记录。" +
    "归一化标尺固定取当前类型筛选的「全部已收录」视图，累计时间播放可直接比较深浅；<b>切换类型会换标尺，不同类型画面不能直接比较总量</b>。上色采用正片叠底，透明度为 <code>α = min(0.95, max(0.075, 0.98·s^0.55·(160/max(60,底色亮度))^0.30))</code>；强度为零时 α=0。" +
    "目标色在 HSL 中将亮度乘以 <code>1−0.75α</code>、适度提高饱和度，并以软亮度下限避免高强度县变成近黑。每个通道限制在底色的 <code>[1−α, 1]</code> 倍范围内，再反解墨色；图例与地图使用同一合成公式。" +
    "中间时间档只计 1949 年起的有年份记录，无年份条目不进入该历史时段；末档<b>「全部已收录」</b>则计入全部核心设施，包括无年份条目和历史工程。它是收录范围总览，<b>不是2026年的在役设施普查，也不代表每条设施均建于1949年后</b>。" +
    "只有已披露且非名单列入的年份才计入事件次数；拆除、垮坝也属于事件记录，不等同于新增设施；除险加固记录作为设施与加固次数存在，但不带可用年份。省级在册名录不参与强度计算。</p>" +
    "<h5>统计图表与区域聚焦</h5><p>「区域聚焦」在左侧栏第二位，可按省 → 市 → 县逐级下钻；聚焦后地图与叠加层只渲染所选区域，降水场也仅在该区域轮廓内裁切，图面左上角常驻「返回全国」标识。地图上方排列 9 张统计图表（3×3），随「区域聚焦」、设施类型、数据范围与时间轴筛选实时重算：<b>折线图</b>分别为有年份记录年度趋势、累计有年份记录（金色虚线标当前时间档）、年度披露库容（亿m³）；<b>柱状图</b>分别为事件数（省/市/县随聚焦下钻，县级聚焦时金色柱为本县）、披露投资（同样随聚焦下钻）、全国地级市前 8、年代分布（≤1949 至 2020s）与干湿分区（按县城年降水量 &lt;200 / 200–400 / 400–800 / ≥800 mm）；<b>环形图</b>统计所选范围内去重设施座数（按设施去重，随数据范围切换，不随年份档变化）。若所选时段没有有年份记录，时间相关的柱状图会回退显示 1949—2026 全年份，并在标题旁注明，避免留出空白图框。聚焦只改变显示与统计范围，不改变颜色标尺。</p>" +
    "<h5>单幅地图与两种视图</h5><p>地图区域只展示一幅中国地图，可用上方「地图视图」在两套口径间切换：<b>时间线</b>把有年份的记录落到各年，跟随时间轴档位、累计/新增开关、设施类型与聚焦范围变化；<b>全时段</b>把当前数据范围内的设施一次性累计，固定为 1949—2026，不随时间轴变化。末档累计时两种视图一致；在全时段视图下拖动时间轴、点播放或勾选「该时段新增」会自动切回时间线视图。</p>" +
    "<p>地图上方的「数据范围」默认选中<b>仅带时间点数据</b>（只统计有年份的记录）；点选<b>全量数据（含无年份）</b>则计入全部已收录设施（含无年份条目），末档与全时段视图都包含它们。切换范围会同时改变顶栏 KPI、地图深浅、省级悬停卡、环形图与说明条上的设施数；折线图与「有年份记录」柱状图始终只统计有年份记录（不受数据范围影响）。</p>" +
    "<h5>「在册名录」叠加层为何不掺进颜色</h5><p>水利部与部分省水利厅会公开逐座登记的<b>水库名录</b>（含所在县、乡镇、总库容、工程规模、管理单位）。" +
    "这类名录是<b>某一年份的存量清单</b>而不是「哪年建了什么」的事件流水，而且<b>只有少数省公开</b>——本轮已收录 " +
    ((W.mingluMeta && W.mingluMeta.counties) || 0) + " 个县、" +
    ((W.mingluMeta && W.mingluMeta.records) || 0).toLocaleString() + " 座，目前以湖南为完整。" +
    "若把它并进「越多越深」，有名录的省会在图上显得比邻省多建一个数量级，那是<b>数据可得性差异而非建设差异</b>。" +
    "因此这些记录单列一层：勾选「官方水库名录在册」后按县绘青色比例圆（半径∝√座数），点开县可在抽屉底部逐座查看名称、规模、库容、乡镇与管理单位。" +
    "这是本数据集第一次触达<b>小型水库</b>：开放数据（Wikidata／OSM／维基）几乎只著录大、中型工程，而名录里小（2）型占绝大多数。</p>" +
    "<h5>时间轴口径</h5><p>“累计”为截至该年份已出现年份记录的数量；“时段新增”为相邻两个时间点之间的增量。仅有名称而无年份的条目计入数量、不计入事件次数。</p>" +
    "<h5>必须知道的精度限制</h5><ul>" +
    "<li>公开数据源的覆盖不均衡：东部与中部省份的县级水库在维基数据中著录较全，西部与边境县存在系统性缺失；“颜色浅”不等于没有水利设施。</li>" +
    "<li>库容、投资额只有部分条目披露（多为大型工程与名录类条目），因此“规模/投入”维度对小型工程不敏感。</li>" +
    "<li>县级归属由坐标落点判定，边界争议与跨库工程可能落到相邻县；名录类条目按公布文本的县名匹配。</li>" +
    "<li>降水量来自 NASA POWER / MERRA-2 长期气候态，县城位置取点后用指数距离权重插值与平滑生成 0.1° 展示栅格。它是气候示意场，不是县域观测平均或工程施工当年的降水；本项目未验证其与雨量站的误差。</li>" +
    "<li><b>台湾省是省级轮廓代位单元</b>：DataV.GeoAtlas 不发布台湾的县级界线，Overpass 与 OSM REST 本轮也未能重建出可用的 22 个县市面，" +
      "故全岛记为一格。该格的深浅是全岛汇总，不能读作某一个县市的强度（香港 18 区、澳门 8 堂区有正常区划面，不受此限）。</li>" +
    "<li>每条记录都保留 source_url，点击明细表中的名称可跳转核验。</li></ul>" +    "<h5>底图与版权</h5><p>县级边界来自阿里云 DataV.GeoAtlas（原始数据为民政部行政区划）；设施点来自 Wikidata（CC BY-SA）、OpenStreetMap（ODbL）与水利部等公开名录；降水来自 NASA POWER。本图集为研究性整理，非法定图件。字体：中文使用小米 MiSans（遵循《MiSans 字体知识产权许可协议》），数字与西文使用 Times New Roman。</p>";
}

window.addEventListener("resize", () => {
  map.invalidateSize();
  renderCharts();
});
/* 舞台尺寸在装载图表/折叠侧栏时会变；尺寸一变压着国土出框，需要重新取景 */
if (window.ResizeObserver) {
  let roT = 0;
  new ResizeObserver(() => {
    clearTimeout(roT);
    roT = setTimeout(() => {
      if (!layers.county) return;
      if (focus.pvAd) fitFocus(); else frameChina();
    }, 160);
  }).observe($("#stage"));
}
boot();
})();
