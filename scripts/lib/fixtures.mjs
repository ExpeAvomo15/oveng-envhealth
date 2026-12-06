/**
 * Datos de prueba de las verificaciones (F6.4): las empresas, iniciativas y
 * ofertas que antes sembraban `seed-entities.mjs` y `seed-jobs.mjs` en
 * producción. Desde F6.4 **en producción solo hay lugares reales y lo que crea
 * la gente**; lo que una prueba necesita, lo crea ella al empezar y lo borra al
 * acabar, como las cuentas @ovengtest.dev.
 *
 * - Se reconocen por el slug, que empieza por `prueba-`, y llevan «(prueba)»
 *   en el nombre: si alguien las ve durante una batería, se entiende qué son.
 * - Las escribe la clave de servicio: empresas e iniciativas curadas no tienen
 *   política de escritura (RLS). **Sin la clave no se crean** y la verificación
 *   que las pide dice que se salta ese tramo.
 * - `sweepFixtures` las borra todas (con sus ofertas, seguidores y
 *   administradoras, en cascada). Lo llaman la limpieza previa y la final de
 *   cada verificación (`lib/test-users.mjs`), así que una pasada interrumpida
 *   no deja nada a la vista.
 */

export const FIXTURE_PREFIX = 'prueba-';

/** Las entidades de prueba, con los datos que tenían en el seed. */
export const FIXTURE_ENTITIES = {
  empresa: {
    slug: 'prueba-ecoguinea',
    name: 'EcoGuinea (prueba)',
    type: 'empresa',
    category: 'energia',
    description:
      'Empresa de prueba de las verificaciones. Energía renovable para comunidades sin red eléctrica.',
    location_name: 'Malabo, Bioko Norte',
    country: 'Guinea Ecuatorial',
    lat: 3.75,
    lng: 8.78,
    verified: true,
  },
  // Destacado de Guinea Ecuatorial: misma categoría (agua) que el lugar de
  // referencia, el Río Ntem (verify:f25).
  iniciativaGuinea: {
    slug: 'prueba-rio-limpio-vida-sana',
    name: 'Río limpio, vida sana (prueba)',
    type: 'iniciativa',
    category: 'agua',
    description: 'Iniciativa de prueba de las verificaciones. Limpieza comunitaria del río Ntem.',
    location_name: 'Bata, Litoral',
    country: 'Guinea Ecuatorial',
    lat: 2.33,
    lng: 9.84,
    verified: true,
  },
  // Destacado de Málaga, que no tiene lugar con métricas (verify:f25).
  iniciativaMalaga: {
    slug: 'prueba-reforestacion-urbana-malaga',
    name: 'Reforestación urbana Málaga (prueba)',
    type: 'iniciativa',
    category: 'biodiversidad',
    description: 'Iniciativa de prueba de las verificaciones. Arbolado para bajar la temperatura de la ciudad.',
    location_name: 'Málaga',
    country: 'España',
    lat: 36.7213,
    lng: -4.4214,
    verified: false,
  },
};

/** Una oferta «de ejemplo» (sin autor) en la empresa de prueba (verify:f44). */
export const FIXTURE_JOB = {
  title: 'Técnico/a de instalaciones solares (prueba)',
  type: 'completa',
  location_name: 'Malabo, Bioko Norte',
  how_to_apply: 'empleo@prueba.example',
  description: 'Oferta de prueba de las verificaciones: se crea al empezar y se borra al acabar.',
  active: true,
};

/**
 * Crea las entidades pedidas (y la oferta, si `job`). Devuelve un mapa
 * clave → fila con `id` y `slug`. Si ya existían de una pasada anterior, las
 * reutiliza (upsert por slug).
 */
export async function createFixtures(admin, keys = Object.keys(FIXTURE_ENTITIES), { job = false } = {}) {
  const rows = {};
  for (const key of keys) {
    const { data, error } = await admin
      .from('entities')
      .upsert(FIXTURE_ENTITIES[key], { onConflict: 'slug' })
      .select('id, slug, name, type, category')
      .single();
    if (error) throw new Error(`no se pudo crear el dato de prueba ${key}: ${error.message}`);
    rows[key] = data;
  }
  if (job) {
    if (!rows.empresa) throw new Error('la oferta de prueba necesita la empresa de prueba');
    const { error } = await admin.from('jobs').insert({ ...FIXTURE_JOB, entity_id: rows.empresa.id, created_by: null });
    if (error) throw new Error(`no se pudo crear la oferta de prueba: ${error.message}`);
  }
  return rows;
}

/** Borra todos los datos de prueba (`prueba-…`). Devuelve cuántas entidades. */
export async function sweepFixtures(admin) {
  const { error, count } = await admin
    .from('entities')
    .delete({ count: 'exact' })
    .like('slug', `${FIXTURE_PREFIX}%`)
    .neq('type', 'lugar');
  if (error) throw new Error(`no se pudieron borrar los datos de prueba: ${error.message}`);
  return count ?? 0;
}
