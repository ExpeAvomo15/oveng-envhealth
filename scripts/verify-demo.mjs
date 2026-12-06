/**
 * Recorrido completo de la demo: lo que haría un visitante real.
 *
 *   npm run verify:demo                  # construye y recorre
 *   npm run verify:demo -- --skip-build  # reutiliza dist/
 *
 * Dos mitades, y el orden importa: primero **sin cuenta**, que es como llega
 * cualquiera, y después el ciclo completo **con cuenta**. Las capturas
 * numeradas de docs/verificacion/demo/ son el guion para enseñar la demo.
 *
 * Crea una cuenta de prueba y la limpia al terminar.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { openCompose } from './lib/compose.mjs';
import { serveStatic } from './lib/static-server.mjs';
import { finishTestRun, preCleanTestUsers, setupFixtures } from './lib/test-users.mjs';
import { skipZonePrompt } from './lib/zone-prompt.mjs';

useLocalBrowserLibraries();
const { chromium } = await import('playwright');

// Antes de crear nada: recoge las cuentas de prueba de baterías anteriores.
await preCleanTestUsers();
// F6.4: la empresa que se busca y se sigue es un dato de prueba (lib/fixtures.mjs):
// en producción ya no hay empresas inventadas. La borra finishTestRun.
if (!(await setupFixtures(['empresa']))) {
  console.log('✗ Sin la clave de servicio no hay empresa que buscar ni seguir: la demo la necesita.');
  process.exit(1);
}

const ROOT = process.cwd();
const SHOTS = join(ROOT, 'docs/verificacion/demo');
const skipBuild = process.argv.includes('--skip-build');

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey) {
  console.error('✗ Faltan las variables de Supabase. Ejecuta con node --env-file=.env');
  process.exit(1);
}

let failures = 0;
let shotIndex = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => {
  failures += 1;
  console.log(`  ✗ ${m}`);
};
const info = (m) => console.log(`  · ${m}`);
const step = (m) => console.log(`\n${m}`);

const anon = createClient(url, anonKey, { auth: { persistSession: false } });

// --- Build --------------------------------------------------------------------
step('Construyendo el export web');

if (!skipBuild) {
  rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
  execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
}

const bundleDir = join(ROOT, 'dist/_expo/static/js/web');
const bundleFile = readdirSync(bundleDir).find((f) => f.startsWith('entry-') && f.endsWith('.js'));
const bundleBytes = bundleFile ? statSync(join(bundleDir, bundleFile)).size : 0;

if (bundleFile && readFileSync(join(bundleDir, bundleFile), 'utf8').includes(url)) {
  ok('el bundle apunta al Supabase del .env');
} else {
  bad('el bundle no apunta al Supabase del .env (¿caché de Metro?)');
}
info(`bundle del cliente: ${(bundleBytes / 1024 / 1024).toFixed(2)} MB`);

rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });

const basePath =
  JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
const { server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4185 });
const browser = await chromium.launch();

const newPage = async () => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'es-ES',
  });
  return context.newPage();
};

/** Capturas numeradas por orden de recorrido: son el guion de la demo. */
async function shot(page, name) {
  shotIndex += 1;
  await page.screenshot({
    path: join(SHOTS, `${String(shotIndex).padStart(2, '0')}-${name}.png`),
  });
}

const route = (page) => new URL(page.url()).pathname.replace(basePath, '') || '/';

async function expectRole(page, role, name, label, timeout = 15000) {
  try {
    await page.getByRole(role, { name }).first().waitFor({ state: 'visible', timeout });
    ok(label);
    return true;
  } catch {
    bad(`${label} — no apareció ${role} «${name}»`);
    return false;
  }
}

async function expectLabel(page, name, label, timeout = 15000) {
  try {
    await page.getByLabel(name, { exact: false }).first().waitFor({ state: 'visible', timeout });
    ok(label);
  } catch {
    bad(`${label} — no apareció nada con nombre accesible «${name}»`);
  }
}

