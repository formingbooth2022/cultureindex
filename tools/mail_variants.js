// 메일 시안 1·2·3안 — mail_ci.gs의 데이터 함수(mlWeek_, mlPickFor_ 등)를 그대로 쓰고 본문 모양만 바꾼다.
// 공통: 네이버 등 넓은 메일 화면에서 양옆이 회색으로 비지 않도록 바깥 배경을 '의도된 면'으로 채운다.
var VF = "font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";
function vWhen_(x) { return x.tm || ((x.sd || '').slice(5).replace('-', '.') + (x.ed && x.ed !== x.sd ? '–' + x.ed.slice(5).replace('-', '.') : '')); }
function vDate_(x) { return (x.sd || '').slice(5).replace('-', '.') + (x.ed && x.ed !== x.sd ? '–' + x.ed.slice(5).replace('-', '.') : ''); }
function vPrep_(m, sub, wk, L) {
  var s = ML[m], links = mlLinks_(m, sub[2], sub[3], sub[5]);
  var see = L.filter(function (x) { return x.kind !== '참여·모집'; }), ap = L.filter(function (x) { return x.kind === '참여·모집'; }).slice(0, 4);
  see.forEach(function (x) { if (x.img && !mlImgOk_(x.img)) x.img = ''; });
  var sat = new Date(wk.date + 'T00:00:00+09:00');
  return { s: s, links: links, see: see, ap: ap, reg: mlRegLabel_(sub[2]), il: interestLabel_(m, sub[3]), unit: m === 'su' ? '곳' : '편',
    sat: sat, dd: Number(wk.date.slice(5, 7)) + '월 ' + Number(wk.date.slice(8, 10)) + '일',
    href: function (x) { return x.u && /^https?:/.test(x.u) ? x.u : links.site; } };
}
function vFoot_(P, dark) {
  var c = dark ? '#9a9a9a' : '#777';
  return '<tr><td style="padding:22px 28px 30px;' + VF + 'font-size:12px;line-height:1.7;color:' + c + '">' + P.s.name + ' · 발행처 ' + ML_PUB + ' · 인터넷신문 등록 준비 중 · 문의 ' + ML_CONTACT + '<br>'
    + '누리집에서 주간 맞춤 메일을 신청하고 확인 버튼을 누른 분께만 보내요. 일정·가격은 바뀔 수 있으니 가기 전에 공식 안내를 꼭 확인해 주세요.<br>'
    + '<a href="' + P.links.setting + '" style="color:' + c + '">조건 바꾸기</a> · <a href="' + P.links.unsub + '" style="color:' + c + '">수신거부</a></td></tr>';
}
function vImg_(u, w, h, extra) { return '<img src="' + u + '" width="' + w + '" style="display:block;width:100%;max-width:' + w + 'px;' + (h ? 'height:' + h + 'px;object-fit:cover;' : 'height:auto;') + 'border:0;background:#333' + (extra || '') + '" alt="">'; }

