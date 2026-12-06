/**
 * Verificación de F2.1: esquema de entidades, seed curado y RLS.
 *
 *   npm run verify:f21
 *
 * No necesita navegador: comprueba la base de datos directamente, con la clave
 * anónima, que es la que usa la app.
 */

import { createClient } from '@supabase/supabase-js';

import { finishTestRun, preCleanTestUsers } from './lib/test-users.mjs';

// Antes de crear nada: recoge las cuentas de prueba de baterías anteriores.
await preCleanTestUsers();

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

const anon = createClient(url, anonKey, { auth: { persistSession: false } });

// --- 1. Esquema ---------------------------------------------------------------
step('1. Esquema (migración 003)');

for (const table of ['entities', 'entity_metrics', 'entity_ratings', 'entity_rating_summary']) {
  const { error } = await anon.from(table).select('*').limit(1);
  if (error) {
    bad(error.code === '42P01' ? `"${table}" no existe — 003 no está aplicada` : `"${table}": ${error.message}`);
  } else {
    ok(`"${table}" existe y es legible en público`);
  }
}

if (failures > 0) {
  console.log('\nAplica supabase/migrations/003_entities.sql antes de seguir.');
  process.exit(1);
}

// --- 2. Seed -------------------------------------------------------------------
step('2. Contenido cargado');

// Desde la 011 la comunidad crea iniciativas: este script comprueba el
// contenido CURADO del seed, así que se queda solo con él. Curado es sin dueña
// (`created_by` nulo) y sin fecha (`starts_at` nulo: las del seed no son
// eventos). Sin la 011/012 esas columnas no existen y todo es curado.
const COLS = 'id, slug, name, type, category, country, lat, lng, verified';
let { data: all, error: entitiesError } = await anon.from('entities').select(`${COLS}, created_by, starts_at`);
if (entitiesError?.code === '42703') ({ data: all, error: entitiesError } = await anon.from('entities').select(COLS));

if (entitiesError) {
  bad(`no se han podido leer las entidades: ${entitiesError.message}`);
  process.exit(1);
}

// Sin contenido no hay nada que comprobar, y los apartados de abajo dan por
// hecho que Monte Alén existe. Se corta aquí con el motivo real en vez de
// estrellarse más adelante con un "cannot read properties of null".
const isCommunity = (e) => Boolean(e.created_by) || Boolean(e.starts_at);
// Datos de prueba de otra verificación a medias (lib/fixtures.mjs, F6.4): no
// son contenido curado, y la limpieza los borra.
const isFixture = (e) => e.slug.startsWith('prueba-');
const fixtures = all.filter(isFixture);
if (fixtures.length > 0) info(`${fixtures.length} entidad(es) de prueba, fuera de las comprobaciones`);
all = all.filter((e) => !isFixture(e));
const entities = all.filter((e) => !isCommunity(e));
const community = all.filter(isCommunity);
if (community.length > 0) info(`${community.length} iniciativa(s) de la comunidad, fuera de las comprobaciones del seed`);

// Una iniciativa de la comunidad sin dueña es la que queda al borrar la cuenta
// que la creó (`on delete set null` de la 011). Si es de una prueba, es
// residuo que la limpieza ya no deja (scripts/lib/test-users.mjs) y se borra
// a mano: ver docs/DIA_DE_MIGRACIONES.md.
for (const orphan of community.filter((e) => !e.created_by)) {
  bad(`${orphan.slug}: iniciativa de la comunidad sin dueña (su cuenta se borró)`);
}

if (entities.length === 0) {
  bad('la tabla "entities" está vacía — el seed no se ha ejecutado');
  console.log('\nEjecuta el seed (sin --dry-run, que no escribe nada):');
  console.log("  SUPABASE_SERVICE_ROLE_KEY='...' npm run seed:entities");
  process.exit(1);
}

const PLURAL = { lugar: 'lugares', empresa: 'empresas', iniciativa: 'iniciativas' };
// 18 lugares desde F4.5: los 5 de F2.1 y 13 de Turismo Verde con coordenadas
// comprobadas en OpenStreetMap. Desde F6.4 el contenido curado son **solo
// lugares reales**: las empresas e iniciativas inventadas del seed se borraron
// de producción, y las de la comunidad van aparte (arriba).
const esperado = { lugar: 18, empresa: 0, iniciativa: 0 };
for (const [tipo, cuantas] of Object.entries(esperado)) {
  const reales = entities.filter((e) => e.type === tipo).length;
  if (reales === cuantas) ok(`${reales} ${PLURAL[tipo]}`);
  else bad(`hay ${reales} ${PLURAL[tipo]} curadas, se esperaban ${cuantas}${cuantas === 0 ? ' (¿datos ficticios en producción?)' : ' — ¿falta ejecutar el seed?'}`);
}

