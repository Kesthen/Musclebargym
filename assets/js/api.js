/* =========================================================
   Capa de datos de MUSCLEBAR GYM
   - Si config.js tiene las claves de Supabase → usa Supabase (real)
   - Si no → MODO DEMO con datos guardados en este navegador
   ========================================================= */
(function () {
  const C = window.MB_CONFIG || {};
  const hasSupabase = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);

  // ---------- almacenamiento seguro ----------
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { } },
  };

  const listeners = new Set();
  const emit = (s) => listeners.forEach((fn) => { try { fn(s); } catch (e) { console.error(e); } });

  function niceError(e) {
    const m = (e && (e.message || e.error_description || e.msg)) || String(e);
    const map = [
      [/Invalid login credentials/i, 'Correo o contraseña incorrectos.'],
      [/Email not confirmed/i, 'Debes confirmar tu correo. Revisa tu bandeja de entrada (y spam).'],
      [/User already registered|already been registered/i, 'Ya existe una cuenta con ese correo.'],
      [/Password should be at least/i, 'La contraseña debe tener al menos 6 caracteres.'],
      [/rate limit/i, 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'],
      [/Failed to fetch|NetworkError/i, 'No hay conexión con el servidor. Revisa tu internet.'],
      [/row-level security|permission denied/i, 'No tienes permiso para hacer esto.'],
    ];
    for (const [re, txt] of map) if (re.test(m)) return new Error(txt);
    return new Error(m);
  }

  // =========================================================
  //  SUPABASE
  // =========================================================
  function supabaseBackend() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    let cached = null;
    async function loadSession() {
      const { data } = await sb.auth.getSession();
      const user = data.session && data.session.user;
      if (!user) { cached = null; return null; }
      const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      cached = { user: { id: user.id, email: user.email }, profile: profile || { id: user.id, email: user.email, full_name: (user.user_metadata || {}).full_name || '', role: 'customer' } };
      return cached;
    }
    sb.auth.onAuthStateChange((evt) => {
      if (evt === 'TOKEN_REFRESHED') return;
      setTimeout(() => loadSession().then(emit), 0);
    });
    const ok = ({ data, error }) => { if (error) throw niceError(error); return data; };
    const normV = (p) => { p.variants = (p.product_variants || []).sort((a, b) => (a.sort - b.sort) || (a.price - b.price)); delete p.product_variants; return p; };
    let hasVariantsTable = true;
    async function withVariants(run) {
      if (hasVariantsTable) {
        const { data, error } = await run('*, product_variants(*)');
        if (!error) return (data || []).map(normV);
        if (!/product_variants|relationship/i.test(error.message || '')) throw niceError(error);
        hasVariantsTable = false; // aún no se ejecutó 03_presentaciones_y_resenas.sql
      }
      return (ok(await run('*')) || []).map((p) => ((p.variants = []), p));
    }

    return {
      mode: 'supabase',
      client: sb,
      auth: {
        session: () => loadSession(),
        cachedSession: () => cached,
        async signUp({ email, password, full_name, phone }) {
          const data = ok(await sb.auth.signUp({ email, password, options: { data: { full_name, phone }, emailRedirectTo: location.origin + '/cuenta.html' } }));
          return { needsConfirmation: !data.session };
        },
        async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); return loadSession(); },
        async signOut() { await sb.auth.signOut(); cached = null; emit(null); },
        async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/login.html?reset=1' })); },
        async updatePassword(password) { ok(await sb.auth.updateUser({ password })); },
        async updateProfile(patch) {
          const s = cached || await loadSession(); if (!s) throw new Error('Inicia sesión');
          const clean = { full_name: patch.full_name, phone: patch.phone, address: patch.address };
          ok(await sb.from('profiles').update(clean).eq('id', s.user.id));
          return loadSession().then((x) => { emit(x); return x; });
        },
        onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      },
      async categories() {
        const { data, error } = await sb.from('categories').select('*').order('section').order('sort');
        if (error || !data || !data.length) return window.MB_CATEGORIES;
        return data;
      },
      async saveCategory(c) { ok(await sb.from('categories').upsert(c)); },
      async deleteCategory(slug) { ok(await sb.from('categories').delete().eq('slug', slug)); },
      async products({ section, includeInactive } = {}) {
        const run = (sel) => { let q = sb.from('products').select(sel).order('featured', { ascending: false }).order('id'); if (section) q = q.eq('section', section); if (!includeInactive) q = q.eq('active', true); return q; };
        return withVariants(run);
      },
      async product(id) { const l = await withVariants((sel) => sb.from('products').select(sel).eq('id', id)); return l[0] || null; },
      async productsByIds(ids) { if (!ids.length) return []; return withVariants((sel) => sb.from('products').select(sel).in('id', ids)); },
      async saveProduct(p) {
        const row = { ...p }; const variants = row.variants; delete row.variants; delete row.created_at; delete row.updated_at; delete row.product_variants;
        let saved;
        if (row.id) { const id = row.id; delete row.id; saved = ok(await sb.from('products').update(row).eq('id', id).select().single()); }
        else { delete row.id; saved = ok(await sb.from('products').insert(row).select().single()); }
        if (Array.isArray(variants)) {
          const keep = variants.filter((v) => v.id).map((v) => v.id);
          let del = sb.from('product_variants').delete().eq('product_id', saved.id);
          if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`);
          ok(await del);
          for (const [i, v] of variants.entries()) {
            const vr = { product_id: saved.id, label: v.label, price: v.price, old_price: v.old_price ?? null, stock: v.stock ?? null, image_url: v.image_url || null, sort: i + 1 };
            if (v.id) ok(await sb.from('product_variants').update(vr).eq('id', v.id));
            else ok(await sb.from('product_variants').insert(vr));
          }
        }
        return (await this.product(saved.id)) || saved;
      },
      async ratings() {
        const { data, error } = await sb.from('product_ratings').select('*');
        if (error || !data) return {};
        return Object.fromEntries(data.map((r) => [r.product_id, { avg: Number(r.avg_rating), count: r.reviews }]));
      },
      async reviews(productId) { const { data, error } = await sb.from('reviews').select('*').eq('product_id', productId).order('created_at', { ascending: false }); return error ? [] : data; },
      async canReview(productId) { const s = cached || await loadSession(); if (!s) return false; const { data } = await sb.rpc('has_bought', { p_product: productId }); return !!data; },
      async saveReview({ product_id, rating, comment }) {
        const s = cached || await loadSession(); if (!s) throw new Error('Inicia sesión para calificar');
        ok(await sb.from('reviews').upsert({ product_id, user_id: s.user.id, rating, comment }, { onConflict: 'product_id,user_id' }));
      },
      async deleteReview(id) { ok(await sb.from('reviews').delete().eq('id', id)); },
      async deleteProduct(id) { ok(await sb.from('products').delete().eq('id', id)); },
      async uploadImage(file) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        ok(await sb.storage.from('productos').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type }));
        return sb.storage.from('productos').getPublicUrl(path).data.publicUrl;
      },
      async placeOrder(o) {
        return ok(await sb.rpc('place_order', {
          p_items: o.items, p_customer_name: o.customer_name, p_phone: o.phone, p_address: o.address || '',
          p_delivery: o.delivery, p_payment: o.payment, p_notes: o.notes || '',
        }));
      },
      async myOrders() {
        const s = cached || await loadSession(); if (!s) return [];
        return ok(await sb.from('orders').select('*, order_items(*)').eq('user_id', s.user.id).order('created_at', { ascending: false }));
      },
      async allOrders() { return ok(await sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(500)); },
      async updateOrderStatus(id, status) { ok(await sb.from('orders').update({ status }).eq('id', id)); },
      async customers() { return ok(await sb.from('profiles').select('*').order('created_at', { ascending: false })); },
      async setRole(id, role) { ok(await sb.from('profiles').update({ role }).eq('id', id)); },
    };
  }

  // =========================================================
  //  MODO DEMO (solo navegador)
  // =========================================================
  function demoBackend() {
    const K = { r: 'mb_demo_reviews_v1', p: 'mb_demo_products_v2', u: 'mb_demo_users_v1', s: 'mb_demo_session_v1', o: 'mb_demo_orders_v1', c: 'mb_demo_categories_v1' };
    const delay = (v, ms = 180) => new Promise((r) => setTimeout(() => r(v), ms));
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const products = () => { let p = store.get(K.p); if (!p) { p = clone(window.MB_SEED_PRODUCTS || []); store.set(K.p, p); } return p; };
    const users = () => { let u = store.get(K.u); if (!u) { u = [{ id: 'demo-admin', email: 'admin@musclebar.co', password: 'admin123', full_name: 'Administrador', phone: C.PHONE_LABEL || '', address: '', role: 'admin', created_at: new Date().toISOString() }]; store.set(K.u, u); } return u; };
    const cats = () => store.get(K.c) || clone(window.MB_CATEGORIES);
    const withV = (p) => { if (!Array.isArray(p.variants)) p.variants = []; return p; };
    const current = () => { const id = store.get(K.s); const u = id && users().find((x) => x.id === id); return u ? { user: { id: u.id, email: u.email }, profile: strip(u) } : null; };
    const strip = (u) => { const { password, ...rest } = u; return rest; };
    const requireAdmin = () => { const s = current(); if (!s || s.profile.role !== 'admin') throw new Error('No tienes permiso para hacer esto.'); return s; };

    return {
      mode: 'demo',
      auth: {
        session: () => delay(current(), 0),
        cachedSession: () => current(),
        async signUp({ email, password, full_name, phone }) {
          email = String(email).trim().toLowerCase();
          if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
          const u = users(); if (u.some((x) => x.email === email)) throw new Error('Ya existe una cuenta con ese correo.');
          const nu = { id: 'u' + Date.now(), email, password, full_name, phone, address: '', role: 'customer', created_at: new Date().toISOString() };
          u.push(nu); store.set(K.u, u); store.set(K.s, nu.id); emit(current());
          return delay({ needsConfirmation: false });
        },
        async signIn(email, password) {
          email = String(email).trim().toLowerCase();
          const u = users().find((x) => x.email === email && x.password === password);
          if (!u) throw new Error('Correo o contraseña incorrectos.');
          store.set(K.s, u.id); const s = current(); emit(s); return delay(s);
        },
        async signOut() { store.del(K.s); emit(null); },
        async resetPassword() { return delay(true); },
        async updatePassword(pw) { const s = current(); const u = users(); const me = u.find((x) => x.id === s.user.id); me.password = pw; store.set(K.u, u); },
        async updateProfile(patch) {
          const s = current(); if (!s) throw new Error('Inicia sesión');
          const u = users(); const me = u.find((x) => x.id === s.user.id);
          Object.assign(me, { full_name: patch.full_name, phone: patch.phone, address: patch.address }); store.set(K.u, u);
          const ns = current(); emit(ns); return delay(ns);
        },
        onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      },
      categories: () => delay(cats(), 0),
      async saveCategory(c) { requireAdmin(); const l = cats().filter((x) => x.slug !== c.slug); l.push(c); store.set(K.c, l); },
      async deleteCategory(slug) { requireAdmin(); store.set(K.c, cats().filter((x) => x.slug !== slug)); },
      async products({ section, includeInactive } = {}) {
        let l = products().filter((p) => (!section || p.section === section) && (includeInactive || p.active));
        l = l.sort((a, b) => (b.featured - a.featured) || (a.id - b.id));
        return delay(clone(l.map(withV)));
      },
      async product(id) { const p = products().find((x) => String(x.id) === String(id)); return delay(p ? clone(withV(p)) : null); },
      async productsByIds(ids) { const s = ids.map(String); return delay(clone(products().filter((p) => s.includes(String(p.id))).map(withV))); },
      async saveProduct(p) {
        requireAdmin(); const l = products();
        if (Array.isArray(p.variants)) { let n = Math.max(0, ...l.flatMap((x) => (x.variants || []).map((v) => v.id))); p.variants = p.variants.map((v, i) => ({ ...v, id: v.id || ++n, sort: i + 1 })); }
        if (p.id) { const i = l.findIndex((x) => x.id === p.id); l[i] = { ...l[i], ...p }; store.set(K.p, l); return delay(clone(withV(l[i]))); }
        const np = { variants: [], ...p, id: Math.max(0, ...l.map((x) => x.id)) + 1 }; l.push(np); store.set(K.p, l); return delay(clone(withV(np)));
      },
      async deleteProduct(id) { requireAdmin(); store.set(K.p, products().filter((p) => p.id !== id)); return delay(true); },
      uploadImage(file) {
        return new Promise((res, rej) => {
          if (file.size > 1.5 * 1024 * 1024) return rej(new Error('En modo demo la imagen debe pesar menos de 1.5 MB.'));
          const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('No se pudo leer la imagen')); r.readAsDataURL(file);
        });
      },
      async ratings() {
        const m = {}; store.get(K.r, []).forEach((r) => { (m[r.product_id] = m[r.product_id] || []).push(r.rating); });
        return delay(Object.fromEntries(Object.entries(m).map(([k, a]) => [k, { avg: Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10, count: a.length }])), 0);
      },
      async reviews(productId) { return delay(store.get(K.r, []).filter((r) => r.product_id === Number(productId)).sort((a, b) => b.created_at.localeCompare(a.created_at))); },
      async canReview(productId) { const s = current(); return !!s && store.get(K.o, []).some((o) => o.user_id === s.user.id && o.status !== 'cancelado' && o.order_items.some((i) => i.product_id === Number(productId))); },
      async saveReview({ product_id, rating, comment }) {
        const s = current(); if (!s) throw new Error('Inicia sesión para calificar');
        if (!(await this.canReview(product_id))) throw new Error('Solo puedes calificar productos que hayas comprado.');
        const l = store.get(K.r, []).filter((r) => !(r.product_id === product_id && r.user_id === s.user.id));
        l.push({ id: Date.now(), product_id, user_id: s.user.id, author: (s.profile.full_name || 'Cliente').split(' ')[0], rating, comment, created_at: new Date().toISOString() });
        store.set(K.r, l);
      },
      async deleteReview(id) { const s = current(); const l = store.get(K.r, []); const r = l.find((x) => x.id === id); if (!r || (r.user_id !== s.user.id && s.profile.role !== 'admin')) throw new Error('No tienes permiso.'); store.set(K.r, l.filter((x) => x.id !== id)); },
      async placeOrder(o) {
        const s = current(); if (!s) throw new Error('Debes iniciar sesión para comprar');
        const l = products(); let total = 0; const items = [];
        for (const it of o.items) {
          const p = l.find((x) => x.id === Number(it.product_id) && x.active); if (!p) throw new Error('Producto no disponible');
          const q = Math.max(1, Math.min(99, it.quantity | 0));
          const vs = p.variants || []; let price = p.price, label = null, img = p.image_url;
          if (it.variant_id) {
            const v = vs.find((x) => x.id === Number(it.variant_id)); if (!v) throw new Error('La presentación elegida de ' + p.name + ' ya no está disponible');
            if (v.stock != null) { if (v.stock < q) throw new Error(`Sin inventario suficiente de ${p.name} (${v.label})`); v.stock -= q; }
            price = v.price; label = v.label; img = v.image_url || p.image_url;
          } else {
            if (vs.length) throw new Error('Elige una presentación para ' + p.name);
            if (p.stock != null) { if (p.stock < q) throw new Error('Sin inventario suficiente de ' + p.name); p.stock -= q; }
          }
          items.push({ product_id: p.id, variant_id: it.variant_id || null, variant_label: label, name: p.name + (label ? ' · ' + label : ''), image_url: img, unit_price: price, quantity: q }); total += price * q;
        }
        store.set(K.p, l);
        const orders = store.get(K.o, []); const id = (orders.reduce((m, x) => Math.max(m, x.id), 1000)) + 1;
        orders.unshift({ id, user_id: s.user.id, customer_name: o.customer_name, phone: o.phone, address: o.address, delivery: o.delivery, payment: o.payment, notes: o.notes, total, status: 'pendiente', created_at: new Date().toISOString(), order_items: items });
        store.set(K.o, orders); return delay(id, 400);
      },
      async myOrders() { const s = current(); return delay(s ? store.get(K.o, []).filter((o) => o.user_id === s.user.id) : []); },
      async allOrders() { requireAdmin(); return delay(store.get(K.o, [])); },
      async updateOrderStatus(id, status) { requireAdmin(); const l = store.get(K.o, []); const o = l.find((x) => x.id === id); if (o) o.status = status; store.set(K.o, l); },
      async customers() { requireAdmin(); return delay(users().map(strip)); },
      async setRole(id, role) { requireAdmin(); const u = users(); const x = u.find((y) => y.id === id); if (x) x.role = role; store.set(K.u, u); },
    };
  }

  window.MB = window.MB || {};
  window.MB.store = store;
  window.MB.api = hasSupabase ? supabaseBackend() : demoBackend();
  if (!hasSupabase && C.SUPABASE_URL) console.warn('[MUSCLEBAR] Falta cargar supabase-js o la clave anon; usando modo demo.');
})();