/* ───────── 1안: 카드뉴스형 (검은 바탕, 한 편 = 한 장) ───────── */
function vA_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var cards = P.see.filter(function (x) { return x.img; }).concat(P.see.filter(function (x) { return !x.img; })).slice(0, 8);
  var cov = cards.filter(function (x) { return x.img; }).slice(0, 4);
  var h = '';
  // 표지: 포스터 4장 모자이크 + 큰 제목
  h += '<tr><td style="padding:26px 24px 6px;' + VF + 'color:#fff"><span style="font-size:18px;font-weight:900;letter-spacing:-1px">' + s.name + '<span style="color:' + s.color + '">.</span></span><span style="float:right;font-size:12px;color:#aaa;padding-top:5px">' + wk.no + ' · ' + P.dd + ' 주말</span></td></tr>';
  if (cov.length >= 2) {
    h += '<tr><td style="padding:14px 24px 0"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr>';
    cov.forEach(function (x) { h += '<td width="' + Math.floor(100 / cov.length) + '%" style="padding:0 2px">' + vImg_(x.img, 140, 190) + '</td>'; });
    h += '</tr></table></td></tr>';
  }
  h += '<tr><td style="padding:22px 24px 8px;' + VF + 'color:#fff">'
     + '<div style="font-size:13px;font-weight:800;color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:34px;line-height:1.2;font-weight:900;letter-spacing:-1.2px;margin-top:8px">이번 주말<br>' + (m === 'su' ? '아이와 갈 곳' : mlEsc_(P.il)) + ' <span style="color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + L.length + P.unit + '</span></div>'
     + '<div style="font-size:14px;color:#bbb;margin-top:10px">한 장씩 넘겨 보듯 내려 보세요. ‘이번 주 시작’·‘마지막 주’ 표시를 붙였어요.</div></td></tr>';
  // 카드
  cards.forEach(function (x, i) {
    var no = (i < 9 ? '0' : '') + (i + 1), b = mlBadge_(x.rk);
    h += '<tr><td style="padding:26px 24px 0;' + VF + 'color:#fff">'
       + (x.img ? '<a href="' + H(x) + '">' + vImg_(x.img, 552, 0, ';max-height:620px;object-fit:cover') + '</a>' : '<div style="height:90px;background:' + s.color + '"></div>')
       + '<div style="padding:16px 0 0">'
       + '<span style="font-size:15px;font-weight:900;color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + no + '</span>'
       + (b ? ' <span style="font-size:11px;font-weight:800;color:#111;background:' + (x.rk === 1 ? '#ff6b57' : '#fff') + ';padding:2px 7px;margin-left:6px">' + b + '</span>' : '')
       + '<div style="font-size:22px;line-height:1.3;font-weight:900;letter-spacing:-.5px;margin-top:4px"><a href="' + H(x) + '" style="color:#fff;text-decoration:none">' + mlEsc_(x.n) + '</a></div>'
       + '<div style="font-size:14px;line-height:1.75;color:#ddd;margin-top:8px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · '))
       + '<br>🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | '))
       + ((x.p || x.age) ? '<br>🎟 ' + mlEsc_([x.p, x.age].filter(String).join(' · ')) : '') + '</div>'
       + '<a href="' + H(x) + '" style="display:inline-block;margin-top:12px;font-size:14px;font-weight:800;color:#111;background:#fff;text-decoration:none;padding:9px 14px">공식 안내·예매 →</a></div></td></tr>';
  });
  var more = L.length - cards.length - P.ap.length;
  h += '<tr><td align="center" style="padding:36px 24px 8px;' + VF + 'color:#fff"><div style="font-size:15px;color:#bbb">' + (more > 0 ? '여기 못 담은 ' + more + P.unit + '도 있어요' : '이번 주 목록은 누리집에도 있어요') + '</div>'
     + '<a href="' + P.links.site + '" style="display:inline-block;margin-top:12px;background:' + s.color + ';color:#fff;text-decoration:none;font-size:17px;font-weight:900;padding:17px 30px">' + (more > 0 ? '나머지 ' + more + P.unit + ' 보기 →' : s.name + '에서 보기 →') + '</a></td></tr>';
  return '<div style="background:#111;padding:10px 0 0"><table cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#111;border-collapse:collapse">' + h + vFoot_(P, true) + '</table></div>';
}

