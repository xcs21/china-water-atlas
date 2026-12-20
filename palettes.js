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
    },
    /* E · 炭黑珊瑚：Raycast / Framer 式暖炭黑 + 单一珊瑚橙红 + 暖沙色 */
    coral: {
      name: '炭黑珊瑚',
      ref: 'Raycast · Framer',
      desc: '暖调炭黑而非冷蓝，象牙白文字配低饱和珊瑚橙红与暖沙色，暗色里更有人情味。',
      vars: {
        '--scheme':'dark','--bg':'#141314','--bg-grad-top':'#181718','--surface':'#1b1a1c','--surface-2':'#1f1e20','--surface-3':'#252426','--surface-4':'#2a292c','--hover':'#232225','--soft-2':'#262528','--seg-bg':'#262528',
        '--line':'rgba(255,255,255,.09)','--line-2':'rgba(255,255,255,.15)','--line-hover':'rgba(255,255,255,.24)','--tx':'#f2efea','--tx-2':'#a9a5a0','--tx-3':'#76726d',
        '--acc':'#e27761','--acc-2':'#f0a08d','--acc-soft':'rgba(226,119,97,.14)','--on-acc':'#1b0f0c','--acc-rgb':'226,119,97',
        '--sub':'#d8c7b4','--sub-soft':'rgba(216,199,180,.12)','--sub-rgb':'216,199,180','--red':'#e0857d','--red-rgb':'224,133,125',
        '--shadow-rgb':'0,0,0','--map-bg':'#eceff1','--map-line':'#d6dbe0','--scroll':'#2f2d30','--scroll-2':'#3b393d','--boot-bar':'#222124','--hl':'#f2efea',
        '--ch-grid':'rgba(255,255,255,.09)','--ch-axis':'#7d7974','--ch-band':'rgba(226,119,97,.08)','--ch-band2':'rgba(226,119,97,.05)','--ch-line':'#e27761','--ch-cum':'#e8a28e','--ch-cap':'#d8c7b4',
        '--ch-marker':'#e27761','--ch-marker-line':'rgba(226,119,97,.55)','--ch-marker-text':'#f0b3a3','--ch-bar1':'#e27761','--ch-bar2':'#5a443f','--ch-hl':'#f2efea','--ch-hl-text':'#f2efea','--ch-val':'#e3ded7','--ch-lab':'#8f8b85',
        '--ch-inv1':'#d8c7b4','--ch-inv2':'#6c5e55','--ch-inv-val':'#eadfd2','--ch-city1':'#e27761','--ch-city2':'#5e4640','--ch-dec1':'#c9a28f','--ch-dec2':'#5e4a41','--ch-zone1':'#a88f7a','--ch-zone2':'#4b3f38',
        '--ch-pie-other':'#3d3b3f','--ch-pie-text':'#f2efea','--ch-pie-sub':'#938e88',
        '--st1':'#e27761','--st2':'#9f7f76','--st3':'#9f7f76','--st4':'#e6ded1','--on1':'#1b0f0c','--on2':'#fff8f4','--on3':'#fff8f4','--on4':'#1d1712','--st-track':'#262225',
        '--ch-matrix':'#e27761','--ch-matrix-null':'#222124','--ch-matrix-text':'#f2efea'
      }
    },
    /* F · 黑白朱砂：Pentagram / Economist 式墨黑与朱砂，近白纸与灰阶，图表以黑白为主、朱砂点题 */
    ink: {
      name: '黑白朱砂',
      ref: 'Pentagram · Economist · Swiss Editorial',
      desc: '近白纸、墨黑文字和图形，朱砂只用于少量提示与强调，像瑞士平面设计年鉴。',
      vars: {
        '--scheme':'light','--bg':'#f6f5f1','--bg-grad-top':'#f9f8f5','--surface':'#ffffff','--surface-2':'#fbfaf7','--surface-3':'#f4f2ee','--surface-4':'#eeebe6','--hover':'#f6f4f0','--soft-2':'#efede8','--seg-bg':'#efede8',
        '--line':'#e4e1db','--line-2':'#d1cdc5','--line-hover':'#bab5ab','--tx':'#171614','--tx-2':'#5a5752','--tx-3':'#8c8982',
        '--acc':'#b3342b','--acc-2':'#8c251e','--acc-soft':'#f7e9e7','--on-acc':'#fffaf8','--acc-rgb':'179,52,43',
        '--sub':'#5f5c58','--sub-soft':'#efedea','--sub-rgb':'95,92,88','--red':'#b3342b','--red-rgb':'179,52,43',
        '--shadow-rgb':'25,22,18','--map-bg':'#eef0ea','--map-line':'#dfe2dc','--scroll':'#d6d2cb','--scroll-2':'#c7c2b9','--boot-bar':'#e8e4dd','--hl':'#1b1a18',
        '--ch-grid':'#e8e5df','--ch-axis':'#8c8982','--ch-band':'#f0ede8','--ch-band2':'#e9e5df','--ch-line':'#1b1a18','--ch-cum':'#5a5752','--ch-cap':'#b3342b',
        '--ch-marker':'#b3342b','--ch-marker-line':'#c98b84','--ch-marker-text':'#8c251e','--ch-bar1':'#1b1a18','--ch-bar2':'#b9b4ac','--ch-hl':'#b3342b','--ch-hl-text':'#8c251e','--ch-val':'#2a2825','--ch-lab':'#706d68',
        '--ch-inv1':'#4c4a46','--ch-inv2':'#c8c3ba','--ch-inv-val':'#2e2c29','--ch-city1':'#1b1a18','--ch-city2':'#b9b4ac','--ch-dec1':'#6c6862','--ch-dec2':'#c9c5bd','--ch-zone1':'#4b4945','--ch-zone2':'#c2beb6',
        '--ch-pie-other':'#d0ccc4','--ch-pie-text':'#171614','--ch-pie-sub':'#8c8982',
        '--st1':'#1b1a18','--st2':'#8a837a','--st3':'#d8d1c7','--st4':'#b3342b','--on1':'#fbf9f5','--on2':'#fffaf5','--on3':'#1d1b18','--on4':'#fff8f5','--st-track':'#ece9e4',
        '--ch-matrix':'#b3342b','--ch-matrix-null':'#f0ede8','--ch-matrix-text':'#171614'
      }
    },
    /* G · 摩卡奶油：Aesop / 高端酒店式深咖棕 + 奶油白 + 焦糖，暗色但温暖 */
    mocha: {
      name: '摩卡奶油',
      ref: 'Aesop · Aman · Maison Editorial',
      desc: '深意式浓缩咖啡底、奶油白文字与焦糖色，暗色里最温暖克制的一版。',
      vars: {
        '--scheme':'dark','--bg':'#14110e','--bg-grad-top':'#191511','--surface':'#1c1814','--surface-2':'#211c17','--surface-3':'#28221c','--surface-4':'#2e2720','--hover':'#241f19','--soft-2':'#29231c','--seg-bg':'#29231c',
        '--line':'rgba(255,255,255,.09)','--line-2':'rgba(255,255,255,.15)','--line-hover':'rgba(255,255,255,.22)','--tx':'#f1e9dd','--tx-2':'#b3a696','--tx-3':'#837768',
        '--acc':'#c89a66','--acc-2':'#dfb688','--acc-soft':'rgba(200,154,102,.14)','--on-acc':'#1d140c','--acc-rgb':'200,154,102',
        '--sub':'#a58a86','--sub-soft':'rgba(165,138,134,.14)','--sub-rgb':'165,138,134','--red':'#d98d7c','--red-rgb':'217,141,124',
        '--shadow-rgb':'0,0,0','--map-bg':'#ecebe8','--map-line':'#d8d6d0','--scroll':'#322b24','--scroll-2':'#3e352c','--boot-bar':'#231e19','--hl':'#f1e9dd',
        '--ch-grid':'rgba(255,255,255,.09)','--ch-axis':'#82776b','--ch-band':'rgba(200,154,102,.08)','--ch-band2':'rgba(200,154,102,.05)','--ch-line':'#c89a66','--ch-cum':'#d9b78f','--ch-cap':'#a58a86',
        '--ch-marker':'#c89a66','--ch-marker-line':'rgba(200,154,102,.55)','--ch-marker-text':'#e3c39c','--ch-bar1':'#c89a66','--ch-bar2':'#5c4634','--ch-hl':'#f1e9dd','--ch-hl-text':'#f1e9dd','--ch-val':'#e7ded1','--ch-lab':'#9a8e80',
        '--ch-inv1':'#a58a86','--ch-inv2':'#594a49','--ch-inv-val':'#dac3c1','--ch-city1':'#c89a66','--ch-city2':'#5c4634','--ch-dec1':'#c2a184','--ch-dec2':'#5e4b3b','--ch-zone1':'#b39b84','--ch-zone2':'#54453a',
        '--ch-pie-other':'#3d3832','--ch-pie-text':'#f1e9dd','--ch-pie-sub':'#94897b',
        '--st1':'#c89a66','--st2':'#a58a86','--st3':'#9f8170','--st4':'#e6dac8','--on1':'#1d140c','--on2':'#17110f','--on3':'#fff7ef','--on4':'#1c160f','--st-track':'#2a231c',
        '--ch-matrix':'#c89a66','--ch-matrix-null':'#231e19','--ch-matrix-text':'#f1e9dd'
      }
    },
    /* H · 雾蓝陶土：冷雾蓝灰底 + 深石板蓝 + 陶土橙，冷静中带一点手作温度 */
    fog: {
      name: '雾蓝陶土',
      ref: 'Basecamp · 37signals · Scandinavian Editorial',
      desc: '雾蓝灰底、深石板蓝与陶土橙，比纯蓝多手作温度，比暖纸多冷静感。',
      vars: {
        '--scheme':'light','--bg':'#eef1f4','--bg-grad-top':'#f3f5f7','--surface':'#ffffff','--surface-2':'#fafbfc','--surface-3':'#f3f5f7','--surface-4':'#eaeef2','--hover':'#f5f7f9','--soft-2':'#edf0f3','--seg-bg':'#edf0f3',
        '--line':'#e0e5ea','--line-2':'#cbd3db','--line-hover':'#b4bfca','--tx':'#1e2a35','--tx-2':'#586672','--tx-3':'#87949f',
        '--acc':'#b65f45','--acc-2':'#914831','--acc-soft':'#f7ebe6','--on-acc':'#fffaf7','--acc-rgb':'182,95,69',
        '--sub':'#4d6f8c','--sub-soft':'#eaf0f5','--sub-rgb':'77,111,140','--red':'#b65f45','--red-rgb':'182,95,69',
        '--shadow-rgb':'22,32,42','--map-bg':'#edf0f3','--map-line':'#dbe1e7','--scroll':'#d2d9e0','--scroll-2':'#c2cbd4','--boot-bar':'#e2e8ed','--hl':'#233240',
        '--ch-grid':'#e4e9ee','--ch-axis':'#8a97a2','--ch-band':'#eef1f4','--ch-band2':'#e6ebf0','--ch-line':'#233240','--ch-cum':'#4d6f8c','--ch-cap':'#b65f45',
        '--ch-marker':'#b65f45','--ch-marker-line':'#d49c89','--ch-marker-text':'#914831','--ch-bar1':'#233240','--ch-bar2':'#aebdca','--ch-hl':'#b65f45','--ch-hl-text':'#914831','--ch-val':'#2c3944','--ch-lab':'#73818d',
        '--ch-inv1':'#4d6f8c','--ch-inv2':'#bfd0de','--ch-inv-val':'#35536b','--ch-city1':'#233240','--ch-city2':'#aebdca','--ch-dec1':'#6b7a88','--ch-dec2':'#c5ced7','--ch-zone1':'#4d6f8c','--ch-zone2':'#b8cfdd',
        '--ch-pie-other':'#cbd3db','--ch-pie-text':'#1e2a35','--ch-pie-sub':'#87949f',
        '--st1':'#233240','--st2':'#7b8e9f','--st3':'#c5d2dd','--st4':'#b65f45','--on1':'#f9fbfc','--on2':'#13202b','--on3':'#18232d','--on4':'#fff8f4','--st-track':'#e8edf1',
        '--ch-matrix':'#4d6f8c','--ch-matrix-null':'#e9eef3','--ch-matrix-text':'#1e2a35'
      }
    }
  };
  const order = ['snow', 'paper', 'lilac', 'obsidian', 'coral', 'ink', 'mocha', 'fog'];
  const params = new URLSearchParams(location.search);
  let saved = null;
  try { saved = localStorage.getItem('wqdTheme'); } catch (e) {}
  const pick = THEMES[params.get('theme')] ? params.get('theme') : (THEMES[saved] ? saved : 'paper');
  const theme = THEMES[pick];
  const root = document.documentElement;
  root.dataset.theme = pick;
  for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(k, v);
  window.WQTheme = {name: pick, order, themes: THEMES};

  /* UI 布局变体：?ui=editorial|swiss|plates|console|soft，样式在 ui.css */
  const UIS = ['editorial', 'swiss', 'plates', 'console', 'soft'];
  let savedUi = null;
  try { savedUi = localStorage.getItem('wqdUI'); } catch (e) {}
  const ui = UIS.includes(params.get('ui')) ? params.get('ui') : (UIS.includes(savedUi) ? savedUi : 'editorial');
  root.dataset.ui = ui;
  window.WQUI = {name: ui, order: UIS};
})();
