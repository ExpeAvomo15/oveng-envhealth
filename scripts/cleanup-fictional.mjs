/**
 * F6.4 — Limpieza de datos ficticios en producción, en tres pasos que no se
 * saltan. **Nada se borra sin un plan aprobado y una copia hecha.**
 *
 *   export SUPABASE_SERVICE_ROLE_KEY='sb_secret_…'
 *   node --env-file=.env scripts/cleanup-fictional.mjs                      # 1. inventario (solo lee)
 *   node --env-file=.env scripts/cleanup-fictional.mjs --backup PLAN.json   # 2. copia de lo que borrará el plan
 *   node --env-file=.env scripts/cleanup-fictional.mjs --delete PLAN.json --si-borrar   # 3. borrado
 *
 * Todo lo que escribe va a `~/oveng-backups/f64/`, **fuera del repositorio**:
 * el inventario, la copia (filas y ficheros de Storage) y el informe.
 *
 * El plan es un JSON que se escribe a mano tras revisar el inventario:
 *
 *   { "users": ["<uuid>", …], "entities": ["<uuid>", …], "jobs": ["<uuid>", …],
 *     "posts": ["<uuid>", …], "files": [{ "bucket": "post-images", "path": "<uid>/x.jpg" }, …] }
 *
 * - `users`: cuentas de Auth que se borran enteras (con su perfil caen sus
 *   publicaciones, comentarios, «me gusta», seguimientos, chats, avisos, zona y
 *   bloqueos, en cascada). Sus ficheros de Storage se borran aparte, porque
 *   Storage no cae con la cuenta, y sus iniciativas también: así no queda
 *   ninguna con aspecto de curada.
 * - `entities`: empresas e iniciativas (nunca lugares: el script se niega).
 *   Caen con ellas ofertas, administradoras, seguidores, valoraciones,
 *   participantes y recordatorios; el anuncio de una iniciativa lo retira la 016.
 * - `jobs`, `posts`, `files`: sueltos, de cuentas que se conservan.
 *
 * `--delete` exige que exista la copia de **ese mismo plan** (mismo hash).
 */

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { assertServiceRole } from './lib/service-role.mjs';
import { adminClient, serviceKeyInEnvFile } from './lib/test-users.mjs';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('✗ Faltan EXPO_PUBLIC_SUPABASE_URL (.env) o SUPABASE_SERVICE_ROLE_KEY (en el shell).');
  process.exit(1);
}
if (serviceKeyInEnvFile()) {
  console.error('✗ Hay una SUPABASE_SERVICE_ROLE_KEY en .env, y ahí no puede estar. Quítala.');
  process.exit(1);
}

const OUT = join(homedir(), 'oveng-backups', 'f64');
mkdirSync(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const admin = adminClient(url, key);
await assertServiceRole(admin, key, anonKey);

/** Empresas e iniciativas inventadas que sembró `seed-entities.mjs`. */
const SEED_FICTIONAL_SLUGS = [
  'ecoguinea', 'solaris-energy', 'greenfuture', 'greentech-solutions', 'aire-puro',
  'bosques-para-el-futuro', 'bosques-vivos', 'rio-limpio-vida-sana', 'reforestacion-urbana-malaga',
];
/** Dominios que solo usan las pruebas (verificaciones, sondas de correo). */
const TEST_EMAIL = /@ovengtest\.dev$|@resend\.dev$/i;

async function all(table, select = '*', filter = (q) => q) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await filter(admin.from(table).select(select)).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function authUsers() {
  const users = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`auth: ${error.message}`);
    users.push(...data.users);
    if (data.users.length < 200) return users;
  }
}

async function storageFiles(bucket) {
  const files = [];
  const { data: folders } = await admin.storage.from(bucket).list('', { limit: 1000 });
  for (const folder of folders ?? []) {
    const { data } = await admin.storage.from(bucket).list(folder.name, { limit: 1000 });
    for (const file of data ?? []) files.push({ bucket, path: `${folder.name}/${file.name}`, size: file.metadata?.size ?? null });
  }
  return files;
}

