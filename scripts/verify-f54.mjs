/**
 * Verificación de F5.4: iniciativas con "Unirme" como única relación, su
 * anuncio automático en el feed y la pestaña "Iniciativas" del perfil.
 *
 *   npm run verify:f54                  # construye y recorre
 *   npm run verify:f54 -- --skip-build  # reutiliza dist/
 *
 * Todo contra la base real (necesita de la 011 a la 015 aplicadas). Tres
 * cuentas: O organiza, S sigue a O y J se une.
 *
 *  1. O crea una iniciativa con foto desde el "+"; antes, pegar un enlace se
 *     rechaza en llano (también al editar, y en la base).
 *  2. El anuncio sale solo en el feed de O, con la foto y enlazado.
 *  3. Llega al feed "Siguiendo" de S.
 *  4. En el perfil de O, bajo "Organiza".
 *  5. J se une DESDE EL BOTÓN DEL POST, sin salir del feed; doble toque no
 *     duplica; el estado sobrevive a recargar.
 *  6. A J le aparece bajo "Participa" (y lo ve cualquiera en su perfil).
 *  7. Ningún "Seguir" en iniciativas (ficha y Buscar).
 *  8. RLS en negativo: nadie se une por otra persona; sin cuenta, nadie.
 *  9. Sin cuenta, "Unirme" lleva a entrar.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { serveStatic } from './lib/static-server.mjs';
import { finishTestRun, preCleanTestUsers, setupFixtures } from './lib/test-users.mjs';

useLocalBrowserLibraries();
const { chromium } = await import('playwright');
await preCleanTestUsers();
// F6.4: la empresa que conserva «Seguir» es un dato de prueba (lib/fixtures.mjs).
const fixtures = await setupFixtures(['empresa']);

const ROOT = process.cwd();
const SHOTS = join(ROOT, 'docs/verificacion/f54');
const skipBuild = process.argv.includes('--skip-build');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let failures = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => {
  failures += 1;
  console.log(`  ✗ ${m}`);
};
const info = (m) => console.log(`  · ${m}`);
const step = (m) => console.log(`\n${m}`);

const LINK_MESSAGE = 'Las iniciativas se organizan dentro de OVENG: la gente se une aquí y habláis por el chat.';

// --- Cuentas -------------------------------------------------------------------------
step('Cuentas de prueba');
const stamp = Date.now().toString(36);
const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const people = {};
for (const [key, name] of [
  ['o', 'Olga Organiza'],
  ['s', 'Sara Sigue'],
  ['j', 'Juan Se Une'],
]) {
  const account = {
    email: `oveng-f54${key}-${stamp}@ovengtest.dev`,
    password: `Verif-${stamp}-${key.toUpperCase()}`,
    username: `f54${key}${stamp}`,
    name,
  };
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signUp({
    email: account.email,
    password: account.password,
    options: { data: { username: account.username, display_name: name } },
  });
  if (error || !data.session) {
    bad(`no se pudo crear ${key}: ${error?.message ?? 'sin sesión'}`);
    await finishTestRun(1);
  }
  people[key] = { ...account, id: data.user.id, client };
}
ok(`O @${people.o.username}, S @${people.s.username}, J @${people.j.username}`);

const { error: followError } = await people.s.client.from('follows').insert({ follower_id: people.s.id, following_id: people.o.id });
if (followError) bad(`S no pudo seguir a O: ${followError.message}`);
else ok('S sigue a O');

const { error: missing } = await anon.from('initiative_participants').select('entity_id').limit(1);
if (missing) {
  bad(`faltan las migraciones de F5.2 (${missing.code}): esta verificación necesita la base completa`);
  await finishTestRun(1);
}

// --- Build y navegador -----------------------------------------------------------------
step('Construyendo el export web');
if (!skipBuild) {
  rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
  execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
}
const bundleDir = join(ROOT, 'dist/_expo/static/js/web');
const entry = readdirSync(bundleDir).find((f) => f.startsWith('entry-') && f.endsWith('.js'));
if (entry && readFileSync(join(bundleDir, entry), 'utf8').includes(url)) ok('el bundle apunta al Supabase del .env');
else bad('el bundle no apunta al Supabase del .env');

// Las capturas de producción del paso previo (00-*) se conservan.
mkdirSync(SHOTS, { recursive: true });
for (const file of readdirSync(SHOTS)) if (!file.startsWith('00-')) rmSync(join(SHOTS, file));
const basePath = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
const { server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4213 });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const visible = (l) => l.filter({ visible: true }).first();
/** La barra de una iniciativa en un post: el enlace y su botón son hermanos. */
const barOf = (page, name) => visible(page.getByRole('link', { name: `Ver la iniciativa ${name}` })).locator('xpath=..');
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