const stamp = Date.now().toString(36);
const account = {
  email: `oveng-demo-${stamp}@ovengtest.dev`,
  password: `Verif-${stamp}-2026`,
  username: `demo${stamp}`.slice(0, 30).toLowerCase(),
  displayName: 'Visitante de la demo',
};
let uid = null;
const user = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// La mitad sin cuenta abre una publicación y el perfil de su autor: con la base
// vacía no habría ninguna (F5.0: una comprobación no supone el estado de la
// base). Una autora de prueba publica una; la limpieza final la borra.
{
  const author = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await author.auth.signUp({
    email: `oveng-demoautora-${stamp}@ovengtest.dev`,
    password: `Verif-${stamp}-Autora`,
    options: { data: { username: `autora${stamp}`.slice(0, 30), display_name: 'Autora de la demo' } },
  });
  if (error || !data.session) {
    console.log(`  ✗ no se pudo crear la autora de prueba: ${error?.message ?? 'sin sesión'}`);
  } else {
    await author.from('posts').insert({
      author_id: data.user.id,
      content: `Jornada de limpieza en la playa de Bata este sábado ${stamp} 🌊 #limpieza`,
      hashtags: ['limpieza'],
    });
  }
}

try {
  // =========================================================================
  // SIN SESIÓN — cómo llega cualquiera
  // =========================================================================
  step('SIN SESIÓN · 1. Abrir la demo');

  const visitor = await newPage();
  const t0 = Date.now();
  await visitor.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(3500);

  if (route(visitor) === '/') ok('la demo abre directamente en el feed, sin muro de registro');
  else bad(`la demo abre en ${route(visitor)}`);

  await expectRole(visitor, 'button', 'Iniciar sesión o crear cuenta', 'ofrece entrar, sin exigirlo');
  info(`carga inicial en local: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await shot(visitor, 'feed-sin-cuenta');

  step('SIN SESIÓN · 2. Los datos de la zona, entre las publicaciones');

  const zoneTitle = () => visitor.getByRole('button', { name: /^Zona: / });
  await zoneTitle().waitFor({ state: 'visible', timeout: 20000 });
  ok('la tarjeta de datos de zona se ve sin cuenta');
  await expectLabel(visitor, 'Calidad del aire en Río Ntem', 'con la medición y el lugar que la mide');
  await zoneTitle().scrollIntoViewIfNeeded();
  await visitor.waitForTimeout(600);
  await shot(visitor, 'zona-y-destacado');

  step('SIN SESIÓN · 3. Cambiar de zona');

  await zoneTitle().click();
  await visitor.waitForTimeout(900);
  await visitor.getByRole('radio', { name: 'Zona Málaga y Andalucía' }).click();
  await visitor.waitForTimeout(3000);
  {
    const label = await zoneTitle().getAttribute('aria-label');
    if (label?.includes('Málaga')) ok('la zona cambia a Málaga y Andalucía');
    else bad(`la zona es «${label}»`);
  }
  await shot(visitor, 'zona-malaga');

  // Se vuelve a Guinea Ecuatorial para el resto del recorrido.
  await zoneTitle().click();
  await visitor.waitForTimeout(900);
  await visitor.getByRole('radio', { name: 'Zona Guinea Ecuatorial' }).click();
  await visitor.waitForTimeout(2500);

  step('SIN SESIÓN · 4. El mapa ambiental');

  await visitor.getByRole('tab', { name: 'Mapa' }).click();
  await visitor.locator('canvas.maplibregl-canvas').first().waitFor({ state: 'visible', timeout: 40000 });
  await visitor.waitForTimeout(3500);
  ok('el mapa carga sin cuenta');

  const markers = visitor.getByRole('button', { name: /, en el mapa$/ });
  // El mapa pinta toda entidad con coordenadas (desde la 011, una iniciativa
  // creada por API puede no tenerlas).
  const { count: totalEntities } = await anon
    .from('entities')
    .select('*', { count: 'exact', head: true })
    .not('lat', 'is', null)
    .not('lng', 'is', null);
  {
    const shown = await markers.count();
    if (shown === totalEntities) ok(`están las ${shown} entidades con coordenadas en el mapa`);
    else bad(`hay ${shown} marcadores y ${totalEntities} entidades con coordenadas`);
  }
  await shot(visitor, 'mapa');

  step('SIN SESIÓN · 5. Elegir una capa');

  const { count: enBiodiversidad } = await anon
    .from('entities')
    .select('*', { count: 'exact', head: true })
    .eq('category', 'biodiversidad')
    .not('lat', 'is', null);

  // Desde F4.3 la leyenda elige una capa: quedan solo sus marcadores.
  await visitor.getByRole('radio', { name: 'Capa Biodiversidad' }).click();
  await visitor.waitForTimeout(1500);
  {
    const shown = await markers.count();
    if (shown === enBiodiversidad) ok(`elegir Biodiversidad deja solo sus ${shown} marcadores`);
    else bad(`quedan ${shown} y se esperaban ${enBiodiversidad}`);
  }
  await shot(visitor, 'mapa-filtrado');

  await visitor.getByRole('radio', { name: 'Capa Biodiversidad' }).click();
  await visitor.waitForTimeout(1500);

  step('SIN SESIÓN · 6. Del marcador de Monte Alén a su perfil ambiental');

  await visitor.getByRole('button', { name: /Parque Nacional de Monte Alén, en el mapa/ }).click();
  await visitor.waitForTimeout(1500);
  await expectRole(visitor, 'link', /Abrir la ficha de Parque Nacional de Monte Alén/, 'la tarjeta del marcador se abre');
  await shot(visitor, 'marcador-monte-alen');

  await visitor.getByRole('link', { name: /Abrir la ficha de Parque Nacional de Monte Alén/ }).click();
  await visitor.waitForTimeout(3500);

  if (route(visitor) === '/entidad/parque-nacional-monte-alen') ok('abre su perfil ambiental');
  else bad(`la ruta es ${route(visitor)}`);

  for (const [name, label] of [
    ['Aire: 42 AQI, Bueno', 'aire 42 AQI · Bueno'],
    ['Agua: 8,2 pH, Excelente', 'agua 8,2 pH · Excelente'],
    ['Cobertura forestal: 78 %, Alta', 'cobertura forestal 78 %'],
  ]) {
    await expectLabel(visitor, name, `muestra ${label}, como el mockup 1`);
  }
  await shot(visitor, 'perfil-monte-alen');

  step('SIN SESIÓN · 7. Intentar valorar lleva a crear cuenta');

  await expectRole(visitor, 'button', /Inicia sesión para seguir y valorar/, 'valorar y seguir piden cuenta, y lo dicen');
  await visitor.getByRole('button', { name: /Inicia sesión para seguir y valorar/ }).click();
  await visitor.waitForTimeout(3000);
  if (route(visitor) === '/welcome') ok('y llevan a la bienvenida');
  else bad(`lleva a ${route(visitor)}`);
  await shot(visitor, 'cta-crear-cuenta');

  /*
   * Lectura libre, cuenta para participar: lo que se comparte por enlace
   * —una publicación, un perfil, una búsqueda— se abre sin cuenta, y lo que
   * pide cuenta lo dice. No depende de qué publicaciones haya: se toma la
   * primera que enseñe el feed, sea de quien sea.
   */
  step('SIN SESIÓN · 8. Una publicación, como llega por un enlace');

  await visitor.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2500);
  await visitor.getByRole('link', { name: 'Ver la publicación' }).first().click();
  await visitor.waitForTimeout(2500);
  const postRoute = route(visitor);
  if (postRoute.startsWith('/publicacion/')) ok(`el detalle se abre sin cuenta (${postRoute})`);
  else bad(`el detalle de una publicación lleva a ${postRoute}`);

  // Recargar es lo que hace quien abre el enlace en WhatsApp: entra en frío.
  await visitor.goto(`${origin}${postRoute}`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2500);
  if (route(visitor) === postRoute) ok('y el enlace directo también, sin muro de registro');
  else bad(`el enlace directo a la publicación lleva a ${route(visitor)}`);
  await expectRole(visitor, 'button', 'Me gusta', 'se ve el "me gusta"');
  await shot(visitor, 'publicacion-sin-cuenta');

  await visitor.getByRole('button', { name: 'Me gusta' }).first().click();
  await visitor.waitForTimeout(2500);
  if (route(visitor) === '/welcome') ok('dar "me gusta" pide cuenta y lleva a la bienvenida');
  else bad(`dar "me gusta" sin cuenta lleva a ${route(visitor)}`);

  step('SIN SESIÓN · 9. El perfil de su autor');

  await visitor.goto(`${origin}${postRoute}`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2500);
  await visitor.getByRole('link', { name: /^Perfil de / }).first().click();
  await visitor.waitForTimeout(2500);
  const profileRoute = route(visitor);
  if (profileRoute.startsWith('/user/')) ok(`el perfil ajeno se abre sin cuenta (${profileRoute})`);
  else bad(`el perfil del autor lleva a ${profileRoute}`);
  await expectRole(visitor, 'button', 'Inicia sesión para seguir', 'seguir pide cuenta, y lo dice antes de pulsar');
  await shot(visitor, 'perfil-ajeno-sin-cuenta');

  await visitor.getByRole('button', { name: 'Inicia sesión para seguir' }).click();
  await visitor.waitForTimeout(2500);
  if (route(visitor) === '/welcome') ok('y lleva a la bienvenida');
  else bad(`lleva a ${route(visitor)}`);

  step('SIN SESIÓN · 10. Buscar en el directorio');

  await visitor.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2500);
  if (route(visitor) === '/buscar') ok('Buscar se abre sin cuenta');
  else bad(`/buscar sin cuenta lleva a ${route(visitor)}`);
  await visitor.getByRole('textbox', { name: 'Buscar' }).fill('EcoGuinea');
  await visitor.waitForTimeout(2200);
  await expectRole(visitor, 'link', /EcoGuinea/, 'y encuentra EcoGuinea');
  await shot(visitor, 'buscar-sin-cuenta');

  await visitor.getByRole('button', { name: 'Seguir', exact: true }).first().click();
  await visitor.waitForTimeout(2500);
  if (route(visitor) === '/welcome') ok('seguir desde Buscar pide cuenta y lleva a la bienvenida');
  else bad(`seguir sin cuenta lleva a ${route(visitor)}`);

  // La pestaña Inicio llevaba a la bienvenida sin sesión aunque el feed era
  // público desde F2.6: la barra no lo tenía en su lista de rutas públicas.
  await visitor.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2000);
  await visitor.getByRole('tab', { name: 'Inicio' }).click();
  await visitor.waitForTimeout(2000);
  if (route(visitor) === '/') ok('la pestaña Inicio abre el feed sin cuenta');
  else bad(`la pestaña Inicio sin cuenta lleva a ${route(visitor)}`);

  // Y lo propio sigue siendo privado.
  await visitor.goto(`${origin}/perfil`, { waitUntil: 'networkidle' });
  await visitor.waitForTimeout(2500);
  if (route(visitor) === '/welcome') ok('el perfil propio sigue pidiendo cuenta');
  else bad(`/perfil sin cuenta lleva a ${route(visitor)}`);

  await visitor.context().close();

  // =========================================================================
  // CON SESIÓN — el ciclo completo
  // =========================================================================
  step('CON SESIÓN · 11. Registro desde la interfaz');

  const page = await newPage();
  await page.goto(`${origin}/register`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('tu@email.com').fill(account.email);
  await page.getByPlaceholder('Mínimo 8 caracteres').fill(account.password);
  await page.getByPlaceholder('bosque_vivo').fill(account.username);
  await page.waitForTimeout(1600);
  await page.getByPlaceholder('Bosque Vivo').fill(account.displayName);
  await shot(page, 'registro');
  await page.getByText('Crear cuenta', { exact: true }).last().click();
  await page.waitForTimeout(4500);
  // F5.2 (015): tras registrarse se pregunta «¿Dónde estás?»; se salta con «Ahora no».
  if (await skipZonePrompt(page)) ok('tras registrarse pregunta «¿Dónde estás?», que se puede saltar');

  if (route(page) === '/') ok('tras registrarse se entra al feed');
  else bad(`tras registrarse la ruta es ${route(page)}`);

  {
    const { data } = await anon
      .from('profiles')
      .select('id')
      .eq('username', account.username)
      .maybeSingle();
    if (data) {
      uid = data.id;
      ok('el perfil se creó en la base de datos');
    } else {
      bad('no hay perfil para la cuenta nueva');
    }
  }

  step('CON SESIÓN · 12. Publicar con etiqueta');

  await openCompose(page);
  await page.waitForTimeout(1600);
  await page
    .getByLabel('Texto de la publicación')
    .fill('Recorriendo la demo de OVENG desde Bata. #Reforestación');
  await page.waitForTimeout(900);
  await expectRole(page, 'listitem', '#reforestación', 'la etiqueta se detecta al escribir');
  await shot(page, 'compositor');
  await page.getByText('Publicar', { exact: true }).first().click();
  await page.waitForTimeout(4000);

  {
    const { data } = await anon
      .from('posts')
      .select('content, hashtags')
      .eq('author_id', uid)
      .maybeSingle();
    if (data?.hashtags?.includes('reforestación')) ok('la publicación se guardó con su etiqueta');
    else bad(`la publicación guardada es ${JSON.stringify(data)}`);
  }

  step('CON SESIÓN · 13. Dar "me gusta"');

  await page.getByRole('button', { name: /Me gusta/ }).first().click();
  await page.waitForTimeout(2500);
  {
    const { count } = await anon
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', uid);
    if (count === 1) ok('el "me gusta" quedó en la base de datos');
    else bad(`hay ${count} "me gusta" de esta cuenta`);
  }
  await shot(page, 'feed-con-sesion');

  step('CON SESIÓN · 14. Buscar EcoGuinea y seguirla');

  await page.getByRole('tab', { name: 'Buscar' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('textbox', { name: 'Buscar' }).fill('EcoGuinea');
  await page.waitForTimeout(2200);
  await expectRole(page, 'link', /EcoGuinea/, 'la búsqueda encuentra EcoGuinea');
  await shot(page, 'buscar-ecoguinea');

  await page.getByRole('button', { name: 'Seguir', exact: true }).first().click();
  await page.waitForTimeout(3000);
  await expectRole(page, 'button', 'Siguiendo', 'el botón pasa a "Siguiendo"');
  {
    const { count } = await anon
      .from('entity_follows')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', uid);
    if (count === 1) ok('el seguimiento quedó en la base de datos');
    else bad(`hay ${count} seguimientos de entidad`);
  }

  step('CON SESIÓN · 15. Valorar el Río Ntem');

  await page.goto(`${origin}/entidad/rio-ntem`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  await page.getByRole('button', { name: 'Valorar', exact: true }).click();
  await page.waitForTimeout(1200);
  await page.getByRole('radio', { name: 'Valorar con 5 estrellas' }).click();
  await page.getByLabel('Comentario de la valoración').fill('La limpieza del río se nota.');
  await shot(page, 'valorar');
  await page.getByRole('button', { name: 'Publicar valoración' }).click();
  await page.waitForTimeout(4000);

  {
    const { data: ntem } = await anon.from('entities').select('id').eq('slug', 'rio-ntem').single();
    const { data: summary } = await anon
      .from('entity_rating_summary')
      .select('average, ratings_count')
      .eq('entity_id', ntem.id)
      .maybeSingle();

    if (Number(summary?.average) === 5 && Number(summary?.ratings_count) === 1) {
      ok(`la media de la vista se actualiza: ${summary.average} de ${summary.ratings_count}`);
    } else {
      bad(`la vista devuelve ${JSON.stringify(summary)}`);
    }
  }
  await expectLabel(page, 'Valoración 5 de 5 con 1 opiniones', 'la ficha refleja la valoración');
  await shot(page, 'ntem-valorado');

  step('CON SESIÓN · 16. Perfil propio y cerrar sesión');

  // La ficha de entidad es una ruta de Stack y no tiene barra de pestañas: se
  // vuelve al feed antes de usarla.
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.waitForTimeout(2500);
  await expectRole(page, 'button', 'Editar perfil', 'el perfil propio carga');
  await shot(page, 'perfil-propio');

  await page.getByRole('button', { name: 'Más opciones' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('menuitem', { name: /Cerrar sesión/ }).click();
  await page.waitForTimeout(3500);

  if (route(page) === '/welcome') ok('cerrar sesión lleva a la bienvenida');
  else bad(`cerrar sesión lleva a ${route(page)}`);
  await shot(page, 'cierre-de-sesion');
} catch (caught) {
  bad(`recorrido interrumpido: ${caught.message}`);
} finally {
  await browser.close();
  server.close();
}

// --- Limpieza -----------------------------------------------------------------
step('Limpieza de los datos de prueba');

if (uid) {
  try {
    await user.auth.signInWithPassword({ email: account.email, password: account.password });
    await user.from('entity_ratings').delete().eq('user_id', uid);
    await user.from('entity_follows').delete().eq('user_id', uid);
    await user.from('likes').delete().eq('user_id', uid);
    await user.from('posts').delete().eq('author_id', uid);
    await user.from('profiles').delete().eq('id', uid);
    ok(`perfil @${account.username} y todo lo que creó, eliminados`);
  } catch (caught) {
    bad(`no se pudo limpiar: ${caught.message}`);
  }
} else {
  info('no se creó cuenta: nada que limpiar');
}

console.log('\n' + '─'.repeat(64));
console.log(failures === 0 ? 'RESULTADO: la demo completa funciona.' : `RESULTADO: ${failures} fallo(s).`);
console.log(`Capturas del recorrido en docs/verificacion/demo/ (${shotIndex})`);
// Borra las cuentas de esta verificación (si hay clave de servicio) y sale.
await finishTestRun(failures === 0 ? 0 : 1);