async function snapshot() {
  const tables = {
    profiles: await all('profiles'),
    entities: await all('entities'),
    entity_metrics: await all('entity_metrics'),
    entity_admins: await all('entity_admins'),
    entity_follows: await all('entity_follows'),
    entity_ratings: await all('entity_ratings'),
    initiative_participants: await all('initiative_participants'),
    jobs: await all('jobs'),
    posts: await all('posts'),
    comments: await all('comments'),
    likes: await all('likes'),
    follows: await all('follows'),
    blocks: await all('blocks'),
    conversations: await all('conversations'),
    messages: await all('messages'),
    notifications: await all('notifications'),
    profile_zones: await all('profile_zones'),
  };
  const users = await authUsers();
  const files = [...(await storageFiles('avatars')), ...(await storageFiles('post-images'))];
  return { tables, users, files };
}

const short = (text, n = 50) => (text ?? '').replace(/\s+/g, ' ').slice(0, n) + ((text ?? '').length > n ? '…' : '');
const day = (iso) => (iso ?? '').slice(0, 16).replace('T', ' ');

// --- Lo que arrastra cada cosa que se borra (para la copia y el informe) -------------
function dependents(t, plan) {
  const users = new Set(plan.users ?? []);
  const entities = new Set([...(plan.entities ?? []), ...t.entities.filter((e) => users.has(e.created_by)).map((e) => e.id)]);
  const posts = new Set([
    ...(plan.posts ?? []),
    ...t.posts.filter((p) => users.has(p.author_id)).map((p) => p.id),
    // Anuncios de iniciativas que se borran (los retira la 016).
    ...t.posts.filter((p) => p.entity_id && entities.has(p.entity_id) && t.entities.find((e) => e.id === p.entity_id)?.type === 'iniciativa').map((p) => p.id),
  ]);
  const conversations = new Set(
    t.conversations.filter((c) => users.has(c.user_low) || users.has(c.user_high) || users.has(c.requested_by)).map((c) => c.id),
  );
  const comments = new Set(t.comments.filter((c) => users.has(c.user_id) || posts.has(c.post_id)).map((c) => c.id));
  return {
    profiles: t.profiles.filter((r) => users.has(r.id)),
    entities: t.entities.filter((r) => entities.has(r.id)),
    entity_metrics: t.entity_metrics.filter((r) => entities.has(r.entity_id)),
    entity_admins: t.entity_admins.filter((r) => entities.has(r.entity_id) || users.has(r.user_id)),
    entity_follows: t.entity_follows.filter((r) => entities.has(r.entity_id) || users.has(r.user_id)),
    entity_ratings: t.entity_ratings.filter((r) => entities.has(r.entity_id) || users.has(r.user_id)),
    initiative_participants: t.initiative_participants.filter((r) => entities.has(r.entity_id) || users.has(r.user_id)),
    jobs: t.jobs.filter((r) => (plan.jobs ?? []).includes(r.id) || entities.has(r.entity_id)),
    posts: t.posts.filter((r) => posts.has(r.id)),
    comments: t.comments.filter((r) => comments.has(r.id)),
    likes: t.likes.filter((r) => users.has(r.user_id) || posts.has(r.post_id)),
    follows: t.follows.filter((r) => users.has(r.follower_id) || users.has(r.following_id)),
    blocks: t.blocks.filter((r) => users.has(r.blocker_id) || users.has(r.blocked_id)),
    conversations: t.conversations.filter((r) => conversations.has(r.id)),
    messages: t.messages.filter((r) => conversations.has(r.conversation_id) || users.has(r.sender_id)),
    notifications: t.notifications.filter(
      (r) => users.has(r.user_id) || users.has(r.actor_id) || posts.has(r.post_id) || entities.has(r.entity_id) || comments.has(r.comment_id),
    ),
    profile_zones: t.profile_zones.filter((r) => users.has(r.user_id)),
  };
}