/* ───────── 2안: 주말 달력형 (요일별 한눈표 + 마감 임박 먼저) ───────── */
function vB_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var days = [-2, -1, 0, 1].map(function (k) { var d = addDays_(P.sat, k); return { iso: fmt_(d), lab: ['목', '금', '토', '일'][k + 2], n: Number(fmt_(d).slice(8)) }; });
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  var h = '';
  // 머리: 브랜드색 띠 (바깥 전체 폭까지 칠함)
  h += '<tr><td style="padding:28px 26px 24px;' + VF + 'color:#fff">'
     + '<div style="font-size:14px;font-weight:800;opacity:.85">' + s.name + ' · ' + wk.no + '</div>'
     + '<div style="font-size:15px;font-weight:800;margin-top:14px">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:40px;line-height:1.1;font-weight:900;letter-spacing:-1.5px;margin-top:6px">' + days[0].n + '–' + days[3].n + '일, ' + L.length + P.unit + '</div>'
     + '<div style="font-size:14px;margin-top:10px;opacity:.9">요일별로 볼 수 있는 곳을 표로 먼저 보여 드려요.</div></td></tr>';
  var hdr = h; h = '';
  // 달력표
  var pool = P.see.filter(function (x) { return x.rk !== 3; }).slice(0, 14);
  h += '<tr><td style="background:#fff;padding:22px 16px 6px"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed">';
  h += '<tr>' + days.map(function (d) { var we = d.lab === '토' || d.lab === '일'; return '<td style="' + VF + 'padding:0 3px 8px;text-align:center"><div style="font-size:12px;font-weight:800;color:' + (we ? s.color : '#888') + '">' + d.lab + '</div><div style="font-size:22px;font-weight:900;color:' + (we ? s.color : '#171717') + '">' + d.n + '</div></td>'; }).join('') + '</tr><tr>';
  days.forEach(function (d) {
    var xs = pool.filter(function (x) { return on(x, d); }).slice(0, 4);
    h += '<td valign="top" style="padding:0 3px;' + VF + '">' + xs.map(function (x) {
      return '<a href="' + H(x) + '" style="display:block;text-decoration:none;color:#171717;margin-bottom:6px;background:' + (x.rk === 1 ? '#fff0ec' : '#f4f3ef') + ';border-top:3px solid ' + (x.rk === 1 ? '#e2412b' : s.color) + '">'
        + (x.img ? '<img src="' + x.img + '" width="130" style="display:block;width:100%;height:84px;object-fit:cover;border:0" alt="">' : '')
        + '<div style="padding:5px 6px 7px;font-size:11.5px;line-height:1.35;font-weight:800;word-break:keep-all">' + mlEsc_(String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 22)) + '</div></a>';
    }).join('') + (pool.filter(function (x) { return on(x, d); }).length > 4 ? '<div style="font-size:11px;color:#888;text-align:center">+' + (pool.filter(function (x) { return on(x, d); }).length - 4) + '</div>' : '') + '</td>';
  });
  h += '</tr></table><div style="' + VF + 'font-size:11.5px;color:#888;padding:4px 4px 0"><span style="color:#e2412b">■</span> 이번 주가 마지막 &nbsp; <span style="color:' + s.color + '">■</span> 진행 중</div></td></tr>';
  // 목록: 마지막 주 → 이번 주 시작 → 진행 중 → 상시 (Time Out식 왼쪽 사진·오른쪽 글)
  var groups = [[1, '⏰ 이번 주가 마지막', '#e2412b'], [0, '🆕 이번 주 시작', s.color], [2, '진행 중', '#171717'], [3, '언제 가도 되는 곳', '#777']];
  groups.forEach(function (g) {
    var xs = P.see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 5);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:22px 26px 2px;' + VF + '"><div style="font-size:18px;font-weight:900;color:' + g[2] + ';border-bottom:2px solid ' + g[2] + ';padding-bottom:8px">' + g[1] + ' <span style="font-size:14px">' + xs.length + '</span></div>';
    xs.forEach(function (x) {
      h += '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>'
         + '<td width="118" valign="top" style="padding:14px 14px 14px 0"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="104" style="display:block;width:104px;height:138px;object-fit:cover;border:0" alt="">' : '<div style="width:104px;height:138px;background:#f4f3ef"></div>') + '</a></td>'
         + '<td valign="top" style="padding:14px 0;' + VF + '"><a href="' + H(x) + '" style="font-size:17px;line-height:1.35;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a>'
         + '<div style="font-size:13.5px;color:#555;margin-top:6px">' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</div>'
         + '<div style="font-size:14px;font-weight:800;margin-top:3px">' + mlEsc_([vWhen_(x), x.p].filter(String).join(' · ')) + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:8px;font-size:13px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내 →</a></td></tr></table>';
    });
    h += '</td></tr>';
  });
  h += '<tr><td align="center" style="background:#fff;padding:30px 26px 10px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 달력으로 보기 →</a></td></tr>';
  // 바깥: 위 띠는 브랜드색, 아래는 흰색 — 둘 다 메일 화면 전체 폭을 채운다
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}

