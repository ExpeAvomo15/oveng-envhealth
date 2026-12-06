/**
 * F6.2 — La webapp instalable: manifest, iconos, service worker, aviso de
 * versión nueva, sin conexión e invitación a instalar.
 *
 *   npm run verify:f62
 *   npm run verify:f62 -- --skip-build    # reutiliza dist/ (con sw.js)
 *
 * **No crea nada en la base**: lee el feed público con la clave anónima y lo
 * que necesita sesión (el enlace de recuperar contraseña) lo simula
 * interceptando Supabase en el navegador. Sin cuentas de prueba, sin residuo.
 *
 * Lo que no se puede probar aquí, y por qué:
 *
 * - **El diálogo real de instalar de Chrome**: `beforeinstallprompt` lo emite
 *   Chrome según su propio criterio de uso, nunca en un navegador sin
 *   interfaz. Se comprueba lo que lo decide —Chrome no tiene ningún error de
 *   instalabilidad (`Page.getInstallabilityErrors`)— y la invitación se prueba
 *   con un evento simulado.
 * - **Safari de iPhone**: en esta máquina no hay WebKit. La invitación de iOS
 *   y la app instalada se prueban con el agente de iPhone y
 *   `navigator.standalone`; el gesto real lo prueba una persona.
 * - **Lighthouse**: desde la versión 12 ya no tiene categoría PWA. La prueba
 *   de instalabilidad que hacía es la de Chrome, arriba.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { serveStatic } from './lib/static-server.mjs';

useLocalBrowserLibraries();
const { chromium, devices } = await import('playwright');

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const SHOTS = join(ROOT, 'docs/verificacion/f62');
const skipBuild = process.argv.includes('--skip-build');

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  console.error('✗ Faltan las variables de Supabase. Ejecuta con node --env-file=.env');
  process.exit(1);
}

let failures = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => {
  failures += 1;
  console.log(`  ✗ ${m}`);
};
const info = (m) => console.log(`  · ${m}`);
const step = (m) => console.log(`\n${m}`);
const check = (condition, good, wrong) => (condition ? ok(good) : bad(wrong));

const BASE = '/oveng-envhealth/';
const THIRD_PARTY = /supabase\.co|open-meteo\.com|gbif\.org|openstreetmap\.org|google\./;
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const INSTAGRAM_UA = `${IPHONE_UA} Instagram 350.0.0.0`;
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' };

// --- 1. Build ----------------------------------------------------------------------------
step('1. Export web con service worker');
if (!skipBuild) {
  rmSync(DIST, { recursive: true, force: true });
  execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
}
const swSource = (() => {
  try {
    return readFileSync(join(DIST, 'sw.js'), 'utf8');
  } catch {
    return null;
  }
})();
if (!swSource) {
  bad('no hay dist/sw.js: falta `node scripts/build-sw.mjs` tras el export');
  process.exit(1);
}
const version = swSource.match(/const VERSION = "([a-f0-9]+)"/)?.[1];
check(Boolean(version), `dist/sw.js generado, versión ${version}`, 'dist/sw.js sin versión');
check(!THIRD_PARTY.test(swSource.match(/const PRECACHE = (\[.*\]);/)?.[1] ?? ''), 'la carcasa precacheada no lleva nada de terceros', 'la carcasa precacheada nombra un servicio externo');

rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });

const { server, origin: appOrigin } = await serveStatic(DIST, { basePath: '/oveng-envhealth', port: 4221 });
const origin = appOrigin; // http://localhost:4221/oveng-envhealth
const host = new URL(origin).origin;

// --- 2. Manifest e iconos ----------------------------------------------------------------
step('2. Manifest e iconos, servidos con el subpath');
const pngSize = (buffer) => [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
{
  const response = await fetch(`${origin}/manifest.webmanifest`);
  check(response.status === 200, 'manifest.webmanifest responde 200 bajo /oveng-envhealth/', `manifest: HTTP ${response.status}`);
  check(
    (response.headers.get('content-type') ?? '').includes('application/manifest+json'),
    'con su tipo, application/manifest+json',
    `tipo del manifest: ${response.headers.get('content-type')}`,
  );
  const manifest = await response.json();
  const expect = {
    name: 'OVENG',
    short_name: 'OVENG',
    lang: 'es',
    display: 'standalone',
    start_url: BASE,
    scope: BASE,
    id: BASE,
    theme_color: '#FFFFFF',
    background_color: '#FFFFFF',
  };
  const wrong = Object.entries(expect).filter(([key, value]) => manifest[key] !== value);
  check(wrong.length === 0, 'nombre, idioma, standalone, start_url/scope del subpath y blanco de F5.3', `campos distintos: ${wrong.map(([k]) => `${k}=${manifest[k]}`).join(', ')}`);
  check(typeof manifest.description === 'string' && manifest.description.length > 20, `descripción llana: «${manifest.description}»`, 'sin descripción');

  const want = [
    ['192x192', 'any', 192],
    ['512x512', 'any', 512],
    ['512x512', 'maskable', 512],
  ];
  for (const [sizes, purpose, px] of want) {
    const icon = manifest.icons?.find((i) => i.sizes === sizes && i.purpose === purpose);
    if (!icon) {
      bad(`falta el icono ${sizes} ${purpose}`);
      continue;
    }
    const iconResponse = await fetch(new URL(icon.src, `${origin}/manifest.webmanifest`));
    const buffer = Buffer.from(await iconResponse.arrayBuffer());
    const [w, h] = pngSize(buffer);
    check(iconResponse.status === 200 && w === px && h === px, `icono ${sizes} ${purpose}: ${icon.src}, ${w}×${h}`, `icono ${icon.src}: HTTP ${iconResponse.status}, ${w}×${h}`);
  }
  const touch = await fetch(`${origin}/apple-touch-icon.png`);
  const [tw, th] = pngSize(Buffer.from(await touch.arrayBuffer()));
  check(touch.status === 200 && tw === 180 && th === 180, `apple-touch-icon 180×180`, `apple-touch-icon: HTTP ${touch.status}, ${tw}×${th}`);
}

step('3. index.html y 404.html llevan lo mismo');
{
  const tags = [
    '<meta name="theme-color" content="#FFFFFF"',
    `<link rel="manifest" href="${BASE}manifest.webmanifest"`,
    `<link rel="apple-touch-icon" href="${BASE}apple-touch-icon.png"`,
    '<meta name="apple-mobile-web-app-capable" content="yes"',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default"',
    '<meta name="apple-mobile-web-app-title" content="OVENG"',
  ];
  for (const file of ['index.html', '404.html']) {
    const html = readFileSync(join(DIST, file), 'utf8');
    const missing = tags.filter((tag) => !html.includes(tag));
    check(missing.length === 0, `${file}: theme-color, manifest, icono táctil y meta de iOS`, `${file} sin: ${missing.join(' · ')}`);
  }
}

const browser = await chromium.launch();

/** Simula a Chrome ofreciendo instalar (headless nunca emite el evento real). */
const offerInstall = (page) =>
  page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {
      window.__installPrompted = true;
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });

const swReady = (page) =>
  page.evaluate(() =>
    Promise.race([
      navigator.serviceWorker.ready.then((reg) => ({ scope: reg.scope, script: reg.active?.scriptURL ?? null })),
      new Promise((resolve) => setTimeout(() => resolve(null), 20000)),
    ]),
  );

try {
  // --- 4. Service worker -----------------------------------------------------------------
  step('4. Service worker registrado, instalable y sin tocar a terceros');
  const context = await browser.newContext({ ...MOBILE, userAgent: ANDROID_UA });
  const page = await context.newPage();
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  const reg = await swReady(page);
  check(
    reg?.scope === `${host}${BASE}` && reg?.script === `${host}${BASE}sw.js`,
    `registrado: ${BASE}sw.js con ámbito ${BASE}`,
    `service worker: ${JSON.stringify(reg)}`,
  );

  // En un contexto aparte: abrir una sesión CDP en una página anula la
  // emulación «sin red» de Playwright en ella (navigator.onLine sigue en true).
  const probeContext = await browser.newContext({ ...MOBILE, userAgent: ANDROID_UA });
  const probePage = await probeContext.newPage();
  await probePage.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await swReady(probePage);
  const cdp = await probeContext.newCDPSession(probePage);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  check(
    installabilityErrors.length === 0,
    'Chrome no ve ningún error de instalabilidad (lo que miraba la categoría PWA de Lighthouse)',
    `errores de instalabilidad: ${installabilityErrors.map((e) => e.errorId).join(', ')}`,
  );
  const { errors: manifestErrors } = await cdp.send('Page.getAppManifest');
  check(manifestErrors.length === 0, 'el manifest se lee sin errores', `errores del manifest: ${manifestErrors.map((e) => e.message).join(' | ')}`);
  await probeContext.close();

  // Ya controlada: recargar y mirar quién sirve cada respuesta.
  const served = [];
  page.on('response', (response) => served.push({ url: response.url(), fromSW: response.fromServiceWorker() }));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  check(controlled, 'la página está controlada por el service worker', 'la página no está controlada tras recargar');
  const external = served.filter((r) => !r.url.startsWith(host));
  const externalFromSW = external.filter((r) => r.fromSW);
  const supabaseCalls = external.filter((r) => r.url.startsWith(url));
  check(
    supabaseCalls.length > 0 && externalFromSW.length === 0,
    `ninguna de las ${external.length} peticiones externas (${supabaseCalls.length} a Supabase) sale de la caché del service worker`,
    `servidas desde el service worker: ${externalFromSW.map((r) => r.url).join(', ') || '—'} (Supabase: ${supabaseCalls.length})`,
  );
  check(
    served.some((r) => r.fromSW && /_expo\/static\/js\/web\/entry-/.test(r.url)),
    'el bundle sale de la caché (la carcasa funciona)',
    'el bundle no lo sirvió el service worker',
  );
  const cached = await page.evaluate(async () => {
    const urls = [];
    for (const key of await caches.keys()) for (const request of await (await caches.open(key)).keys()) urls.push(request.url);
    return urls;
  });
  const cachedExternal = cached.filter((u) => THIRD_PARTY.test(u) || !u.startsWith(host));
  check(
    cached.length > 0 && cachedExternal.length === 0,
    `en caché solo hay ficheros del propio sitio (${cached.length}), nada de Supabase, Open-Meteo, GBIF ni teselas`,
    `en caché: ${cachedExternal.join(', ') || 'nada'}`,
  );

  // --- 5. Sin conexión -------------------------------------------------------------------
  step('5. Sin red: pantalla llana, nunca en blanco');
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  try {
    await page.getByText('Sin conexión', { exact: true }).waitFor({ timeout: 15000 });
    await page.getByText('Cuando vuelva la red, OVENG se pondrá al día.', { exact: true }).waitFor({ timeout: 3000 });
    await page.getByRole('button', { name: 'Reintentar' }).waitFor({ timeout: 3000 });
    ok('al abrir sin red: «Sin conexión», «Cuando vuelva la red, OVENG se pondrá al día.» y «Reintentar»');
    await shot(page, '03-sin-conexion');
  } catch {
    bad('al abrir sin red no aparece la pantalla «Sin conexión»');
    await shot(page, '03-sin-conexion-FALLO');
  }
  await page.getByRole('button', { name: 'Reintentar' }).click().catch(() => {});
  await page.getByText('Todavía no hay red', { exact: false }).waitFor({ timeout: 5000 }).then(
    () => ok('«Reintentar» sin red lo dice y no rompe nada'),
    () => bad('«Reintentar» sin red no responde'),
  );

  // Un enlace en frío sin red: la carcasa pinta la misma pantalla.
  await page.goto(`${origin}/publicacion/00000000-0000-0000-0000-000000000000`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.getByText('Sin conexión', { exact: true }).waitFor({ timeout: 15000 }).then(
    () => ok('un enlace en frío sin red (/publicacion/…) también enseña «Sin conexión»'),
    () => bad('un enlace en frío sin red no enseña «Sin conexión»'),
  );

  // Al volver la red, se pone al día sola.
  await context.setOffline(false);
  await page.getByText('Sin conexión', { exact: true }).waitFor({ state: 'detached', timeout: 15000 }).then(
    () => ok('al volver la red, la pantalla se va sola y la app se recarga'),
    () => bad('al volver la red sigue «Sin conexión»'),
  );

  // Último recurso: sin la carcasa en caché, offline.html.
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await page.evaluate(async (base) => {
    for (const key of await caches.keys()) await (await caches.open(key)).delete(`${base}index.html`);
  }, BASE);
  await context.setOffline(true);
  await page.goto(`${origin}/mapa`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const fallback = await page.title().catch(() => '');
  check(fallback === 'Sin conexión · OVENG', 'sin carcasa en caché, el service worker da offline.html («Sin conexión · OVENG»)', `sin carcasa, título: «${fallback}»`);
  await context.setOffline(false);

  // A mitad de uso: se tapa la app sin desmontarla y se destapa al volver.
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await context.setOffline(true);
  const midOffline = await page.getByText('Sin conexión', { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false);
  await context.setOffline(false);
  const midBack = await page.getByText('Sin conexión', { exact: true }).waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false);
  check(midOffline && midBack, 'si la red se cae a mitad de uso, aparece y se va sola al volver', `a mitad de uso: aparece=${midOffline}, se va=${midBack}`);

  // --- 6. Versión nueva ------------------------------------------------------------------
  step('6. Deploy nuevo: «Hay una versión nueva · Actualizar»');
  const nextVersion = `${version}next`;
  writeFileSync(join(DIST, 'sw.js'), swSource.replace(`const VERSION = "${version}"`, `const VERSION = "${nextVersion}"`));
  try {
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    // Lo que pasa al volver a la app (desbloquear el móvil, cambiar de pestaña).
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.getByText('Hay una versión nueva', { exact: true }).waitFor({ timeout: 20000 });
    ok('al volver a la app con un sw.js nuevo publicado, aparece «Hay una versión nueva»');
    await shot(page, '04-version-nueva');
    await Promise.all([
      page.waitForEvent('load', { timeout: 15000 }),
      page.getByRole('button', { name: 'Actualizar a la versión nueva' }).click(),
    ]);
    await page.waitForLoadState('networkidle');
    const active = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const channel = new MessageChannel();
          channel.port1.onmessage = (event) => resolve(event.data);
          navigator.serviceWorker.controller?.postMessage({ type: 'VERSION' }, [channel.port2]);
          setTimeout(() => resolve(null), 5000);
        }),
    );
    check(active === nextVersion, `«Actualizar» recarga una vez con la versión nueva (${active})`, `tras actualizar, versión activa: ${active}`);
    const barGone = await page.getByText('Hay una versión nueva', { exact: true }).count();
    check(barGone === 0, 'y el aviso desaparece', 'el aviso sigue tras actualizar');
  } catch (caught) {
    bad(`el aviso de versión nueva no aparece o no actualiza: ${caught.message.split('\n')[0]}`);
    await shot(page, '04-version-nueva-FALLO');
  } finally {
    writeFileSync(join(DIST, 'sw.js'), swSource);
  }
  await context.close();

  // --- 7. Invitación en Android ----------------------------------------------------------
  step('7. Invitación en Android: botón propio, se cierra y no vuelve en 14 días');
  {
    const ctx = await browser.newContext({ ...MOBILE, userAgent: ANDROID_UA, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    // Fuera del feed no se invita.
    await p.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
    await offerInstall(p);
    await p.waitForTimeout(800);
    check((await p.getByText('Instala OVENG en tu móvil').count()) === 0, 'fuera del feed (Buscar) no se invita', 'la invitación sale fuera del feed');

    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await offerInstall(p);
    const shown = await p.getByText('Instala OVENG en tu móvil', { exact: true }).waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(shown, 'en el feed: «Instala OVENG en tu móvil» con «Instalar»', 'no aparece la invitación en el feed de Android');
    await shot(p, '01-invitacion-android');

    await p.getByRole('button', { name: 'Instalar' }).click();
    const prompted = await p.waitForFunction(() => window.__installPrompted === true, null, { timeout: 5000 }).then(() => true, () => false);
    check(prompted, '«Instalar» abre el diálogo de Chrome', '«Instalar» no abre el diálogo');
    await p.getByText('OVENG está en tu pantalla de inicio.').waitFor({ timeout: 5000 }).then(
      () => ok('aceptado: «OVENG está en tu pantalla de inicio.»'),
      () => bad('aceptado, sin aviso'),
    );

    // Cerrar con la ×.
    await p.evaluate(() => localStorage.removeItem('oveng.notice.install-invite'));
    await p.reload({ waitUntil: 'networkidle' });
    await offerInstall(p);
    await p.getByRole('button', { name: 'Cerrar la invitación' }).click({ timeout: 8000 });
    check((await p.getByText('Instala OVENG en tu móvil').count()) === 0, 'la × la cierra', 'la × no la cierra');
    await p.reload({ waitUntil: 'networkidle' });
    await offerInstall(p);
    await p.waitForTimeout(1000);
    check((await p.getByText('Instala OVENG en tu móvil').count()) === 0, 'cerrada, no vuelve al recargar aunque Chrome lo ofrezca otra vez', 'vuelve justo después de cerrarla');
    await p.evaluate(() => localStorage.setItem('oveng.notice.install-invite', String(Date.now() - 15 * 24 * 3600 * 1000)));
    await p.reload({ waitUntil: 'networkidle' });
    await offerInstall(p);
    const back = await p.getByText('Instala OVENG en tu móvil').waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(back, 'a los 15 días vuelve', 'pasados 14 días no vuelve');
    await ctx.close();
  }

  // Ya instalada: nunca.
  {
    const ctx = await browser.newContext({ ...MOBILE, userAgent: ANDROID_UA, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query.includes('display-mode: standalone') ? { ...original(query), matches: true, media: query } : original(query);
    });
    const p = await ctx.newPage();
    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await offerInstall(p);
    await p.waitForTimeout(1000);
    check((await p.getByText('Instala OVENG', { exact: false }).count()) === 0, 'abierta como app instalada (display-mode standalone), no invita', 'invita estando ya instalada');
    await ctx.close();
  }

  // --- 8. iPhone ---------------------------------------------------------------------------
  step('8. iPhone: el gesto de Safari, y la app instalada sin sesión');
  {
    const ctx = await browser.newContext({ ...MOBILE, userAgent: IPHONE_UA, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    const shown = await p.getByText('Instala OVENG en tu iPhone', { exact: true }).waitFor({ timeout: 8000 }).then(() => true, () => false);
    const gesture = await p.getByText('Añadir a pantalla de inicio', { exact: true }).count();
    check(shown && gesture > 0, 'Safari de iPhone: «Instala OVENG en tu iPhone» · Toca Compartir → Añadir a pantalla de inicio', 'no aparece la instrucción de iPhone');
    await p.getByText('no comparte la sesión con Safari', { exact: false }).first().waitFor({ timeout: 2000 }).then(
      () => ok('y avisa de que dentro habrá que entrar una vez'),
      () => bad('la instrucción no avisa de la sesión'),
    );
    await shot(p, '02-instruccion-ios');
    await p.getByRole('button', { name: 'Cerrar la invitación' }).click();
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1000);
    check((await p.getByText('Instala OVENG en tu iPhone').count()) === 0, 'cerrada, no vuelve', 'la instrucción de iPhone vuelve tras cerrarla');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ ...MOBILE, userAgent: INSTAGRAM_UA, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1000);
    check((await p.getByText('Instala OVENG', { exact: false }).count()) === 0, 'dentro del navegador de Instagram (no se puede instalar), no invita', 'invita dentro de Instagram');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ ...MOBILE, userAgent: IPHONE_UA, serviceWorkers: 'block' });
    await ctx.addInitScript(() => Object.defineProperty(window.navigator, 'standalone', { get: () => true }));
    const p = await ctx.newPage();
    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    const note = await p.getByText('Ya tienes OVENG en tu pantalla de inicio', { exact: true }).waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(note && (await p.getByText('Instala OVENG').count()) === 0, 'instalada en iPhone y sin sesión: «Ya tienes OVENG…» y «Iniciar sesión», sin invitar', 'la app instalada sin sesión no lo explica');
    await shot(p, '05-iphone-instalada-sin-sesion');
    await p.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await p.getByText('Solo esta vez', { exact: true }).waitFor({ timeout: 8000 }).then(
      () => ok('«Iniciar sesión» lleva a entrar, con «Solo esta vez: no comparte la sesión con Safari»'),
      () => bad('la pantalla de entrar no lo explica en la app instalada'),
    );
    await shot(p, '06-iphone-instalada-entrar');
    await p.goto(`${origin}/forgot-password`, { waitUntil: 'networkidle' });
    await p.getByText('El enlace se abrirá en Safari', { exact: true }).waitFor({ timeout: 8000 }).then(
      () => ok('«Recuperar contraseña» avisa antes de mandar: el enlace se abrirá en Safari'),
      () => bad('«Recuperar contraseña» no avisa de Safari en la app instalada'),
    );
    await ctx.close();
  }

  // --- 9. Recuperar contraseña: el token fuera de la URL ------------------------------------
  step('9. /restablecer: el token_hash sale de la URL al verificarlo (rojo de f43)');
  {
    let dirty = 0;
    const RUNS = 3;
    for (let i = 0; i < RUNS; i++) {
      const ctx = await browser.newContext({ ...MOBILE });
      const now = Math.floor(Date.now() / 1000);
      const user = {
        id: '00000000-0000-4000-8000-0000000000f6', aud: 'authenticated', role: 'authenticated',
        email: 'simulada@ovengtest.dev', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
      };
      // Supabase simulado: verifyOtp devuelve una sesión; nada llega a la base.
      await ctx.route(`${url}/auth/v1/verify**`, (r) =>
        r.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ access_token: 'simulado', refresh_token: 'simulado', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user }),
        }),
      );
      await ctx.route(`${url}/auth/v1/user**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) }));
      await ctx.route(`${url}/rest/v1/**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
      const p = await ctx.newPage();
      await p.goto(`${origin}/restablecer?token_hash=simulado${i}&type=recovery`, { waitUntil: 'networkidle' });
      await p.getByLabel('Contraseña nueva', { exact: true }).waitFor({ timeout: 10000 });
      const atForm = new URL(p.url());
      await p.waitForTimeout(1500);
      const later = new URL(p.url());
      if (atForm.search || later.search || !later.pathname.endsWith('/restablecer')) {
        dirty += 1;
        info(`pasada ${i + 1}: ${later.pathname}${later.search}`);
      }
      await ctx.close();
    }
    check(dirty === 0, `en ${RUNS} de ${RUNS} pasadas la URL queda en /restablecer, sin token, con el formulario a la vista`, `el token sigue en la URL en ${dirty} de ${RUNS} pasadas`);
  }

  // --- 10. Enlaces en frío con el service worker ----------------------------------------------
  step('10. Enlaces en frío con el service worker instalado');
  {
    const ctx = await browser.newContext({ ...MOBILE });
    const p = await ctx.newPage();
    await p.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await swReady(p);
    const posts = await fetch(`${url}/rest/v1/posts?select=id&order=created_at.desc&limit=1`, { headers: { apikey: anonKey } }).then((r) => r.json());
    const cold = [
      ['/entidad/parque-nacional-monte-alen', 'Monte Alén'],
      ['/restablecer', 'Falta el enlace'],
    ];
    if (posts[0]?.id) cold.unshift([`/publicacion/${posts[0].id}`, 'Publicación']);
    else info('sin publicaciones en la base: /publicacion/[id] no se prueba con una real');
    for (const [path, text] of cold) {
      await p.goto(`${origin}${path}`, { waitUntil: 'networkidle' });
      const landed = new URL(p.url()).pathname === `${BASE}${path.slice(1)}`;
      const content = await p.getByText(text, { exact: text === 'Publicación' }).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
      check(landed && content, `${path}: entra por el 404.html y aterriza en su pantalla`, `${path}: url ${new URL(p.url()).pathname}, «${text}» ${content ? 'visible' : 'no visible'}`);
    }
    await ctx.close();
  }
} catch (caught) {
  bad(`recorrido interrumpido: ${caught.message}`);
} finally {
  await browser.close();
  server.close();
  // dist/sw.js tal cual salió del build, pase lo que pase.
  writeFileSync(join(DIST, 'sw.js'), swSource);
}

const files = readdirSync(SHOTS);
console.log(`\n${'─'.repeat(64)}\nRESULTADO: ${failures === 0 ? 'todo en verde' : `${failures} fallo(s)`}.`);
console.log(`Capturas en docs/verificacion/f62/ (${files.length})`);
process.exit(failures === 0 ? 0 : 1);