function planFiles(snap, plan) {
  const users = new Set(plan.users ?? []);
  const explicit = (plan.files ?? []).map((f) => `${f.bucket}/${f.path}`);
  return snap.files.filter((f) => users.has(f.path.split('/')[0]) || explicit.includes(`${f.bucket}/${f.path}`));
}

const mode = process.argv.includes('--delete') ? 'delete' : process.argv.includes('--backup') ? 'backup' : 'inventory';

// ===================================================================================
if (mode === 'inventory') {
  console.log('INVENTARIO (solo lectura)\n');
  const snap = await snapshot();
  const t = snap.tables;
  const profileOf = Object.fromEntries(t.profiles.map((p) => [p.id, p]));
  const entityOf = Object.fromEntries(t.entities.map((e) => [e.id, e]));

  const users = snap.users.map((u) => {
    const profile = profileOf[u.id];
    const kind = TEST_EMAIL.test(u.email ?? '') ? 'prueba' : 'dudosa';
    return {
      id: u.id,
      email: u.email,
      username: profile?.username ?? '(sin perfil)',
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at,
      kind,
      posts: t.posts.filter((p) => p.author_id === u.id).length,
      comments: t.comments.filter((c) => c.user_id === u.id).length,
      messages: t.messages.filter((m) => m.sender_id === u.id).length,
      initiatives: t.entities.filter((e) => e.created_by === u.id).length,
      files: snap.files.filter((f) => f.path.startsWith(`${u.id}/`)).length,
    };
  });

  console.log(`Cuentas de Auth (${users.length}):`);
  for (const u of users) {
    console.log(
      `  [${u.kind}] ${u.email} · @${u.username} · alta ${day(u.created_at)} · última entrada ${day(u.last_sign_in_at) || '—'}` +
        ` · ${u.posts} publ., ${u.comments} coment., ${u.messages} mens., ${u.initiatives} inic., ${u.files} fich.  ${u.id}`,
    );
  }

  console.log(`\nEntidades que no son lugares (${t.entities.filter((e) => e.type !== 'lugar').length}):`);
  for (const e of t.entities.filter((x) => x.type !== 'lugar')) {
    const seed = SEED_FICTIONAL_SLUGS.includes(e.slug);
    const owner = e.created_by ? `creada por @${profileOf[e.created_by]?.username ?? e.created_by}` : 'del seed';
    console.log(`  [${seed ? 'seed ficticia' : 'dudosa'}] ${e.type} «${e.name}» (${e.slug}) · ${owner} · ${day(e.created_at)}  ${e.id}`);
  }
  const lugares = t.entities.filter((e) => e.type === 'lugar');
  console.log(`\nLugares (se conservan): ${lugares.length}, con ${t.entity_metrics.length} métricas de referencia.`);

  console.log(`\nOfertas (${t.jobs.length}):`);
  for (const j of t.jobs) {
    console.log(`  [${j.created_by ? 'dudosa' : 'seed de ejemplo'}] «${j.title}» · ${entityOf[j.entity_id]?.name}  ${j.id}`);
  }

  console.log(`\nPublicaciones (${t.posts.length}):`);
  for (const p of t.posts) {
    const tag = p.entity_id ? ` · en «${entityOf[p.entity_id]?.name}»` : '';
    console.log(`  @${profileOf[p.author_id]?.username} · ${day(p.created_at)} · «${short(p.content)}»${p.image_url ? ' · con foto' : ''}${tag}  ${p.id}`);
  }

  console.log('\nResto:');
  for (const name of ['comments', 'likes', 'follows', 'entity_admins', 'entity_follows', 'entity_ratings', 'initiative_participants', 'conversations', 'messages', 'notifications', 'blocks', 'profile_zones']) {
    console.log(`  ${name}: ${t[name].length}`);
  }
  console.log(`  ficheros en Storage: ${snap.files.length}`);
  const referenced = new Set([...t.posts.map((p) => p.image_url), ...t.profiles.map((p) => p.avatar_url), ...t.entities.map((e) => e.cover_image_url)].filter(Boolean));
  const orphans = snap.files.filter((f) => ![...referenced].some((u) => u.includes(`/${f.bucket}/${f.path}`)));
  console.log(`  ficheros que nada usa (huérfanos): ${orphans.length}`);
  for (const f of orphans) console.log(`    ${f.bucket}/${f.path}`);

  const file = join(OUT, `inventario-${stamp}.json`);
  writeFileSync(file, JSON.stringify({ users, files: snap.files, orphans, tables: t }, null, 2));
  console.log(`\nInventario completo: ${file}`);
  process.exit(0);
}