/* ───────── 3안: 편지형 매거진 (목차 → 에디터 픽 → 상자 카드) ───────── */
function vC_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var withImg = P.see.filter(function (x) { return x.img; });
  var hero = withImg[0] || P.see[0], rest = P.see.filter(function (x) { return x !== hero; });
  rest.sort(function (a, b) { return (!!b.img) - (!!a.img) || a.rk - b.rk; });
  var grid = rest.slice(0, 6), last = P.see.filter(function (x) { return x.rk === 1; }), fresh = P.see.filter(function (x) { return x.rk === 0; });
  var tint = m === 'su' ? '#fff3ea' : '#eef1ff';
  var h = '';
  h += '<tr><td style="padding:22px 28px 0;' + VF + '"><span style="font-size:21px;font-weight:900;letter-spacing:-1px;color:#171717">' + s.name + '<span style="color:' + s.color + '">.</span></span><span style="float:right;font-size:12px;color:#888;padding-top:6px">' + wk.no + ' · 매주 목요일</span></td></tr>';
  // 제목: 뉴닉식 하이라이트 상자
  h += '<tr><td style="padding:26px 28px 6px;' + VF + '"><div style="font-size:13px;font-weight:800;color:' + s.color + '">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:30px;line-height:1.45;font-weight:900;letter-spacing:-1px;margin-top:8px;color:#171717">이번 주말 ' + mlEsc_(P.reg) + '에서<br><span style="background:' + s.color + ';color:#fff;padding:0 8px">' + (m === 'su' ? '아이와 갈 곳 ' : mlEsc_(P.il) + ' ') + L.length + P.unit + '</span></div></td></tr>';
  // 목차 (Morning Brew 'In today's newsletter')
  var toc = [];
  if (last.length) toc.push('⏰ 이번 주가 마지막인 ' + last.length + P.unit);
  if (fresh.length) toc.push('🆕 이번 주 새로 시작하는 ' + fresh.length + P.unit);
  toc.push('📍 ' + mlEsc_(P.reg) + '에서 지금 볼 수 있는 ' + P.see.length + P.unit + ' 전체');
  if (P.ap.length) toc.push('✍️ 지금 신청 받는 프로그램 ' + P.ap.length + '개');
  h += '<tr><td style="padding:14px 28px 6px;' + VF + '"><div style="background:' + tint + ';padding:16px 18px;font-size:15px;line-height:1.9;color:#171717"><b>이번 메일에서</b><br>' + toc.join('<br>') + '</div></td></tr>';
  // 에디터 픽
  if (hero) {
    h += '<tr><td style="padding:26px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">이번 주 첫 번째</div>'
       + '<a href="' + H(hero) + '" style="display:block;font-size:24px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none;margin:6px 0 14px">' + mlEsc_(hero.n) + '</a>'
       + (hero.img ? '<a href="' + H(hero) + '">' + vImg_(hero.img, 544, 0, ';max-height:560px;object-fit:cover') + '</a>' : '')
       + '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px;border-collapse:collapse;font-size:14px">'
       + [['장소', [hero.c || hero.r, hero.v].filter(String).join(' · ')], ['일정', [vDate_(hero), hero.tm].filter(String).join(' | ')], ['가격', hero.p], ['관람', hero.age]].filter(function (r) { return r[1]; })
         .map(function (r) { return '<tr><td width="54" style="' + VF + 'padding:5px 0;color:#888;font-weight:700;border-bottom:1px solid #eee">' + r[0] + '</td><td style="' + VF + 'padding:5px 0;font-weight:700;border-bottom:1px solid #eee">' + mlEsc_(r[1]) + '</td></tr>'; }).join('')
       + '</table><a href="' + H(hero) + '" style="display:inline-block;margin-top:14px;background:' + s.color + ';color:#fff;font-size:14px;font-weight:800;text-decoration:none;padding:10px 16px">공식 안내·예매 보기 →</a></td></tr>';
  }
  // 상자 카드 2열
  if (grid.length) {
    h += '<tr><td style="padding:30px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">이번 주 더 볼 곳</div></td></tr><tr><td style="padding:6px 20px 0"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:8px">';
    for (var i = 0; i < grid.length; i += 2) {
      h += '<tr>';
      [grid[i], grid[i + 1]].forEach(function (x) {
        if (!x) { h += '<td width="50%"></td>'; return; }
        var b = mlBadge_(x.rk);
        h += '<td width="50%" valign="top" style="border:1px solid #e4e2dc;border-radius:10px;overflow:hidden;' + VF + '"><a href="' + H(x) + '" style="text-decoration:none;color:#171717">'
           + (x.img ? '<img src="' + x.img + '" width="262" style="display:block;width:100%;height:220px;object-fit:cover;border:0;border-radius:10px 10px 0 0" alt="">' : '')
           + '<div style="padding:10px 12px 14px">' + (b ? '<div style="font-size:11px;font-weight:900;color:' + (x.rk === 1 ? '#e2412b' : s.color) + '">' + b + '</div>' : '')
           + '<div style="font-size:15px;line-height:1.35;font-weight:900;margin-top:2px">' + mlEsc_(x.n) + '</div>'
           + '<div style="font-size:12.5px;color:#666;margin-top:4px">' + mlEsc_(x.c || x.r) + ' · ' + mlEsc_(vWhen_(x)) + '</div></div></a></td>';
      });
      h += '</tr>';
    }
    h += '</table></td></tr>';
  }
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2);
  if (arts.length) {
    h += '<tr><td style="padding:26px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">읽을거리</div>'
       + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr><td width="92" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="80" style="display:block;width:80px;height:80px;object-fit:cover;border:0;border-radius:8px" alt=""></a></td><td valign="top" style="' + VF + '"><a href="' + u + '" style="font-size:15px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')) + '</a></td></tr></table>'; }).join('') + '</td></tr>';
  }
  var more = L.length - 1 - grid.length - P.ap.length;
  h += '<tr><td style="padding:30px 28px 8px;' + VF + '"><a href="' + P.links.site + '" style="display:block;text-align:center;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:17px 10px;border-radius:8px">' + (more > 0 ? '나머지 ' + more + P.unit + '까지 모두 보기 →' : s.name + '에서 자세히 보기 →') + '</a>'
     + '<div style="text-align:center;font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  return '<div style="background:#fff;border-top:6px solid ' + s.color + '"><table cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#fff;border-collapse:collapse">' + h + '<tr><td style="border-top:1px solid #ddd"></td></tr>' + vFoot_(P) + '</table></div>';
}

