/**
 * Genera `dist/sw.js`, el service worker de la PWA (F6.2), **después** del
 * export web: necesita saber qué ficheros salieron y con qué hash.
 *
 *   npx expo export --platform web --clear && node scripts/build-sw.mjs
 *   node scripts/build-sw.mjs --kill      # interruptor de emergencia
 *
 * - **VERSION** es un hash del contenido de la carcasa: un deploy que cambia
 *   algo produce un `sw.js` distinto, y eso es lo que hace que el navegador
 *   detecte la versión nueva y la app ofrezca «Actualizar». Un deploy que solo
 *   toca docs deja el mismo `sw.js` y nadie ve el aviso.
 * - **PRECACHE**: index, offline, manifest, iconos, favicon, el bundle de
 *   entrada y su CSS, las fuentes y la marca. No entra el trozo de MapLibre
 *   (1 MB, y sin red el mapa no tiene teselas que pintar): se guarda la primera
 *   vez que se usa.
 *
 * **`--kill`**: si un service worker publicado sale mal, se publica este en su
 * lugar. Se instala solo, borra todas las cachés de OVENG, se desregistra y
 * recarga las pestañas abiertas: todo el mundo vuelve a la web sin caché.
 *
 * La lógica vive en `scripts/sw-template.js`, legible y sin build.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
/** Atado al nombre del repositorio, como `experiments.baseUrl` y el manifest. */
const BASE = '/oveng-envhealth/';

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('✗ No hay dist/index.html: ejecuta antes `npx expo export --platform web --clear`.');
  process.exit(1);
}

if (process.argv.includes('--kill')) {
  writeFileSync(
    join(DIST, 'sw.js'),
    `// Interruptor de emergencia (F6.2): desinstala el service worker de OVENG.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('oveng-')) await caches.delete(key);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
  })());
});
`,
  );
  console.log('✓ dist/sw.js de emergencia: desregistra y borra las cachés.');
  process.exit(0);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const all = walk(DIST).map((file) => relative(DIST, file).split(sep).join('/'));

const fixed = ['index.html', 'offline.html', 'manifest.webmanifest', 'favicon.ico', 'apple-touch-icon.png'];
const wanted = (path) =>
  fixed.includes(path) ||
  /^icon-[\w-]+\.png$/.test(path) ||
  /^_expo\/static\/js\/web\/entry-[a-f0-9]+\.js$/.test(path) ||
  /^_expo\/static\/css\/global-[a-f0-9]+\.css$/.test(path) ||
  /^assets\/.+\.ttf$/.test(path) ||
  /^assets\/src\/assets\/brand\/.+\.png$/.test(path);

const precache = all.filter(wanted).sort();

for (const required of ['index.html', 'offline.html', 'manifest.webmanifest']) {
  if (!precache.includes(required)) {
    console.error(`✗ Falta dist/${required}: el service worker no tendría carcasa.`);
    process.exit(1);
  }
}
if (!precache.some((path) => path.startsWith('_expo/static/js/web/entry-'))) {
  console.error('✗ No se encontró el bundle de entrada en dist/_expo/static/js/web/.');
  process.exit(1);
}

const hash = createHash('sha256');
for (const path of precache) hash.update(path).update(readFileSync(join(DIST, path)));
const version = hash.digest('hex').slice(0, 12);

const template = readFileSync(join(ROOT, 'scripts/sw-template.js'), 'utf8');
const sw = template
  .replace("'__VERSION__'", JSON.stringify(version))
  .replace("'__BASE__'", JSON.stringify(BASE))
  .replace('__PRECACHE__', JSON.stringify(precache));

writeFileSync(join(DIST, 'sw.js'), sw);
const bytes = precache.reduce((sum, path) => sum + statSync(join(DIST, path)).size, 0);
console.log(`✓ dist/sw.js versión ${version}: ${precache.length} ficheros en la carcasa (${(bytes / 1048576).toFixed(1)} MB).`);
