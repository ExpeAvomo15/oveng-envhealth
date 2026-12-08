/**
 * Verificación de F6.3: editar y eliminar lo propio, editar y cancelar las
 * iniciativas propias, como en Instagram.
 *
 *   npm run verify:f63                  # construye y recorre el export local
 *   npm run verify:f63 -- --skip-build  # reutiliza dist/
 *   npm run verify:f63 -- --demo        # contra la demo publicada en Pages
 *
 * Contra la base real, con dos cuentas de prueba (@ovengtest.dev) que crea y
 * borra: **A** publica y organiza; **B** comenta, se une y comparte. A 390 px.
 *
 *  1. «···» en las publicaciones de A (feed y detalle); en las de B, no.
 *  2. Editar: solo el texto, con su límite y contador; se ve al instante y las
 *     etiquetas se recalculan.
 *  3. Eliminar: «¿Eliminar publicación? No se puede deshacer»; doble toque =
 *     un solo borrado; caen comentarios, «me gusta», avisos y la foto; el
 *     mensaje que la compartió dice «ya no está disponible».
 *  4. RLS en negativo por API: B no edita ni borra lo de A; sin cuenta, nada;
 *     A no cambia la foto (018).
 *  5. Iniciativa: «Editar iniciativa» cambia la hora y B recibe el aviso;
 *     «Cancelar iniciativa» desde el anuncio del feed avisa a B, retira el
 *     anuncio, la ficha dice «Cancelada» sin Unirme, sale de Buscar y nadie
 *     más se une. B no la cancela por API.
 *
 * Lo que depende de la migración `018` (cancelar, avisos de cambio, la foto
 * que no se cambia) falla con el motivo si la `018` no está aplicada.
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
const SHOTS = join(ROOT, 'docs/verificacion/f63');
const skipBuild = process.argv.includes('--skip-build');
const demo = process.argv.includes('--demo');
const DEMO_ORIGIN = 'https://expeavomo15.github.io/oveng-envhealth';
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
const check = (condition, good, wrong) => (condition ? ok(good) : bad(wrong));

// --- Cuentas -------------------------------------------------------------------------
step('Cuentas de prueba');
const stamp = Date.now().toString(36);
const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const people = {};
for (const [key, name] of [
  ['a', 'Ana Autora'],
  ['b', 'Beto Mira'],
]) {
  const account = {
    email: `oveng-f63${key}-${stamp}@ovengtest.dev`,
    password: `Verif-${stamp}-${key.toUpperCase()}`,
    username: `f63${key}${stamp}`,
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
    await finish(1);
  }
  people[key] = { ...account, id: data.user.id, client };
}
const { a: A, b: B } = people;
ok(`A @${A.username}, B @${B.username}`);

const { error: no018 } = await anon.from('entities').select('cancelled_at').limit(1);
const has018 = !no018;
if (has018) ok('la migración 018 está aplicada');
else bad(`falta la migración 018 (${no018.code}): cancelar, avisos de cambio y la foto fija no se pueden probar`);

/**
 * Al acabar: sin la clave de servicio, cada cuenta borra su propio perfil (y en
 * cascada sus publicaciones, iniciativas y mensajes); con ella, además, Auth.
 */
async function finish(code) {
  for (const person of Object.values(people)) {
    await person.client.from('posts').delete().eq('author_id', person.id).then(() => undefined, () => undefined);
    await person.client.storage.from('post-images').list(person.id).then(
      async ({ data }) => {
        if (data?.length) await person.client.storage.from('post-images').remove(data.map((f) => `${person.id}/${f.name}`));
      },
      () => undefined,
    );
    await person.client.from('profiles').delete().eq('id', person.id).then(() => undefined, () => undefined);
  }
  await finishTestRun(code);
}

