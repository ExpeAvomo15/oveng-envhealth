/* eslint-disable no-restricted-globals, no-undef */
/**
 * Service worker de OVENG (F6.2). **Plantilla**: `scripts/build-sw.mjs` la copia
 * a `dist/sw.js` tras el export, rellenando VERSION y PRECACHE. No se edita
 * `dist/sw.js` a mano.
 *
 * Qué hace, y qué no hace nunca:
 *
 * - **Precachea la carcasa** de la versión publicada: index, el bundle, las
 *   fuentes de iconos, la marca, el manifest, los iconos y `offline.html`.
 * - **HTML: red primero.** Con red, todo como siempre (incluido el rodeo del
 *   `404.html` de Pages para los enlaces en frío). Sin red, la carcasa en caché
 *   —la app pinta su pantalla «Sin conexión»— o, si no hay, `offline.html`.
 * - **Estáticos con hash** (`_expo/static/`, `assets/`): caché primero. Su
 *   nombre cambia con su contenido, así que nunca están rancios.
 * - **Nunca** responde a nada fuera de su origen y su ámbito: Supabase (REST,
 *   Auth, Storage, Realtime), Open-Meteo, GBIF, las teselas del mapa y Google
 *   van siempre a la red, sin pasar por aquí. Ni a nada que no sea GET.
 * - **No se activa solo.** La versión nueva espera hasta que la app la pide
 *   («Hay una versión nueva · Actualizar») o hasta que se cierran todas las
 *   pestañas. Como el HTML va red primero, recargar con red trae igualmente
 *   la versión publicada: nadie se queda atascado en una vieja.
 */
const VERSION = '__VERSION__';
const BASE = '__BASE__';
const PRECACHE = __PRECACHE__;

const PREFIX = 'oveng-';
const CACHE = `${PREFIX}${VERSION}`;
const PRECACHED = new Set(PRECACHE.map((path) => BASE + path));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // `reload`: salta la caché HTTP de Pages (10 min), que podría dar la
      // versión anterior de index.html.
      .then((cache) => cache.addAll(PRECACHE.map((path) => new Request(BASE + path, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'VERSION') event.ports[0]?.postMessage(VERSION);
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Fuera del origen o del ámbito: ni se mira. Supabase, Open-Meteo, GBIF,
  // teselas, Realtime… van directos a la red.
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request));
    return;
  }
  if (url.pathname.startsWith(`${BASE}_expo/static/`) || url.pathname.startsWith(`${BASE}assets/`)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (PRECACHED.has(url.pathname)) {
    // Manifest e iconos: red primero, la copia guardada sin red.
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname).then((hit) => hit || Response.error())));
  }
  // Lo demás del sitio (el vendor de MapLibre, la imagen OG…): red, sin tocar.
});

async function navigate(request) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE);
    return (
      (await cache.match(`${BASE}index.html`)) || (await cache.match(`${BASE}offline.html`)) || Response.error()
    );
  }
}

async function cacheFirst(request) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    void caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}