async function newPage(viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({
    viewport,
    isMobile: viewport.width < 600,
    hasTouch: viewport.width < 600,
    locale: 'es-ES',
    timezoneId: 'Africa/Malabo',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page, errors };
}

async function login(page, person) {
  await page.goto(`${origin}/login`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('tu@email.com').fill(person.email);
  await page.getByPlaceholder('Tu contraseña').fill(person.password);
  await page.getByText('Entrar', { exact: true }).first().click();
  await page.waitForTimeout(3500);
}

async function coverJpeg(page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#4E8F55';
    ctx.fillRect(0, 0, 1200, 1200);
    ctx.fillStyle = '#E9DFC6';
    ctx.fillRect(0, 760, 1200, 440);
    ctx.fillStyle = '#2F6B3A';
    for (let x = 80; x < 1200; x += 220) ctx.fillRect(x, 420, 60, 340);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

// Un título largo a propósito: tiene que caber a 390 px sin romper la tarjeta.
const NAME = `Limpieza de la ribera del Ntem con el barrio ${stamp}`;
let initiative = null;

try {
  // === 1. Crear desde el "+", con un enlace rechazado antes ============================
  step('1. O crea una iniciativa con foto desde el «+»; un enlace se rechaza en llano');
  const o = await newPage();
  {
    const { page } = o;
    await login(page, people.o);
    await visible(page.getByRole('button', { name: 'Crear', exact: true })).click();
    await page.waitForTimeout(800);
    await visible(page.getByRole('button', { name: 'Crear iniciativa' })).click();
    await page.waitForTimeout(1500);
    if (route(page) === '/iniciativa') ok('el «+» → «Iniciativa» abre el formulario');
    else bad(`«Iniciativa» lleva a ${route(page)}`);

    await page.getByPlaceholder('Limpieza de la playa de Bata').fill(NAME);
    // Pegar un enlace: el aviso sale al momento, sin pulsar nada.
    await page.getByPlaceholder(/Recogeremos plástico/).fill('Más información en https://mi-colectivo.example/ntem');
    if (await seen(page.getByText(LINK_MESSAGE), 4000)) ok(`al pegar un enlace, el aviso en llano: «${LINK_MESSAGE}»`);
    else bad('pegar un enlace no avisa');
    await shot(page, '01-enlace-rechazado');

    await visible(page.getByRole('radio', { name: 'Limpieza y reciclaje' })).click();
    const later = new Date(Date.now() + 4 * 86_400_000);
    await page.getByLabel('Día', { exact: true }).fill(dayInput(later));
    await page.getByLabel('Hora', { exact: true }).fill('09:30');
    await page.getByPlaceholder('Bata, Málaga, Duala…').fill('Bata');
    await visible(page.getByRole('button', { name: /^Bata, / })).click({ timeout: 10000 });
    const cover = page.waitForEvent('filechooser', { timeout: 5000 });
    await visible(page.getByRole('button', { name: 'Añadir foto' })).click();
    await (await cover).setFiles({ name: 'ribera.jpg', mimeType: 'image/jpeg', buffer: await coverJpeg(page) });
    await page.waitForTimeout(800);

    // Con el enlace dentro, Crear no crea nada.
    await visible(page.getByRole('button', { name: 'Crear iniciativa' })).click();
    await page.waitForTimeout(2000);
    const { data: none } = await anon.from('entities').select('id').eq('created_by', people.o.id);
    if ((none?.length ?? 0) === 0 && route(page) === '/iniciativa') ok('con el enlace, «Crear iniciativa» no crea nada');
    else bad(`con el enlace se creó algo (${none?.length}) o cambió de pantalla (${route(page)})`);

    await page.getByPlaceholder(/Recogeremos plástico/).fill('Recogemos plástico de la orilla dos horas. Traemos guantes y bolsas.');
    if ((await page.getByText(LINK_MESSAGE).count()) === 0) ok('sin el enlace, el aviso se va');
    else bad('el aviso sigue sin enlace');
    await shot(page, '02-formulario-relleno');
    await visible(page.getByRole('button', { name: 'Crear iniciativa' })).dblclick();
    await page.waitForTimeout(6000);

    const { data: mine } = await anon
      .from('entities')
      .select('id, slug, name, cover_image_url, lat, lng, starts_at')
      .eq('created_by', people.o.id);
    if (mine?.length === 1) ok('doble toque en «Crear iniciativa» crea UNA');
    else bad(`O tiene ${mine?.length ?? 0} iniciativas`);
    initiative = mine?.[0] ?? null;
    if (initiative && route(page) === `/entidad/${initiative.slug}`) ok('y abre su ficha');
    else bad(`tras crear, la app está en ${route(page)}`);
    await shot(page, '03-ficha-organizadora');

    // Ninguna relación de seguir en una iniciativa.
    if ((await page.getByRole('button', { name: /^(Seguir|Siguiendo)$/ }).count()) === 0) ok('la ficha no ofrece «Seguir»');
    else bad('la ficha de la iniciativa ofrece «Seguir»');
    if ((await page.getByText(/\d+ seguidor(es)?$/).count()) === 0) ok('ni cuenta seguidores');
    else bad('la ficha cuenta seguidores');
    if (await seen(page.getByText(/La organizas tú/), 4000)) ok('a quien la organiza no se le ofrece unirse a la suya');
    else bad('a la organizadora no se le dice que la organiza');
    if ((await page.getByRole('button', { name: 'Unirme' }).count()) === 0) ok('ni «Unirme»');
    else bad('la organizadora ve «Unirme»');
  }
  if (!initiative) throw new Error('sin iniciativa no se puede seguir');

  // === 2. El anuncio ======================================================================
  step('2. El anuncio sale solo en el feed de O');
  const { data: posts } = await anon
    .from('posts')
    .select('id, author_id, content, image_url, entity_id')
    .eq('entity_id', initiative.id);
  const post = posts?.[0] ?? null;
  if (posts?.length === 1) ok('hay UNA publicación enlazada a la iniciativa');
  else bad(`hay ${posts?.length ?? 0} publicaciones enlazadas`);
  if (post?.author_id === people.o.id) ok('es de O, en su feed');
  else bad(`su autor es ${post?.author_id}`);
  if (post?.image_url && post.image_url === initiative.cover_image_url) ok('con la foto de la iniciativa');
  else bad(`la imagen del post: ${post?.image_url}`);
  if (post?.content.includes(initiative.name) && /Bata/.test(post.content) && /\d{2}:\d{2}/.test(post.content)) {
    ok(`con título, cuándo y dónde: «${post.content.slice(0, 90)}…»`);
  } else bad(`el texto: ${post?.content}`);
  if (post && !/https?:\/\/|www\./.test(post.content)) ok('y sin enlaces');
  else bad('el anuncio lleva un enlace');

  {
    const { page } = o;
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    if (await seen(page.getByRole('link', { name: `Ver la iniciativa ${initiative.name}` }), 10000)) {
      ok('en el feed de O, con su barra de iniciativa');
    } else bad('el anuncio no está en el feed de O');
    if (await seen(page.getByLabel('La organizas tú'), 4000)) ok('y en su propio post dice «Organizas», no «Unirme»');
    else bad('en su post O no ve «Organizas»');
    await shot(page, '04-feed-organizadora');

    // === 4. Perfil de O: Organiza =========================================================
    step('4. En el perfil de O, bajo «Organiza»');
    await page.goto(`${origin}/perfil`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    if (await seen(page.getByRole('tab', { name: 'Publicaciones' }))) ok('pestañas del perfil: «Publicaciones»…');
    else bad('no está la pestaña «Publicaciones»');
    await visible(page.getByRole('tab', { name: 'Iniciativas' })).click();
    await page.waitForTimeout(2000);
    if (await seen(page.getByRole('radio', { name: 'Organiza' }))) ok('…e «Iniciativas», con el filtro «Organiza» / «Participa»');
    else bad('la pestaña Iniciativas no tiene el filtro');
    if (await seen(page.getByRole('link', { name: new RegExp(`^${initiative.name}\\.`) }), 8000)) ok('la iniciativa está bajo «Organiza»');
    else bad('la iniciativa no está bajo «Organiza»');
    if (await seen(page.getByText(/· 0 unidos$/), 4000)) ok('con «0 unidos»');
    else bad('la fila no dice cuántos se han unido');
    await page.getByRole('link', { name: new RegExp(`^${initiative.name}\\.`) }).scrollIntoViewIfNeeded();
    await shot(page, '05-perfil-organiza');
    await visible(page.getByRole('radio', { name: 'Participa' })).click();
    await page.waitForTimeout(2000);
    if (await seen(page.getByText('Aún no participas en ninguna iniciativa'))) ok('«Participa» vacío, en llano: «Aún no participas en ninguna iniciativa»');
    else bad('el vacío de «Participa» no se dice');
    await shot(page, '06-perfil-participa-vacio');
  }

  // === 2b. Sin foto: el módulo ocupa el sitio de la foto ====================================
  step('2b. Una iniciativa sin foto: módulo con título, cuándo y dónde');
  {
    // Por API, con la misma forma que crea la app (iniciativa + su anuncio sin
    // imagen): lo que se comprueba aquí es cómo se pinta.
    const bare = `Plantada de manglar sin foto ${stamp}`;
    const startsAt = new Date(Date.now() + 9 * 86_400_000);
    const { data: entity, error } = await people.o.client
      .from('entities')
      .insert({
        slug: `f54-sin-foto-${stamp}`,
        name: bare,
        type: 'iniciativa',
        category: 'biodiversidad',
        created_by: people.o.id,
        starts_at: startsAt.toISOString(),
        lat: 1.85,
        lng: 9.76,
        location_name: 'Bata',
        country: 'Guinea Ecuatorial',
      })
      .select('id')
      .single();
    if (error) bad(`no se pudo crear la iniciativa sin foto: ${error.message}`);
    else {
      await people.o.client.from('posts').insert({
        author_id: people.o.id,
        content: `Nueva iniciativa: ${bare}. ¡Únete!`,
        hashtags: [],
        entity_id: entity.id,
      });
      const { page } = o;
      await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      if (await seen(page.getByRole('link', { name: new RegExp(`^Iniciativa ${bare}\\.`) }), 8000)) {
        ok('sin foto, el módulo de la iniciativa ocupa su sitio y lleva a la ficha');
      } else bad('sin foto no se pinta el módulo');
      await shot(page, '04b-post-sin-foto');
    }
  }

  // === 3. Feed de seguidos =================================================================
  step('3. Llega al feed «Siguiendo» de S');
  {
    const { page, context } = await newPage();
    await login(page, people.s);
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('tab', { name: 'Siguiendo' })).click();
    await page.waitForTimeout(3000);
    if (await seen(page.getByRole('link', { name: `Ver la iniciativa ${initiative.name}` }), 10000)) ok('el anuncio de O está en «Siguiendo» de S');
    else bad('el anuncio no llega a «Siguiendo» de S');
    if (await seen(barOf(page, initiative.name).getByRole('button', { name: 'Unirme' }), 4000)) ok('con su «Unirme»');
    else bad('en el feed de S no hay «Unirme»');
    await shot(page, '07-feed-siguiendo');
    await context.close();
  }

  // === 5. J se une desde el post ===========================================================
  step('5. J se une DESDE EL BOTÓN DEL POST, sin salir del feed');
  const j = await newPage();
  {
    const { page } = j;
    await login(page, people.j);
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const bar = page.getByRole('link', { name: `Ver la iniciativa ${initiative.name}` });
    if (await seen(bar, 10000)) ok('J ve el anuncio en «Para ti»');
    else bad('J no ve el anuncio');
    await visible(bar).scrollIntoViewIfNeeded();
    await shot(page, '08-post-unirme');
    const join = barOf(page, initiative.name).getByRole('button', { name: 'Unirme' });
    await join.dblclick();
    await page.waitForTimeout(500);
    if (await seen(barOf(page, initiative.name).getByRole('button', { name: 'Te has unido' }), 3000)) ok('el botón pasa a «Te has unido» al instante');
    else bad('el botón no cambia');
    if (route(page) === '/') ok('sin salir del feed');
    else bad(`unirse llevó a ${route(page)}`);
    await page.waitForTimeout(2500);
    const { data: rows } = await anon
      .from('initiative_participants')
      .select('user_id')
      .eq('entity_id', initiative.id);
    if (rows?.length === 1 && rows[0].user_id === people.j.id) ok('doble toque: UNA fila en la base, la de J');
    else bad(`participantes en la base: ${JSON.stringify(rows)}`);
    if (await seen(page.getByText(/· 1 unido$/), 3000)) ok('y la barra dice «1 unido»');
    else bad('el contador de la barra no sube');
    await shot(page, '09-post-te-has-unido');

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    if (await seen(barOf(page, initiative.name).getByRole('button', { name: 'Te has unido' }), 8000)) ok('tras recargar sigue «Te has unido» (estado de la base, no de la pantalla)');
    else bad('tras recargar se pierde «Te has unido»');

    // === 6. Participa =====================================================================
    step('6. A J le aparece bajo «Participa»');
    await page.goto(`${origin}/perfil`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await visible(page.getByRole('tab', { name: 'Iniciativas' })).click();
    await page.waitForTimeout(1500);
    if (await seen(page.getByText('Aún no organizas ninguna iniciativa'))) ok('«Organiza» vacío para J, en llano');
    else bad('el vacío de «Organiza» no se dice');
    await visible(page.getByRole('radio', { name: 'Participa' })).click();
    await page.waitForTimeout(2000);
    if (await seen(page.getByRole('link', { name: new RegExp(`^${initiative.name}\\.`) }), 8000)) ok('la iniciativa está bajo «Participa»');
    else bad('la iniciativa no está bajo «Participa»');
    await shot(page, '10-perfil-participa');
  }

  {
    // Lo ve cualquiera, sin cuenta: participar es público, como en la ficha.
    const { page, context } = await newPage();
    await page.goto(`${origin}/user/${people.j.username}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await visible(page.getByRole('tab', { name: 'Iniciativas' })).click();
    await page.waitForTimeout(1000);
    await visible(page.getByRole('radio', { name: 'Participa' })).click();
    await page.waitForTimeout(2000);
    if (await seen(page.getByRole('link', { name: new RegExp(`^${initiative.name}\\.`) }), 8000)) ok('y cualquiera, sin cuenta, lo ve en su perfil');
    else bad('en el perfil ajeno no se ve «Participa»');
    if ((await page.getByRole('tab', { name: 'Guardados' }).count()) === 0) ok('el perfil ajeno no tiene la pestaña «Guardados»');
    else bad('el perfil ajeno sigue con «Guardados»');
    await shot(page, '11-perfil-ajeno-participa');

    // === 9. Sin cuenta ======================================================================
    step('9. Sin cuenta, «Unirme» en el post lleva a entrar');
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await visible(page.getByRole('link', { name: `Ver la iniciativa ${initiative.name}` })).scrollIntoViewIfNeeded();
    await barOf(page, initiative.name).getByRole('button', { name: 'Unirme' }).click();
    await page.waitForTimeout(1500);
    if (route(page) === '/welcome') ok('lleva a la bienvenida');
    else bad(`lleva a ${route(page)}`);
    await context.close();
  }

  // === 7. Ningún «Seguir» ====================================================================
  step('7. Ningún «Seguir» en iniciativas');
  {
    const { page } = j;
    await page.goto(`${origin}/entidad/${initiative.slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    if ((await page.getByRole('button', { name: /^(Seguir|Siguiendo)$/ }).count()) === 0) ok('la ficha, vista por J, sin «Seguir»');
    else bad('la ficha ofrece «Seguir» a J');
    if (await seen(page.getByRole('button', { name: /Te has unido/ }), 5000)) ok('y la ficha sabe que J se ha unido');
    else bad('la ficha no refleja que J se unió');
    await shot(page, '12-ficha-participante');

    await page.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder(/Buscar/).first().fill(initiative.name);
    await page.waitForTimeout(2500);
    if (await seen(page.getByRole('link', { name: new RegExp(`^${initiative.name}\\.`) }), 8000)) {
      const seguir = await page.getByRole('button', { name: /^(Seguir|Siguiendo)$/ }).count();
      if (seguir === 0) ok('en Buscar, la fila de la iniciativa no tiene «Seguir»');
      else bad(`en Buscar hay ${seguir} botón(es) «Seguir»`);
    } else bad('Buscar no encuentra la iniciativa');
    await shot(page, '13-buscar-sin-seguir');

    // Una empresa sigue teniendo «Seguir»: la regla es solo de las iniciativas.
    if (fixtures) {
      await page.getByPlaceholder(/Buscar/).first().fill('EcoGuinea');
      await page.waitForTimeout(2500);
      if (await seen(page.getByRole('button', { name: /^(Seguir|Siguiendo)$/ }), 6000)) ok('una empresa conserva su «Seguir»');
      else bad('las empresas han perdido «Seguir»');
    } else info('sin la empresa de prueba (falta la clave), no se comprueba su «Seguir»');
  }

  // === 8. RLS en negativo ======================================================================
  step('8. RLS en negativo: nadie se une por otra persona');
  {
    const { error: forOther } = await people.j.client
      .from('initiative_participants')
      .insert({ entity_id: initiative.id, user_id: people.s.id });
    if (forOther) ok('J no puede unir a S');
    else bad('J ha unido a S');
    const { error: anonJoin } = await anon.from('initiative_participants').insert({ entity_id: initiative.id, user_id: people.s.id });
    if (anonJoin) ok('sin cuenta no se une nadie');
    else bad('un anónimo ha unido a S');
    const { data: removed } = await people.o.client
      .from('initiative_participants')
      .delete()
      .eq('entity_id', initiative.id)
      .eq('user_id', people.j.id)
      .select('user_id');
    if ((removed?.length ?? 0) === 0) ok('ni la organizadora saca a nadie');
    else bad('la organizadora ha sacado a J');
    const { error: linkUpdate } = await people.o.client
      .from('entities')
      .update({ description: 'Todo en https://mi-colectivo.example' })
      .eq('id', initiative.id);
    if (linkUpdate) ok('la base rechaza meter un enlace al editar (012)');
    else bad('la base aceptó un enlace al editar');
  }

  // === 1b. Editar también avisa ==============================================================
  step('1b. Editar la iniciativa: el mismo aviso al pegar un enlace');
  {
    const { page } = o;
    await page.goto(`${origin}/iniciativa?entidad=${initiative.slug}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await page.getByPlaceholder(/Recogeremos plástico/).fill('Apuntaos en www.mi-colectivo.example');
    if (await seen(page.getByText(LINK_MESSAGE), 4000)) ok('al editar, pegar un enlace avisa igual');
    else bad('al editar no se avisa del enlace');
    await shot(page, '14-editar-enlace');
  }

  // === Escritorio ===========================================================================
  step('Escritorio (1280)');
  {
    const { page, context } = await newPage({ width: 1280, height: 900 });
    await login(page, people.j);
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await visible(page.getByRole('link', { name: `Ver la iniciativa ${initiative.name}` })).scrollIntoViewIfNeeded();
    await shot(page, '15-feed-escritorio');
    await context.close();
    info('captura de escritorio');
  }

  for (const [label, session] of [
    ['O', o],
    ['J', j],
  ]) {
    if (session.errors.length > 0) bad(`errores de página de ${label}: ${[...new Set(session.errors)].join(' | ').slice(0, 300)}`);
  }
} catch (error) {
  bad(`recorrido interrumpido: ${error.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server?.close();
}

console.log('\n' + '─'.repeat(64));
console.log(failures > 0 ? `RESULTADO: ${failures} fallo(s).` : 'RESULTADO: todo correcto.');
await finishTestRun(failures > 0 ? 1 : 0);
