/**
 * Verificación de F5.5: compartir con marca. Tarjetas OVENG (historia 1080×1920
 * y cuadrada 1080×1080) dibujadas en el navegador y entregadas como archivo.
 *
 *   npm run verify:f55                  # construye y recorre
 *   npm run verify:f55 -- --skip-build  # reutiliza dist/
 *
 * Contra la base real. Dos cuentas: O organiza y publica; V invita.
 *
 *  1. Ficha de una iniciativa con foto, como V, con Web Share de archivos
 *     simulada (la de un móvil): tarjeta historia y cuadrada con la foto de
 *     verdad, el título, la fecha en llano, el lugar, «@V te invita», el logo
 *     y la URL; la hoja del sistema recibe el ARCHIVO y el enlace en el texto;
 *     doble toque no comparte dos veces. Las tarjetas se guardan tal cual.
 *  2. Sin foto y con un título larguísimo: fondo de marca y el título cortado
 *     con «…», sin romperse.
 *  3. Quien organiza dice «@O organiza»; sin cuenta, «Organiza @O».
 *  4. El post que anuncia la iniciativa comparte su tarjeta y el enlace a la
 *     ficha; un post con foto y uno solo de texto, sus tarjetas con «@O».
 *  5. Sin archivos (escritorio, o Web Share sin archivos): se descarga la
 *     imagen, el enlace queda copiado y lo dice el aviso; doble toque, una
 *     descarga. El enlace abre la ficha.
 *  6. OG estáticas: la imagen 1200×630 con el logo en index.html y 404.html.
 */

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';

import { useLocalBrowserLibraries } from './lib/browser.mjs';
import { serveStatic } from './lib/static-server.mjs';
import { finishTestRun, preCleanTestUsers } from './lib/test-users.mjs';

useLocalBrowserLibraries();
const { chromium } = await import('playwright');
await preCleanTestUsers();

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const SHOTS = join(ROOT, 'docs/verificacion/f55');
const skipBuild = process.argv.includes('--skip-build');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const TZ = 'Africa/Malabo';

let failures = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => {
  failures += 1;
  console.log(`  ✗ ${m}`);
};
const info = (m) => console.log(`  · ${m}`);
const step = (m) => console.log(`\n${m}`);