const slugs = entities.map((e) => e.slug);
if (new Set(slugs).size === slugs.length) ok('todos los slugs son únicos');
else bad('hay slugs repetidos');

const categorias = new Set(entities.map((e) => e.category));
const esperadas = ['aire', 'agua', 'biodiversidad', 'energia', 'residuos'];
const faltan = esperadas.filter((c) => !categorias.has(c));
if (faltan.length === 0) ok(`el contenido cubre ${categorias.size} categorías`);
else info(`categorías sin contenido: ${faltan.join(', ')}`);

// --- 3. Coordenadas -------------------------------------------------------------
step('3. Coordenadas dentro de Guinea Ecuatorial o España');

// Guinea Ecuatorial incluye Annobón (-1.43 S) y Bioko (3.8 N).
const CAJAS = {
  'Guinea Ecuatorial': { lat: [-1.6, 4.0], lng: [5.0, 11.5] },
  España: { lat: [35.9, 43.9], lng: [-9.4, 4.5] },
};

let fueraDeCaja = 0;
for (const entity of entities) {
  if (entity.lat === null || entity.lng === null) {
    bad(`${entity.slug} no tiene coordenadas`);
    continue;
  }

  const caja = CAJAS[entity.country];
  if (!caja) {
    bad(`${entity.slug}: país inesperado "${entity.country}"`);
    continue;
  }

  const dentro =
    entity.lat >= caja.lat[0] &&
    entity.lat <= caja.lat[1] &&
    entity.lng >= caja.lng[0] &&
    entity.lng <= caja.lng[1];

  if (!dentro) {
    bad(`${entity.slug}: ${entity.lat}, ${entity.lng} cae fuera de ${entity.country}`);
    fueraDeCaja += 1;
  }
}

if (fueraDeCaja === 0) ok(`las ${entities.length} entidades curadas caen dentro de su país`);

// --- 4. Métricas leídas de los mockups -------------------------------------------
step('4. Métricas (exactas según los mockups)');

/**
 * Comprueba que una entidad tiene **exactamente** las métricas esperadas.
 *
 * Que sobre una métrica es tan grave como que falte: estos números se enseñan
 * como datos reales, así que uno que no salga de un mockup no puede colarse
 * sin que nadie lo note. Antes solo se comprobaba que las esperadas
 * estuvieran, y así pasó inadvertido un `calidad_general` de Monte Alén que no
 * aparece en ningún mockup (notas-archivo-f0-f2.md, 2026-09-27).
 */
async function comprobarMetricas(slug, nombre, esperadas) {
  const entity = entities.find((e) => e.slug === slug);
  if (!entity) {
    bad(`no está ${nombre}`);
    return null;
  }

  const { data: metrics } = await anon
    .from('entity_metrics')
    .select('metric, value, unit, label')
    .eq('entity_id', entity.id);

  const sobran = (metrics ?? [])
    .map((m) => m.metric)
    .filter((m) => !esperadas.some((e) => e.metric === m));
  if (sobran.length > 0) {
    bad(`${nombre}: métricas de más, sin fuente en los mockups: ${sobran.join(', ')}`);
  }

  for (const esperada of esperadas) {
    const real = metrics?.find((m) => m.metric === esperada.metric);
    if (!real) {
      bad(`${nombre}: falta la métrica "${esperada.metric}"`);
    } else if (
      Number(real.value) !== esperada.value ||
      real.unit !== esperada.unit ||
      (real.label ?? null) !== esperada.label
    ) {
      bad(
        `${nombre} · ${esperada.metric}: ${real.value} ${real.unit} "${real.label}" — se esperaba ${esperada.value} ${esperada.unit} "${esperada.label}"`,
      );
    } else {
      ok(`${nombre} · ${esperada.metric}: ${real.value} ${real.unit}${real.label ? ` · ${real.label}` : ''}`);
    }
  }

  return entity;
}

// Mockup 1, pantalla "Perfil Ambiental": cuatro métricas y ninguna más.
const monteAlen = await comprobarMetricas(
  'parque-nacional-monte-alen',
  'Monte Alén',
  [
    { metric: 'aire', value: 42, unit: 'AQI', label: 'Bueno' },
    { metric: 'agua', value: 8.2, unit: 'pH', label: 'Excelente' },
    { metric: 'biodiversidad', value: 8.7, unit: '/10', label: 'Alta' },
    { metric: 'cobertura_forestal', value: 78, unit: '%', label: 'Alta' },
  ],
);