/* 견본: 1·2·3안을 한 번에 보내기 (구독자 시트는 건드리지 않음) */
function testMail3() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0];
  var reg = mlRegLabel_(x[1]), il = interestLabel_(x[0], x[2]);
  [['1안 카드뉴스형', vA_, function (L) { return '이번 주말 ' + reg + ', ' + il + ' ' + L.length + '편 한눈에'; }],
   ['2안 주말 달력형', vB_, function (L) { var n = L.filter(function (y) { return y.rk === 1; }).length; return (n ? '⏰ 이번 주가 마지막인 ' + n + '편 포함 · ' : '') + reg + ' 주말 달력 ' + L.length + '편'; }],
   ['3안 편지형', vC_, function (L) { return '구독자님, 이번 주말 ' + reg + '에서 볼 ' + L.length + '편 골랐어요'; }]].forEach(function (v) {
    var L = mlPickFor_(x[0], row, wk);
    MailApp.sendEmail({ to: me, subject: '[견본 ' + v[0] + '] ' + v[2](L), htmlBody: v[1](x[0], row, wk, L), name: ML[x[0]].name });
  });
  mlLog_('메일', '시안 1·2·3안 견본 보냄 → ' + me);
}

/* ───────── 2안 개정: 큐레이션 글 추가 (편집자 노트 · 고른 기준 · 한 편마다 '왜 골랐나') ─────────
   모든 문장은 데이터에 있는 사실(기간·회차 시간·가격·관람 연령)에서만 만든다. 없는 내용은 지어내지 않는다. */
