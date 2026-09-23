/* =========================================================
   MUSCLEBAR GYM · UI compartida (header, footer, carrito, helpers)
   ========================================================= */
(function () {
  const MB = window.MB;
  const C = window.MB_CONFIG;
  const api = MB.api;

  // ---------- preferencias visuales (modo oscuro / daltónicos) ----------
  const THEME_KEY = 'mb_theme', CB_KEY = 'mb_cb';
  MB.applyPrefs = () => {
    const r = document.documentElement;
    r.dataset.theme = MB.store.get(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light';
    r.dataset.cb = MB.store.get(CB_KEY, 'off') === 'on' ? 'on' : 'off';
    document.querySelectorAll('[data-toggle-theme]').forEach((b) => {
      const dark = r.dataset.theme === 'dark';
      b.setAttribute('aria-pressed', dark);
      const i = b.querySelector('i'); if (i) i.className = dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
      const t = b.querySelector('span'); if (t) t.textContent = dark ? 'Modo claro' : 'Modo oscuro';
      b.title = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    });
    document.querySelectorAll('[data-toggle-cb]').forEach((b) => {
      const on = r.dataset.cb === 'on';
      b.setAttribute('aria-pressed', on);
      const t = b.querySelector('span'); if (t) t.textContent = on ? 'Modo daltónicos: activado' : 'Modo para daltónicos';
      b.title = on ? 'Desactivar modo para daltónicos' : 'Activar modo para daltónicos';
    });
  };
  MB.applyPrefs();
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-toggle-theme]');
    const c = e.target.closest && e.target.closest('[data-toggle-cb]');
    if (t) {
      const dark = document.documentElement.dataset.theme !== 'dark';
      MB.store.set(THEME_KEY, dark ? 'dark' : 'light'); MB.applyPrefs();
      MB.toast(dark ? 'Modo oscuro activado' : 'Modo claro activado', 'info');
    }
    if (c) {
      const on = document.documentElement.dataset.cb !== 'on';
      MB.store.set(CB_KEY, on ? 'on' : 'off'); MB.applyPrefs();
      MB.toast(on ? 'Modo para daltónicos activado' : 'Modo para daltónicos desactivado', 'info');
    }
  });
  window.addEventListener('storage', (e) => { if (e.key === THEME_KEY || e.key === CB_KEY) MB.applyPrefs(); });

  // ---------- helpers ----------
  MB.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  MB.fmt = (n) => '$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  MB.qs = (k) => new URLSearchParams(location.search).get(k);
  MB.imgSrc = (u) => {
    if (!u) return '';
    if (/^(data:|https?:)/i.test(u)) return u;
    try { return encodeURI(decodeURI(u)).replace(/#/g, '%23'); } catch { return encodeURI(u); }
  };
  MB.initials = (name, email) => { const s = (name || email || '?').trim(); const p = s.split(/\s+/); return ((p[0] || '')[0] + ((p[1] || '')[0] || '')).toUpperCase(); };
  MB.date = (d) => new Date(d).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  MB.wa = (text) => `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(text || '')}`;
  MB.catName = (slug, cats) => ((cats || window.MB_CATEGORIES).find((c) => c.slug === slug) || {}).name || '';
  MB.stars = (r) => {
    let h = '';
    for (let i = 1; i <= 5; i++) {
      if (r >= i) h += icon('star');
      else if (r >= i - 0.5) h += icon('starHalf');
      else h += icon('star', 'off');
    }
    return `<div class="stars" aria-label="${r} de 5">${h}</div>`;
  };
  MB.isOpen = () => {
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }));
    const h = now.getHours() + now.getMinutes() / 60;
    return (C.HOURS[now.getDay()] || []).some(([a, b]) => h >= a && h < b);
  };
  MB.noImg = () => `<div class="noimg">${icon('image')}<span>Sin imagen</span></div>`;

  // ---------- toasts ----------
  MB.toast = (msg, type = 'ok', action) => {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const map = { ok: ['green', 'check'], err: ['red', 'alert'], info: ['amber', 'info'], cart: ['amber', 'cart'] };
    const [c, ic] = map[type] || map.ok;
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<span class="ibadge sm ${c}">${icon(ic)}</span><span>${MB.esc(msg)}</span>`;
    if (action) { const b = document.createElement('button'); b.className = 'toast-act'; b.textContent = action.label; b.onclick = () => { action.fn(); t.remove(); }; t.appendChild(b); }
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2800);
  };

  // ---------- modal ----------
  MB.openModal = (el) => { el.classList.add('open'); document.body.style.overflow = 'hidden'; };
  MB.closeModal = (el) => { el.classList.remove('open'); document.body.style.overflow = ''; };
  document.addEventListener('click', (e) => {
    const m = e.target.classList && e.target.classList.contains('modal') ? e.target : null;
    if (m) MB.closeModal(m);
    const c = e.target.closest && e.target.closest('[data-close]');
    if (c) MB.closeModal(c.closest('.modal'));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(MB.closeModal); });

  // ---------- carrito (solo ids y cantidades; precios siempre desde la BD) ----------
  const CART_KEY = 'mb_cart_v1';
  // cada línea: { id: producto, v: presentación (o null), qty }
  const same = (i, id, v) => i.id === id && (i.v || null) === (v || null);
  MB.cart = {
    get: () => MB.store.get(CART_KEY, []),
    save(l) { MB.store.set(CART_KEY, l); updateCartBadge(true); document.dispatchEvent(new CustomEvent('mb:cart')); },
    count() { return this.get().reduce((s, i) => s + i.qty, 0); },
    qty(id, v) { const it = this.get().find((i) => same(i, id, v)); return it ? it.qty : 0; },
    add(id, qty = 1, v = null) {
      const l = this.get(); const it = l.find((i) => same(i, id, v));
      if (it) it.qty = Math.min(99, it.qty + qty); else l.push({ id, v: v || null, qty });
      this.save(l);
    },
    set(id, qty, v = null) { let l = this.get(); if (qty <= 0) l = l.filter((i) => !same(i, id, v)); else { const it = l.find((i) => same(i, id, v)); if (it) it.qty = Math.min(99, qty); } this.save(l); },
    remove(id, v = null) { this.save(this.get().filter((i) => !same(i, id, v))); },
    clear() { this.save([]); },
  };
  // precio y presentación
  MB.variants = (p) => (p && Array.isArray(p.variants) ? p.variants : []);
  MB.variant = (p, v) => MB.variants(p).find((x) => x.id === Number(v)) || null;
  MB.minPrice = (p) => { const vs = MB.variants(p); return vs.length ? Math.min(...vs.map((x) => x.price)) : p.price; };
  MB.linePrice = (p, v) => { const x = MB.variant(p, v); return x ? x.price : p.price; };
  MB.lineStock = (p, v) => { const x = MB.variant(p, v); return x ? x.stock : p.stock; };
  MB.isOut = (p) => { const vs = MB.variants(p); return vs.length ? vs.every((x) => x.stock != null && x.stock <= 0) : (p.stock != null && p.stock <= 0); };
  // calificaciones reales (reseñas)
  MB.ratings = {};
  let ratingsP;
  MB.loadRatings = () => ratingsP || (ratingsP = api.ratings().then((r) => { MB.ratings = r || {}; MB.fillRatings(); return MB.ratings; }).catch(() => ({})));
  MB.loadRatings.reset = () => { ratingsP = null; return MB.loadRatings(); };
  MB.ratingHTML = (id, long) => {
    const r = MB.ratings[id]; if (!r || !r.count) return long ? '<span class="rating none">Sin reseñas todavía</span>' : '';
    return `<span class="rating" title="${r.avg} de 5 (${r.count} reseña${r.count === 1 ? '' : 's'})"><i class="fa-solid fa-star"></i> ${r.avg.toFixed(1)} <small>(${r.count})</small></span>`;
  };
  MB.fillRatings = () => document.querySelectorAll('[data-rating]').forEach((el) => (el.innerHTML = MB.ratingHTML(Number(el.dataset.rating), el.dataset.long === '1')));
  function updateCartBadge(bump) {
    const n = MB.cart.count();
    document.querySelectorAll('[data-cart-count]').forEach((b) => {
      b.textContent = n; b.classList.toggle('hidden', n === 0);
      if (bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    });
    document.querySelectorAll('[data-cart-label]').forEach((b) => (b.textContent = `(${n})`));
  }

  // ---------- tarjeta de producto ----------
  MB.cache = MB.cache || {};
  const cardCartHTML = (p) => {
    if (MB.isOut(p)) return `<button class="add-cart" disabled aria-label="Agotado"><i class="fa-solid fa-basket-shopping"></i></button>`;
    if (MB.variants(p).length) return `<button class="add-cart" data-choose="${p.id}" aria-label="Elegir presentación de ${MB.esc(p.name)}" title="Elegir presentación"><i class="fa-solid fa-basket-shopping"></i></button>`;
    const q = MB.cart.qty(p.id, null);
    if (!q) return `<button class="add-cart" data-add="${p.id}" aria-label="Agregar ${MB.esc(p.name)} al carrito"><i class="fa-solid fa-basket-shopping"></i></button>`;
    return `<div class="card-stepper" aria-label="Cantidad en el carrito"><button data-line-dec="${p.id}" aria-label="Quitar uno"><i class="fa-solid fa-minus"></i></button><span>${q}</span><button data-line-inc="${p.id}" aria-label="Agregar uno"><i class="fa-solid fa-plus"></i></button></div>`;
  };
  MB.syncCards = () => document.querySelectorAll('[data-card-cart]').forEach((el) => { const p = MB.cache[el.dataset.cardCart]; if (p) el.innerHTML = cardCartHTML(p); });

  MB.productCard = (p, opts = {}) => {
    MB.cache[p.id] = p;
    const vs = MB.variants(p);
    const out = MB.isOut(p);
    const sale = !vs.length && p.old_price && p.old_price > p.price;
    const tags = [
      sale ? `<span class="tag sale">-${Math.round((1 - p.price / p.old_price) * 100)}%</span>` : '',
      p.featured && !sale ? '<span class="tag">Destacado</span>' : '',
      out ? '<span class="tag out">Agotado</span>' : '',
    ].join('');
    return `
      <article class="card-product ${p.section === 'bebidas' ? 'drink' : ''} reveal">
        <a class="stretched" href="producto.html?id=${p.id}" aria-label="Ver ${MB.esc(p.name)}"></a>
        <div class="container-img">
          <div class="p-tags">${tags}</div>
          <button class="qv-btn" data-qv="${p.id}" aria-label="Vista rápida de ${MB.esc(p.name)}" title="Vista rápida"><i class="fa-regular fa-eye"></i></button>
          ${p.image_url ? `<img loading="lazy" src="${MB.imgSrc(p.image_url)}" alt="${MB.esc(p.name)}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'noimg',innerHTML:icon('image')+'<span>Sin imagen</span>'}))">` : MB.noImg()}
        </div>
        <div class="content-card-product">
          <span class="p-cat">${MB.esc(MB.catName(p.category, opts.cats) || (window.MB_SECTIONS[p.section] || {}).name || '')}</span>
          <h3>${MB.esc(p.name)}</h3>
          <p class="description">${MB.esc(p.description)}</p>
          ${vs.length ? `<div class="v-chips">${vs.slice(0, 3).map((v) => `<span>${MB.esc(v.label)}</span>`).join('')}${vs.length > 3 ? `<span>+${vs.length - 3}</span>` : ''}</div>` : ''}
          <div class="rating-slot" data-rating="${p.id}">${MB.ratingHTML(p.id)}</div>
          <div class="card-foot">
            <p class="price">${vs.length > 1 ? '<small>Desde</small>' : ''}${MB.fmt(MB.minPrice(p))}${sale ? `<s>${MB.fmt(p.old_price)}</s>` : ''}</p>
            <div class="card-cart" data-card-cart="${p.id}">${cardCartHTML(p)}</div>
          </div>
        </div>
      </article>`;
  };
  const addedToast = (p, qty, v) => {
    const x = MB.variant(p, v);
    MB.toast(`${qty > 1 ? qty + ' × ' : ''}${p ? p.name : 'Producto'}${x ? ' · ' + x.label : ''} agregado al carrito`, 'cart', { label: 'Ver carrito', fn: () => MB.openDrawer() });
  };
  MB.addToCart = (p, qty = 1, v = null) => {
    const st = MB.lineStock(p, v);
    if (st != null && MB.cart.qty(p.id, v) + qty > st) return MB.toast('No hay más unidades disponibles', 'info');
    MB.cart.add(p.id, qty, v); addedToast(p, qty, v);
  };
  const parseLine = (val) => { const [id, v] = String(val).split(':'); return [Number(id), v ? Number(v) : null]; };
  document.addEventListener('click', (e) => {
    if (!e.target.closest) return;
    const add = e.target.closest('[data-add]');
    const choose = e.target.closest('[data-choose]');
    const inc = e.target.closest('[data-line-inc]');
    const dec = e.target.closest('[data-line-dec]');
    const qv = e.target.closest('[data-qv]');
    if (add) {
      e.preventDefault();
      const id = Number(add.dataset.add); const p = MB.cache[id];
      if (p && MB.variants(p).length) return MB.quickView(id);
      if (p) MB.addToCart(p, Number(add.dataset.qty || 1)); else { MB.cart.add(id, 1); addedToast(null, 1); }
    } else if (choose) {
      e.preventDefault(); MB.quickView(Number(choose.dataset.choose));
    } else if (inc) {
      e.preventDefault(); const [id, v] = parseLine(inc.dataset.lineInc); const p = MB.cache[id];
      const st = p ? MB.lineStock(p, v) : null; const q = MB.cart.qty(id, v);
      if (st != null && q >= st) return MB.toast('No hay más unidades disponibles', 'info');
      MB.cart.set(id, q + 1, v);
    } else if (dec) {
      e.preventDefault(); const [id, v] = parseLine(dec.dataset.lineDec); MB.cart.set(id, MB.cart.qty(id, v) - 1, v);
    } else if (qv) {
      e.preventDefault(); MB.quickView(Number(qv.dataset.qv));
    }
  });
  document.addEventListener('mb:cart', () => { MB.syncCards(); if (document.querySelector('.cart-drawer.open')) renderDrawer(); });

  // ---------- reveal on scroll ----------
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0 }) : null;
  MB.reveal = (root = document) => root.querySelectorAll('.reveal:not(.in)').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  // ---------- header / footer ----------
  const NAV = [
    ['index.html', 'Inicio', 'home', 'inicio'],
    ['tienda.html?s=naturista', 'Naturista', 'leaf', 'naturista'],
    ['tienda.html?s=suplementos', 'Suplementos', 'dumbbell', 'suplementos'],
    ['tienda.html?s=bebidas', 'Bebidas', 'cup', 'bebidas'],
  ];

  // Logo original: taza + MUSCLEBAR GYM (como en la página anterior)
  MB.logoHTML = () => `<a class="container-logo" href="index.html" aria-label="MUSCLEBAR GYM - Inicio"><img class="logo-light" src="img/logo-web.png" alt="MUSCLEBAR GYM"><img class="logo-dark" src="img/logo-web-dark.png" alt="MUSCLEBAR GYM"></a>`;
  const A11Y = () => `<div class="a11y-btns">
      <button type="button" class="a11y-btn" data-toggle-theme aria-pressed="false" aria-label="Modo oscuro" title="Cambiar a modo oscuro"><i class="fa-solid fa-moon"></i></button>
      <button type="button" class="a11y-btn" data-toggle-cb aria-pressed="false" aria-label="Modo para daltónicos" title="Activar modo para daltónicos"><i class="fa-solid fa-eye-low-vision"></i></button>
    </div>`;

  function userArea(s) {
    if (!s) return `<a class="user-link" href="login.html"><i class="fa-solid fa-user"></i><span><small>Mi cuenta</small><b>Ingresar</b></span></a>`;
    const p = s.profile || {};
    return `
      ${p.role === 'admin' ? `<a class="admin-link" href="admin.html"><i class="fa-solid fa-gauge"></i> Panel admin</a>` : ''}
      <a class="user-link" href="cuenta.html"><i class="fa-solid fa-user"></i><span><small>Hola,</small><b>${MB.esc((p.full_name || s.user.email).split(' ')[0])}</b></span></a>`;
  }

  const subLinks = (sec) => (window.MB_CATEGORIES || []).filter((c) => c.section === sec);
  let catsLoaded = false;
  const refreshCats = () => { if (catsLoaded) return; catsLoaded = true; api.categories().then((c) => { if (c && c.length) { window.MB_CATEGORIES = c; document.querySelectorAll('[data-sub]').forEach((el) => (el.innerHTML = subHTML(el.dataset.sub))); } }).catch(() => {}); };
  const subHTML = (sec) => subLinks(sec).map((c) => `<a href="tienda.html?s=${sec}&c=${c.slug}">${MB.esc(c.name)}</a>`).join('') + `<a class="sub-all" href="tienda.html?s=${sec}">Ver todo ${MB.esc((MB_SECTIONS[sec] || {}).name || '')} <i class="fa-solid fa-arrow-right"></i></a>`;

  function renderHeader(active, s) {
    const host = document.getElementById('mb-header');
    if (!host) return;
    const sec = (h) => (h.match(/s=([a-z]+)/) || [])[1];
    host.innerHTML = `
      ${api.mode === 'demo' ? `<div class="demo-banner"><b>Modo demo:</b> los datos se guardan solo en este navegador. Admin demo: admin@musclebar.co / admin123</div>` : ''}
      <div class="container-hero"><div class="container hero-top">
        <a class="customer-support" href="${MB.wa('Hola MUSCLEBAR, quiero información')}" target="_blank" rel="noopener">
          <i class="fa-solid fa-headset"></i>
          <div><span class="text">Soporte al cliente</span><span class="number">${C.PHONE_LABEL}</span></div>
        </a>
        ${MB.logoHTML()}
        <div class="container-user">
          ${A11Y()}
          <span id="mb-user" class="user-area">${userArea(s)}</span>
          <a class="cart-link" href="carrito.html" data-open-cart aria-label="Carrito">
            <span class="cart-ic"><i class="fa-solid fa-basket-shopping"></i><span class="badge-count hidden" data-cart-count>0</span></span>
            <span class="cart-txt"><small>Carrito</small><b data-cart-label>(0)</b></span>
          </a>
        </div>
      </div></div>
      <div class="container-navbar"><nav class="navbar container">
        <button class="menu-toggle" aria-label="Abrir menú" data-menu><i class="fa-solid fa-bars"></i></button>
        <a class="nav-mini-logo" href="index.html" aria-label="Inicio"><img class="logo-light" src="img/logo-web.png" alt=""><img class="logo-dark" src="img/logo-web-dark.png" alt=""></a>
        <ul class="menu">${NAV.map(([h, l, , k]) => sec(h)
          ? `<li class="has-sub"><a href="${h}" class="${k === active ? 'active' : ''}">${l} <i class="fa-solid fa-chevron-down"></i></a><div class="submenu" data-sub="${sec(h)}">${subHTML(sec(h))}</div></li>`
          : `<li><a href="${h}" class="${k === active ? 'active' : ''}">${l}</a></li>`).join('')}</ul>
        <form class="search-form" action="tienda.html" role="search" autocomplete="off">
          <input name="q" type="search" placeholder="Buscar productos..." aria-label="Buscar productos">
          <button class="btn-search" aria-label="Buscar"><i class="fa-solid fa-magnifying-glass"></i></button>
          <div class="suggest" hidden></div>
        </form>
        <a class="nav-mini-cart" href="carrito.html" data-open-cart aria-label="Carrito"><i class="fa-solid fa-basket-shopping"></i><span class="badge-count hidden" data-cart-count>0</span></a>
      </nav></div>
      <div class="mobile-menu" id="mobile-menu"><div class="panel">
        <div class="mm-head">${MB.logoHTML()}<button class="icon-btn" data-menu-close aria-label="Cerrar menú"><i class="fa-solid fa-xmark"></i></button></div>
        <form class="search-form mm-search" action="tienda.html" autocomplete="off"><input name="q" type="search" placeholder="Buscar productos..." aria-label="Buscar"><button class="btn-search" aria-label="Buscar"><i class="fa-solid fa-magnifying-glass"></i></button><div class="suggest" hidden></div></form>
        ${NAV.map(([h, l, , k]) => sec(h)
          ? `<details class="mm-group" ${k === active ? 'open' : ''}><summary class="mm-link ${k === active ? 'active' : ''}">${l}<i class="fa-solid fa-chevron-down"></i></summary><div class="mm-sub" data-sub="${sec(h)}">${subHTML(sec(h))}</div></details>`
          : `<a class="mm-link ${k === active ? 'active' : ''}" href="${h}">${l}</a>`).join('')}
        <a class="mm-link" href="carrito.html">Carrito</a>
        ${s ? `<a class="mm-link" href="cuenta.html">Mi cuenta</a>` : `<a class="mm-link" href="login.html">Ingresar / Registrarse</a>`}
        ${s && s.profile && s.profile.role === 'admin' ? `<a class="mm-link" href="admin.html">Panel admin</a>` : ''}
        <div class="mm-a11y">
          <button type="button" data-toggle-theme aria-pressed="false"><i class="fa-solid fa-moon"></i><span>Modo oscuro</span></button>
          <button type="button" data-toggle-cb aria-pressed="false"><i class="fa-solid fa-eye-low-vision"></i><span>Modo para daltónicos</span></button>
        </div>
      </div></div>`;
    updateCartBadge(false);
    MB.applyPrefs();
    refreshCats();
    const mm = host.querySelector('#mobile-menu');
    MB.openMenu = (focusSearch) => { mm.classList.add('open'); if (focusSearch) setTimeout(() => mm.querySelector('input[name=q]').focus(), 250); };
    host.querySelector('[data-menu]').onclick = () => MB.openMenu();
    host.querySelector('[data-menu-close]').onclick = () => mm.classList.remove('open');
    mm.onclick = (e) => { if (e.target === mm) mm.classList.remove('open'); };
    const q = MB.qs('q'); if (q) host.querySelectorAll('input[name=q]').forEach((i) => (i.value = q));
    host.querySelectorAll('.search-form').forEach(bindSuggest);
  }

  // ---------- buscador con sugerencias ----------
  let allProducts = null;
  const loadAll = () => allProducts || (allProducts = api.products().then((l) => { l.forEach((p) => (MB.cache[p.id] = p)); return l; }).catch(() => []));
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function bindSuggest(form) {
    const input = form.querySelector('input[name=q]'); const box = form.querySelector('.suggest');
    if (!input || !box) return;
    let timer;
    const close = () => { box.hidden = true; };
    input.addEventListener('focus', loadAll);
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = norm(input.value.trim());
        if (q.length < 2) return close();
        const list = (await loadAll()).filter((p) => norm(p.name + ' ' + p.description).includes(q)).slice(0, 6);
        box.innerHTML = list.length
          ? list.map((p) => `<a href="producto.html?id=${p.id}" class="sg-item"><span class="sg-img">${p.image_url ? `<img src="${MB.imgSrc(p.image_url)}" alt="">` : ''}</span><span class="sg-txt"><b>${MB.esc(p.name)}</b><small>${MB.esc((MB_SECTIONS[p.section] || {}).name || '')}</small></span><span class="sg-price">${MB.fmt(p.price)}</span></a>`).join('') + `<button class="sg-all" type="submit">Ver todos los resultados para “${MB.esc(input.value.trim())}”</button>`
          : `<div class="sg-empty">No encontramos “${MB.esc(input.value.trim())}”. <a href="${MB.wa('Hola, busco: ' + input.value.trim())}" target="_blank" rel="noopener">Pregúntanos por WhatsApp</a></div>`;
        box.hidden = false;
      }, 140);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.addEventListener('click', (e) => { if (!form.contains(e.target)) close(); });
  }

  // ---------- encabezado compacto al bajar ----------
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { document.body.classList.toggle('scrolled', window.scrollY > 160); ticking = false; });
  }, { passive: true });

  // ---------- carrito lateral ----------
  async function renderDrawer() {
    const body = document.querySelector('.cart-drawer .cd-body'); const foot = document.querySelector('.cart-drawer .cd-foot');
    if (!body) return;
    const cart = MB.cart.get();
    const missing = cart.map((i) => i.id).filter((id) => !MB.cache[id]);
    if (missing.length) { try { (await api.productsByIds(missing)).forEach((p) => (MB.cache[p.id] = p)); } catch { } }
    const lines = cart.map((i) => ({ ...i, p: MB.cache[i.id] })).filter((l) => l.p);
    if (!lines.length) {
      body.innerHTML = `<div class="cd-empty"><i class="fa-solid fa-basket-shopping"></i><p>Tu carrito está vacío</p><a class="btn btn-primary" href="tienda.html?s=suplementos">Ver productos</a></div>`;
      foot.hidden = true; return;
    }
    const total = lines.reduce((s, l) => s + MB.linePrice(l.p, l.v) * l.qty, 0);
    body.innerHTML = lines.map((l) => { const x = MB.variant(l.p, l.v); const key = l.p.id + (l.v ? ':' + l.v : ''); const img = (x && x.image_url) || l.p.image_url; return `
      <div class="cd-item">
        <a class="cd-img" href="producto.html?id=${l.p.id}">${img ? `<img src="${MB.imgSrc(img)}" alt="">` : ''}</a>
        <div class="cd-info"><a href="producto.html?id=${l.p.id}"><b>${MB.esc(l.p.name)}</b></a><small>${x ? MB.esc(x.label) : MB.esc(l.p.description || '')}</small>
          <div class="cd-row"><div class="card-stepper"><button data-line-dec="${key}" aria-label="Quitar uno"><i class="fa-solid fa-minus"></i></button><span>${l.qty}</span><button data-line-inc="${key}" aria-label="Agregar uno"><i class="fa-solid fa-plus"></i></button></div><b>${MB.fmt(MB.linePrice(l.p, l.v) * l.qty)}</b></div>
        </div>
      </div>`; }).join('');
    foot.hidden = false;
    foot.querySelector('[data-cd-total]').textContent = MB.fmt(total);
  }
  MB.openDrawer = () => { const d = document.querySelector('.cart-drawer'); if (!d) return (location.href = 'carrito.html'); d.classList.add('open'); document.body.style.overflow = 'hidden'; renderDrawer(); };
  MB.closeDrawer = () => { const d = document.querySelector('.cart-drawer'); if (d) d.classList.remove('open'); document.body.style.overflow = ''; };
  document.addEventListener('click', (e) => {
    const o = e.target.closest && e.target.closest('[data-open-cart]');
    if (o && !/carrito\.html$/.test(location.pathname)) { e.preventDefault(); MB.openDrawer(); }
    if (e.target.closest && e.target.closest('[data-close-drawer]')) MB.closeDrawer();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') MB.closeDrawer(); });

  // ---------- vista rápida ----------
  MB.quickView = (id) => {
    const p = MB.cache[id]; if (!p) return (location.href = 'producto.html?id=' + id);
    const m = document.getElementById('qv-modal'); if (!m) return;
    const vs = MB.variants(p);
    let qty = 1; let sel = vs.length ? (vs.find((v) => v.stock == null || v.stock > 0) || vs[0]).id : null;
    const draw = () => {
      const x = MB.variant(p, sel); const price = x ? x.price : p.price; const old = x ? x.old_price : p.old_price;
      const st = MB.lineStock(p, sel); const out = st != null && st <= 0; const img = (x && x.image_url) || p.image_url;
      m.querySelector('.qv-content').innerHTML = `
        <div class="qv-img">${img ? `<img src="${MB.imgSrc(img)}" alt="${MB.esc(p.name)}">` : MB.noImg()}</div>
        <div class="qv-info">
          <span class="p-cat">${MB.esc(MB.catName(p.category) || (MB_SECTIONS[p.section] || {}).name || '')}</span>
          <h3>${MB.esc(p.name)}</h3>
          <div data-rating="${p.id}" data-long="1">${MB.ratingHTML(p.id, true)}</div>
          <p class="muted">${MB.esc(p.description)}</p>
          ${vs.length ? `<div class="v-pick"><span class="label">Presentación</span><div class="v-opts">${vs.map((v) => `<button type="button" class="v-opt ${v.id === sel ? 'on' : ''}" data-v="${v.id}" ${v.stock != null && v.stock <= 0 ? 'disabled' : ''}>${MB.esc(v.label)}<small>${MB.fmt(v.price)}</small></button>`).join('')}</div></div>` : ''}
          <div class="pd-price">${MB.fmt(price)}${old && old > price ? `<s>${MB.fmt(old)}</s>` : ''}</div>
          <div class="qv-actions">
            <div class="qty"><button data-q="-1" aria-label="Menos">${icon('minus')}</button><span data-qn>${qty}</span><button data-q="1" aria-label="Más">${icon('plus')}</button></div>
            <button class="btn btn-primary" data-qv-add ${out ? 'disabled' : ''}><i class="fa-solid fa-basket-shopping"></i> ${out ? 'Agotado' : 'Agregar'}</button>
          </div>
          <a class="qv-more" href="producto.html?id=${p.id}">Ver detalle y reseñas <i class="fa-solid fa-arrow-right"></i></a>
        </div>`;
      m.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { sel = Number(b.dataset.v); qty = 1; draw(); }));
      m.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { qty = Math.max(1, Math.min(st != null ? Math.max(st, 1) : 99, qty + Number(b.dataset.q))); m.querySelector('[data-qn]').textContent = qty; }));
      const add = m.querySelector('[data-qv-add]');
      if (add) add.onclick = () => { MB.closeModal(m); MB.addToCart(p, qty, sel); };
    };
    draw();
    MB.openModal(m);
  };

  function renderFooter() {
    const host = document.getElementById('mb-footer');
    if (!host) return;
    host.innerHTML = `
      <footer class="footer"><div class="container">
        <div class="menu-footer">
          <div class="contact-info">
            <p class="title-footer">Información de contacto</p>
            <ul class="contact">
              <li><i class="fa-solid fa-location-dot"></i><a href="${C.MAPS}" target="_blank" rel="noopener">${C.ADDRESS}</a></li>
              <li><i class="fa-solid fa-phone"></i><a href="${MB.wa('Hola')}" target="_blank" rel="noopener">${C.PHONE_LABEL}</a></li>
              <li><i class="fa-solid fa-envelope"></i><a href="mailto:${C.EMAIL}">${C.EMAIL}</a></li>
              <li><i class="fa-solid fa-clock"></i><span>${C.HOURS_LABEL}</span></li>
            </ul>
            <div class="social-icons">
              <a class="ig" href="${C.INSTAGRAM}" target="_blank" rel="noopener" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
              <a class="wa" href="${MB.wa('Hola MUSCLEBAR')}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>
            </div>
          </div>
          <div><p class="title-footer">Tienda</p><ul>
            <li><a href="tienda.html?s=naturista">Naturista</a></li>
            <li><a href="tienda.html?s=suplementos">Suplementos</a></li>
            <li><a href="tienda.html?s=bebidas">Bebidas</a></li>
            <li><a href="carrito.html">Carrito</a></li>
          </ul></div>
          <div><p class="title-footer">Mi cuenta</p><ul>
            <li><a href="login.html">Ingresar</a></li>
            <li><a href="login.html?tab=registro">Crear cuenta</a></li>
            <li><a href="cuenta.html">Historial de pedidos</a></li>
            <li><a href="cuenta.html#perfil">Mis datos</a></li>
          </ul></div>
          <div class="foot-brand">
            <img class="foot-logo logo-light" src="img/logo-web.png" alt="MUSCLEBAR GYM"><img class="foot-logo logo-dark" src="img/logo-web-dark.png" alt="MUSCLEBAR GYM">
            <p class="about">Bebidas y productos nutritivos y saludables para la práctica de cualquier actividad física o deporte.</p>
          </div>
        </div>
        <div class="copyright"><p>© ${new Date().getFullYear()} ${C.STORE_NAME}</p><p>Desarrollado por Kevin Andrey Angel</p></div>
      </div></footer>
      <aside class="cart-drawer" aria-label="Carrito">
        <div class="cd-backdrop" data-close-drawer></div>
        <div class="cd-panel" role="dialog" aria-modal="true" aria-labelledby="cd-title">
          <div class="cd-head"><h3 id="cd-title"><i class="fa-solid fa-basket-shopping"></i> Tu carrito</h3><button class="icon-btn" data-close-drawer aria-label="Cerrar carrito"><i class="fa-solid fa-xmark"></i></button></div>
          <div class="cd-body"></div>
          <div class="cd-foot" hidden>
            <div class="cd-total"><span>Subtotal</span><b data-cd-total>$0</b></div>
            <a class="btn btn-primary btn-block" href="carrito.html">Finalizar compra</a>
            <button class="btn btn-ghost btn-block" data-close-drawer>Seguir comprando</button>
          </div>
        </div>
      </aside>
      <div class="modal" id="qv-modal" role="dialog" aria-modal="true" aria-label="Vista rápida">
        <div class="modal-card qv-card"><button class="icon-btn qv-close" data-close aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button><div class="qv-content"></div></div>
      </div>
      <nav class="bottom-nav" aria-label="Navegación móvil">
        <a href="index.html" class="${/index\.html$|\/$/.test(location.pathname) ? 'on' : ''}"><i class="fa-solid fa-house"></i><span>Inicio</span></a>
        <a href="tienda.html?s=suplementos" class="${/tienda|producto/.test(location.pathname) ? 'on' : ''}"><i class="fa-solid fa-store"></i><span>Tienda</span></a>
        <button type="button" data-bn-search><i class="fa-solid fa-magnifying-glass"></i><span>Buscar</span></button>
        <a href="carrito.html" data-open-cart class="${/carrito/.test(location.pathname) ? 'on' : ''}"><i class="fa-solid fa-basket-shopping"></i><span>Carrito</span><em class="badge-count hidden" data-cart-count>0</em></a>
        <a href="cuenta.html" class="${/cuenta|login|admin/.test(location.pathname) ? 'on' : ''}"><i class="fa-solid fa-user"></i><span>Cuenta</span></a>
      </nav>
      <div class="btn-wsp"><a href="${MB.wa('Hola MUSCLEBAR, quiero hacer un pedido')}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp"><img src="img/icono.png" alt=""></a></div>`;
  }

  // ---------- arranque ----------
  let sessionPromise;
  MB.session = () => sessionPromise || (sessionPromise = api.auth.session().catch(() => null));
  MB.requireAuth = async ({ admin } = {}) => {
    const s = await MB.session();
    if (!s) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    if (admin && (!s.profile || s.profile.role !== 'admin')) { location.replace('cuenta.html?noadmin=1'); return null; }
    return s;
  };

  MB.boot = function (active) {
    renderHeader(active, api.auth.cachedSession && api.auth.cachedSession());
    renderFooter();
    MB.session().then((s) => { const u = document.getElementById('mb-user'); if (u) u.innerHTML = userArea(s); });
    api.auth.onChange((s) => { sessionPromise = Promise.resolve(s); const u = document.getElementById('mb-user'); if (u) u.innerHTML = userArea(s); });
    window.addEventListener('storage', (e) => { if (e.key === CART_KEY) updateCartBadge(false); });
    MB.reveal();
    updateCartBadge(false);
    MB.loadRatings();
    const bs = document.querySelector('[data-bn-search]'); if (bs) bs.onclick = () => MB.openMenu && MB.openMenu(true);
  };
})();