// Mockup 2, pantalla "Perfil ambiental". Mide el aire dos veces: AQI crudo en
// "Datos clave" y subíndice sobre 10 en la fila de índices. El 8.9 no lleva
// palabra debajo en el mockup, así que su label es nulo a propósito.
await comprobarMetricas('rio-ntem', 'Río Ntem', [
  { metric: 'calidad_general', value: 8.7, unit: '/10', label: 'Muy bueno' },
  { metric: 'aire', value: 42, unit: 'AQI', label: 'Bueno' },
  { metric: 'indice_aire', value: 8.9, unit: '/10', label: null },
  { metric: 'agua', value: 8.2, unit: 'pH', label: 'Buena' },
  { metric: 'suelo', value: 8.5, unit: '/10', label: 'Bueno' },
  { metric: 'biodiversidad', value: 9.1, unit: '/10', label: 'Alto' },
  { metric: 'temperatura_media', value: 26.4, unit: '°C', label: 'Templada' },
]);

if (!monteAlen) {
  console.log('\nSin Monte Alén no se pueden comprobar las valoraciones. Revisa el seed.');
  process.exit(1);
}

// --- 5. RLS: contenido curado, no escribible -------------------------------------
step('5. RLS: nadie escribe el contenido curado');

{
  const { error } = await anon.from('entities').insert({
    slug: 'intruso-anonimo',
    name: 'Intruso',
    type: 'lugar',
    category: 'aire',
  });
  if (error) ok(`un anónimo no puede crear entidades (${error.code ?? 'denegado'})`);
  else bad('¡un anónimo ha creado una entidad!');
}

{
  const { error } = await anon
    .from('entity_metrics')
    .insert({ entity_id: monteAlen?.id, metric: 'aire', value: 999 });
  if (error) ok(`un anónimo no puede escribir métricas (${error.code ?? 'denegado'})`);
  else bad('¡un anónimo ha escrito una métrica!');
}

// --- 6. RLS: valoraciones --------------------------------------------------------
step('6. RLS: valoraciones de la comunidad');

const stamp = Date.now().toString(36);
const cuenta = {
  email: `oveng-f21-${stamp}@ovengtest.dev`,
  password: `Verif-${stamp}-2026`,
  username: `f21${stamp}`.slice(0, 30).toLowerCase(),
};

const usuario = createClient(url, anonKey, { auth: { persistSession: false } });
const { data: auth, error: authError } = await usuario.auth.signUp({
  email: cuenta.email,
  password: cuenta.password,
  options: { data: { username: cuenta.username, display_name: 'Valorador de prueba' } },
});

if (authError || !auth.session) {
  bad(`no se pudo crear la cuenta de prueba: ${authError?.message ?? 'sin sesión'}`);
} else {
  const uid = auth.user.id;

  const { error: insertError } = await usuario
    .from('entity_ratings')
    .insert({ entity_id: monteAlen.id, user_id: uid, score: 5, comment: 'Impresionante.' });
  if (insertError) bad(`no se ha podido valorar: ${insertError.message}`);
  else ok('una cuenta con sesión puede valorar');

  const { error: dupError } = await usuario
    .from('entity_ratings')
    .insert({ entity_id: monteAlen.id, user_id: uid, score: 1 });
  if (dupError?.code === '23505') ok('no se puede valorar dos veces la misma entidad');
  else bad('la valoración duplicada no fue rechazada');

  const { error: ajenaError } = await usuario
    .from('entity_ratings')
    .insert({
      entity_id: monteAlen.id,
      user_id: '00000000-0000-0000-0000-000000000000',
      score: 1,
    });
  if (ajenaError) ok('no se puede valorar en nombre de otra cuenta');
  else bad('¡se ha valorado en nombre de otra cuenta!');

  const { error: fueraDeRango } = await usuario
    .from('entity_ratings')
    .update({ score: 9 })
    .eq('entity_id', monteAlen.id)
    .eq('user_id', uid);
  if (fueraDeRango) ok('una puntuación fuera de 1–5 se rechaza');
  else bad('se ha aceptado una puntuación fuera de rango');

  const { data: resumen } = await anon
    .from('entity_rating_summary')
    .select('average, ratings_count')
    .eq('entity_id', monteAlen.id)
    .maybeSingle();

  if (Number(resumen?.average) === 5 && resumen?.ratings_count === 1) {
    ok(`la vista de resumen calcula la media (${resumen.average} de ${resumen.ratings_count})`);
  } else {
    bad(`la vista devuelve ${JSON.stringify(resumen)}`);
  }

  // Limpieza de lo que ha creado esta verificación.
  await usuario.from('entity_ratings').delete().eq('user_id', uid);
  await usuario.from('profiles').delete().eq('id', uid);
  info(`cuenta de prueba a borrar: ${cuenta.email}`);
}

console.log('\n' + '─'.repeat(64));
console.log(failures === 0 ? 'RESULTADO: todo correcto.' : `RESULTADO: ${failures} fallo(s).`);
// Borra las cuentas de esta verificación (si hay clave de servicio) y sale.
await finishTestRun(failures === 0 ? 0 : 1);
