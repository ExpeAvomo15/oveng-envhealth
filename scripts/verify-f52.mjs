/**
 * Verificación de F5.2: iniciativas como eventos concretos.
 *
 *   npm run verify:f52                  # construye y recorre
 *   npm run verify:f52 -- --skip-build  # reutiliza dist/
 *
 * Las migraciones 012–015 se aplican el "día de migraciones"
 * (docs/DIA_DE_MIGRACIONES.md). Hasta entonces, esta verificación hace dos
 * cosas, y las separa siempre:
 *
 * - **Contra la base real**: que sin las migraciones la app no ofrece nada que
 *   fallaría (ni la hoja del "+", ni "Unirme", ni "¿Dónde estás?").
 * - **Simulado**: la interfaz y la lógica de lo nuevo, con las respuestas de
 *   Supabase interceptadas en el navegador (`page.route`). Comprueba el
 *   formulario y sus rechazos, la ficha como evento, que el mini-mapa y "Cómo
 *   llegar" abren Google Maps en las coordenadas EXACTAS, "Unirme", el orden de
 *   "cerca de ti", "¿Dónde estás?" con sus coordenadas redondeadas, y el
 *   recordatorio en la campana. Lo que no comprueba —RLS, triggers, avisos de
 *   verdad— queda en la lista del día de migraciones.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { serveStatic } from './lib/static-server.mjs';
import { finishTestRun, preCleanTestUsers } from './lib/test-users.mjs';

useLocalBrowserLibraries();
const { chromium } = await import('playwright');
await preCleanTestUsers();

const ROOT = process.cwd();
const SHOTS = join(ROOT, 'docs/verificacion/f52');
const skipBuild = process.argv.includes('--skip-build');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let failures = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => {
  failures += 1;
  console.log(`  ✗ ${m}`);
};
const step = (m) => console.log(`\n${m}`);

// --- Cuenta real (la sesión es de verdad; lo simulado son las tablas nuevas) ----------
step('Cuenta de prueba');
const stamp = Date.now().toString(36);
const account = { email: `oveng-f52-${stamp}@ovengtest.dev`, password: `Verif-${stamp}-A`, username: `f52${stamp}` };
const me = createClient(url, anonKey, { auth: { persistSession: false } });
const { data: signUp, error: signUpError } = await me.auth.signUp({
  email: account.email,
  password: account.password,
  options: { data: { username: account.username, display_name: 'Vera Organiza' } },
});
if (signUpError || !signUp.session) {
  bad(`no se pudo crear la cuenta: ${signUpError?.message ?? 'sin sesión'}`);
  await finishTestRun(1);
}
const myId = signUp.user.id;
ok(`@${account.username}`);

step('Construyendo el export web');
if (!skipBuild) {
  rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
  execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
}
const bundleDir = join(ROOT, 'dist/_expo/static/js/web');
const entry = readdirSync(bundleDir).find((f) => f.startsWith('entry-') && f.endsWith('.js'));
if (entry && readFileSync(join(bundleDir, entry), 'utf8').includes(url)) ok('el bundle apunta al Supabase del .env');
else bad('el bundle no apunta al Supabase del .env');

rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });
const basePath = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
const { server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4212 });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const visible = (l) => l.filter({ visible: true }).first();
const route = (page) => new URL(page.url()).pathname.replace(basePath, '') || '/';
async function seen(locator, timeout = 8000) {
  try {
    await visible(locator).waitFor({ timeout });
    return true;
  } catch {
    return false;
  }
}
const pad = (n) => String(n).padStart(2, '0');
const dayInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function newPage() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'es-ES',
    timezoneId: 'Africa/Malabo',
  });
  // Lo que la app abre fuera (Google Maps) se apunta en vez de abrirse.
  await context.addInitScript(() => {
    window.__opened = [];
    window.open = (target) => {
      window.__opened.push(String(target));
      return null;
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page, errors };
}

async function login(page) {
  await page.goto(`${origin}/login`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('tu@email.com').fill(account.email);
  await page.getByPlaceholder('Tu contraseña').fill(account.password);
  await page.getByText('Entrar', { exact: true }).first().click();
  await page.waitForTimeout(3500);
}

// --- El simulador de Supabase para las tablas nuevas ------------------------------------
const DAY = 86_400_000;
const EVENT = {
  id: '5f2e0000-0000-4000-8000-000000000052',
  slug: `limpieza-playa-bata-${stamp}`,
  name: 'Limpieza de la playa de Bata',
  type: 'iniciativa',
  category: 'residuos',
  description: 'Recogemos plástico de la orilla dos horas. Traemos guantes y bolsas.',
  location_name: 'Playa de Bata',
  country: 'Guinea Ecuatorial',
  // Coordenadas con decimales de más, a propósito: tienen que salir EXACTAS.
  lat: 1.864123,
  lng: 9.765432,
  cover_image_url: null,
  website: null,
  verified: false,
  created_at: new Date().toISOString(),
  // F5.4: quien organiza no se une a la suya, así que la ficha simulada es de
  // otra persona (simulada también) y la cuenta de prueba puede unirse.
  created_by: '0f540000-0000-4000-8000-00000000000f',
  starts_at: new Date(Date.now() + 5 * DAY + 2 * 3_600_000).toISOString(),
};
const ORGANIZER = {
  id: EVENT.created_by,
  username: `organiza${stamp}`,
  display_name: 'Olga Organiza',
  avatar_url: null,
  bio: null,
  location: null,
  verified: false,
  created_at: new Date().toISOString(),
};
const PAST = { ...EVENT, id: '5f2e0000-0000-4000-8000-000000000053', slug: `ya-celebrada-${stamp}`, name: 'Plantada del año pasado', starts_at: new Date(Date.now() - 30 * DAY).toISOString() };
const person = (n) => ({ id: `0000000${n}-0000-4000-8000-00000000000${n}`, username: `vecina${n}`, display_name: `Vecina ${n}`, avatar_url: null });

/** Cerca de Bata, lejos y en otro país: para el orden de "cerca de ti". */
const NEAR = [
  { ...EVENT, id: 'a0000000-0000-4000-8000-000000000001', slug: 'lejos', name: 'Huerto en Malabo', lat: 3.75, lng: 8.78, location_name: 'Malabo', starts_at: new Date(Date.now() + 2 * DAY).toISOString() },
  { ...EVENT, id: 'a0000000-0000-4000-8000-000000000002', slug: 'cerca-poca', name: 'Plantar en Bata', lat: 1.86, lng: 9.77, location_name: 'Bata', starts_at: new Date(Date.now() + 3 * DAY).toISOString() },
  { ...EVENT, id: 'a0000000-0000-4000-8000-000000000003', slug: 'cerca-mucha', name: 'Limpieza en Bata', lat: 1.87, lng: 9.76, location_name: 'Bata', starts_at: new Date(Date.now() + 4 * DAY).toISOString() },
];
const NEAR_PEOPLE = { 'a0000000-0000-4000-8000-000000000001': 9, 'a0000000-0000-4000-8000-000000000002': 1, 'a0000000-0000-4000-8000-000000000003': 4 };

