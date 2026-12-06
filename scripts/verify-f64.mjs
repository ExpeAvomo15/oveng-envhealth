/**
 * F6.4 — Producción sin datos inventados.
 *
 *   npm run verify:f64
 *   npm run verify:f64 -- --skip-build
 *
 * **Solo lee y no crea nada**: lo mira todo sin cuenta, como quien abre la
 * demo por primera vez.
 *
 * - En la base: ni una de las empresas, iniciativas, ofertas o cuentas que se
 *   borraron en F6.4, ni datos de prueba (`prueba-…`) olvidados; los 18 lugares
 *   de Turismo Verde con sus 25 métricas de referencia.
 * - En pantalla: el feed (vacío digno si no hay publicaciones, o las reales),
 *   el mapa con solo lugares (y las iniciativas que cree la gente), Turismo
 *   Verde con sus lugares, Empleo en llano si no hay ofertas, y Buscar sin
 *   rastro de lo inventado.
 *
 * No da por hecho que todo siga vacío: cuando la gente publique o cree
 * iniciativas, lo que comprueba es que **nada sea inventado**, no que no haya
 * nada.
 */

import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { serveStatic } from './lib/static-server.mjs';
import { finishTestRun, preCleanTestUsers } from './lib/test-users.mjs';

useLocalBrowserLibraries();
const { chromium } = await import('playwright');

// Por si otra verificación cortada dejó datos de prueba a la vista.
await preCleanTestUsers();

const ROOT = process.cwd();
const SHOTS = join(ROOT, 'docs/verificacion/f64');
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

/** Lo que se borró en F6.4: no puede volver. */
const REMOVED_SLUGS = [
  'ecoguinea', 'solaris-energy', 'greenfuture', 'greentech-solutions', 'aire-puro',
  'bosques-para-el-futuro', 'bosques-vivos', 'rio-limpio-vida-sana', 'reforestacion-urbana-malaga', 'test-eur6',
];
const REMOVED_NAMES = ['EcoGuinea', 'Solaris Energy', 'GreenFuture', 'GreenTech', 'Aire Puro', 'Bosques Vivos', 'Río limpio'];
const REMOVED_USERNAMES = ['smtpmwi6q3iv'];

const anon = createClient(url, anonKey, { auth: { persistSession: false } });

// --- 1. La base -------------------------------------------------------------------------
step('1. En la base: nada inventado, los lugares reales intactos');
const { data: entities } = await anon.from('entities').select('id, slug, name, type, created_by');
const { data: metrics } = await anon.from('entity_metrics').select('entity_id');
const { data: jobs } = await anon.from('jobs').select('id, title, created_by');
const { data: profiles } = await anon.from('profiles').select('id, username');
const { data: posts } = await anon.from('posts').select('id');

const lugares = entities.filter((e) => e.type === 'lugar');
const back = entities.filter((e) => REMOVED_SLUGS.includes(e.slug));
const fixtures = entities.filter((e) => e.slug.startsWith('prueba-'));
const curatedNonPlace = entities.filter((e) => e.type !== 'lugar' && !e.created_by);
if (back.length === 0) ok('ninguna de las 5 empresas ni las 5 iniciativas borradas ha vuelto');
else bad(`han vuelto: ${back.map((e) => e.slug).join(', ')} (¿se ha ejecutado un seed antiguo?)`);
if (fixtures.length === 0) ok('ningún dato de prueba (prueba-…) olvidado a la vista');
else bad(`datos de prueba a la vista: ${fixtures.map((e) => e.slug).join(', ')}`);
if (curatedNonPlace.length === 0) ok('ninguna empresa ni iniciativa sin dueña: lo que no es un lugar lo ha creado alguien');
else bad(`empresas o iniciativas sin dueña: ${curatedNonPlace.map((e) => e.slug).join(', ')}`);
const placeIds = new Set(lugares.map((e) => e.id));
const placeMetrics = metrics.filter((m) => placeIds.has(m.entity_id)).length;
if (lugares.length === 18 && placeMetrics === 25) ok('los 18 lugares de Turismo Verde, con sus 25 métricas de referencia');
else bad(`hay ${lugares.length} lugares y ${placeMetrics} métricas (se esperaban 18 y 25)`);
const exampleJobs = jobs.filter((j) => j.created_by === null);
if (exampleJobs.length === 0) ok('ninguna oferta «de ejemplo» (sin autor)');
else bad(`ofertas de ejemplo: ${exampleJobs.map((j) => j.title).join(', ')}`);
const removedUsers = profiles.filter((p) => REMOVED_USERNAMES.includes(p.username));
if (removedUsers.length === 0) ok('ninguna de las cuentas de prueba borradas');
else bad(`siguen: ${removedUsers.map((p) => `@${p.username}`).join(', ')}`);
info(
  `visible: ${profiles.length} personas, ${posts.length} publicaciones, ` +
    `${entities.filter((e) => e.type === 'iniciativa').length} iniciativas, ` +
    `${entities.filter((e) => e.type === 'empresa').length} empresas, ${lugares.length} lugares, ${jobs.length} ofertas`,
);

// --- 2. Build ---------------------------------------------------------------------------
step('2. Construyendo el export web');
if (!skipBuild) {
  rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
  execSync('npx expo export --platform web --clear && node scripts/build-sw.mjs', { stdio: 'pipe' });
}
ok('export listo');
rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });

const basePath = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
const { server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4231 });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const seen = (locator, timeout = 8000) => locator.first().waitFor({ timeout }).then(() => true, () => false);

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-ES', serviceWorkers: 'block' });
  const page = await context.newPage();

  // --- 3. Feed ------------------------------------------------------------------------
  step('3. Sin cuenta: el feed');
  await page.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  if (posts.length === 0) {
    if (await seen(page.getByText('Sé el primero en publicar', { exact: true }))) ok('sin publicaciones: «Sé el primero en publicar», con salida para crear cuenta y explorar');
    else bad('sin publicaciones, el feed no enseña su estado vacío');
  } else {
    info(`hay ${posts.length} publicación(es): el feed las enseña`);
  }
  const fakeInFeed = [];
  for (const name of REMOVED_NAMES) if ((await page.getByText(name, { exact: false }).count()) > 0) fakeInFeed.push(name);
  if (fakeInFeed.length === 0) ok('ni rastro de lo inventado en el feed (tampoco como destacado)');
  else bad(`en el feed: ${fakeInFeed.join(', ')}`);
  await shot(page, '01-feed');

  // --- 4. Mapa ------------------------------------------------------------------------
  step('4. Sin cuenta: el mapa');
  await page.goto(`${origin}/mapa`, { waitUntil: 'networkidle' });
  await page.locator('canvas.maplibregl-canvas').first().waitFor({ state: 'visible', timeout: 25000 });
  await page.waitForTimeout(3000);
  const markerNames = (
    await page.getByRole('button', { name: /, en el mapa$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  ).map((label) => label.replace(/, en el mapa$/, ''));
  // Válido en el mapa: un lugar, o algo que ha creado una persona. Una
  // empresa o iniciativa sin dueña es lo que sembraba el seed antiguo.
  const known = new Set(entities.filter((e) => e.type === 'lugar' || e.created_by).map((e) => e.name));
  const placeNames = new Set(lugares.map((e) => e.name));
  const unknown = markerNames.filter((name) => !known.has(name));
  const places = markerNames.filter((name) => placeNames.has(name));
  if (markerNames.length > 0 && places.length > 0 && unknown.length === 0) {
    ok(`${markerNames.length} marcadores, ${places.length} de ellos lugares reales (${places.slice(0, 3).join(', ')}…), ninguno inventado`);
  } else {
    bad(`marcadores: ${markerNames.length}, lugares: ${places.length}, desconocidos: ${unknown.join(', ')}`);
  }
  await shot(page, '02-mapa-lugares');

  // --- 5. Turismo Verde -----------------------------------------------------------------
  step('5. Sin cuenta: Turismo Verde');
  await page.goto(`${origin}/turismo-verde`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.getByRole('radio', { name: 'Guinea Ecuatorial' }).click();
  await page.waitForTimeout(2500);
  const cards = await page.getByRole('link', { name: /\. Ver el lugar$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  const cardNames = cards.map((l) => l.split(', a ')[0]);
  if (cardNames.length > 0 && cardNames.every((n) => placeNames.has(n))) ok(`Guinea Ecuatorial: ${cardNames.length} rincones reales (${cardNames.slice(0, 3).join(', ')}…)`);
  else bad(`Turismo Verde enseña: ${cardNames.join(', ') || 'nada'}`);
  await shot(page, '03-turismo-verde');

  // --- 6. Empleo ------------------------------------------------------------------------
  step('6. Sin cuenta: Empleo');
  await page.goto(`${origin}/buscar`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'Empleo' }).click();
  await page.waitForTimeout(2500);
  if (jobs.length === 0) {
    const empty = await seen(page.getByText('Aún no hay ofertas aquí', { exact: true }));
    const why = await seen(page.getByText('Las publican las empresas e iniciativas desde su página', { exact: false }), 3000);
    if (empty && why) ok('sin ofertas: «Aún no hay ofertas aquí» y quién las publica, en llano');
    else bad('sin ofertas, Empleo no lo dice en llano');
  } else info(`hay ${jobs.length} oferta(s)`);
  if ((await page.getByRole('link', { name: /Oferta de ejemplo$/ }).count()) === 0) ok('ninguna «Oferta de ejemplo» en la lista');
  else bad('quedan ofertas de ejemplo en Empleo');
  await shot(page, '04-empleo-vacio');

  // --- 7. Buscar ------------------------------------------------------------------------
  step('7. Sin cuenta: Buscar no encuentra lo inventado');
  await page.getByRole('tab', { name: 'Todo' }).click();
  const found = [];
  for (const name of ['EcoGuinea', 'Solaris', 'Bosques Vivos', 'Río limpio', 'smtpmwi6q3iv']) {
    await page.getByRole('textbox', { name: 'Buscar' }).fill(name);
    await page.waitForTimeout(2000);
    const hits = await page.getByRole('link').evaluateAll((els, needle) =>
      els.map((el) => el.getAttribute('aria-label') ?? '').filter((label) => label.toLowerCase().includes(needle.toLowerCase())), name);
    if (hits.length > 0) found.push(`${name} → ${hits[0]}`);
  }
  if (found.length === 0) ok('«EcoGuinea», «Solaris», «Bosques Vivos», «Río limpio» y la cuenta de prueba: sin resultados');
  else bad(`Buscar encuentra: ${found.join(' | ')}`);
  await page.getByRole('textbox', { name: 'Buscar' }).fill('monte');
  await page.waitForTimeout(2000);
  if (await seen(page.getByRole('link', { name: /Parque Nacional de Monte Alén/ }))) ok('y «monte» sigue encontrando Monte Alén');
  else bad('«monte» ya no encuentra Monte Alén');
  await shot(page, '05-buscar');
  await context.close();
} catch (caught) {
  bad(`recorrido interrumpido: ${caught.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${'─'.repeat(64)}\nRESULTADO: ${failures === 0 ? 'producción sin datos inventados.' : `${failures} fallo(s).`}`);
console.log('Capturas en docs/verificacion/f64/');
await finishTestRun(failures === 0 ? 0 : 1);