// --- Cuentas y contenido, por la API --------------------------------------------------------
step('Cuentas y contenido de prueba');
const stamp = Date.now().toString(36);
const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const people = {};
for (const [key, name] of [
  ['o', 'Olga Organiza'],
  ['v', 'Vera Invita'],
]) {
  const account = {
    email: `oveng-f55${key}-${stamp}@ovengtest.dev`,
    password: `Verif-${stamp}-${key.toUpperCase()}`,
    username: `f55${key}${stamp}`,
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
const { o: O, v: V } = people;
ok(`O @${O.username}, V @${V.username}`);

/** Una imagen de color plano (con una franja), en JPEG, generada aquí. */
async function solidJpeg(hex, stripe) {
  const Jimp = require('jimp-compact');
  const image = new Jimp(1200, 1200, Number.parseInt(`${hex.slice(1)}ff`, 16));
  const band = new Jimp(1200, 200, Number.parseInt(`${stripe.slice(1)}ff`, 16));
  image.composite(band, 0, 1000);
  return image.quality(90).getBufferAsync(Jimp.MIME_JPEG);
}

async function upload(name, buffer) {
  const path = `${O.id}/${name}`;
  const { error } = await O.client.storage.from('post-images').upload(path, buffer, { contentType: 'image/jpeg' });
  if (error) throw new Error(`subir ${name}: ${error.message}`);
  return O.client.storage.from('post-images').getPublicUrl(path).data.publicUrl;
}

// La foto de la iniciativa es naranja y la de la publicación azul: así se
// comprueba, píxel a píxel, que la tarjeta lleva la foto de verdad.
const ORANGE = '#E8772E';
const BLUE = '#2B6CD8';
const coverUrl = await upload(`f55-portada-${stamp}.jpg`, await solidJpeg(ORANGE, '#F6E3C8'));
const photoUrl = await upload(`f55-foto-${stamp}.jpg`, await solidJpeg(BLUE, '#DCE8FA'));

// Sábado a las 10:00 en Malabo, al menos cinco días después.
const startsAt = (() => {
  const d = new Date(Date.now() + 5 * 86_400_000);
  while (new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: TZ }).format(d) !== 'Sat') d.setTime(d.getTime() + 86_400_000);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  return new Date(`${day}T10:00:00+01:00`);
})();
/** Lo que dice la tarjeta: "Sáb 22 nov · 10:00", en la hora de Malabo. */
const cardDate = (() => {
  const weekday = startsAt.toLocaleDateString('es-ES', { weekday: 'short', timeZone: TZ }).replace('.', '');
  const month = startsAt.toLocaleDateString('es-ES', { month: 'short', timeZone: TZ }).replace('.', '');
  const day = startsAt.toLocaleDateString('es-ES', { day: 'numeric', timeZone: TZ });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day} ${month} · 10:00`;
})();

async function createInitiative(row) {
  const { data, error } = await O.client
    .from('entities')
    .insert({
      type: 'iniciativa',
      category: 'biodiversidad',
      created_by: O.id,
      starts_at: startsAt.toISOString(),
      lat: 1.86,
      lng: 9.77,
      country: 'Guinea Ecuatorial',
      ...row,
    })
    .select('id, slug, name')
    .single();
  if (error) throw new Error(`crear ${row.slug}: ${error.message}`);
  const { data: post, error: postError } = await O.client
    .from('posts')
    .insert({ author_id: O.id, content: `Organizo «${row.name}». ¡Únete!`, image_url: row.cover_image_url ?? null, hashtags: [], entity_id: data.id })
    .select('id')
    .single();
  if (postError) throw new Error(`anunciar ${row.slug}: ${postError.message}`);
  return { ...data, postId: post.id };
}

let withPhoto;
let noPhoto;
let photoPost;
let textPost;
try {
  withPhoto = await createInitiative({
    slug: `f55-arena-blanca-${stamp}`,
    name: `Plantada en Arena Blanca ${stamp}`,
    location_name: 'Playa de Arena Blanca',
    cover_image_url: coverUrl,
  });
  // 80 caracteres, el máximo, con una palabra que no cabe en una línea.
  const longName = `Superlimpiezacomunitariadelmanglardelestuario del Muni y plantada de cien ${stamp}`.slice(0, 80);
  noPhoto = await createInitiative({
    slug: `f55-larga-${stamp}`,
    name: longName,
    // 120, el máximo de la base.
    location_name: 'Manglar del estuario del río Muni, junto al embarcadero viejo de Cogo, al final del camino de tierra roja que baja'.slice(0, 120),
  });
  photoPost = (
    await O.client
      .from('posts')
      .insert({ author_id: O.id, content: `Así amaneció hoy el río ${stamp}. #agua`, image_url: photoUrl, hashtags: ['agua'] })
      .select('id')
      .single()
  ).data;
  const longText = `Hoy hemos contado ${stamp} tortugas en la playa. `.repeat(40).trim();
  textPost = (await O.client.from('posts').insert({ author_id: O.id, content: longText.slice(0, 1900), hashtags: [] }).select('id').single()).data;
  if (!photoPost || !textPost) throw new Error('no se crearon las publicaciones');
  ok('dos iniciativas (con foto; sin foto y con el título más largo posible) y dos publicaciones (con foto; solo texto)');
} catch (error) {
  bad(error.message);
  await finishTestRun(1);
}

// --- Build y navegador ------------------------------------------------------------------------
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
const { server, origin } = await serveStatic(join(ROOT, 'dist'), { basePath, port: 4214 });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const visible = (l) => l.filter({ visible: true }).first();
async function seen(locator, timeout = 8000) {
  try {
    await visible(locator).waitFor({ timeout });
    return true;
  } catch {
    return false;
  }
}

/**
 * `share`: 'files' simula la Web Share de un móvil (con archivos), 'link' una
 * que solo comparte enlaces, y 'none' un escritorio sin Web Share.
 */
