/* 이미지로 보는 뉴스: 한 행사의 사진을 차례로 넘기고 다음 행사로 간다. 두 사이트가 같은 파일을 쓴다.
   Stage.mount(칸, [{id,h,s,cr,ph:[주소],a}], {open(id), read(a)})
   [data-cy='["a.jpg","b.jpg"]'] 칸은 화면에 보일 때 한 칸씩 돌아가며 사진을 바꾼다.
   움직임 줄이기 설정이면 저절로 넘어가지 않는다. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const panel = () => document.body.classList.contains('pn') || document.body.classList.contains('open');
  const seen = el => { const r = el.getBoundingClientRect(); return r.width && r.bottom > innerHeight * .15 && r.top < innerHeight * .85; };
  let off = RM;

  /* 작은 사진은 늘리지 않는다. 칸을 채우려고 원본의 0.9배보다 커져야 하면, 0.8배 안에서 또렷하게 놓고
     둘레는 같은 사진을 흐리게 깔아 채운다. 접힌 좁은 칸은 그대로 채운다 */
  const css = document.createElement('style');
  css.textContent = `.sm{background:#111}.sm:before{content:"";position:absolute;inset:-10%;background:var(--bi) 50% 40%/cover;filter:blur(26px) brightness(.6) saturate(1.1)}
.sm>img{inset:0 0 var(--sb,0px) 0!important;margin:auto!important;width:var(--sw)!important;height:var(--sh)!important;max-width:none!important;border-radius:var(--sr,0);box-shadow:0 14px 44px #0007;animation:smz 5s ease-out both!important}
@keyframes smz{from{scale:.95}to{scale:1}}@media(prefers-reduced-motion:reduce){.sm>img{animation:none!important}}`;
  document.head.append(css);
  const size = (w, m) => {
    const W = w.clientWidth, H = w.clientHeight, a = m.naturalWidth, b = m.naturalHeight;
    if (!a || !W || !H) return;
    const small = W > 300 && Math.max(W / a, H / b) > (W < 500 ? 1.1 : .9);
    w.classList.toggle('sm', small);
    if (!small) return;
    const low = w.closest('.acp,.cvx') ? H * .2 : 0, k = Math.min(.8, W * .94 / a, (H - low) * .92 / b), set = (n, v) => w.style.setProperty(n, v);
    set('--bi', `url("${m.src}")`); set('--sw', Math.round(a * k) + 'px'); set('--sh', Math.round(b * k) + 'px'); set('--sb', Math.round(low) + 'px');
  };
  const ro = new ResizeObserver(L => L.forEach(x => { const m = x.target.querySelector(':scope>img'); m ? size(x.target, m) : ro.unobserve(x.target); }));
  const fit = w => { const m = w.querySelector(':scope>img'); if (!m) return; ro.observe(w); m.complete ? size(w, m) : m.addEventListener('load', () => size(w, m)); };

  async function put(box, src, dir = 1) {
    const i = new Image(), w = document.createElement('span'); i.alt = ''; i.src = src; w.className = 'sfr'; w.append(i);
    const k = box._k = (box._k || 0) + 1;
    try { await i.decode(); } catch (_) { return; }
    if (k !== box._k) return;
    const old = [...box.children].filter(x => x.matches('img,.sfr'));
    box.append(w); fit(w);
    if (!RM && old.length) {
      const o = {duration: 480, easing: 'cubic-bezier(.3,.8,.2,1)'};
      old.forEach(x => x.animate([{transform: 'none'}, {transform: `translateX(${-30 * dir}%)`}], o));
      await w.animate([{transform: `translateX(${100 * dir}%)`}, {transform: 'none'}], o).finished.catch(() => {});
    }
    old.forEach(x => x.remove());
    box.classList.remove('sm');
  }

  function mount(el, items, cb) {
    const T = 2600;
    let n = 0, p = 0, t0 = 0, left = T, hold = false;
    el.innerHTML = `<div class="stv" tabindex="0" role="group" aria-roledescription="슬라이드" aria-label="이미지로 보는 뉴스">
<div class="sti"></div><div class="sts"></div>
<button type="button" class="stb p" aria-label="이전 사진">←</button><button type="button" class="stb n" aria-label="다음 사진">→</button>
<button type="button" class="stp"></button></div>
<div class="stc"></div><ul class="stl">${items.map((x, i) => `<li><button type="button" data-i="${i}"><img src="${esc(x.ph[0])}" alt="" loading="lazy" decoding="async"><span><b>${esc(x.h)}</b><small>${esc(x.s)}</small></span></button></li>`).join('')}</ul>`;
    const $ = s => el.querySelector(s), box = $('.sti'), list = $('.stl');
    const label = () => { $('.stp').textContent = off ? '▶' : '❚❚'; $('.stp').setAttribute('aria-label', off ? '자동 넘김 켜기' : '자동 넘김 멈추기'); };
    function draw(dir) {
      const x = items[n];
      put(box, x.ph[p], dir);
      new Image().src = p + 1 < x.ph.length ? x.ph[p + 1] : items[(n + 1) % items.length].ph[0];
      $('.sts').innerHTML = x.ph.map((_, i) => `<i class="${i < p ? 'd' : i === p ? 'c' : ''}"><u></u></i>`).join('');
      if (el._n !== n) {
        el._n = n;
        $('.stc').innerHTML = `<button type="button" class="sth">${esc(x.h)}</button><span>${esc(x.s)}</span><small>사진 ${esc(x.cr)}</small><div>${x.a ? '<button type="button" class="str">기사 읽기 →</button>' : ''}<button type="button" class="sto">공연·전시 정보 보기</button></div>`;
        if (!RM) $('.stc').animate([{opacity: 0, transform: 'translateY(10px)'}, {opacity: 1, transform: 'none'}], {duration: 380, easing: 'ease-out'});
        list.querySelectorAll('button').forEach((b, i) => i === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
        const b = list.children[n];
        list.scrollTo({left: b.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft), top: b.offsetTop, behavior: RM ? 'auto' : 'smooth'});
      }
      left = T; t0 = performance.now();
    }
    function go(d) {
      p += d;
      if (p >= items[n].ph.length) { n = (n + 1) % items.length; p = 0; }
      if (p < 0) { n = (n - 1 + items.length) % items.length; p = items[n].ph.length - 1; }
      draw(d);
    }
    el.onclick = e => {
      const q = s => e.target.closest(s);
      if (q('.stp')) { off = !off; label(); left = T; }
      else if (q('.stb')) go(q('.p') ? -1 : 1);
      else if (q('[data-i]')) { const i = +q('[data-i]').dataset.i, d = i < n ? -1 : 1; n = i; p = 0; draw(d); }
      else if (q('.str')) cb.read(items[n].a, q('.str'));
      else if (q('.stv') && !el._sw || q('.sth') || q('.sto')) cb.open(items[n].id, q('button') || $('.stv'));
      el._sw = 0;
    };
    const v = $('.stv');
    v.onkeydown = e => { if (e.target !== v) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Enter') cb.open(items[n].id, v); };
    let x0 = null;
    v.onpointerdown = e => { x0 = e.clientX; el._sw = 0; };
    v.onpointerup = e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) { el._sw = 1; go(e.clientX < x0 ? 1 : -1); setTimeout(() => el._sw = 0, 50); } x0 = null; };
    v.onpointercancel = () => x0 = null;
    v.ondragstart = e => e.preventDefault();
    v.onmouseenter = () => hold = true; v.onmouseleave = () => hold = false;
    clearInterval(el._t); el._n = -1;
    label(); draw(1);
    let last = performance.now();
    el._t = setInterval(() => {
      const now = performance.now(), dt = now - last; last = now;
      const run = !off && !hold && !document.hidden && !panel() && seen(v);
      if (run) left -= dt;
      const u = $('.sts .c u'); if (u) u.style.transform = `scaleX(${off ? 1 : Math.min(1, 1 - left / T)})`;
      if (run && left <= 0) go(1);
    }, 100);
  }

  /* 커버: 사진 한 장이 크게 차고 천천히 다가오다가 다음 장면으로 넘어간다.
     마우스를 움직이면 사진이 따라 기울고, 손으로 밀면 손끝을 따라 넘어간다.
     slides: [{f, id, t, s}], cb.open(id, 단추) */
  function cover(el, slides, cb) {
    const T = 4200;
    let n = 0, left = T, busy = false, x0 = null, dx = 0, mx = 0, my = 0, cx = 0, cy = 0;
    el.innerHTML = `<div class="cvv"></div><div class="cvc"><button type="button" class="cvt"></button><span class="cvd">${slides.map((_, i) => `<button type="button" data-j="${i}" aria-label="${i + 1}번째 사진"><u></u></button>`).join('')}</span>
<button type="button" class="cvb" data-d="-1" aria-label="이전 사진">←</button><button type="button" class="cvb" data-d="1" aria-label="다음 사진">→</button><button type="button" class="cvb cvp"></button></div>`;
    const $ = s => el.querySelector(s), view = $('.cvv'), dots = [...el.querySelectorAll('.cvd button')];
    const pause = () => { $('.cvp').textContent = off ? '▶' : '❚❚'; $('.cvp').setAttribute('aria-label', off ? '자동 넘김 켜기' : '자동 넘김 멈추기'); };
    const make = i => { const w = document.createElement('div'), m = new Image(); w.className = 'cvs k' + i % 4; m.alt = ''; m.src = slides[i].f; m.draggable = false; w.append(m); return w; };
    async function to(i, d) {
      if (busy || i === n && view.children.length) return;
      busy = true;
      const w = make(i), old = [...view.children];
      try { await w.firstChild.decode(); } catch (_) {}
      n = i; left = T;
      const x = slides[i];
      $('.cvt').innerHTML = `<b>${esc(x.t)}</b> ${esc(x.s)}`;
      if (cb.show) cb.show(i);
      dots.forEach((b, j) => { b.classList.toggle('c', j === i); b.classList.toggle('d', j < i); b.firstChild.style.transform = ''; });
      if (old.length && !RM) {
        const e = {duration: 900, easing: 'cubic-bezier(.7,0,.2,1)'};
        view.append(w); fit(w);
        old.forEach(o => o.animate([{transform: `translateX(${dx}px)`}, {transform: `translateX(${-22 * d}%)`, filter: 'brightness(.5)'}], e));
        await w.animate(d > 0 ? [{clipPath: 'inset(0 0 0 100%)'}, {clipPath: 'inset(0)'}] : [{clipPath: 'inset(0 100% 0 0)'}, {clipPath: 'inset(0)'}], e).finished.catch(() => {});
      } else { view.append(w); fit(w); }
      old.forEach(o => o.remove());
      new Image().src = slides[(i + 1) % slides.length].f;
      busy = false;
    }
    const step = d => to((n + d + slides.length) % slides.length, d);
    /* 커버 전체가 기사로 가는 단추라, 사진을 밀거나 넘김 단추를 누른 것은 여기서 받는다 */
    addEventListener('click', e => {
      if (!el.isConnected || !el.contains(e.target)) return;
      const q = s => e.target.closest(s);
      if (el._sw) { el._sw = 0; e.stopPropagation(); return; }
      if (!q('.cvc')) return;
      e.stopPropagation();
      if (q('.cvp')) { off = !off; pause(); }
      else if (q('[data-d]')) step(+q('[data-d]').dataset.d);
      else if (q('[data-j]')) { const j = +q('[data-j]').dataset.j; to(j, j < n ? -1 : 1); }
      else if (q('.cvt')) cb.open(slides[n].id, q('.cvt'));
    }, true);
    view.onpointerdown = e => { if (busy || slides.length < 2) return; x0 = e.clientX; dx = 0; el._sw = 0; };
    addEventListener('pointermove', e => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (view.lastChild && !busy) view.lastChild.style.transform = `translateX(${dx}px)`;
    });
    const up = async () => {
      if (x0 === null) return;
      x0 = null;
      const w = view.lastChild, m = dx;
      if (Math.abs(m) > 8) { el._sw = 1; setTimeout(() => el._sw = 0, 60); }
      if (Math.abs(m) > 50) await step(m < 0 ? 1 : -1);
      else if (w) { w.style.transform = ''; if (!RM) w.animate([{transform: `translateX(${m}px)`}, {transform: 'none'}], {duration: 260, easing: 'ease-out'}); }
      dx = 0;
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    view.ondragstart = e => e.preventDefault();
    const zone = el.closest('section') || el;
    zone.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = zone.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5;
    });
    zone.addEventListener('pointerleave', () => { mx = my = 0; });
    pause(); to(0, 1);
    let last = performance.now();
    const frame = now => {
      if (!el.isConnected) return;
      requestAnimationFrame(frame);
      const dt = Math.min(100, now - last); last = now;
      if (document.hidden || panel() || !seen(el)) return;
      if (!RM) {
        cx += (mx - cx) * .07; cy += (my - cy) * .07;
        view.style.setProperty('--x', (-cx * 46).toFixed(1) + 'px'); view.style.setProperty('--y', (-cy * 30).toFixed(1) + 'px');
        view.style.setProperty('--ry', (cx * 5).toFixed(2) + 'deg'); view.style.setProperty('--rx', (-cy * 4).toFixed(2) + 'deg');
      }
      if (off || busy || x0 !== null || slides.length < 2) return;
      left -= dt;
      const u = dots[n].firstChild; u.style.transform = `scaleX(${Math.min(1, 1 - left / T)})`;
      if (left <= 0) step(1);
    };
    requestAnimationFrame(frame);
  }

  /* 기획기사의 사진: 보이는 칸을 하나씩 돌아가며 바꾼다. 상세의 사진 줄은 손대기 전까지 저절로 넘어간다 */
  let k = 0;
  setInterval(() => {
    if (off || document.hidden) return;
    if (panel()) {
      document.querySelectorAll('#pn .phs.m:not([data-t])').forEach(s => {
        s._c = (s._c || 0) + 1;
        if (!seen(s) || s._c % 2) return;
        const w = s.children[0].offsetWidth + 8, end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4;
        s.scrollTo({left: end ? 0 : (Math.round(s.scrollLeft / w) + 1) * w, behavior: 'smooth'});
      });
      return;
    }
    const L = [...document.querySelectorAll('[data-cy]')].filter(seen);
    if (!L.length) return;
    const b = L[k++ % L.length], a = JSON.parse(b.dataset.cy);
    b._i = ((b._i || 0) + 1) % a.length;
    if (a.length > 1) put(b, a[b._i]);
  }, 1500);
  const stop = e => { const s = e.target.closest && e.target.closest('.phs.m'); if (s) s.dataset.t = 1; };
  ['pointerdown', 'wheel', 'keydown'].forEach(t => document.addEventListener(t, stop, {passive: true}));

  /* 기획기사: 접힌 칸이 차례로 펼쳐진다. 마우스를 올리면 그 칸이 펼쳐지고, 접힌 칸을 누르면 먼저 펼친다 */
  function accordion(el) {
    const L = [...el.children];
    el.querySelectorAll('[data-cy]').forEach(fit);
    let n = 0, c = 0, hold = false;
    const on = i => { n = i; c = 0; L.forEach((x, j) => { x.classList.toggle('on', j === i); x.setAttribute('aria-expanded', j === i); }); };
    on(0);
    el.onmouseleave = () => hold = false;
    L.forEach((x, i) => {
      x.onpointerenter = e => { if (e.pointerType === 'mouse') { hold = true; if (n !== i) on(i); } };
      x.onfocus = () => { if (x.matches(':focus-visible')) on(i); };
      if (!x._a) { x._a = 1; addEventListener('click', e => { if (x.isConnected && x.contains(e.target) && !x.classList.contains('on')) { e.stopPropagation(); e.preventDefault(); on(L.indexOf(x)); } }, true); }
    });
    clearInterval(el._t);
    el._t = setInterval(() => { if (off || hold || document.hidden || panel() || !seen(el)) { c = 0; return; } if (++c >= 9) on((n + 1) % L.length); }, 500);
  }

  window.Stage = {mount, cover, accordion};
})();
