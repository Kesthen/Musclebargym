/* =========================================================
   CONFIGURACIÓN DE MUSCLEBAR GYM
   ---------------------------------------------------------
   1. Crea un proyecto gratis en https://supabase.com
   2. Ve a Project Settings → API (o "Data API") y copia:
        - Project URL          → SUPABASE_URL
        - anon / public key    → SUPABASE_ANON_KEY
   3. Pégalos abajo, guarda y vuelve a subir la página.
   Mientras estén vacíos, la página funciona en MODO DEMO
   (los datos se guardan solo en el navegador).
   ========================================================= */
window.MB_CONFIG = {
  SUPABASE_URL: 'https://dijzboozdslsijcwuprz.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_oUn4YsA0Fj_665n8NtETOA_5EzO7zxr',

  STORE_NAME: 'MUSCLEBAR GYM',
  WHATSAPP: '573112213482',              // con indicativo 57, sin + ni espacios
  PHONE_LABEL: '311 221 3482',
  EMAIL: 'nonagymacevedo@gmail.com',
  ADDRESS: 'Cl. 3 # 8A-25, Cajicá, Cundinamarca',
  INSTAGRAM: 'https://www.instagram.com/gymbarmuscle',
  MAPS: 'https://maps.google.com/?q=Cl.+3+%23+8A-25,+Cajic%C3%A1,+Cundinamarca',
  // Horario: [día (0=domingo … 6=sábado), [ [abre, cierra], ... ] ] en horas decimales
  HOURS: { 1: [[8, 12], [15, 19.5]], 2: [[8, 12], [15, 19.5]], 3: [[8, 12], [15, 19.5]], 4: [[8, 12], [15, 19.5]], 5: [[8, 12], [15, 19.5]], 6: [[8, 12], [15, 19.5]] },
  HOURS_LABEL: 'Lun a Sáb · 8:00–12:00 y 3:00–7:30 pm',
  DELIVERY_FEE: 0,   // valor del domicilio (0 = a convenir por WhatsApp)
};

window.MB_SECTIONS = {
  suplementos: { name: 'Suplementos', tagline: 'Proteínas, creatinas y pre-entrenos de marcas originales.', cover: 'img/PROTEINA2.jpg', icon: 'dumbbell' },
  naturista:   { name: 'Naturista',   tagline: 'Colágenos, vitaminas, minerales y omegas para tu bienestar.', cover: 'img/negocio2.jpg', icon: 'leaf' },
  bebidas:     { name: 'Bebidas',     tagline: 'Batidos, jugos y bebidas preparadas al momento en el local.', cover: 'img/BASO FRUTA.jpg', icon: 'cup' },
};

window.MB_CATEGORIES = [
  { slug: 'proteinas', section: 'suplementos', name: 'Proteínas' },
  { slug: 'creatinas', section: 'suplementos', name: 'Creatinas' },
  { slug: 'pre-entrenos', section: 'suplementos', name: 'Pre-entrenos' },
  { slug: 'aminoacidos', section: 'suplementos', name: 'Aminoácidos' },
  { slug: 'multivitaminicos', section: 'suplementos', name: 'Multivitamínicos' },
  { slug: 'colagenos', section: 'naturista', name: 'Colágenos' },
  { slug: 'vitaminas', section: 'naturista', name: 'Vitaminas' },
  { slug: 'minerales', section: 'naturista', name: 'Minerales' },
  { slug: 'omegas', section: 'naturista', name: 'Omegas' },
  { slug: 'otros', section: 'naturista', name: 'Otros' },
  { slug: 'batidos', section: 'bebidas', name: 'Batidos' },
  { slug: 'jugos-naturales', section: 'bebidas', name: 'Jugos naturales' },
  { slug: 'bebidas-calientes', section: 'bebidas', name: 'Bebidas calientes' },
  { slug: 'jugos-fit', section: 'bebidas', name: 'Jugos FIT' },
  { slug: 'jugos-verdes', section: 'bebidas', name: 'Jugos verdes' },
];
