/* 配色主题注册表：?theme=snow|paper|lilac|obsidian 切换，CSS 变量与图表色板同步生效 */
(function () {
  'use strict';
  const THEMES = {
    /* A · 雪白靛蓝：Vercel 式近白 + 墨黑 + 少量靛蓝，Stripe/Apple 式克制强调 */
    snow: {
      name: '雪白靛蓝',
      ref: 'Vercel · Stripe · Apple',
      desc: '近白而非纯白，墨黑文字，靛蓝只出现在少数关键处，图表以墨黑与靛蓝为主。',
      vars: {
        '--scheme':'light','--bg':'#f5f5f7','--bg-grad-top':'#f8f8fa','--surface':'#ffffff','--surface-2':'#fbfbfd','--surface-3':'#f5f6f8','--surface-4':'#f0f1f4','--hover':'#f6f7f9','--soft-2':'#eef0f4','--seg-bg':'#eef0f4',
        '--line':'#e5e6ea','--line-2':'#d2d5dc','--line-hover':'#c1c6d0','--tx':'#1d1d1f','--tx-2':'#5f6169','--tx-3':'#8d9099',
        '--acc':'#4f46e5','--acc-2':'#3a33b8','--acc-soft':'#ecebfe','--on-acc':'#ffffff','--acc-rgb':'79,70,229',
        '--sub':'#6c6f7d','--sub-soft':'#f1f2f6','--sub-rgb':'108,111,125','--red':'#b34a4a','--red-rgb':'179,74,74',
        '--shadow-rgb':'20,22,30','--map-bg':'#edf0f3','--map-line':'#dde2e6','--scroll':'#d3d6de','--scroll-2':'#c4c8d2','--boot-bar':'#e6e8ee','--hl':'#1f2026',
        '--ch-grid':'#e8e9ee','--ch-axis':'#8d9099','--ch-band':'#f0f0f6','--ch-band2':'#e8e8f3','--ch-line':'#4f46e5','--ch-cum':'#6f67d9','--ch-cap':'#6c6f7d',
        '--ch-marker':'#4f46e5','--ch-marker-line':'#7c75e6','--ch-marker-text':'#3c36b5','--ch-bar1':'#4f46e5','--ch-bar2':'#b9b8f2','--ch-hl':'#1f2026','--ch-hl-text':'#1f2026','--ch-val':'#2b2d35','--ch-lab':'#70727c',
        '--ch-inv1':'#63667f','--ch-inv2':'#c5c7dd','--ch-inv-val':'#444763','--ch-city1':'#4f46e5','--ch-city2':'#b9b8f2','--ch-dec1':'#5f6472','--ch-dec2':'#b6bac6','--ch-zone1':'#49557d','--ch-zone2':'#b3bddc',
        '--ch-pie-other':'#c5c8d0','--ch-pie-text':'#1d1d1f','--ch-pie-sub':'#8a8d97',
        '--st1':'#4f46e5','--st2':'#8f93e6','--st3':'#d9dbf8','--st4':'#6c6f7d','--on1':'#ffffff','--on2':'#1d1d1f','--on3':'#1d1d1f','--on4':'#ffffff','--st-track':'#eef0f4',
        '--ch-matrix':'#4f46e5','--ch-matrix-null':'#eef0f5','--ch-matrix-text':'#1d1d1f'
      }
    },
    /* B · 纸本松绿：FT / Economist / OWID 式暖纸、墨绿与陶土，数据新闻编辑部质感 */
    paper: {
      name: '纸本松绿',
      ref: 'FT · Economist · Our World in Data',
      desc: '暖纸底色、深松绿主色与陶土辅色，像一份印刷版年度数据特刊。',
      vars: {
        '--scheme':'light','--bg':'#f5f1e8','--bg-grad-top':'#f8f5ee','--surface':'#fffdf9','--surface-2':'#faf7f1','--surface-3':'#f4efe6','--surface-4':'#efe9df','--hover':'#f8f4ed','--soft-2':'#f0ebe1','--seg-bg':'#efe9df',
        '--line':'#e5ded2','--line-2':'#d2c8ba','--line-hover':'#bdb09f','--tx':'#1e2622','--tx-2':'#59635c','--tx-3':'#8b938c',
        '--acc':'#1f5a45','--acc-2':'#164434','--acc-soft':'#e6efe9','--on-acc':'#f9f6ef','--acc-rgb':'31,90,69',
        '--sub':'#9a6247','--sub-soft':'#f3e8df','--sub-rgb':'154,98,71','--red':'#a8443d','--red-rgb':'168,68,61',
        '--shadow-rgb':'40,32,20','--map-bg':'#eef1ea','--map-line':'#dfe4db','--scroll':'#d6cec0','--scroll-2':'#c9bfae','--boot-bar':'#e9e1d4','--hl':'#2f3a34',
        '--ch-grid':'#e9e3d8','--ch-axis':'#8c8c82','--ch-band':'#eee7da','--ch-band2':'#e7dfd1','--ch-line':'#1f5a45','--ch-cum':'#4a7a65','--ch-cap':'#9a6247',
        '--ch-marker':'#1f5a45','--ch-marker-line':'#6f9a86','--ch-marker-text':'#174434','--ch-bar1':'#1f5a45','--ch-bar2':'#a7c1b1','--ch-hl':'#9a6247','--ch-hl-text':'#7a4a33','--ch-val':'#2a342e','--ch-lab':'#6f756e',
        '--ch-inv1':'#9a6247','--ch-inv2':'#d9c2b0','--ch-inv-val':'#6e4834','--ch-city1':'#1f5a45','--ch-city2':'#a7c1b1','--ch-dec1':'#7c7a5c','--ch-dec2':'#c9c7ae','--ch-zone1':'#3f6a70','--ch-zone2':'#aec9cc',
        '--ch-pie-other':'#d1ccc0','--ch-pie-text':'#1e2622','--ch-pie-sub':'#8b938c',
        '--st1':'#1f5a45','--st2':'#8fae9c','--st3':'#d4e2d8','--st4':'#9a6247','--on1':'#f9f6ef','--on2':'#1e2622','--on3':'#1e2622','--on4':'#fff8f2','--st-track':'#eee9df',
        '--ch-matrix':'#1f5a45','--ch-matrix-null':'#f0ece3','--ch-matrix-text':'#1e2622'
      }
    },
    /* C · 晨雾紫灰：Mercury 式淡紫白画布、炭黑与烟蓝，柔和但克制 */
    lilac: {
      name: '晨雾紫灰',
      ref: 'Mercury · Notion · Linear Light',
      desc: '带一点紫调的近白画布，烟雾靛与灰紫为主，整体安静、柔和。',
      vars: {
        '--scheme':'light','--bg':'#f5f4fa','--bg-grad-top':'#f8f7fc','--surface':'#ffffff','--surface-2':'#fbfafe','--surface-3':'#f5f4fb','--surface-4':'#eeecf7','--hover':'#f7f6fc','--soft-2':'#efedf7','--seg-bg':'#eeecf7',
        '--line':'#e4e1ef','--line-2':'#d1cce2','--line-hover':'#bfb8d6','--tx':'#201d2e','--tx-2':'#5e5a73','--tx-3':'#928da6',
        '--acc':'#4c4f7d','--acc-2':'#383b63','--acc-soft':'#eaeaf5','--on-acc':'#ffffff','--acc-rgb':'76,79,125',
        '--sub':'#8a6f9e','--sub-soft':'#f2ecf6','--sub-rgb':'138,111,158','--red':'#a85860','--red-rgb':'168,88,96',
        '--shadow-rgb':'30,24,48','--map-bg':'#eef0f2','--map-line':'#dfe2e9','--scroll':'#d5d0e2','--scroll-2':'#c7c0d8','--boot-bar':'#e8e4f2','--hl':'#2e2b40',
        '--ch-grid':'#e9e6f1','--ch-axis':'#8d88a2','--ch-band':'#f0edf8','--ch-band2':'#e8e3f4','--ch-line':'#4c4f7d','--ch-cum':'#7a79a6','--ch-cap':'#9a7f9f',
        '--ch-marker':'#4c4f7d','--ch-marker-line':'#8e90b6','--ch-marker-text':'#383b63','--ch-bar1':'#4c4f7d','--ch-bar2':'#c5c0e0','--ch-hl':'#8a6f9e','--ch-hl-text':'#6f577f','--ch-val':'#2c2940','--ch-lab':'#726e85',
        '--ch-inv1':'#7d6f95','--ch-inv2':'#d6cde0','--ch-inv-val':'#59486b','--ch-city1':'#4c4f7d','--ch-city2':'#c5c0e0','--ch-dec1':'#6c6484','--ch-dec2':'#c3bcd4','--ch-zone1':'#4d6280','--ch-zone2':'#b8c6db',
        '--ch-pie-other':'#d2cfe0','--ch-pie-text':'#201d2e','--ch-pie-sub':'#8f8aa2',
        '--st1':'#4c4f7d','--st2':'#9d99c5','--st3':'#dedbf0','--st4':'#9a7f9f','--on1':'#ffffff','--on2':'#201d2e','--on3':'#201d2e','--on4':'#ffffff','--st-track':'#eeecf6',
        '--ch-matrix':'#4c4f7d','--ch-matrix-null':'#efedf7','--ch-matrix-text':'#201d2e'
      }
    },
    /* D · 曜石鸢尾：Linear 式近中性炭黑 + 单一柔和鸢尾蓝紫，不用大面积冷蓝 */
    obsidian: {
      name: '曜石鸢尾',
      ref: 'Linear · Raycast · Vercel Dark',
      desc: '中性炭黑底而不是深蓝底，象牙白文字，仅用低饱和鸢尾蓝紫作强调。',
      vars: {
        '--scheme':'dark','--bg':'#0e0f12','--bg-grad-top':'#111216','--surface':'#15161a','--surface-2':'#18191e','--surface-3':'#1d1f25','--surface-4':'#20222a','--hover':'#1c1e24','--soft-2':'#20222a','--seg-bg':'#20222a',
        '--line':'rgba(255,255,255,.08)','--line-2':'rgba(255,255,255,.14)','--line-hover':'rgba(255,255,255,.22)','--tx':'#e9e8e4','--tx-2':'#a2a2ac','--tx-3':'#70707a',
        '--acc':'#8b93f8','--acc-2':'#aeb4fb','--acc-soft':'rgba(139,147,248,.13)','--on-acc':'#0e0f12','--acc-rgb':'139,147,248',
        '--sub':'#b7a6e0','--sub-soft':'rgba(183,166,224,.12)','--sub-rgb':'183,166,224','--red':'#e0857d','--red-rgb':'224,133,125',
        '--shadow-rgb':'0,0,0','--map-bg':'#e9edf2','--map-line':'#d5dbe4','--scroll':'#2a2c34','--scroll-2':'#34363f','--boot-bar':'#1e2026','--hl':'#e9e8e4',
        '--ch-grid':'rgba(255,255,255,.08)','--ch-axis':'#7c7c87','--ch-band':'rgba(139,147,248,.08)','--ch-band2':'rgba(139,147,248,.05)','--ch-line':'#8b93f8','--ch-cum':'#b2b7fb','--ch-cap':'#c4a3d6',
        '--ch-marker':'#8b93f8','--ch-marker-line':'rgba(139,147,248,.55)','--ch-marker-text':'#c7cbff','--ch-bar1':'#8b93f8','--ch-bar2':'#3c406a','--ch-hl':'#e9e8e4','--ch-hl-text':'#e9e8e4','--ch-val':'#d7d7e0','--ch-lab':'#8f8f9a',
        '--ch-inv1':'#b6a6e0','--ch-inv2':'#585c8e','--ch-inv-val':'#d3ccf0','--ch-city1':'#8b93f8','--ch-city2':'#3c416b','--ch-dec1':'#c4a3d6','--ch-dec2':'#5e4a6c','--ch-zone1':'#6fa3c7','--ch-zone2':'#2f4a62',
        '--ch-pie-other':'#3a3c46','--ch-pie-text':'#e9e8e4','--ch-pie-sub':'#8c8c97',
        '--st1':'#8b93f8','--st2':'#6d74c9','--st3':'#c4a3d6','--st4':'#d6d3c9','--on1':'#0f1015','--on2':'#0f1015','--on3':'#13111a','--on4':'#17181d','--st-track':'#22242c',
        '--ch-matrix':'#8b93f8','--ch-matrix-null':'#1e2026','--ch-matrix-text':'#e9e8e4'
      }
    }
  };
  const order = ['snow', 'paper', 'lilac', 'obsidian'];
  const params = new URLSearchParams(location.search);
  let saved = null;
  try { saved = localStorage.getItem('wqdTheme'); } catch (e) {}
  const pick = THEMES[params.get('theme')] ? params.get('theme') : (THEMES[saved] ? saved : 'snow');
  const theme = THEMES[pick];
  const root = document.documentElement;
  root.dataset.theme = pick;
  for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(k, v);
  window.WQTheme = {name: pick, order, themes: THEMES};
})();