// ===================================================================================
const planPath = process.argv[process.argv.indexOf(mode === 'delete' ? '--delete' : '--backup') + 1];
if (!planPath || !existsSync(planPath)) {
  console.error('✗ Falta el plan: --backup PLAN.json / --delete PLAN.json');
  process.exit(1);
}
const planText = readFileSync(planPath, 'utf8');
const plan = JSON.parse(planText);
const planHash = createHash('sha256').update(planText).digest('hex').slice(0, 12);
const backupDir = join(OUT, `copia-${planHash}`);

const snap = await snapshot();
const lugares = new Set(snap.tables.entities.filter((e) => e.type === 'lugar').map((e) => e.id));
if ((plan.entities ?? []).some((id) => lugares.has(id))) {
  console.error('✗ El plan incluye un lugar. Los lugares de Turismo Verde no se borran.');
  process.exit(1);
}

if (mode === 'backup') {
  const rows = dependents(snap.tables, plan);
  const files = planFiles(snap, plan);
  mkdirSync(join(backupDir, 'storage'), { recursive: true });
  const users = snap.users.filter((u) => (plan.users ?? []).includes(u.id));
  writeFileSync(join(backupDir, 'filas.json'), JSON.stringify({ plan, auth_users: users, ...rows }, null, 2));
  let saved = 0;
  for (const f of files) {
    const { data, error } = await admin.storage.from(f.bucket).download(f.path);
    if (error) {
      console.error(`✗ No se pudo copiar ${f.bucket}/${f.path}: ${error.message}`);
      process.exit(1);
    }
    const target = join(backupDir, 'storage', f.bucket, f.path);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, Buffer.from(await data.arrayBuffer()));
    saved += 1;
  }
  console.log(`COPIA del plan ${planHash} en ${backupDir}`);
  console.log(`  cuentas de Auth: ${users.length}`);
  for (const [table, list] of Object.entries(rows)) if (list.length) console.log(`  ${table}: ${list.length}`);
  console.log(`  ficheros de Storage: ${saved}`);
  process.exit(0);
}

// --- delete ---------------------------------------------------------------------------
if (!process.argv.includes('--si-borrar')) {
  console.error('✗ Borrar no tiene vuelta atrás: añade --si-borrar para confirmarlo.');
  process.exit(1);
}
if (!existsSync(join(backupDir, 'filas.json'))) {
  console.error(`✗ No hay copia de este plan (${backupDir}). Antes: --backup ${planPath}`);
  process.exit(1);
}

const report = [];
const log = (m) => {
  console.log(m);
  report.push(m);
};
log(`BORRADO del plan ${planHash} (copia en ${backupDir})`);
const expected = dependents(snap.tables, plan);

// Idempotente (F6.4): lo que el plan nombra y ya no existe —borrado en una
// pasada anterior o a mano— se anota como «ya no estaba» y se sigue. Repetir el
// mismo plan sobre una base limpia no borra nada y termina en verde.
const already = (planned, done) => (planned > done ? `, ${planned - done} ya no estaba(n)` : '');

