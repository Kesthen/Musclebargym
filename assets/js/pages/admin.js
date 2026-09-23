/* =========================================================
   MUSCLEBAR GYM · Panel de administrador
   ========================================================= */
(function () {
  const api = MB.api;
  const $ = (id) => document.getElementById(id);
  const STATUSES = ['pendiente', 'confirmado', 'preparando', 'enviado', 'entregado', 'cancelado'];
  const VIEWS = [
    ['resumen', 'Resumen', 'dashboard'],
    ['productos', 'Productos', 'package'],
    ['pedidos', 'Pedidos', 'receipt'],
    ['categorias', 'Categorías', 'tag'],
    ['clientes', 'Clientes', 'users'],
  ];
  const st = { view: 'resumen', products: [], orders: [], cats: [], customers: [], pf: { section: 'all', q: '', status: 'all' }, oq: '', editing: null, img: null };

  MB.boot('');

  // ---------- navegación ----------
  function nav() {
    const pend = st.orders.filter((o) => o.status === 'pendiente').length;
    const link = ([k, l, ic]) => `<button class="side-link ${st.view === k ? 'active' : ''}" data-view="${k}">${icon(ic)} ${l}${k === 'pedidos' && pend ? `<span class="n">${pend}</span>` : ''}</button>`;
    $('side').innerHTML = `
      <div style="padding:0 6px 18px"><span class="eyebrow">Administración</span></div>
      ${VIEWS.map(link).join('')}
      <div style="border-top:1px solid var(--line);margin:18px 0"></div>
      <a class="side-link" href="index.html">${icon('store')} Ver tienda</a>
      <button class="side-link" id="side-logout">${icon('logout')} Cerrar sesión</button>
      <div class="panel" style="margin-top:20px;padding:16px">
        <span class="live"><span class="live-dot"></span>${api.mode === 'demo' ? 'Modo demo' : 'Conectado'}</span>
        <p class="muted" style="font-size:12px;margin-top:6px">${api.mode === 'demo' ? 'Cambios solo en este navegador.' : 'Base de datos Supabase en vivo.'}</p>
      </div>`;
    $('mtabs').innerHTML = VIEWS.map(([k, l, ic]) => `<button class="tab ${st.view === k ? 'active' : ''}" data-view="${k}">${icon(ic)} ${l}${k === 'pedidos' && pend ? ` <span class="n">${pend}</span>` : ''}</button>`).join('');
    $('side-logout').onclick = async () => { await api.auth.signOut(); location.href = 'index.html'; };
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    st.view = b.dataset.view; history.replaceState(null, '', '#' + st.view); render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function render() {
    nav();
    const v = { resumen: viewResumen, productos: viewProductos, pedidos: viewPedidos, categorias: viewCategorias, clientes: viewClientes }[st.view];
    v(); MB.reveal();
  }

  const thumb = (url) => `<span class="t-thumb">${url ? `<img src="${MB.imgSrc(url)}" alt="" loading="lazy">` : icon('image')}</span>`;
  const secName = (s) => (MB_SECTIONS[s] || {}).name || s;

  // ---------- RESUMEN ----------
  function viewResumen() {
    const valid = st.orders.filter((o) => o.status !== 'cancelado');
    const revenue = valid.reduce((s, o) => s + o.total, 0);
    const pend = st.orders.filter((o) => o.status === 'pendiente').length;
    const today = new Date().toDateString();
    const todayCount = st.orders.filter((o) => new Date(o.created_at).toDateString() === today).length;
    // ranking de productos más vendidos
    const tally = {};
    valid.forEach((o) => (o.order_items || []).forEach((i) => { const k = i.product_id || i.name; tally[k] = tally[k] || { name: i.name, img: i.image_url, qty: 0, total: 0 }; tally[k].qty += i.quantity; tally[k].total += i.quantity * i.unit_price; }));
    const top = Object.values(tally).sort((a, b) => b.qty - a.qty).slice(0, 6);
    const maxQ = top.length ? top[0].qty : 1;

    $('view').innerHTML = `
      <div class="admin-head"><div><span class="eyebrow">Panel</span><h2>Resumen del negocio</h2></div>
        <button class="btn btn-primary" data-new>${icon('plus')} Nuevo producto</button></div>
      <div class="kpis">
        <div class="kpi hl reveal"><span class="ibadge amber">${icon('cash')}</span><div><div class="v">${MB.fmt(revenue)}</div><div class="l">Ventas (sin cancelados)</div></div></div>
        <div class="kpi reveal"><span class="ibadge red">${icon('clock')}</span><div><div class="v">${pend}</div><div class="l">Pedidos pendientes</div></div></div>
        <div class="kpi reveal"><span class="ibadge blue">${icon('receipt')}</span><div><div class="v">${todayCount}</div><div class="l">Pedidos hoy</div></div></div>
        <div class="kpi reveal"><span class="ibadge green">${icon('package')}</span><div><div class="v">${st.products.filter((p) => p.active).length}</div><div class="l">Productos activos</div></div></div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px">
        <div class="panel reveal">
          <div class="panel-title"><span class="ibadge amber">${icon('crown')}</span><h3>Más vendidos</h3></div>
          ${top.length ? `<div class="rank">${top.map((t, i) => `
            <div class="rank-row ${i < 3 ? 'top' + (i + 1) : ''}">
              <span class="pos">${i + 1}</span>${thumb(t.img)}
              <div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${MB.esc(t.name)}</b><div class="bar"><i style="width:${Math.round((t.qty / maxQ) * 100)}%"></i></div></div>
              <div style="text-align:right"><b>${t.qty}</b><div class="muted" style="font-size:12px">${MB.fmt(t.total)}</div></div>
            </div>`).join('')}</div>` : `<p class="muted">Aún no hay ventas registradas.</p>`}
        </div>
        <div class="panel reveal">
          <div class="panel-title"><span class="ibadge blue">${icon('receipt')}</span><h3>Últimos pedidos</h3><button class="btn btn-ghost btn-sm" style="margin-left:auto" data-view="pedidos">Ver todos</button></div>
          ${st.orders.length ? st.orders.slice(0, 6).map((o) => `
            <div class="rank-row" style="grid-template-columns:36px 1fr auto;margin-bottom:8px">
              <span class="avatar">${MB.initials(o.customer_name)}</span>
              <div style="min-width:0"><b>#${o.id} · ${MB.esc(o.customer_name)}</b><div class="muted" style="font-size:12px">${MB.date(o.created_at)}</div></div>
              <div style="text-align:right"><span class="pill ${o.status}">${o.status}</span><div style="font-weight:700;margin-top:4px">${MB.fmt(o.total)}</div></div>
            </div>`).join('') : `<p class="muted">Todavía no hay pedidos.</p>`}
        </div>
      </div>`;
  }

  // ---------- PRODUCTOS ----------
  function viewProductos() {
    const f = st.pf;
    const q = f.q.toLowerCase();
    const list = st.products.filter((p) => (f.section === 'all' || (f.section === 'nophoto' ? !p.image_url : p.section === f.section)) && (!q || (p.name + ' ' + p.description).toLowerCase().includes(q)));
    const noPhoto = st.products.filter((p) => !p.image_url).length;
    $('view').innerHTML = `
      <div class="admin-head"><div><span class="eyebrow">Catálogo</span><h2>Productos y precios</h2></div>
        <button class="btn btn-primary" data-new>${icon('plus')} Nuevo producto</button></div>
      <div class="tabs" style="margin-bottom:14px">
        <button class="tab ${f.section === 'all' ? 'active' : ''}" data-sec="all">Todos <span class="n">${st.products.length}</span></button>
        ${Object.entries(MB_SECTIONS).map(([k, s]) => `<button class="tab ${f.section === k ? 'active' : ''}" data-sec="${k}">${icon(s.icon)} ${s.name} <span class="n">${st.products.filter((p) => p.section === k).length}</span></button>`).join('')}
        ${noPhoto ? `<button class="tab ${f.section === 'nophoto' ? 'active' : ''}" data-sec="nophoto">${icon('image')} Sin foto <span class="n">${noPhoto}</span></button>` : ''}
      </div>
      <div class="alert info" style="margin-bottom:14px">${icon('info')}<span>Para cambiar foto, nombre, descripción, tamaños o sabores de un producto, toca el lápiz <b>✎</b>. El precio de los productos sin presentaciones también se puede cambiar directo en la tabla (escribe el nuevo valor y presiona Enter).</span></div>
      <div class="toolbar" style="position:static;margin:0 0 16px">
        <div class="field">${icon('search')}<input class="input" id="pq" placeholder="Buscar producto…" value="${MB.esc(f.q)}"></div>
        <span class="result-count">${list.length} productos · edita el precio y presiona Enter</span>
      </div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Inventario</th><th>Visible</th><th>Destacado</th><th style="text-align:right">Acciones</th></tr></thead>
        <tbody>${list.map((p) => `
          <tr data-id="${p.id}">
            <td><div class="t-prod">${thumb(p.image_url)}<div><b>${MB.esc(p.name)}</b><div class="muted" style="font-size:12px;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${MB.esc(p.description)}</div></div></div></td>
            <td><span class="muted" style="font-size:13px">${secName(p.section)}</span><br>${MB.esc(MB.catName(p.category, st.cats) || '—')}</td>
            <td>${MB.variants(p).length
              ? `<button class="v-summary" data-edit="${p.id}" title="Editar presentaciones">${MB.variants(p).map((v) => `<span>${MB.esc(v.label)} · <b>${MB.fmt(v.price)}</b></span>`).join('')}</button>`
              : `<input class="inline-price" data-price="${p.id}" type="number" min="0" step="100" value="${p.price}" aria-label="Precio de ${MB.esc(p.name)}"><div class="muted" style="font-size:11px;margin-top:2px">${MB.fmt(p.price)}</div>`}</td>
            <td>${MB.variants(p).length ? `<span class="muted" style="font-size:12px">${MB.variants(p).map((v) => v.stock == null ? '∞' : v.stock).join(' / ')}</span>` : p.stock == null ? '<span class="muted">∞</span>' : `<span class="pill ${p.stock > 0 ? 'on' : 'cancelado'}">${p.stock}</span>`}</td>
            <td><label class="switch"><input type="checkbox" data-toggle="active" ${p.active ? 'checked' : ''}><span></span></label></td>
            <td><label class="switch"><input type="checkbox" data-toggle="featured" ${p.featured ? 'checked' : ''}><span></span></label></td>
            <td><div class="t-actions"><a class="icon-btn" href="producto.html?id=${p.id}" target="_blank" title="Ver">${icon('eye')}</a><button class="icon-btn" data-edit="${p.id}" title="Editar">${icon('edit')}</button><button class="icon-btn" data-del="${p.id}" title="Eliminar">${icon('trash')}</button></div></td>
          </tr>`).join('') || `<tr><td colspan="7" class="muted" style="text-align:center;padding:40px">No hay productos.</td></tr>`}</tbody>
      </table></div>`;

    $('pq').oninput = (e) => { st.pf.q = e.target.value; const pos = e.target.selectionStart; viewProductos(); const i = $('pq'); i.focus(); i.setSelectionRange(pos, pos); };
    $('view').querySelectorAll('[data-sec]').forEach((b) => (b.onclick = () => { st.pf.section = b.dataset.sec; viewProductos(); }));
    $('view').querySelectorAll('[data-price]').forEach((inp) => {
      const save = async () => {
        const id = Number(inp.dataset.price); const p = st.products.find((x) => x.id === id); const v = Math.round(Number(inp.value));
        if (!(v >= 0) || v === p.price) { inp.value = p.price; return; }
        try { const u = await api.saveProduct({ id, price: v }); Object.assign(p, u || { price: v }); inp.classList.add('saved'); inp.nextElementSibling.textContent = MB.fmt(v); MB.toast(`Precio de ${p.name}: ${MB.fmt(v)}`); setTimeout(() => inp.classList.remove('saved'), 1200); }
        catch (e) { inp.value = p.price; MB.toast(e.message, 'err'); }
      };
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } if (e.key === 'Escape') { inp.value = st.products.find((x) => x.id === Number(inp.dataset.price)).price; inp.blur(); } };
      inp.onchange = save;
    });
    $('view').querySelectorAll('[data-toggle]').forEach((c) => (c.onchange = async () => {
      const id = Number(c.closest('tr').dataset.id); const p = st.products.find((x) => x.id === id); const key = c.dataset.toggle;
      try { await api.saveProduct({ id, [key]: c.checked }); p[key] = c.checked; MB.toast(`${p.name}: ${key === 'active' ? (c.checked ? 'visible' : 'oculto') : (c.checked ? 'destacado' : 'sin destacar')}`); }
      catch (e) { c.checked = !c.checked; MB.toast(e.message, 'err'); }
    }));
    $('view').querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => openProduct(st.products.find((x) => x.id === Number(b.dataset.edit)))));
    $('view').querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      const p = st.products.find((x) => x.id === Number(b.dataset.del));
      confirmBox('¿Eliminar producto?', `Se eliminará “${p.name}” del catálogo. Si solo quieres ocultarlo, usa el interruptor “Visible”.`, async () => {
        await api.deleteProduct(p.id); st.products = st.products.filter((x) => x.id !== p.id); viewProductos(); MB.toast('Producto eliminado');
      });
    }));
  }

  // ---------- modal de producto ----------
  const M = $('m-product');
  $('mp-ic').innerHTML = icon('package');
  M.querySelector('.modal-head [data-close]').innerHTML = icon('x');
  $('mp-up-ic').innerHTML = icon('upload');
  $('mp-section').innerHTML = Object.entries(MB_SECTIONS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
  const fillCats = (sel) => { $('mp-cat').innerHTML = '<option value="">Sin categoría</option>' + st.cats.filter((c) => c.section === $('mp-section').value).map((c) => `<option value="${c.slug}">${MB.esc(c.name)}</option>`).join(''); $('mp-cat').value = sel || ''; };
  $('mp-section').onchange = () => fillCats('');
  const setImg = (url) => { st.img = url || null; $('mp-prev').innerHTML = url ? `<img src="${MB.imgSrc(url)}" alt="">` : icon('image'); $('mp-url').value = url && !/^data:/.test(url) ? url : ''; $('mp-picker').querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.url === url)); };
  $('mp-url').onchange = () => setImg($('mp-url').value.trim());
  $('mp-noimg').onclick = () => setImg(null);
  $('mp-pick-btn').onclick = () => {
    const pk = $('mp-picker');
    if (pk.classList.toggle('hidden')) return;
    const urls = [...new Set(st.products.map((p) => p.image_url).filter(Boolean))];
    pk.innerHTML = urls.map((u) => `<button type="button" data-url="${MB.esc(u)}" class="${u === st.img ? 'sel' : ''}"><img loading="lazy" src="${MB.imgSrc(u)}" alt=""></button>`).join('');
    pk.onclick = (e) => { const b = e.target.closest('[data-url]'); if (b) setImg(b.dataset.url); };
  };
  $('mp-file').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (!file.type.startsWith('image/')) return MB.toast('El archivo debe ser una imagen', 'err');
    const s = $('mp-up-status'); s.textContent = 'Subiendo imagen…'; $('mp-save').disabled = true;
    try { const url = await api.uploadImage(file); setImg(url); s.textContent = 'Imagen lista.'; }
    catch (ex) { s.textContent = ex.message; MB.toast(ex.message, 'err'); }
    finally { $('mp-save').disabled = false; e.target.value = ''; }
  };

  // ---------- editor de presentaciones ----------
  function readVariants() {
    document.querySelectorAll('#mp-variants .v-row:not(.v-row-head)').forEach((r, i) => {
      const v = st.variants[i]; if (!v) return;
      v.label = r.querySelector('[data-f=label]').value; v.price = r.querySelector('[data-f=price]').value;
      v.old_price = r.querySelector('[data-f=old]').value; v.stock = r.querySelector('[data-f=stock]').value;
    });
  }
  function drawVariants() {
    const box = $('mp-variants');
    box.innerHTML = st.variants.length ? `<div class="v-row v-row-head"><span></span><span>Nombre</span><span>Precio *</span><span>Precio antes</span><span>Inventario (vacío = ∞)</span><span></span></div>` + st.variants.map((v, i) => `
      <div class="v-row" data-i="${i}">
        <label class="v-img" title="Foto de esta presentación (opcional)">${v.image_url ? `<img src="${MB.imgSrc(v.image_url)}" alt="">` : '<i class="fa-solid fa-camera"></i>'}<input type="file" accept="image/*" class="sr-only" data-vimg="${i}"></label>
        <input class="input" data-f="label" placeholder="Ej: 3 lb" value="${MB.esc(v.label || '')}" aria-label="Nombre de la presentación">
        <input class="input" data-f="price" type="number" min="0" step="100" placeholder="Precio" value="${v.price ?? ''}" aria-label="Precio">
        <input class="input" data-f="old" type="number" min="0" step="100" placeholder="Antes" value="${v.old_price ?? ''}" aria-label="Precio anterior">
        <input class="input" data-f="stock" type="number" min="0" placeholder="Stock" value="${v.stock ?? ''}" aria-label="Inventario">
        <button type="button" class="icon-btn" data-vdel="${i}" title="Quitar presentación" aria-label="Quitar presentación">${icon('trash')}</button>
      </div>`).join('') : '';
    M.querySelectorAll('.single-only').forEach((el) => el.classList.toggle('hidden', st.variants.length > 0));
  }
  $('mp-add-v').onclick = () => {
    readVariants();
    if (!st.variants.length && $('mp-price').value) st.variants.push({ label: '', price: $('mp-price').value, old_price: $('mp-old').value, stock: $('mp-stock').value });
    st.variants.push({ label: '', price: '', old_price: '', stock: '' });
    drawVariants();
    const rows = document.querySelectorAll('#mp-variants .v-row:not(.v-row-head)'); rows[rows.length - 1].querySelector('[data-f=label]').focus();
  };
  $('mp-variants').addEventListener('click', (e) => {
    const d = e.target.closest('[data-vdel]'); if (!d) return;
    readVariants(); const v = st.variants.splice(Number(d.dataset.vdel), 1)[0];
    if (!st.variants.length && v) { $('mp-price').value = v.price || ''; $('mp-old').value = v.old_price || ''; $('mp-stock').value = v.stock ?? ''; }
    drawVariants();
  });
  $('mp-variants').addEventListener('change', async (e) => {
    const f = e.target.closest('[data-vimg]'); if (!f || !f.files[0]) return;
    readVariants(); const i = Number(f.dataset.vimg);
    try { $('mp-up-status').textContent = 'Subiendo foto de la presentación…'; st.variants[i].image_url = await api.uploadImage(f.files[0]); $('mp-up-status').textContent = 'Foto lista.'; drawVariants(); }
    catch (ex) { MB.toast(ex.message, 'err'); }
  });

  function openProduct(p) {
    st.editing = p || null;
    $('mp-title').textContent = p ? 'Editar producto' : 'Nuevo producto';
    $('mp-name').value = p ? p.name : '';
    $('mp-section').value = p ? p.section : (st.pf.section !== 'all' ? st.pf.section : 'suplementos');
    fillCats(p ? p.category : '');
    $('mp-price').value = p ? p.price : '';
    $('mp-old').value = p && p.old_price ? p.old_price : '';
    $('mp-stock').value = p && p.stock != null ? p.stock : '';
    st.variants = p ? MB.variants(p).map((v) => ({ ...v })) : [];
    drawVariants();
    $('mp-desc').value = p ? p.description || '' : '';
    $('mp-active').checked = p ? !!p.active : true;
    $('mp-featured').checked = p ? !!p.featured : false;
    $('mp-picker').classList.add('hidden');
    $('mp-msg').innerHTML = ''; $('mp-up-status').textContent = 'JPG, PNG o WEBP. Recomendado: fondo blanco, cuadrada.';
    setImg(p ? p.image_url : null);
    MB.openModal(M);
    setTimeout(() => $('mp-name').focus(), 50);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-new]')) openProduct(null); });

  $('f-product').onsubmit = async (e) => {
    e.preventDefault();
    const err = (t) => ($('mp-msg').innerHTML = `<div class="alert err">${icon('alert')}<span>${MB.esc(t)}</span></div>`);
    const num = (v) => (v === '' || v == null ? null : Math.round(Number(v)));
    readVariants();
    const vs = st.variants.filter((v) => v.label || v.price !== '' && v.price != null);
    const row = {
      name: $('mp-name').value.trim(), section: $('mp-section').value, category: $('mp-cat').value || null,
      price: num($('mp-price').value), old_price: num($('mp-old').value), stock: num($('mp-stock').value),
      description: $('mp-desc').value.trim(),
      image_url: st.img, active: $('mp-active').checked, featured: $('mp-featured').checked,
    };
    if (row.name.length < 2) return err('Escribe el nombre del producto.');
    if (vs.length) {
      for (const v of vs) {
        if (!String(v.label || '').trim()) return err('Cada presentación necesita un nombre (ej: 3 lb, Chocolate).');
        if (v.price == null || v.price === '' || !(Number(v.price) >= 0)) return err(`Escribe el precio de la presentación "${v.label}".`);
      }
      row.variants = vs.map((v) => ({ id: v.id || undefined, label: String(v.label).trim(), price: Math.round(Number(v.price)), old_price: v.old_price === '' || v.old_price == null ? null : Math.round(Number(v.old_price)), stock: v.stock === '' || v.stock == null ? null : Math.round(Number(v.stock)), image_url: v.image_url || null }));
      row.variants.forEach((v) => { if (v.old_price != null && v.old_price <= v.price) v.old_price = null; });
      row.price = Math.min(...row.variants.map((v) => v.price)); row.old_price = null; row.stock = null;
    } else {
      row.variants = [];
      if (row.price == null || row.price < 0) return err('Escribe un precio válido (o agrega presentaciones).');
      if (row.old_price != null && row.old_price <= row.price) row.old_price = null;
    }
    if (st.editing) row.id = st.editing.id;
    const b = $('mp-save'); b.disabled = true; b.textContent = 'Guardando…';
    try {
      const saved = await api.saveProduct(row);
      if (st.editing) Object.assign(st.editing, saved || row); else st.products.push(saved);
      MB.cache[saved.id] = saved;
      MB.closeModal(M); MB.toast(st.editing ? 'Producto actualizado' : 'Producto creado');
      render();
    } catch (ex) { err(ex.message); } finally { b.disabled = false; b.textContent = 'Guardar producto'; }
  };

  // ---------- confirmación ----------
  function confirmBox(title, text, fn) {
    const m = $('m-confirm'); $('mc-ic').innerHTML = icon('trash'); $('mc-title').textContent = title; $('mc-text').textContent = text;
    $('mc-ok').onclick = async () => { $('mc-ok').disabled = true; try { await fn(); MB.closeModal(m); } catch (e) { MB.toast(e.message, 'err'); } finally { $('mc-ok').disabled = false; } };
    MB.openModal(m);
  }

  // ---------- PEDIDOS ----------
  function viewPedidos() {
    const f = st.pf.status; const q = st.oq.toLowerCase();
    const list = st.orders.filter((o) => (f === 'all' || o.status === f) && (!q || (`#${o.id} ${o.customer_name} ${o.phone}`).toLowerCase().includes(q)));
    $('view').innerHTML = `
      <div class="admin-head"><div><span class="eyebrow">Ventas</span><h2>Pedidos</h2></div>
        <button class="btn btn-ghost" id="reload">${icon('refresh')} Actualizar</button></div>
      <div class="tabs" style="margin-bottom:14px">
        <button class="tab ${f === 'all' ? 'active' : ''}" data-st="all">Todos <span class="n">${st.orders.length}</span></button>
        ${STATUSES.map((s) => `<button class="tab ${f === s ? 'active' : ''}" data-st="${s}" style="text-transform:capitalize">${s} <span class="n">${st.orders.filter((o) => o.status === s).length}</span></button>`).join('')}
      </div>
      <div class="toolbar" style="position:static;margin:0 0 16px"><div class="field">${icon('search')}<input class="input" id="oq" placeholder="Buscar por #, nombre o celular…" value="${MB.esc(st.oq)}"></div></div>
      ${list.length ? list.map((o) => `
        <article class="order-card" data-oid="${o.id}">
          <div class="order-head">
            <div style="display:flex;align-items:center;gap:12px"><span class="avatar">${MB.initials(o.customer_name)}</span>
              <div><b style="font-family:var(--display);font-size:1.3rem;text-transform:uppercase">#${o.id} · ${MB.esc(o.customer_name)}</b>
              <div class="muted" style="font-size:12px">${MB.date(o.created_at)} · ${MB.esc(o.phone)} · ${o.delivery === 'domicilio' ? 'Domicilio: ' + MB.esc(o.address || '') : 'Recoge en local'} · Pago: ${MB.esc(o.payment)}</div></div></div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <span class="price" style="font-size:1.5rem">${MB.fmt(o.total)}</span>
              <select class="input" data-status style="height:40px;width:auto;text-transform:capitalize">${STATUSES.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
              <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(o.phone)}?text=${encodeURIComponent(`Hola ${o.customer_name.split(' ')[0]}, te escribimos de MUSCLEBAR sobre tu pedido #${o.id} (${MB.fmt(o.total)}).`)}">${icon('whatsapp')} Cliente</a>
            </div>
          </div>
          <div class="order-items">${(o.order_items || []).map((i) => `<span class="oi">${i.image_url ? `<img src="${MB.imgSrc(i.image_url)}" alt="">` : '<span class="ph"></span>'}${i.quantity} × ${MB.esc(i.name)} · ${MB.fmt(i.unit_price * i.quantity)}</span>`).join('')}</div>
          ${o.notes ? `<p class="muted" style="padding:0 20px 16px;font-size:13px">${icon('info')} ${MB.esc(o.notes)}</p>` : ''}
        </article>`).join('') : `<div class="empty"><span class="ibadge amber">${icon('receipt')}</span><h3>Sin pedidos</h3><p>No hay pedidos con este filtro.</p></div>`}`;
    $('view').querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => { st.pf.status = b.dataset.st; viewPedidos(); }));
    $('oq').oninput = (e) => { st.oq = e.target.value; const pos = e.target.selectionStart; viewPedidos(); const i = $('oq'); i.focus(); i.setSelectionRange(pos, pos); };
    $('reload').onclick = async () => { st.orders = await api.allOrders(); render(); MB.toast('Pedidos actualizados'); };
    $('view').querySelectorAll('[data-status]').forEach((s) => (s.onchange = async () => {
      const id = Number(s.closest('[data-oid]').dataset.oid); const o = st.orders.find((x) => x.id === id);
      try { await api.updateOrderStatus(id, s.value); o.status = s.value; MB.toast(`Pedido #${id}: ${s.value}`); nav(); viewPedidos(); }
      catch (e) { s.value = o.status; MB.toast(e.message, 'err'); }
    }));
  }
  const waNum = (p) => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 10) d = '57' + d; return d; };

  // ---------- CATEGORÍAS ----------
  function viewCategorias() {
    $('view').innerHTML = `
      <div class="admin-head"><div><span class="eyebrow">Organización</span><h2>Categorías</h2></div></div>
      <form class="panel" id="f-cat" style="margin-bottom:20px">
        <div class="panel-title"><span class="ibadge green">${icon('plus')}</span><h3>Nueva categoría</h3></div>
        <div class="form-grid" style="grid-template-columns:1fr 1fr auto;align-items:end">
          <div><label class="label" for="c-name">Nombre</label><input class="input" id="c-name" placeholder="Ej: Quemadores"></div>
          <div><label class="label" for="c-sec">Sección</label><select class="input" id="c-sec">${Object.entries(MB_SECTIONS).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('')}</select></div>
          <button class="btn btn-primary" type="submit">${icon('plus')} Agregar</button>
        </div>
      </form>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px">
        ${Object.entries(MB_SECTIONS).map(([k, s]) => `
          <div class="panel"><div class="panel-title"><span class="ibadge amber">${icon(s.icon)}</span><h3>${s.name}</h3></div>
            ${st.cats.filter((c) => c.section === k).map((c) => `
              <div class="rank-row" style="grid-template-columns:1fr auto auto;margin-bottom:8px">
                <b>${MB.esc(c.name)}</b><span class="muted" style="font-size:12px">${st.products.filter((p) => p.category === c.slug).length} prod.</span>
                <button class="icon-btn" style="width:34px;height:34px" data-delcat="${c.slug}" title="Eliminar">${icon('trash')}</button>
              </div>`).join('') || '<p class="muted">Sin categorías</p>'}
          </div>`).join('')}
      </div>`;
    $('f-cat').onsubmit = async (e) => {
      e.preventDefault(); const name = $('c-name').value.trim(); if (name.length < 2) return MB.toast('Escribe un nombre', 'err');
      const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      if (st.cats.some((c) => c.slug === slug)) return MB.toast('Esa categoría ya existe', 'err');
      const c = { slug, name, section: $('c-sec').value, sort: st.cats.filter((x) => x.section === $('c-sec').value).length + 1 };
      try { await api.saveCategory(c); st.cats.push(c); viewCategorias(); MB.toast('Categoría creada'); } catch (ex) { MB.toast(ex.message, 'err'); }
    };
    $('view').querySelectorAll('[data-delcat]').forEach((b) => (b.onclick = () => {
      const c = st.cats.find((x) => x.slug === b.dataset.delcat);
      confirmBox('¿Eliminar categoría?', `“${c.name}” se eliminará. Los productos quedarán sin categoría (no se borran).`, async () => {
        await api.deleteCategory(c.slug); st.cats = st.cats.filter((x) => x.slug !== c.slug);
        st.products.forEach((p) => { if (p.category === c.slug) p.category = null; }); viewCategorias(); MB.toast('Categoría eliminada');
      });
    }));
  }

  // ---------- CLIENTES ----------
  function viewClientes() {
    const count = (id) => st.orders.filter((o) => o.user_id === id).length;
    const spent = (id) => st.orders.filter((o) => o.user_id === id && o.status !== 'cancelado').reduce((s, o) => s + o.total, 0);
    const list = [...st.customers].sort((a, b) => spent(b.id) - spent(a.id));
    $('view').innerHTML = `
      <div class="admin-head"><div><span class="eyebrow">Comunidad</span><h2>Clientes registrados</h2></div><span class="muted">${list.length} cuentas</span></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>#</th><th>Cliente</th><th>Celular</th><th>Pedidos</th><th>Total comprado</th><th>Rol</th></tr></thead>
        <tbody>${list.map((c, i) => `
          <tr><td><b style="font-family:var(--display);font-size:1.2rem;color:${i === 0 && spent(c.id) ? 'var(--brand-2)' : 'var(--faint)'}">${i + 1}</b></td>
            <td><div class="t-prod"><span class="avatar">${MB.initials(c.full_name, c.email)}</span><div><b>${MB.esc(c.full_name || '—')}</b><div class="muted" style="font-size:12px">${MB.esc(c.email || '')}</div></div></div></td>
            <td>${c.phone ? `<a href="https://wa.me/${waNum(c.phone)}" target="_blank" rel="noopener" style="color:var(--brand)">${MB.esc(c.phone)}</a>` : '—'}</td>
            <td>${count(c.id)}</td><td><b>${MB.fmt(spent(c.id))}</b></td>
            <td><select class="input" data-role="${c.id}" style="height:38px;width:auto" ${c.id === st.me ? 'disabled title="No puedes cambiar tu propio rol"' : ''}><option value="customer" ${c.role !== 'admin' ? 'selected' : ''}>Cliente</option><option value="admin" ${c.role === 'admin' ? 'selected' : ''}>Admin</option></select></td></tr>`).join('')}</tbody>
      </table></div>`;
    $('view').querySelectorAll('[data-role]').forEach((s) => (s.onchange = async () => {
      const c = st.customers.find((x) => x.id === s.dataset.role);
      try { await api.setRole(c.id, s.value); c.role = s.value; MB.toast(`${c.full_name || c.email} ahora es ${s.value === 'admin' ? 'administrador' : 'cliente'}`); }
      catch (e) { s.value = c.role; MB.toast(e.message, 'err'); }
    }));
  }

  // ---------- arranque ----------
  (async () => {
    const s = await MB.requireAuth({ admin: true }); if (!s) return;
    st.me = s.user.id;
    try {
      const [products, orders, cats, customers] = await Promise.all([api.products({ includeInactive: true }), api.allOrders(), api.categories(), api.customers()]);
      Object.assign(st, { products, orders, cats, customers });
    } catch (e) {
      $('gate').innerHTML = `<div class="alert err">${icon('alert')}<span>No se pudo cargar el panel: ${MB.esc(e.message)}</span></div>`; return;
    }
    $('gate').remove(); $('app').classList.remove('hidden');
    const h = location.hash.slice(1); if (VIEWS.some(([k]) => k === h)) st.view = h;
    const ed = Number(MB.qs('edit'));
    if (ed) st.view = 'productos';
    render();
    if (ed) { const p = st.products.find((x) => x.id === ed); if (p) openProduct(p); }
  })();
})();