async function newPage({ share = 'files', viewport = { width: 390, height: 844 } } = {}) {
  const context = await browser.newContext({
    viewport,
    isMobile: viewport.width < 600,
    hasTouch: viewport.width < 600,
    locale: 'es-ES',
    timezoneId: TZ,
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  await context.addInitScript((mode) => {
    window.__shared = [];
    if (mode === 'none') {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      return;
    }
    navigator.canShare = (data) => (data?.files ? mode === 'files' : true);
    navigator.share = async (data) => {
      const files = await Promise.all(
        (data.files ?? []).map(
          (file) =>
            new Promise((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, dataUrl: reader.result });
              reader.readAsDataURL(file);
            }),
        ),
      );
      window.__shared.push({ title: data.title, text: data.text, url: data.url, files });
    };
  }, share);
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

/** Abre la hoja (ficha o publicación) y entra en «Compartir tarjeta». */
async function openCard(page) {
  await visible(page.getByRole('button', { name: 'Compartir', exact: true })).click();
  await visible(page.getByRole('button', { name: 'Compartir tarjeta' })).click({ timeout: 8000 });
}

/** Espera la vista previa del formato y devuelve su descripción. */
async function preview(page, format) {
  const image = page.getByRole('img', { name: new RegExp(`^Tarjeta ${format} de OVENG`) });
  if (!(await seen(image, 15000))) return null;
  return visible(image).getAttribute('aria-label');
}

/** Decodifica la tarjeta en la página y mide tamaño, foto y logo. */
async function inspect(page, dataUrl, { photo, logo }) {
  return page.evaluate(
    async ({ dataUrl, photo, logo }) => {
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const [r, g, b] = ctx.getImageData(photo.x, photo.y, 1, 1).data;
      const band = ctx.getImageData(logo.x, logo.y, logo.w, logo.h).data;
      let green = 0;
      for (let i = 0; i < band.length; i += 4) {
        const [lr, lg, lb] = [band[i], band[i + 1], band[i + 2]];
        if (lg > lr + 25 && lg > lb + 10 && lr < 120) green += 1;
      }
      return { width: image.naturalWidth, height: image.naturalHeight, photo: [r, g, b], logoPixels: green };
    },
    { dataUrl, photo, logo },
  );
}

const near = ([r, g, b], hex, tolerance = 40) => {
  const [hr, hg, hb] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return Math.abs(r - hr) < tolerance && Math.abs(g - hg) < tolerance && Math.abs(b - hb) < tolerance;
};

/** Zonas de cada formato: el centro de la foto y la banda del logo. */
const ZONES = {
  historia: { photo: { x: 540, y: 400 }, logo: { x: 80, y: 1680, w: 360, h: 96 }, size: [1080, 1920] },
  cuadrada: { photo: { x: 540, y: 250 }, logo: { x: 64, y: 972, w: 240, h: 64 }, size: [1080, 1080] },
};
/** En una publicación con foto, el centro de la foto cae en otro sitio. */
const POST_PHOTO = { historia: { x: 540, y: 600 }, cuadrada: { x: 540, y: 400 } };

const BRAND_GREEN = '#2E7D32';

/**
 * Comparte el formato que está a la vista, comprueba lo que recibe la hoja del
 * sistema y guarda la tarjeta en docs/verificacion/f55/.
 */
async function shareAndCheck(page, { format, name, expectUrl, photoColor, photoAt }) {
  const button = visible(page.getByRole('button', { name: 'Compartir imagen' }));
  // Doble toque: una sola entrega.
  await button.click();
  await button.click({ timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const shared = await page.evaluate(() => window.__shared);
  await page.evaluate(() => {
    window.__shared = [];
  });
  if (shared.length === 1) ok(`${name} (${format}): doble toque, una sola entrega`);
  else bad(`${name} (${format}): la hoja del sistema recibió ${shared.length} entregas`);
  const delivery = shared[0];
  const file = delivery?.files?.[0];
  if (!file) {
    bad(`${name} (${format}): no llegó ningún archivo`);
    return;
  }
  if (file.type === 'image/jpeg' && file.name.endsWith(`-${format}.jpg`)) ok(`llega un ARCHIVO ${file.name} (${Math.round(file.size / 1024)} KB)`);
  else bad(`el archivo es ${file.type} ${file.name}`);
  if (delivery.text?.includes(expectUrl)) ok(`y el enlace en el texto: «${delivery.text.replace(origin, '…')}»`);
  else bad(`el texto no lleva el enlace ${expectUrl}: «${delivery.text}»`);

  writeFileSync(join(SHOTS, `tarjeta-${name}-${format}.jpg`), Buffer.from(file.dataUrl.split(',')[1], 'base64'));
  const zone = ZONES[format];
  const measured = await inspect(page, file.dataUrl, { photo: photoAt ?? zone.photo, logo: zone.logo });
  if (measured.width === zone.size[0] && measured.height === zone.size[1]) ok(`mide ${measured.width}×${measured.height}`);
  else bad(`mide ${measured.width}×${measured.height}`);
  if (photoColor) {
    if (near(measured.photo, photoColor)) ok(`lleva la foto (rgb ${measured.photo.join(',')} ≈ ${photoColor})`);
    else bad(`la foto no está: rgb ${measured.photo.join(',')} en vez de ${photoColor}`);
  }
  if (measured.logoPixels > 800) ok(`el logo de OVENG está en el pie (${measured.logoPixels} px verdes)`);
  else bad(`no se ve el logo en el pie (${measured.logoPixels} px verdes)`);
}

const fichaUrl = (slug) => `${origin}/entidad/${slug}`;
const display = (u) => u.replace(/^https?:\/\//, '');

try {
  // === 1. Ficha con foto, como V, con archivos ==================================================
  step('1. V comparte la ficha de una iniciativa con foto (móvil con Web Share de archivos)');
  const v = await newPage();
  {
    const { page } = v;
    await login(page, V);
    await page.goto(fichaUrl(withPhoto.slug), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await visible(page.getByRole('button', { name: 'Compartir', exact: true })).click();
    await page.waitForTimeout(600);
    for (const action of ['Compartir tarjeta', 'Copiar enlace']) {
      if (await seen(page.getByRole('button', { name: action }), 4000)) ok(`la hoja ofrece «${action}»`);
      else bad(`la hoja no ofrece «${action}»`);
    }
    await shot(page, '01-hoja-ficha');
    await visible(page.getByRole('button', { name: 'Compartir tarjeta' })).click();
    if (await seen(page.getByText('Preparando la tarjeta…'), 2000)) ok('mientras se dibuja: «Preparando la tarjeta…»');
    else info('la tarjeta se dibujó antes de poder ver el estado de carga');

    const said = await preview(page, 'historia');
    if (!said) bad('no aparece la vista previa de la historia');
    else {
      for (const [label, piece] of [
        ['el título', withPhoto.name],
        ['la fecha en llano', cardDate],
        ['el lugar', 'Playa de Arena Blanca'],
        ['quién invita', `@${V.username} te invita`],
        ['la URL', display(fichaUrl(withPhoto.slug))],
      ]) {
        if (said.includes(piece)) ok(`la tarjeta dice ${label}: «${piece}»`);
        else bad(`la tarjeta no dice ${label} («${piece}»): ${said}`);
      }
    }
    await shot(page, '02-vista-previa-historia');
    await shareAndCheck(page, { format: 'historia', name: 'iniciativa', expectUrl: fichaUrl(withPhoto.slug), photoColor: ORANGE });

    await visible(page.getByRole('button', { name: 'Compartir', exact: true })).click();
    await visible(page.getByRole('button', { name: 'Compartir tarjeta' })).click();
    await visible(page.getByRole('radio', { name: 'Cuadrada' })).click();
    const square = await preview(page, 'cuadrada');
    if (square?.includes(cardDate) && square.includes(`@${V.username} te invita`)) ok('la cuadrada dice lo mismo, en su formato');
    else bad(`la cuadrada dice: ${square}`);
    await shot(page, '03-vista-previa-cuadrada');
    await shareAndCheck(page, { format: 'cuadrada', name: 'iniciativa', expectUrl: fichaUrl(withPhoto.slug), photoColor: ORANGE });
  }

  // === 2. Sin foto y con el título más largo ======================================================
  step('2. Sin foto y con un título de 80 caracteres: fondo de marca, nada se sale');
  {
    const { page } = v;
    await page.goto(fichaUrl(noPhoto.slug), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    const said = await preview(page, 'historia');
    if (said?.includes('…')) ok('el título o el lugar que no caben acaban en «…»');
    else bad(`no se ha cortado nada: ${said}`);
    if (said && said.includes(cardDate)) ok('y la fecha sigue entera');
    else bad('la fecha no está entera');
    await shot(page, '04-sin-foto-historia');
    // Arriba a la izquierda del bloque de marca: verde plano.
    await shareAndCheck(page, { format: 'historia', name: 'sin-foto', expectUrl: fichaUrl(noPhoto.slug), photoColor: BRAND_GREEN, photoAt: { x: 140, y: 230 } });
    await openCard(page);
    await visible(page.getByRole('radio', { name: 'Cuadrada' })).click();
    await preview(page, 'cuadrada');
    await shareAndCheck(page, { format: 'cuadrada', name: 'sin-foto', expectUrl: fichaUrl(noPhoto.slug), photoColor: BRAND_GREEN, photoAt: { x: 60, y: 60 } });
  }

  // === 3. Quién lo dice ===========================================================================
  step('3. Quien organiza: «@O organiza»; sin cuenta: «Organiza @O»');
  const o = await newPage();
  {
    const { page } = o;
    await login(page, O);
    await page.goto(fichaUrl(withPhoto.slug), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    const said = await preview(page, 'historia');
    if (said?.includes(`@${O.username} organiza`)) ok(`la organizadora: «@${O.username} organiza»`);
    else bad(`la organizadora ve: ${said}`);
  }
  const nobody = await newPage();
  {
    const { page } = nobody;
    await page.goto(fichaUrl(withPhoto.slug), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    const said = await preview(page, 'historia');
    if (said?.includes(`Organiza @${O.username}`)) ok(`sin cuenta: «Organiza @${O.username}»`);
    else bad(`sin cuenta: ${said}`);
    await shot(page, '05-sin-cuenta');
  }

  // === 4. Publicaciones ===========================================================================
  step('4. Publicaciones: el anuncio comparte la iniciativa; un post con foto y uno de texto, con «@O»');
  {
    const { page } = v;
    await page.goto(`${origin}/publicacion/${withPhoto.postId}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await visible(page.getByRole('button', { name: 'Compartir', exact: true })).click();
    if (await seen(page.getByText('Enviar por mensaje'), 4000)) ok('la hoja del post conserva «Enviar por mensaje» (F4.7)');
    else bad('la hoja del post perdió «Enviar por mensaje»');
    await visible(page.getByRole('button', { name: 'Compartir tarjeta' })).click();
    const said = await preview(page, 'historia');
    if (said?.includes(withPhoto.name) && said.includes(display(fichaUrl(withPhoto.slug)))) ok('el anuncio comparte la tarjeta de la iniciativa, con la URL de su ficha');
    else bad(`el anuncio comparte: ${said}`);
    await shareAndCheck(page, { format: 'historia', name: 'anuncio', expectUrl: fichaUrl(withPhoto.slug), photoColor: ORANGE });

    await page.goto(`${origin}/publicacion/${photoPost.id}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    const post = await preview(page, 'historia');
    if (post?.includes(`@${O.username}`) && post.includes(display(`${origin}/publicacion/${photoPost.id}`))) ok(`el post con foto: «@${O.username}» y su URL`);
    else bad(`el post con foto dice: ${post}`);
    await shareAndCheck(page, { format: 'historia', name: 'post-foto', expectUrl: `${origin}/publicacion/${photoPost.id}`, photoColor: BLUE, photoAt: POST_PHOTO.historia });
    await openCard(page);
    await visible(page.getByRole('radio', { name: 'Cuadrada' })).click();
    await preview(page, 'cuadrada');
    await shareAndCheck(page, { format: 'cuadrada', name: 'post-foto', expectUrl: `${origin}/publicacion/${photoPost.id}`, photoColor: BLUE, photoAt: POST_PHOTO.cuadrada });

    await page.goto(`${origin}/publicacion/${textPost.id}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    const text = await preview(page, 'historia');
    if (text?.includes(`@${O.username}`) && text.includes('…')) ok('el post sin foto: tarjeta de texto con «@O», cortada con «…»');
    else bad(`el post sin foto dice: ${text}`);
    await shot(page, '06-post-texto');
    await shareAndCheck(page, { format: 'historia', name: 'post-texto', expectUrl: `${origin}/publicacion/${textPost.id}` });
    await openCard(page);
    await visible(page.getByRole('radio', { name: 'Cuadrada' })).click();
    await preview(page, 'cuadrada');
    await shareAndCheck(page, { format: 'cuadrada', name: 'post-texto', expectUrl: `${origin}/publicacion/${textPost.id}` });
  }

  // === 5. Sin archivos ============================================================================
  step('5. Sin compartir archivos: se descarga la imagen y se copia el enlace');
  for (const [mode, label] of [
    ['none', 'escritorio sin Web Share'],
    ['link', 'Web Share solo de enlaces'],
  ]) {
    const desk = await newPage({ share: mode, viewport: mode === 'none' ? { width: 1280, height: 900 } : undefined });
    const { page, context } = desk;
    await login(page, V);
    await page.goto(fichaUrl(withPhoto.slug), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await openCard(page);
    await preview(page, 'historia');
    const button = visible(page.getByRole('button', { name: 'Descargar imagen y copiar enlace' }));
    if (await seen(button, 6000)) ok(`${label}: el botón dice «Descargar imagen y copiar enlace»`);
    else bad(`${label}: no se ofrece descargar`);
    const downloads = [];
    page.on('download', (d) => downloads.push(d));
    await button.click();
    await button.click({ timeout: 800 }).catch(() => {});
    // El aviso dura 2,6 s: se mira ya.
    if (await seen(page.getByText('Imagen descargada y enlace copiado'), 2500)) ok(`${label}: el aviso «Imagen descargada y enlace copiado»`);
    else bad(`${label}: no aparece el aviso`);
    await page.waitForTimeout(1500);
    if (downloads.length === 1) ok(`${label}: una descarga, ${downloads[0].suggestedFilename()} (doble toque incluido)`);
    else bad(`${label}: ${downloads.length} descargas`);
    if (mode === 'none' && downloads[0]) await downloads[0].saveAs(join(SHOTS, 'descarga-escritorio-historia.jpg'));
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    if (copied === fichaUrl(withPhoto.slug)) ok(`${label}: el enlace queda copiado`);
    else bad(`${label}: el portapapeles tiene «${copied}»`);
    if (mode === 'none') await shot(page, '07-escritorio-descargada');

    if (mode === 'none') {
      await page.goto(copied, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500);
      if (await seen(page.getByRole('heading', { name: withPhoto.name }), 6000)) ok('el enlace copiado abre la ficha de la iniciativa');
      else bad('el enlace copiado no abre la ficha');
    }
    if (desk.errors.length > 0) bad(`errores de página (${label}): ${[...new Set(desk.errors)].join(' | ').slice(0, 300)}`);
    await context.close();
  }

  // === 6. OG ======================================================================================
  step('6. OG estáticas con la imagen de marca');
  {
    const og = join(ROOT, 'dist/og-oveng.png');
    if (existsSync(og)) {
      const Jimp = require('jimp-compact');
      const image = await Jimp.read(og);
      if (image.bitmap.width === 1200 && image.bitmap.height === 630) ok('dist/og-oveng.png, 1200×630');
      else bad(`og-oveng.png mide ${image.bitmap.width}×${image.bitmap.height}`);
    } else bad('falta dist/og-oveng.png');
    for (const file of ['index.html', '404.html']) {
      const html = readFileSync(join(ROOT, 'dist', file), 'utf8');
      const has = html.includes('/og-oveng.png') && html.includes('summary_large_image') && html.includes('og:image:width');
      if (has) ok(`${file}: og:image de marca con su tamaño y tarjeta grande`);
      else bad(`${file} no lleva las OG nuevas`);
    }
  }

  for (const [label, session] of [
    ['V', v],
    ['O', o],
    ['sin cuenta', nobody],
  ]) {
    if (session.errors.length > 0) bad(`errores de página de ${label}: ${[...new Set(session.errors)].join(' | ').slice(0, 300)}`);
  }
} catch (error) {
  bad(`recorrido interrumpido: ${error.message.split('\n')[0]}`);
} finally {
  await browser.close();
  server?.close();
  // Lo suyo lo borra O, con o sin clave de servicio: sus publicaciones (con
  // los dos anuncios) y sus fotos. Sin esto, cada pasada dejaba cuatro posts
  // recientes encima del feed público y empujaba fuera de la primera página
  // lo que siembran f15 y mvp. Las iniciativas no tienen DELETE desde la app:
  // las borra la limpieza con la clave (y su anuncio, ya borrado, no vuelve).
  const { error: postsError } = await O.client.from('posts').delete().eq('author_id', O.id);
  if (postsError) bad(`no se pudieron borrar las publicaciones de prueba: ${postsError.message}`);
  else ok('publicaciones de prueba borradas');
  await O.client.storage.from('post-images').remove([`${O.id}/f55-portada-${stamp}.jpg`, `${O.id}/f55-foto-${stamp}.jpg`]);
}

console.log('\n' + '─'.repeat(64));
console.log(failures > 0 ? `RESULTADO: ${failures} fallo(s).` : 'RESULTADO: todo correcto.');
await finishTestRun(failures > 0 ? 1 : 0);