// 1. Storage: no cae con nada.
const files = planFiles(snap, plan);
for (const bucket of new Set(files.map((f) => f.bucket))) {
  const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`storage ${bucket}: ${error.message}`);
  }
}
const plannedFiles = new Set([
  ...(plan.files ?? []).map((f) => `${f.bucket}/${f.path}`),
  ...files.map((f) => `${f.bucket}/${f.path}`),
]).size;
log(`  ficheros de Storage: ${files.length} borrado(s)${already(plannedFiles, files.length)}`);

// 2. Publicaciones y ofertas sueltas de cuentas que se quedan.
for (const [table, ids] of [['posts', plan.posts ?? []], ['jobs', plan.jobs ?? []]]) {
  if (!ids.length) continue;
  const { error, count } = await admin.from(table).delete({ count: 'exact' }).in('id', ids);
  if (error) throw new Error(`${table}: ${error.message}`);
  log(`  ${table}: ${count} borrada(s)${already(ids.length, count ?? 0)}`);
}

// 3. Entidades (empresas e iniciativas), y las iniciativas de las cuentas que se borran.
const entityIds = [...new Set([...(plan.entities ?? []), ...expected.entities.map((e) => e.id)])];
if (entityIds.length) {
  const { error, count } = await admin.from('entities').delete({ count: 'exact' }).in('id', entityIds).neq('type', 'lugar');
  if (error) throw new Error(`entities: ${error.message}`);
  log(`  entidades: ${count} borrada(s)${already(entityIds.length, count ?? 0)}`);
}

// 4. Cuentas: su perfil y todo lo suyo caen en cascada. Una que ya no existe
// (Supabase responde 404 «User not found») se da por borrada.
let gone = 0;
let missing = 0;
for (const id of plan.users ?? []) {
  const { error } = await admin.auth.admin.deleteUser(id);
  if (!error) gone += 1;
  else if (error.status === 404 || /not found/i.test(error.message)) missing += 1;
  else throw new Error(`auth ${id}: ${error.message}`);
}
log(`  cuentas de Auth: ${gone} borrada(s)${missing ? `, ${missing} ya no estaba(n)` : ''}`);

// 5. Comprobación: no queda nada de lo previsto, ni huérfanos.
const after = (await snapshot()).tables;
let left = 0;
for (const [table, rows] of Object.entries(expected)) {
  const pk = (r) => r.id ?? JSON.stringify(r);
  const still = after[table].filter((r) => rows.some((x) => pk(x) === pk(r)));
  if (still.length) {
    left += still.length;
    log(`  ✗ quedan ${still.length} en ${table}`);
  }
}
const ids = { profiles: new Set(after.profiles.map((p) => p.id)), entities: new Set(after.entities.map((e) => e.id)) };
const orphanJobs = after.jobs.filter((j) => !ids.entities.has(j.entity_id)).length;
const orphanAdmins = after.entity_admins.filter((a) => !ids.entities.has(a.entity_id) || !ids.profiles.has(a.user_id)).length;
log(left === 0 && orphanJobs + orphanAdmins === 0 ? '  ✓ no queda nada de lo previsto ni huérfanos' : `  ✗ huérfanos: ${orphanJobs} ofertas, ${orphanAdmins} administradoras`);
log(
  `QUEDA: ${after.profiles.length} personas, ${after.posts.length} publicaciones, ` +
    `${after.entities.filter((e) => e.type === 'iniciativa').length} iniciativas, ${after.entities.filter((e) => e.type === 'empresa').length} empresas, ` +
    `${after.entities.filter((e) => e.type === 'lugar').length} lugares, ${after.jobs.length} ofertas.`,
);
writeFileSync(join(backupDir, `informe-${stamp}.txt`), report.join('\n') + '\n');
process.exit(left === 0 ? 0 : 1);