function vD_(s) { var d = new Date(s + 'T00:00:00+09:00'); return Number(s.slice(5, 7)) + '월 ' + Number(s.slice(8)) + '일(' + '일월화수목금토'[d.getUTCDay() === undefined ? 0 : new Date(d.getTime() + 9 * 3600e3).getUTCDay()] + ')'; }
function vDays_(x) { return (x.sd && x.ed) ? Math.round((new Date(x.ed) - new Date(x.sd)) / 864e5) + 1 : 0; }
function vFree_(x) { return /무료/.test(x.p || ''); }
function vMinPrice_(x) { var m = String(x.p || '').replace(/,/g, '').match(/\d{4,6}/g); return m ? Math.min.apply(null, m.map(Number)) : 0; }
function vWhy_(x, m) {
  var w = [], n = vDays_(x), t = String(x.tm || '');
  if (x.rk === 1 && x.ed) w.push(vD_(x.ed) + '에 끝나요. 이번 주말이 마지막 기회예요.');
  else if (n === 1 && x.sd) w.push(vD_(x.sd) + ' 하루만 열려요.');
  else if (n >= 2 && n <= 4) w.push(n + '일만 열리는 짧은 일정이에요.');
  else if (x.rk === 0 && x.sd) w.push(vD_(x.sd) + '에 새로 시작했어요.');
  else if (x.rk === 3) w.push('오래 열리는 곳이라 이번 주가 바쁘면 다음에 가도 돼요.');
  else if (x.ed) w.push(vD_(x.ed) + '까지 열려 여유 있게 고를 수 있어요.');
  if (vFree_(x)) w.push('무료예요.');
  else { var mp = vMinPrice_(x); if (mp && mp <= 20000) w.push(mp.toLocaleString('ko-KR') + '원부터라 부담이 덜해요.'); }
  if (/(^|[^\d])(10|11):\d\d/.test(t)) w.push('오전 회차가 있어 오전 나들이로 맞아요.');
  else if (/(19|20):\d\d/.test(t) && m !== 'su') w.push('저녁 회차가 있어 퇴근 후에도 갈 수 있어요.');
  if (x.age && /개월|전체|누구나/.test(x.age)) w.push((x.age.indexOf('전체') >= 0 ? '전체 관람가' : x.age + '부터 볼 수 있어') + ' 아이와 함께 가기 좋아요.');
  return w.slice(0, 2).join(' ');
}
function vB2_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  if (m === 'su') { P.see = P.see.slice(0, 20); }
  var days = [-2, -1, 0, 1].map(function (k) { var d = addDays_(P.sat, k); return { iso: fmt_(d), lab: ['목', '금', '토', '일'][k + 2], n: Number(fmt_(d).slice(8)) }; });
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  var see = P.see, last = see.filter(function (x) { return x.rk === 1; }), fresh = see.filter(function (x) { return x.rk === 0; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4; }), free = see.filter(vFree_);
  var satN = see.filter(function (x) { return on(x, days[2]); }).length;
  // 이번 주 주제: 데이터에서 가장 두드러진 흐름 하나
  var theme;
  if (short.length >= 2) theme = ['짧게 열리고 닫히는 주말', '이번 주 ' + P.reg + '에는 2~4일만 열리는 무대가 ' + short.length + '편이에요. 다음 주엔 없을 것들부터 챙겼어요.'];
  else if (last.length >= 2) theme = ['끝나기 전에', '이번 주에 막을 내리는 것이 ' + last.length + '편이에요. 놓치기 아까운 것부터 앞에 뒀어요.'];
  else if (free.length >= 2) theme = ['돈 안 드는 주말', '무료로 볼 수 있는 곳이 ' + free.length + '곳이에요. 부담 없이 들르기 좋은 곳부터 골랐어요.'];
  else theme = ['새로 열리는 무대', '이번 주 새로 시작하는 것이 ' + fresh.length + '편이에요. 처음 열리는 주에 먼저 보는 것도 방법이에요.'];
  var h = '';
  h += '<tr><td style="padding:28px 26px 24px;' + VF + 'color:#fff">'
     + '<div style="font-size:14px;font-weight:800;opacity:.85">' + s.name + ' · ' + wk.no + ' · 이번 주 주제</div>'
     + '<div style="font-size:38px;line-height:1.15;font-weight:900;letter-spacing:-1.5px;margin-top:12px">' + theme[0] + '</div>'
     + '<div style="font-size:16px;font-weight:800;margin-top:12px">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + ' · ' + days[0].n + '–' + days[3].n + '일 ' + see.length + P.unit + '</div></td></tr>';
  var hdr = h; h = '';
  // 편집자 노트
  var note = [theme[1]];
  if (last.length) note.push('특히 ' + last.map(function (x) { return '‘' + String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '') + '’'; }).slice(0, 2).join(', ') + '은(는) 이번 주가 마지막이에요.');
  note.push('토요일 하루만 놓고 봐도 갈 수 있는 곳이 ' + satN + P.unit + '이라, 아래 달력에서 가능한 날을 먼저 보고 고르시면 돼요.');
  h += '<tr><td style="background:#fff;padding:26px 26px 6px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">편집자 노트</div>'
     + '<div style="font-size:16.5px;line-height:1.8;color:#222;margin-top:8px">' + note.map(mlEsc_).join(' ').replace(/‘/g, '‘') + '</div>'
     + '<div style="font-size:13px;color:#888;margin-top:8px">— ' + s.name + ' 편집팀</div></td></tr>';
  // 고른 기준
  h += '<tr><td style="background:#fff;padding:14px 26px 4px;' + VF + '"><div style="background:#f4f3ef;padding:14px 16px;font-size:13.5px;line-height:1.75;color:#444"><b style="color:#171717">이렇게 골랐어요</b><br>'
     + '· ' + mlEsc_(P.reg) + '에서 ' + days[0].n + '~' + days[3].n + '일에 볼 수 있는 ' + mlEsc_(P.il) + ' 중에서<br>'
     + '· 이번 주에 끝나는 것 → 새로 시작한 것 → 계속 열리는 것 순서로<br>'
     + '· 정보는 공공 공연·전시 자료(KOPIS 등)와 공식 안내를 기준으로, 일정·가격은 바뀔 수 있어요</div></td></tr>';
  // 달력표
  var pool = see.filter(function (x) { return x.rk !== 3; }).slice(0, 14);
  h += '<tr><td style="background:#fff;padding:24px 16px 6px"><div style="' + VF + 'font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + ';padding:0 10px 10px">요일별로 보기</div><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed">';
  h += '<tr>' + days.map(function (d) { var we = d.lab === '토' || d.lab === '일'; return '<td style="' + VF + 'padding:0 3px 8px;text-align:center"><div style="font-size:12px;font-weight:800;color:' + (we ? s.color : '#888') + '">' + d.lab + '</div><div style="font-size:22px;font-weight:900;color:' + (we ? s.color : '#171717') + '">' + d.n + '</div></td>'; }).join('') + '</tr><tr>';
  days.forEach(function (d) {
    var all = pool.filter(function (x) { return on(x, d); }), xs = all.slice(0, 4);
    h += '<td valign="top" style="padding:0 3px;' + VF + '">' + xs.map(function (x) {
      return '<a href="' + H(x) + '" style="display:block;text-decoration:none;color:#171717;margin-bottom:6px;background:' + (x.rk === 1 ? '#fff0ec' : '#f4f3ef') + ';border-top:3px solid ' + (x.rk === 1 ? '#e2412b' : s.color) + '">'
        + (x.img ? '<img src="' + x.img + '" width="130" style="display:block;width:100%;height:84px;object-fit:cover;border:0" alt="">' : '')
        + '<div style="padding:5px 6px 7px;font-size:11.5px;line-height:1.35;font-weight:800;word-break:keep-all">' + mlEsc_(String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 22)) + '</div></a>';
    }).join('') + (all.length > 4 ? '<div style="font-size:11px;color:#888;text-align:center">+' + (all.length - 4) + '</div>' : '') + '</td>';
  });
  h += '</tr></table><div style="' + VF + 'font-size:11.5px;color:#888;padding:4px 10px 0"><span style="color:#e2412b">■</span> 이번 주가 마지막 &nbsp; <span style="color:' + s.color + '">■</span> 진행 중</div></td></tr>';
  // 묶음별 목록 + 묶음 소개 + 한 편마다 '왜 골랐나'
  var groups = [[1, '⏰ 이번 주가 마지막', '#e2412b', '다음 주에는 볼 수 없어요. 갈 수 있다면 이것부터.'],
                [0, '🆕 이번 주 시작', s.color, '막 문을 연 것들이에요. 첫 주라 정보가 가장 정확할 때예요.'],
                [2, '진행 중', '#171717', '이번 주가 아니어도 되지만, 함께 묶어 가기 좋아요.'],
                [3, '언제 가도 되는 곳', '#777', '오래 열리는 곳이라 일정이 빌 때 꺼내 보세요.']];
  groups.forEach(function (g) {
    var xs = see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 5);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:26px 26px 2px;' + VF + '"><div style="font-size:18px;font-weight:900;color:' + g[2] + ';border-bottom:2px solid ' + g[2] + ';padding-bottom:8px">' + g[1] + ' <span style="font-size:14px">' + xs.length + '</span></div>'
       + '<div style="font-size:13.5px;color:#666;padding-top:8px">' + g[3] + '</div>';
    xs.forEach(function (x) {
      var why = vWhy_(x, m);
      h += '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>'
         + '<td width="118" valign="top" style="padding:14px 14px 14px 0"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="104" style="display:block;width:104px;height:138px;object-fit:cover;border:0" alt="">' : '<div style="width:104px;height:138px;background:' + s.color + ';color:#fff;' + VF + 'font-size:13px;font-weight:900;line-height:1.3;padding:10px;box-sizing:border-box">' + mlEsc_(x.g || '') + '</div>') + '</a></td>'
         + '<td valign="top" style="padding:14px 0;' + VF + '"><a href="' + H(x) + '" style="font-size:17px;line-height:1.35;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a>'
         + (why ? '<div style="font-size:14px;line-height:1.6;color:#171717;margin-top:7px;padding-left:9px;border-left:3px solid ' + g[2] + '"><b>고른 이유</b> ' + mlEsc_(why) + '</div>' : '')
         + '<div style="font-size:13px;color:#555;margin-top:7px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</div>'
         + '<div style="font-size:13px;color:#555;margin-top:2px">🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | ')) + (x.p ? ' · ' + mlEsc_(x.p) : '') + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:8px;font-size:13px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내 →</a></td></tr></table>';
    });
    h += '</td></tr>';
  });
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2);
  if (arts.length) h += '<tr><td style="background:#fff;padding:26px 26px 4px;' + VF + '"><div style="font-size:18px;font-weight:900;border-bottom:2px solid #171717;padding-bottom:8px">더 읽을거리</div>'
     + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr><td width="92" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="80" style="display:block;width:80px;height:80px;object-fit:cover;border:0" alt=""></a></td><td valign="top" style="' + VF + '"><a href="' + u + '" style="font-size:15px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')) + '</a></td></tr></table>'; }).join('') + '</td></tr>';
  h += '<tr><td align="center" style="background:#fff;padding:30px 26px 6px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 달력으로 보기 →</a>'
     + '<div style="font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}
function testMail2() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
  MailApp.sendEmail({ to: me, subject: '[견본 2안 수정] 이번 주말 ' + mlRegLabel_(x[1]) + ', 무엇을 왜 골랐는지 적었어요', htmlBody: vB2_(x[0], row, wk, L), name: ML[x[0]].name });
}
