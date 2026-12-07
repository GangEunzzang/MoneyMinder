(async () => {
  const [screens, flow] = await Promise.all([
    fetch('screens.json').then((r) => r.json()),
    fetch('flow.json').then((r) => r.json()),
  ]);

  const screenEl = document.getElementById('screen');
  const phoneEl = document.getElementById('phone');
  const toastEl = document.getElementById('toast');
  const backBtn = document.getElementById('back');
  const hintBtn = document.getElementById('hint');
  const TABS = new Set(flow.tabs);
  const MODALS = new Set(flow.modals);
  const rx = (s) => new RegExp(s);
  const compile = (rules) => (rules ?? []).map((r) => ({ ...r, re: rx(r.label) }));
  const globalRules = compile(flow.global);
  const screenRules = Object.fromEntries(Object.entries(flow.screens).map(([k, v]) => [k, compile(v)]));

  let stack = [];
  let current = null;
  let busy = false;

  const fit = () => {
    const s = Math.min(1, (window.innerHeight - 90) / 898, (window.innerWidth - 32) / 426);
    phoneEl.style.setProperty('--s', String(Math.max(0.5, s)));
  };
  fit();
  window.addEventListener('resize', fit);

  const toast = (text) => {
    toastEl.textContent = text;
    toastEl.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove('on'), 1400);
  };

  const flash = () => {
    screenEl.classList.add('hint');
    clearTimeout(flash.t);
    if (hintBtn.getAttribute('aria-pressed') === 'true') return;
    flash.t = setTimeout(() => screenEl.classList.remove('hint'), 700);
  };

  const targetOf = (id, spot) => {
    for (const r of [...(screenRules[id] ?? []), ...globalRules]) {
      if (r.zone && r.zone !== spot.zone) continue;
      if (r.tabbar && !(spot.zone === 'bottom' || (spot.zone === 'screen' && spot.y >= 770))) continue;
      if (r.re.test(spot.label)) return r.to;
    }
    return null;
  };

  const img = (src, cls) => {
    const el = new Image();
    el.src = `screens/${src}`;
    el.alt = '';
    el.draggable = false;
    if (cls) el.className = cls;
    return el;
  };

  const spotEl = (id, spot, to) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'spot';
    b.setAttribute('aria-label', spot.label);
    Object.assign(b.style, { left: `${spot.x}px`, top: `${spot.y}px`, width: `${spot.w}px`, height: `${spot.h}px` });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (to === 'back') back();
      else if (to === 'toast') toast(flow.toasts?.[spot.label] ?? '실제 앱에서 동작하는 기능이에요');
      else go(to);
    });

    return b;
  };

  const build = (id) => {
    const s = screens[id];
    const view = document.createElement('div');
    view.className = 'view';
    view.dataset.id = id;
    const spots = s.spots.map((sp) => ({ sp, to: targetOf(id, sp) })).filter((x) => x.to && x.to !== id && x.to !== 'none');
    if (!s.scroll) {
      view.appendChild(img(`${id}/full.jpg`));
      spots.forEach(({ sp, to }) => view.appendChild(spotEl(id, sp, to)));
    } else {
      const top = img(`${id}/top.jpg`, 'layer-top');
      view.appendChild(top);
      const scroller = document.createElement('div');
      scroller.className = 'scroller';
      scroller.style.top = `${s.top}px`;
      scroller.style.height = `${874 - s.top - s.bottom}px`;
      const content = document.createElement('div');
      content.className = 'content';
      content.appendChild(img(`${id}/content.jpg`));
      scroller.appendChild(content);
      view.appendChild(scroller);
      if (s.bottom) view.appendChild(img(`${id}/bottom.jpg`, 'layer-bottom'));
      (s.overlays ?? []).forEach((o) => {
        const f = img(`${id}/${o.file}`, 'float');
        Object.assign(f.style, { left: `${o.x}px`, top: `${o.y}px`, width: `${o.w}px` });
        view.appendChild(f);
      });
      spots.forEach(({ sp, to }) => {
        if (sp.zone === 'content') content.appendChild(spotEl(id, sp, to));
        else {
          const el = spotEl(id, sp, to);
          if (sp.zone === 'bottom') el.style.top = `${874 - s.bottom + sp.y}px`;
          el.style.zIndex = '6';
          view.appendChild(el);
        }
      });
    }
    view.addEventListener('click', flash);

    return view;
  };

  const animate = (el, cls) =>
    new Promise((resolve) => {
      if (!cls) return resolve();
      el.classList.add(cls);
      el.addEventListener('animationend', () => { el.classList.remove(cls); resolve(); }, { once: true });
    });

  const show = async (id, mode) => {
    const next = build(id);
    const prev = current;
    screenEl.insertBefore(next, toastEl);
    current = next;
    busy = true;
    if (prev) {
      const anim = {
        push: ['push-in', 'push-out'],
        pop: ['pop-in', 'pop-out'],
        up: ['up-in', null],
        down: [null, 'down-out'],
      }[mode];
      if (mode === 'pop' || mode === 'down') screenEl.insertBefore(prev, toastEl);
      if (anim) await Promise.all([animate(next, anim[0]), animate(prev, anim[1])]);
      prev.remove();
    }
    busy = false;
    sync();
  };

  const sync = () => {
    const id = stack[stack.length - 1];
    backBtn.disabled = stack.length < 2;
    document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.id === id)));
    const url = new URL(location.href);
    url.hash = id;
    history.replaceState(null, '', url);
  };

  const go = (id) => {
    if (busy || !screens[id]) return;
    if (TABS.has(id)) {
      if (stack.length === 1 && stack[0] === id) return;
      const fromSub = stack.length > 1;
      stack = [id];
      show(id, fromSub ? 'pop' : null);
      return;
    }
    stack.push(id);
    show(id, MODALS.has(id) ? 'up' : 'push');
  };

  const back = () => {
    if (busy || stack.length < 2) return;
    const leaving = stack.pop();
    show(stack[stack.length - 1], MODALS.has(leaving) ? 'down' : 'pop');
  };

  const nav = document.getElementById('nav');
  flow.groups.forEach((g) => {
    const h = document.createElement('h2');
    h.textContent = g.title;
    const wrap = document.createElement('div');
    wrap.className = 'group';
    g.items.filter((id) => screens[id]).forEach((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = id;
      b.textContent = flow.titles[id] ?? id;
      b.addEventListener('click', () => {
        if (busy) return;
        const tab = flow.parents?.[id] ?? 'home';
        stack = TABS.has(id) ? [id] : [tab, id];
        show(id, null);
      });
      wrap.appendChild(b);
    });
    nav.append(h, wrap);
  });

  backBtn.addEventListener('click', back);
  document.getElementById('home').addEventListener('click', () => {
    if (busy) return;
    const fromSub = stack.length > 1;
    stack = ['home'];
    show('home', fromSub ? 'pop' : null);
  });
  hintBtn.addEventListener('click', () => {
    const on = hintBtn.getAttribute('aria-pressed') !== 'true';
    hintBtn.setAttribute('aria-pressed', String(on));
    hintBtn.textContent = on ? '누를 곳 숨기기' : '누를 곳 보기';
    screenEl.classList.toggle('hint', on);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });

  const start = decodeURIComponent(location.hash.slice(1));
  if (screens[start] && !TABS.has(start)) stack = [flow.parents?.[start] ?? 'home', start];
  else stack = [screens[start] ? start : 'home'];
  show(stack[stack.length - 1], null);
})();