async function simulate(page, { zone = null, joined = false } = {}) {
  const state = { joined, posts: [], announcements: [], zoneSaved: null };
  const faces = [person(1), person(2), person(3)];
  const reply = (r, rows, total = rows.length) => {
    const single = (r.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const body = single ? (rows[0] ?? null) : rows;
    if (single && rows.length === 0) return r.fulfill({ status: 406, contentType: 'application/json', body: '{"code":"PGRST116","message":"0 rows"}' });
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': `0-${Math.max(0, rows.length - 1)}/${total}`, 'access-control-expose-headers': 'content-range' },
      body: JSON.stringify(body),
    });
  };
  await page.route(`${url}/rest/v1/**`, async (r) => {
    const u = new URL(r.request().url());
    const table = u.pathname.split('/').pop();
    const method = r.request().method();
    const q = decodeURIComponent(u.search);
    if (table === 'entities') {
      if (method === 'POST') {
        state.posts.push(JSON.parse(r.request().postData() ?? '{}'));
        // F5.4: la app pide el id de vuelta para publicar el anuncio.
        return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: EVENT.id }) });
      }
      if (q.includes('select=created_by')) return reply(r, []);
      if (q.includes(`slug=eq.${EVENT.slug}`)) return reply(r, [EVENT]);
      if (q.includes(`slug=eq.${PAST.slug}`)) return reply(r, [PAST]);
      if (q.includes('starts_at=gt.')) return reply(r, NEAR);
      if (state.posts.length > 0 && q.includes(`slug=eq.${state.posts.at(-1).slug}`)) return reply(r, [{ ...EVENT, ...state.posts.at(-1), id: EVENT.id }]);
      return r.continue();
    }
    if (table === 'initiative_participants') {
      if (method === 'POST') {
        state.joined = true;
        return r.fulfill({ status: 201, contentType: 'application/json', body: '' });
      }
      if (method === 'DELETE') {
        state.joined = false;
        return r.fulfill({ status: 204, body: '' });
      }
      if (q.includes('user_id=eq.')) return reply(r, state.joined ? [{ user_id: myId }] : []);
      if (q.includes('select=entity_id')) {
        const rows = Object.entries(NEAR_PEOPLE).flatMap(([id, n]) => Array.from({ length: n }, () => ({ entity_id: id })));
        return reply(r, rows);
      }
      const list = (state.joined ? [{ person: { id: myId, username: account.username, display_name: 'Vera Organiza', avatar_url: null } }] : []).concat(
        faces.map((p) => ({ created_at: new Date().toISOString(), person: p })),
      );
      return reply(r, list, list.length);
    }
    // El anuncio que crear una iniciativa publica solo (F5.4): se apunta.
    if (table === 'posts' && method === 'POST') {
      state.announcements.push(JSON.parse(r.request().postData() ?? '{}'));
      return r.fulfill({ status: 201, contentType: 'application/json', body: '' });
    }
    if (table === 'profiles' && method === 'GET' && q.includes(`id=eq.${ORGANIZER.id}`)) return reply(r, [ORGANIZER]);
    if (table === 'profile_zones') {
      if (method === 'POST') {
        state.zoneSaved = JSON.parse(r.request().postData() ?? '{}');
        return r.fulfill({ status: 201, contentType: 'application/json', body: '' });
      }
      if (q.includes('select=user_id')) return reply(r, []);
      return reply(r, zone ? [zone] : []);
    }
    if (table === 'public_profile_zones') return reply(r, []);
    if (table === 'notifications' && method === 'GET' && q.includes('entity:entities')) {
      return reply(r, [
        { id: 'n1', type: 'reminder_day', read: false, created_at: new Date().toISOString(), actor: null, post: null, comment: null, entity: { id: EVENT.id, slug: EVENT.slug, name: EVENT.name, starts_at: EVENT.starts_at } },
      ]);
    }
    if (table === 'sync_my_reminders') return r.fulfill({ status: 200, contentType: 'application/json', body: '1' });
    return r.continue();
  });
  return state;
}