// --- Build y navegador -----------------------------------------------------------------
let origin = DEMO_ORIGIN;
let server = null;
if (!demo) {
  step('Construyendo el export web');
  if (!skipBuild) {
    rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
    execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
  }
  const bundleDir = join(ROOT, 'dist/_expo/static/js/web');
  const entry = readdirSync(bundleDir).find((f) => f.startsWith('entry-') && f.endsWith('.js'));
  check(entry && readFileSync(join(bundleDir, entry), 'utf8').includes(url), 'el bundle apunta al Supabase del .env', 'el bundle no apunta al Supabase del .env');
  const basePath = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
  ({ server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4263 }));
} else {
  step(`Contra la demo publicada: ${DEMO_ORIGIN}`);
}

rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const visible = (l) => l.filter({ visible: true });
async function seen(locator, timeout = 8000) {
  try {
    await visible(locator).first().waitFor({ timeout });
    return true;
  } catch {
    return false;
  }
}

async function newPage() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'es-ES',
    timezoneId: 'Africa/Malabo',
    // Sin service worker: cada recorrido ve la versión servida, no una caché.
    serviceWorkers: 'block',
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

// --- Datos ------------------------------------------------------------------------------
step('Datos de partida, creados por la API como cualquier persona');
const NAME = `Limpieza del río Ekuku ${stamp}`;
let imagePost = null;
let textPost = null;
let bPost = null;
let initiative = null;
let conversationId = null;
let imagePath = null;
{
  const { page, context } = await newPage();
  const jpeg = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#2E7D32';
      ctx.fillRect(0, 0, 800, 800);
      ctx.fillStyle = '#A5D6A7';
      ctx.fillRect(0, 520, 800, 280);
      return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
    }),
    'base64',
  );
  await context.close();

  const insertPost = async (person, row) => {
    const { data, error } = await person.client.from('posts').insert({ author_id: person.id, hashtags: [], ...row }).select('id').single();
    if (error) throw new Error(error.message);
    return data.id;
  };
  try {
    bPost = await insertPost(B, { content: `Paseo por la playa de Bata ${stamp}` });
    textPost = await insertPost(A, { content: `Hoy hemos separado el vidrio en casa ${stamp}` });
    imagePath = `${A.id}/post-${stamp}.jpg`;
    const up = await A.client.storage.from('post-images').upload(imagePath, jpeg, { contentType: 'image/jpeg' });
    if (up.error) throw new Error(`subir la foto: ${up.error.message}`);
    const imageUrl = A.client.storage.from('post-images').getPublicUrl(imagePath).data.publicUrl;
    imagePost = await insertPost(A, { content: `Nuestro huerto este domingo ${stamp}`, image_url: imageUrl });

    await B.client.from('likes').insert({ user_id: B.id, post_id: imagePost });
    await B.client.from('comments').insert({ post_id: imagePost, user_id: B.id, content: '¡Qué bonito!' });
    const [low, high] = [A.id, B.id].sort();
    const conv = await B.client
      .from('conversations')
      .insert({ user_low: low, user_high: high, requested_by: B.id, status: 'pending' })
      .select('id')
      .single();
    if (conv.error) throw new Error(`conversación: ${conv.error.message}`);
    conversationId = conv.data.id;
    const shared = await B.client
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: B.id, body: 'Publicación compartida', shared_post_id: imagePost });
    if (shared.error) throw new Error(`compartir por mensaje: ${shared.error.message}`);

    const startsAt = new Date(Date.now() + 3 * 86_400_000);
    startsAt.setUTCHours(8, 30, 0, 0);
    const created = await A.client
      .from('entities')
      .insert({
        slug: `prueba-f63-${stamp}`,
        name: NAME,
        type: 'iniciativa',
        category: 'agua',
        description: 'Traed guantes y agua.',
        location_name: 'Bata',
        country: 'Guinea Ecuatorial',
        lat: 1.86,
        lng: 9.77,
        created_by: A.id,
        starts_at: startsAt.toISOString(),
      })
      .select('id, slug')
      .single();
    if (created.error) throw new Error(`iniciativa: ${created.error.message}`);
    initiative = created.data;
    await insertPost(A, { content: `Nueva iniciativa: ${NAME}. ¡Únete!`, entity_id: initiative.id });
    const joined = await B.client.from('initiative_participants').insert({ entity_id: initiative.id, user_id: B.id });
    if (joined.error) throw new Error(`unirse: ${joined.error.message}`);
    ok('A: una publicación de texto, otra con foto y una iniciativa anunciada; B: una publicación, un «me gusta», un comentario, la foto de A compartida por mensaje y se une a la iniciativa');
  } catch (cause) {
    bad(`no se pudieron crear los datos: ${cause.message}`);
    await browser.close();
    server?.close();
    await finish(1);
  }
}