let migrated = false;
try {
  // === 1. Base real: con o sin las migraciones =========================================
  // Hasta el día de migraciones, sin 011–015 la app no ofrecía nada que fallaría.
  // Con ellas aplicadas, lo nuevo tiene que aparecer de verdad, sin simular.
  const { error: noTables } = await me.from('initiative_participants').select('entity_id').limit(1);
  migrated = !noTables;
  step(`1. Contra la base real, ${migrated ? 'CON' : 'sin'} las migraciones 011–015`);
  {
    const { context, page } = await newPage();
    await login(page);
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    if (migrated) {
      await visible(page.getByRole('button', { name: 'Crear', exact: true })).click();
      await page.waitForTimeout(800);
      if ((await seen(page.getByRole('button', { name: 'Crear publicación' }), 5000)) && (await seen(page.getByRole('button', { name: 'Crear iniciativa' }), 3000))) {
        ok('el «+» ofrece Publicación e Iniciativa, sin simular nada');
      } else bad('con las migraciones, el «+» no ofrece las dos opciones');
      await page.goto(`${origin}/editar-perfil`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      if (await seen(page.getByRole('button', { name: /Tu zona|Elegir tu zona/ }), 5000)) ok('y Editar perfil ofrece «Tu zona»');
      else bad('con la 015, Editar perfil no ofrece «Tu zona»');
    } else {
      await visible(page.getByRole('button', { name: 'Crear publicación' })).click();
      await page.waitForTimeout(1500);
      if (route(page) === '/crear') ok('el «+» va directo al compositor: no hay hoja con «Iniciativa»');
      else bad(`el «+» lleva a ${route(page)}`);
      await page.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      if ((await page.getByLabel('Iniciativas cerca de ti').count()) === 0) ok('ni «Iniciativas cerca de ti»');
      else bad('aparece «Iniciativas cerca de ti» sin la 012');
      await page.goto(`${origin}/editar-perfil`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      if ((await page.getByRole('button', { name: /Tu zona|Elegir tu zona/ }).count()) === 0) ok('ni «Tu zona» en Editar perfil');
      else bad('se ofrece «Tu zona» sin la 015');
    }
    await context.close();
  }

  // === 2. La hoja del "+" ===============================================================
  step('2. (simulado) El «+» ofrece Publicación o Iniciativa');
  const sim = await newPage();
  const state = await simulate(sim.page);
  {
    const { page } = sim;
    await login(page);
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('button', { name: 'Crear', exact: true })).click();
    await page.waitForTimeout(800);
    if ((await seen(page.getByRole('button', { name: 'Crear publicación' }), 3000)) && (await seen(page.getByRole('button', { name: 'Crear iniciativa' }), 3000))) {
      ok('la hoja «¿Qué quieres crear?» ofrece Publicación e Iniciativa');
    } else bad('la hoja no ofrece las dos opciones');
    await shot(page, '01-hoja-crear');
    await visible(page.getByRole('button', { name: 'Crear iniciativa' })).click();
    await page.waitForTimeout(1500);
    if (route(page) === '/iniciativa') ok('«Iniciativa» abre el formulario');
    else bad(`«Iniciativa» lleva a ${route(page)}`);
  }

  // === 3. El formulario y sus rechazos ===================================================
  step('3. (simulado) El formulario: lo difuso, lo monetario y lo pasado se rechazan en llano');
  {
    const { page } = sim;
    const submit = () => visible(page.getByRole('button', { name: 'Crear iniciativa' })).click();
    const says = async (text) => seen(page.getByText(text, { exact: false }), 3000);
    if (await seen(page.getByText('OVENG no gestiona dinero'), 3000)) ok('microtexto: «Las iniciativas son acciones voluntarias; OVENG no gestiona dinero»');
    else bad('falta el microtexto anti-monetario');
    await page.getByPlaceholder('Limpieza de la playa de Bata').fill('Limpieza de la playa');
    await page.getByPlaceholder(/Recogeremos plástico/).fill('Haced bizum al 600 600 600 para las bolsas');
    await submit();
    if (await says('sin pagos, donaciones ni enlaces')) ok('con «bizum»: «Las iniciativas son acciones voluntarias: sin pagos, donaciones ni enlaces.»');
    else bad('no rechaza un bizum');
    await page.getByPlaceholder(/Recogeremos plástico/).fill('Recogemos plástico dos horas. Traemos guantes y bolsas.');
    await submit();
    if (await says('Las iniciativas son acciones con día y lugar. ¿Cuándo y dónde será la vuestra?')) ok('sin día ni lugar: «Las iniciativas son acciones con día y lugar. ¿Cuándo y dónde será la vuestra?»');
    else bad('no rechaza una iniciativa sin día ni lugar');
    await visible(page.getByRole('radio', { name: 'Limpieza y reciclaje' })).click();
    await page.getByPlaceholder('Bata, Málaga, Duala…').fill('Bata');
    await visible(page.getByRole('button', { name: /^Bata, / })).click({ timeout: 10000 });
    const yesterday = new Date(Date.now() - DAY);
    await page.getByLabel('Día', { exact: true }).fill(dayInput(yesterday));
    await page.getByLabel('Hora', { exact: true }).fill('10:00');
    await submit();
    if (await says('Esa fecha ya ha pasado')) ok('en el pasado: «Esa fecha ya ha pasado. Elige un día y una hora que estén por llegar.»');
    else bad('deja crear una iniciativa en el pasado');
    const minDay = await page.getByLabel('Día', { exact: true }).getAttribute('min');
    if (minDay === dayInput(new Date())) ok(`y el calendario no ofrece días pasados (min=${minDay})`);
    else bad(`el selector de día tiene min=${minDay}`);
    const later = new Date(Date.now() + 5 * DAY);
    await page.getByLabel('Día', { exact: true }).fill(dayInput(later));
    await page.getByLabel('Hora', { exact: true }).fill('10:30');
    if (await says('en 5 días')) ok('con la fecha, la cuenta atrás en llano: «en 5 días»');
    else bad('no enseña la cuenta atrás de la fecha elegida');
    await shot(page, '02-formulario');
    await submit();
    await page.waitForTimeout(2500);
    const sent = state.posts.at(-1);
    const expected = new Date(later.getFullYear(), later.getMonth(), later.getDate(), 10, 30).toISOString();
    if (sent && sent.type === 'iniciativa' && sent.created_by === myId && sent.starts_at === expected && sent.lat && sent.category === 'residuos') {
      ok(`se envía como iniciativa, propia, con su fecha (${sent.starts_at}) y sus coordenadas`);
    } else bad(`lo enviado: ${JSON.stringify(sent)}`);
    const announced = state.announcements.at(-1);
    if (announced && announced.entity_id === EVENT.id && announced.author_id === myId && announced.content.includes(sent?.name ?? '∅')) {
      ok('y publica sola su anuncio, enlazado a la iniciativa (F5.4)');
    } else bad(`el anuncio enviado: ${JSON.stringify(announced)}`);
    if (route(page).startsWith('/entidad/')) ok('y abre su página');
    else bad(`tras crear, la app está en ${route(page)}`);
  }

  // === 4. La ficha como evento ===========================================================
  step('4. (simulado) La ficha: cuándo, dónde (Google Maps EXACTO), quiénes y Unirme');
  {
    const { page } = sim;
    await page.goto(`${origin}/entidad/${EVENT.slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    // 5 días y 2 horas: según la hora a la que corra, «en 5 días» o «en 6 días».
    if (await seen(page.getByText(/^en [56] días$/))) ok(`cuándo: la fecha y «${await visible(page.getByText(/^en [56] días$/)).innerText()}»`);
    else bad('no enseña la cuenta atrás');
    if (await seen(page.getByText('3 personas se han unido'))) ok('quiénes: «3 personas se han unido», con sus caras');
    else bad('no enseña cuánta gente se ha unido');
    if (await seen(page.getByRole('link', { name: /^Organiza / }))) ok('y quien la organiza, tocable');
    else bad('no enseña a quien la organiza');
    await shot(page, '03-ficha-evento');
    const exact = `https://www.google.com/maps?q=${EVENT.lat},${EVENT.lng}`;
    const opened = async () => page.evaluate(() => window.__opened.splice(0));
    await visible(page.getByRole('link', { name: /^Mapa de .* Abre Google Maps/ })).click();
    await page.waitForTimeout(500);
    const fromMap = await opened();
    if (fromMap.includes(exact)) ok(`tocar el mini-mapa abre ${exact}`);
    else bad(`el mini-mapa abre ${JSON.stringify(fromMap)}`);
    await visible(page.getByRole('link', { name: /^Cómo llegar a .* Abre Google Maps, fuera de OVENG/ })).click();
    await page.waitForTimeout(500);
    const fromButton = await opened();
    if (fromButton.includes(exact)) ok('y «Cómo llegar» también, con las coordenadas exactas');
    else bad(`«Cómo llegar» abre ${JSON.stringify(fromButton)}`);
    const tiles = await page.locator('img[src*="tile.openstreetmap.org/15/"]').count();
    if (tiles > 0) ok(`el mini-mapa es una imagen de ${tiles} teselas, sin lienzo de mapa que robe el scroll`);
    else bad('el mini-mapa no pinta teselas');
    if ((await page.locator('.maplibregl-canvas').count()) === 0) ok('y no hay ningún mapa interactivo en la ficha');
    else bad('la ficha monta un mapa interactivo');

    await visible(page.getByRole('button', { name: 'Unirme' })).click();
    await page.waitForTimeout(2000);
    if (await seen(page.getByText('4 personas se han unido'))) ok('«Unirme»: el contador sube a 4 al momento');
    else bad('el contador no sube al unirse');
    if (await seen(page.getByText('Te avisaremos aquí el día antes'))) ok('y dice «Te avisaremos aquí el día antes»');
    else bad('falta el aviso de recordatorio');
    if (await seen(page.getByRole('button', { name: /Te has unido · Salir/ }))) ok('el botón pasa a «Te has unido · Salir»');
    else bad('el botón no cambia tras unirse');
    await shot(page, '04-unida');
    await visible(page.getByRole('button', { name: /Te has unido · Salir/ })).click();
    await page.waitForTimeout(1500);
    if (await seen(page.getByText('3 personas se han unido'))) ok('salir lo devuelve a 3');
    else bad('salir no baja el contador');
  }

  step('5. (simulado) Una ya celebrada: «Ya celebrada» y sin «Unirme»');
  {
    const { page } = sim;
    await page.goto(`${origin}/entidad/${PAST.slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    if (await seen(page.getByText('Ya celebrada'))) ok('«Ya celebrada»');
    else bad('una pasada no dice «Ya celebrada»');
    if ((await page.getByRole('button', { name: 'Unirme' }).count()) === 0) ok('y no se puede unir nadie');
    else bad('una pasada ofrece «Unirme»');
    await shot(page, '05-celebrada');
  }

  // === 6. Cerca de ti ====================================================================
  step('6. (simulado) «Iniciativas cerca de ti»: por distancia y, a igualdad, por gente');
  {
    const { context, page } = await newPage();
    await simulate(page, { zone: { name: 'Bata', country: 'Guinea Ecuatorial', lat: 1.86, lng: 9.77, visible: false } });
    await login(page);
    await page.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const cards = page.getByLabel('Iniciativas cerca de ti').getByRole('link');
    const names = (await cards.allInnerTexts()).map((t) => t.split('\n').find((line) => /Bata|Malabo/.test(line) && /Huerto|Plantar|Limpieza/.test(line)) ?? t.split('\n')[0]);
    const order = names.map((n) => (n.includes('Limpieza en Bata') ? 'cerca-mucha' : n.includes('Plantar en Bata') ? 'cerca-poca' : n.includes('Malabo') ? 'lejos' : n));
    if (order.join(',') === 'cerca-mucha,cerca-poca,lejos') ok('Bata (4 personas), Bata (1) y Malabo (9) lejos: primero lo cerca, y a igual distancia, lo más concurrido');
    else bad(`el orden es ${JSON.stringify(order)}`);
    await shot(page, '06-cerca-de-ti');
    await context.close();
  }

  // === 7. ¿Dónde estás? ==================================================================
  step('7. (simulado) «¿Dónde estás?»: una ciudad, redondeada, y visible solo si se quiere');
  {
    const { context, page } = await newPage();
    const zoneState = await simulate(page);
    await login(page);
    await page.goto(`${origin}/tu-zona?primera=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    if (await seen(page.getByText('Para enseñarte las iniciativas de tu zona'))) ok('dice para qué: «Para enseñarte las iniciativas de tu zona…»');
    else bad('no dice para qué se pide la zona');
    if (await seen(page.getByRole('button', { name: 'Ahora no' }))) ok('y es opcional: «Ahora no»');
    else bad('no se puede saltar');
    // F6.1: el buscador de lugares (Open-Meteo) también se simula: era el único
    // servicio externo de este paso, y un tropiezo suyo tumbaba la prueba.
    await page.route('https://geocoding-api.open-meteo.com/**', (r) =>
      r.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            { id: 2309527, name: 'Bata', latitude: 1.8639, longitude: 9.7658, feature_code: 'PPLA', country: 'Guinea Ecuatorial', country_code: 'GQ', admin1: 'Litoral', population: 173046 },
          ],
        }),
      }),
    );
    await page.getByPlaceholder('Bata, Malabo, Málaga…').fill('Bata');
    await visible(page.getByRole('button', { name: /^Bata, / })).click({ timeout: 10000 });
    await visible(page.getByLabel('Enseñar mi ciudad en mi perfil')).click();
    await shot(page, '07-tu-zona');
    await visible(page.getByRole('button', { name: 'Guardar mi zona' })).click();
    for (let waited = 0; !zoneState.zoneSaved && waited < 10000; waited += 250) await page.waitForTimeout(250);
    await page.waitForURL((u) => new URL(u).pathname.replace(basePath, '') === '/' || new URL(u).pathname.replace(basePath, '') === '', { timeout: 8000 }).catch(() => {});
    const z = zoneState.zoneSaved;
    const twoDecimals = (v) => Math.round(v * 100) / 100 === v;
    if (z && z.name === 'Bata' && twoDecimals(z.lat) && twoDecimals(z.lng) && z.visible === true && z.user_id === myId) {
      ok(`guarda «${z.name}, ${z.country}» en ${z.lat}, ${z.lng}: dos decimales, nunca la posición`);
    } else bad(`lo guardado: ${JSON.stringify(z)}`);
    if (route(page) === '/') ok('y sigue al feed');
    else bad(`tras guardar, la app está en ${route(page)}`);
    await context.close();
  }

  // === 8. El recordatorio en la campana ======================================================
  step('8. (simulado) El recordatorio en la campana');
  {
    const { page } = sim;
    await page.goto(`${origin}/notificaciones`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    if (await seen(page.getByText(`Mañana: ${EVENT.name}`))) ok(`«Mañana: ${EVENT.name}. ¡Te esperan!»`);
    else bad('el recordatorio no se pinta');
    await shot(page, '08-recordatorio');
    await visible(page.getByRole('link', { name: /^Mañana:/ })).click();
    await page.waitForTimeout(1500);
    if (route(page) === `/entidad/${EVENT.slug}`) ok('y lleva a la iniciativa');
    else bad(`el recordatorio lleva a ${route(page)}`);
    if (sim.errors.length > 0) bad(`errores de página: ${[...new Set(sim.errors)].join(' | ').slice(0, 300)}`);
    await sim.context.close();
  }
} catch (error) {
  bad(`recorrido interrumpido: ${error.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server.close();
}

console.log('\n' + '─'.repeat(64));
console.log(
  failures > 0
    ? `RESULTADO: ${failures} fallo(s).`
    : migrated
      ? 'RESULTADO: correcto. Con las migraciones aplicadas, el «+» y «Tu zona» de verdad; el resto de pasos, simulado.'
      : 'RESULTADO: todo lo verificable sin las migraciones 012–015, correcto.',
);
console.log('Pendiente del día de migraciones: docs/DIA_DE_MIGRACIONES.md.');
console.log(`Capturas en ${SHOTS.replace(ROOT + '/', '')}/`);
await finishTestRun(failures > 0 ? 1 : 0);