try {
  // === 1. El «···» solo en lo propio ======================================================
  step('1. «···» en lo de A; en lo de B, no');
  const a = await newPage();
  await login(a.page, A);
  await a.page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await seen(a.page.getByText(`Nuestro huerto este domingo ${stamp}`), 10000);
  const mineButtons = await visible(a.page.getByRole('button', { name: 'Más opciones' })).count();
  const initiativeButtons = await visible(a.page.getByRole('button', { name: 'Opciones de la iniciativa' })).count();
  check(mineButtons === 2, 'feed de A: «···» en sus dos publicaciones', `feed de A: ${mineButtons} botones «···» (esperaba 2)`);
  check(initiativeButtons === 1, 'y en el anuncio de su iniciativa, «Opciones de la iniciativa»', `anuncio: ${initiativeButtons} botones de opciones`);
  check(
    (await visible(a.page.getByRole('button', { name: `Enviar mensaje a ${B.name}` })).count()) >= 1,
    'en la publicación de B, el chat con B y no el «···»',
    'la publicación de B no lleva el botón de chat',
  );
  await shot(a.page, '01-feed-a-con-opciones');

  const b = await newPage();
  await login(b.page, B);
  await b.page.goto(`${origin}/publicacion/${imagePost}`, { waitUntil: 'networkidle' });
  await seen(b.page.getByText(`Nuestro huerto este domingo ${stamp}`), 10000);
  check(
    (await visible(b.page.getByRole('button', { name: 'Más opciones' })).count()) === 0,
    'B en el detalle de la publicación de A: sin «···» (ni Editar ni Eliminar)',
    'B ve «···» en una publicación ajena',
  );
  await shot(b.page, '02-detalle-ajeno-sin-opciones');
  await b.page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await seen(b.page.getByText(`Paseo por la playa de Bata ${stamp}`), 10000);
  const bMine = await visible(b.page.getByRole('button', { name: 'Más opciones' })).count();
  const bInit = await visible(b.page.getByRole('button', { name: 'Opciones de la iniciativa' })).count();
  check(bMine === 1 && bInit === 0, 'feed de B: «···» solo en la suya; ni en las de A ni en su iniciativa', `feed de B: ${bMine} «···» y ${bInit} de iniciativa`);

  // === 2. Editar ===========================================================================
  step('2. Editar: solo el texto, al instante, con etiquetas nuevas');
  {
    const { page } = a;
    await visible(page.getByRole('button', { name: 'Más opciones' })).first().click();
    await seen(page.getByTestId('post-options'), 4000);
    await page.waitForTimeout(500);
    await shot(page, '03-menu-editar-eliminar');
    const options = [
      await visible(page.getByTestId('post-options').getByRole('button', { name: 'Editar' })).count(),
      await visible(page.getByTestId('post-options').getByRole('button', { name: 'Eliminar' })).count(),
    ];
    check(options[0] === 1 && options[1] === 1, 'el «···» abre «Editar» y «Eliminar»', `opciones: ${options}`);
    await visible(page.getByTestId('post-options').getByRole('button', { name: 'Editar' })).click();
    const field = page.getByLabel('Texto de la publicación');
    await field.waitFor({ timeout: 5000 });
    check((await field.inputValue()).includes(`Nuestro huerto este domingo ${stamp}`), 'se abre con el texto de ahora', 'el editor no trae el texto');
    check(await seen(page.getByText('la foto se queda como está', { exact: false }), 2000), 'y dice que la foto no cambia', 'no dice que la foto no cambia');

    await field.fill('x'.repeat(501));
    await page.waitForTimeout(300);
    const counter = await seen(page.getByText('501/500'), 2000);
    const disabled = await page.getByTestId('edit-post').getByRole('button', { name: 'Guardar' }).isDisabled();
    check(counter && disabled, 'por encima del límite: contador «501/500» y «Guardar» apagado', `límite: contador=${counter}, apagado=${disabled}`);
    await page.waitForTimeout(400);
    await shot(page, '04-editar-limite');

    const NEW_TEXT = `Nuestro huerto este domingo, con tomates #huerto #Compostaje ${stamp}`;
    await field.fill(NEW_TEXT);
    await page.waitForTimeout(400);
    await shot(page, '05-editar-texto');
    await page.getByTestId('edit-post').getByRole('button', { name: 'Guardar' }).click();
    const instant = await seen(page.getByText('con tomates', { exact: false }), 5000);
    check(instant, 'al guardar, el feed enseña el texto nuevo sin recargar', 'el texto nuevo no se ve al guardar');
    await page.waitForTimeout(600);
    await shot(page, '06-editada-en-el-feed');
    const { data: row } = await anon.from('posts').select('content, hashtags, image_url').eq('id', imagePost).single();
    check(
      row?.content === NEW_TEXT && JSON.stringify(row.hashtags) === JSON.stringify(['huerto', 'compostaje']) && Boolean(row.image_url),
      'en la base: el texto nuevo, etiquetas [huerto, compostaje] y la misma foto',
      `en la base: ${JSON.stringify(row)}`,
    );
    await page.goto(`${origin}/publicacion/${imagePost}`, { waitUntil: 'networkidle' });
    check(await seen(page.getByText('con tomates', { exact: false }), 8000), 'y el detalle también', 'el detalle no tiene el texto nuevo');
  }

  // === 3. Eliminar =========================================================================
  step('3. Eliminar desde el detalle: confirmación, doble toque = un borrado, todo cae');
  {
    const { page } = a;
    const deletes = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE' && /\/rest\/v1\/posts\?/.test(request.url())) deletes.push(request.url());
    });
    await visible(page.getByRole('button', { name: 'Más opciones' })).first().click();
    await visible(page.getByTestId('post-options').getByRole('button', { name: 'Eliminar' })).click();
    const asked = (await seen(page.getByText('¿Eliminar publicación?', { exact: true }), 4000)) && (await seen(page.getByText('No se puede deshacer', { exact: false }), 1000));
    check(asked, 'pregunta antes: «¿Eliminar publicación?» · «No se puede deshacer»', 'no pregunta antes de eliminar');
    await page.waitForTimeout(300);
    await shot(page, '07-confirmar-eliminar');
    await visible(page.getByRole('alert').getByRole('button', { name: 'Eliminar' })).dblclick();
    const toast = await seen(page.getByText('Publicación eliminada.'), 8000);
    await page.waitForTimeout(1500);
    check(toast && deletes.length === 1, 'doble toque en «Eliminar»: una sola petición de borrado y «Publicación eliminada.»', `borrados enviados: ${deletes.length}, aviso: ${toast}`);
    check(!new URL(page.url()).pathname.includes(imagePost), 'y vuelve atrás: el detalle ya no tiene nada que enseñar', `sigue en ${page.url()}`);
    await shot(page, '08-tras-eliminar');

    const [{ data: post }, { count: likes }, { count: comments }] = await Promise.all([
      anon.from('posts').select('id').eq('id', imagePost).maybeSingle(),
      anon.from('likes').select('post_id', { count: 'exact', head: true }).eq('post_id', imagePost),
      anon.from('comments').select('id', { count: 'exact', head: true }).eq('post_id', imagePost),
    ]);
    const { data: notes } = await A.client.from('notifications').select('id').eq('post_id', imagePost);
    check(!post && likes === 0 && comments === 0 && (notes ?? []).length === 0, 'en la base: ni la publicación, ni sus «me gusta», comentarios o avisos', `quedan: post=${Boolean(post)} likes=${likes} comentarios=${comments} avisos=${notes?.length}`);
    const { data: files } = await A.client.storage.from('post-images').list(A.id);
    check(!(files ?? []).some((f) => imagePath.endsWith(f.name)), 'y su foto se ha borrado de Storage', `la foto sigue en Storage: ${imagePath}`);
    const { data: msg } = await B.client.from('messages').select('shared_post_id, body').eq('conversation_id', conversationId).single();
    check(msg && msg.shared_post_id === null, 'el mensaje que la compartió sigue, sin publicación', `mensaje: ${JSON.stringify(msg)}`);
  }
  {
    const { page } = b;
    await page.goto(`${origin}/mensajes/${conversationId}`, { waitUntil: 'networkidle' });
    const gone = await seen(page.getByText('Esta publicación ya no está disponible', { exact: true }), 10000);
    check(gone, 'B en el chat: «Esta publicación ya no está disponible»', 'el chat de B no dice que ya no está disponible');
    await shot(page, '09-chat-ya-no-disponible');
  }
  {
    const { page } = a;
    await page.goto(`${origin}/perfil`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    const counts = await page.getByText(/publicaci(ón|ones)/i).allInnerTexts().catch(() => []);
    info(`perfil de A tras borrar: ${counts.slice(0, 2).join(' | ')}`);
    await shot(page, '10-perfil-tras-eliminar');
  }

  // === 4. RLS en negativo ===================================================================
  step('4. La base en negativo, por API');
  {
    const editB = await B.client.from('posts').update({ content: 'hackeado' }).eq('id', textPost).select('id');
    const delB = await B.client.from('posts').delete().eq('id', textPost).select('id');
    const editAnon = await anon.from('posts').update({ content: 'anónimo' }).eq('id', textPost).select('id');
    const delAnon = await anon.from('posts').delete().eq('id', textPost).select('id');
    const { data: still } = await anon.from('posts').select('content').eq('id', textPost).single();
    check((editB.data ?? []).length === 0 && (delB.data ?? []).length === 0, 'B no edita ni borra la publicación de A (0 filas)', `B: editar=${JSON.stringify(editB)} borrar=${JSON.stringify(delB)}`);
    check((editAnon.data ?? []).length === 0 && (delAnon.data ?? []).length === 0, 'sin cuenta, tampoco', `anon: editar=${JSON.stringify(editAnon)} borrar=${JSON.stringify(delAnon)}`);
    check(still?.content === `Hoy hemos separado el vidrio en casa ${stamp}`, 'el texto de A sigue intacto', `texto: ${still?.content}`);
    if (has018) {
      const photo = await A.client.from('posts').update({ image_url: 'https://example.org/otra.jpg' }).eq('id', textPost).select('id');
      check(photo.error?.code === '42501', 'A no cambia la foto de su publicación (solo el texto, 018)', `A cambia la foto: ${JSON.stringify(photo)}`);
    }
    const cancelB = has018
      ? await B.client.from('entities').update({ cancelled_at: new Date().toISOString() }).eq('id', initiative.id).select('id')
      : { data: [] };
    const editInitB = await B.client.from('entities').update({ name: 'Secuestrada' }).eq('id', initiative.id).select('id');
    check((cancelB.data ?? []).length === 0 && (editInitB.data ?? []).length === 0, 'B no edita ni cancela la iniciativa de A (0 filas)', `B: cancelar=${JSON.stringify(cancelB)} editar=${JSON.stringify(editInitB)}`);
  }

  // === 5. Editar la iniciativa ================================================================
  step('5. «Editar iniciativa» desde la ficha: la hora cambia y B recibe el aviso');
  {
    const { page } = a;
    await page.goto(`${origin}/entidad/${initiative.slug}`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('button', { name: 'Opciones de la iniciativa' })).first().click({ timeout: 10000 });
    await page.waitForTimeout(500);
    await shot(page, '11-ficha-opciones');
    await visible(page.getByRole('button', { name: 'Editar iniciativa' })).click();
    await page.getByLabel('Hora', { exact: true }).waitFor({ timeout: 10000 });
    await page.getByLabel('Hora', { exact: true }).fill('18:45');
    await visible(page.getByRole('button', { name: 'Guardar cambios' })).click();
    const saved = await seen(page.getByText('Iniciativa actualizada.'), 10000);
    check(saved, 'guardada: «Iniciativa actualizada.» y vuelve a la ficha', 'editar la iniciativa no guarda');
    const { data: entity } = await anon.from('entities').select('starts_at').eq('id', initiative.id).single();
    const hour = new Date(entity.starts_at).toLocaleTimeString('es-ES', { timeZone: 'Africa/Malabo', hour: '2-digit', minute: '2-digit' });
    check(hour === '18:45', 'en la base, la hora nueva (18:45 en Malabo)', `hora en la base: ${hour}`);
    const { data: announce } = await anon.from('posts').select('content').eq('entity_id', initiative.id).maybeSingle();
    check(/18:45/.test(announce?.content ?? ''), `el anuncio del feed dice la hora nueva: «${announce?.content}»`, `el anuncio no se actualizó: «${announce?.content}»`);
    if (has018) {
      const { data: notes } = await B.client.from('notifications').select('type').eq('entity_id', initiative.id);
      check((notes ?? []).some((n) => n.type === 'initiative_updated'), 'B tiene en su campana el aviso del cambio', `avisos de B: ${JSON.stringify(notes)}`);
      await b.page.goto(`${origin}/notificaciones`, { waitUntil: 'networkidle' });
      const said = await seen(b.page.getByText('cambió la fecha, la hora o el lugar', { exact: false }), 8000);
      check(said, 'y la campana lo dice en llano: «cambió la fecha, la hora o el lugar de …»', 'la campana de B no lo dice');
      await shot(b.page, '12-campana-cambio');
    }
  }

  // === 6. Cancelar desde el anuncio del feed =====================================================
  step('6. «Cancelar iniciativa» desde su anuncio en el feed');
  if (!has018) {
    const { page } = a;
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('button', { name: 'Opciones de la iniciativa' })).first().click({ timeout: 10000 });
    await visible(page.getByRole('button', { name: 'Cancelar iniciativa' })).first().click();
    const said = await seen(page.getByText('Cancelar iniciativas llegará muy pronto', { exact: false }), 5000);
    check(said, 'sin la 018, «Cancelar iniciativa» lo dice en llano y no toca la base', 'sin la 018, «Cancelar iniciativa» no responde');
    bad('cancelar de verdad necesita la 018 aplicada: aplícala y vuelve a pasar verify:f63');
  } else {
    const { page } = a;
    await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
    await visible(page.getByRole('button', { name: 'Opciones de la iniciativa' })).first().click({ timeout: 10000 });
    await visible(page.getByRole('button', { name: 'Cancelar iniciativa' })).first().click();
    const asked = await seen(page.getByText('Avisaremos a la persona que se ha unido.', { exact: false }), 5000);
    check(asked, 'pregunta antes: «Avisaremos a la persona que se ha unido… no se puede deshacer»', 'no pregunta ni dice a cuántos avisa');
    await page.waitForTimeout(300);
    await shot(page, '13-confirmar-cancelar');
    await visible(page.getByRole('alert').getByRole('button', { name: 'Cancelar iniciativa' })).dblclick();
    const done = await seen(page.getByText('Hemos avisado a 1 persona', { exact: false }), 10000);
    check(done, '«Iniciativa cancelada. Hemos avisado a 1 persona.»', 'cancelar no lo confirma');
    await page.waitForTimeout(800);
    check(
      (await visible(page.getByRole('button', { name: 'Opciones de la iniciativa' })).count()) === 0,
      'el anuncio sale del feed al momento',
      'el anuncio sigue en el feed',
    );
    await shot(page, '14-feed-sin-anuncio');
    const { count: posts } = await anon.from('posts').select('id', { count: 'exact', head: true }).eq('entity_id', initiative.id);
    const { data: ent } = await anon.from('entities').select('cancelled_at').eq('id', initiative.id).single();
    check(posts === 0 && Boolean(ent?.cancelled_at), 'en la base: cancelada y sin anuncio', `base: anuncios=${posts}, cancelled_at=${ent?.cancelled_at}`);

    const { data: notes } = await B.client.from('notifications').select('type').eq('entity_id', initiative.id);
    const types = (notes ?? []).map((n) => n.type);
    check(types.includes('initiative_cancelled') && types.filter((t) => t === 'initiative_cancelled').length === 1 && !types.some((t) => t.startsWith('reminder')),
      'B recibe un único aviso de cancelación y ningún recordatorio', `avisos de B: ${JSON.stringify(types)}`);
    await b.page.goto(`${origin}/notificaciones`, { waitUntil: 'networkidle' });
    check(await seen(b.page.getByText(`canceló «${NAME}»`, { exact: false }), 8000), `la campana de B: «canceló «${NAME}». Ya no se celebrará.»`, 'la campana de B no dice que se canceló');
    await shot(b.page, '15-campana-cancelada');

    await b.page.goto(`${origin}/entidad/${initiative.slug}`, { waitUntil: 'networkidle' });
    const label = await seen(b.page.getByText('Cancelada', { exact: true }), 8000);
    const join = await visible(b.page.getByRole('button', { name: /Unirme|Te has unido/ })).count();
    check(label && join === 0, 'la ficha: «Cancelada» y sin «Unirme»', `ficha: cancelada=${label}, botones de unirse=${join}`);
    await shot(b.page, '16-ficha-cancelada');

    await b.page.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
    await b.page.getByPlaceholder('Buscar empresas, iniciativas, temas…').fill(`Ekuku ${stamp}`);
    await b.page.waitForTimeout(2500);
    check((await b.page.getByText(NAME, { exact: true }).count()) === 0, 'Buscar ya no la encuentra (ni el mapa, que usa el mismo directorio)', 'Buscar sigue enseñando la cancelada');

    await B.client.from('initiative_participants').delete().eq('entity_id', initiative.id).eq('user_id', B.id);
    const rejoin = await B.client.from('initiative_participants').insert({ entity_id: initiative.id, user_id: B.id });
    check(Boolean(rejoin.error), 'nadie se une a una cancelada (RLS)', 'B se ha podido unir a una cancelada');
    const reedit = await A.client.from('entities').update({ name: `${NAME} bis` }).eq('id', initiative.id).select('id');
    check(Boolean(reedit.error), 'una cancelada no se edita, ni por API', `A edita la cancelada: ${JSON.stringify(reedit)}`);
  }

  const errors = [...a.errors, ...b.errors].filter((e) => !/Minified React error #418|hydrat/i.test(e));
  check(errors.length === 0, 'sin errores de JavaScript en las dos sesiones', `errores: ${errors.join(' | ')}`);
} catch (cause) {
  bad(`recorrido interrumpido: ${cause.message}`);
} finally {
  await browser.close();
  server?.close();
}

console.log(`\n${'─'.repeat(64)}\nRESULTADO: ${failures === 0 ? 'todo en verde' : `${failures} fallo(s)`}.`);
console.log(`Capturas en docs/verificacion/f63/ (${readdirSync(SHOTS).length})`);
await finish(failures === 0 ? 0 : 1);
