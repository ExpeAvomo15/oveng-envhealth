# 03c — Operación de la base: migraciones, seeds y comprobación

Sacado de [03_MODELO_DATOS.md](03_MODELO_DATOS.md) en F6.1 para que lo que se
carga al empezar sesión quede por debajo de 100.000 caracteres. Es
procedimiento: se consulta al aplicar migraciones o reconstruir el proyecto.
Se enlaza, **no se importa con `@`**.

## Cómo aplicarlas

**Recomendado: SQL Editor del dashboard.** Con el proyecto ya creado es el camino
con menos fricción — no hay que instalar el CLI, ni enlazar el proyecto, ni tener
a mano la contraseña de la base de datos.

**Van en orden y una por query.** Cada archivo es una transacción completa: o
entra entero o no entra nada, así que un fallo a mitad no deja el esquema a
medias, pero tampoco aplica la mitad buena.

1. Supabase → **SQL Editor** → *New query*.
2. Pegar el contenido íntegro de `supabase/migrations/001_initial_schema.sql`.
3. *Run*. Debe terminar con `Success. No rows returned`.
4. Repetir con `002_storage.sql` en una query nueva.
5. Repetir con `003_entities.sql` en otra query nueva.
6. Repetir con `004_entity_follows.sql` en otra query nueva.
7. Repetir con `005_entity_admins.sql`.
8. Repetir con `006_jobs.sql` —**después** de `005`: sus políticas consultan
   `entity_admins`—.
9. Repetir con `007_post_entities.sql`.
10. Repetir con `008_messages.sql`. Su última línea añade `messages` y
    `conversations` a la publicación `supabase_realtime`; para comprobarlo,
    **Database → Publications → supabase_realtime** debe listar las dos (o
    ver el paso 10 de [03b_VERIFICACION_SQL.md](03b_VERIFICACION_SQL.md)).
11. Repetir con `009_comments.sql` —**después** de `008`: añade una columna a
    `messages`—. Hasta aplicarla, la app sigue funcionando: el feed cuenta 0
    comentarios, el chat lee sin la columna y la publicación dice "Los
    comentarios todavía no están disponibles". Después, `npm run verify:f47`.
12. **Desde la `010`, no una a una:** se aplican todas juntas el día de
    migraciones, en el orden y con las comprobaciones de
    [DIA_DE_MIGRACIONES.md](DIA_DE_MIGRACIONES.md). De la `010` a la `016`,
    aplicadas el 2026-11-15.

Si el paso 4 devuelve un error de permisos al crear políticas sobre
`storage.objects`, crear las mismas reglas desde **Storage → Policies** en el
dashboard.

**Ninguna es re-ejecutable.** Usan `create table` y `create type` a secas, sin
`if not exists`: lanzarlas dos veces da `already exists` y la transacción se
deshace sola. Eso es deliberado — un `create ... if not exists` sobre un esquema
que ya cambió pasa en silencio y deja la base diciendo una cosa y el repositorio
otra. Si hay que rehacer una, se borra antes lo que creó.

> **Sobre el CLI:** `supabase db push` espera nombres con marca de tiempo
> (`20260918120000_initial_schema.sql`) y **rechaza** los prefijos `001_` /
> `002_`. Si más adelante quieres llevar las migraciones con el CLI, hay que
> renombrar los archivos a ese formato y hacer `supabase link` primero.

## Después de aplicar

**1. Cargar el contenido curado de las entidades.** `003` crea las tablas
vacías; los **18 lugares** de Turismo Verde y sus métricas los mete el seed.
Desde F6.4 **no siembra empresas ni iniciativas**: eran inventadas, y en
producción solo hay lugares reales y lo que crea la gente. Las que necesita una
verificación están en `scripts/lib/fixtures.mjs` (slug `prueba-…`): la propia
verificación las crea con la clave y las borra al acabar. Escribe
con `service_role` porque `entities` y `entity_metrics` **no tienen ninguna
política de escritura** (ver más arriba), así que la clave se pasa solo en el
momento de ejecutar y nunca se guarda en un fichero:

```bash
SUPABASE_SERVICE_ROLE_KEY='...' npm run seed:entities -- --dry-run   # solo enumera
SUPABASE_SERVICE_ROLE_KEY='...' npm run seed:entities                # escribe
```

> **Cuidado con `--dry-run`:** imprime el listado completo y termina con
> "Simulacro: no se ha escrito nada". Es fácil leerlo como un éxito. Si
> `verify:f21` dice que `entities` está vacía, es que solo se pasó el simulacro.

El seed comprueba **antes de escribir** que la clave es de verdad de
servicio —la secreta, `sb_secret_…`, o la `service_role` antigua— y para si
recibe la publicable o la anónima. Con la clave equivocada cada fila llegaría
como anónima y RLS la rechazaría con un error que despista (pasó en F4.4).

Es idempotente por `slug`: repetirlo actualiza en vez de duplicar. **Desde
F4.4 hay que repetirlo una vez**: las descripciones de los cinco lugares están
reescritas para quien los visita.

**2. Ofertas de ejemplo: ya no hay** (F6.4). `seed:jobs` sembraba ocho en las
empresas e iniciativas inventadas y se borró con ellas. Una oferta con
`created_by` nulo sigue enseñándose como **"Oferta de ejemplo"**; hoy solo la
crea `verify:f44`, como dato de prueba.

**3. Regenerar los tipos**, que son la otra mitad del contrato:

```bash
npx supabase login
npx supabase gen types typescript \
  --project-id <PROJECT_REF> --schema public > src/lib/database.types.ts
npm run typecheck
```

Los tipos del repositorio ya incluyen lo de `003`, así que aquí regenerar sirve
de comprobación: si el `git diff` sale vacío, la base y el código dicen lo
mismo.

## Cómo verificar que funciona

**Lo rápido, desde la terminal**, con la clave anónima, la misma que la app:
`npm run verify:auth` (001 y 002), `npm run verify:f21` (003), `npm run verify:f44`
(005–007), `verify:f46` (008), `verify:f47` (009), `verify:f51` (011) y
`verify:f54` (013 y lo que monta F5.4 encima).

La comprobación a mano en el SQL Editor —RLS activado en cada tabla, el
recuento de políticas, el trigger de registro, Storage, y las pruebas de RLS en
los dos sentidos— está en
[03b_VERIFICACION_SQL.md](03b_VERIFICACION_SQL.md).


## Limitaciones conocidas

Ninguna bloquea la demo. Las tachadas están resueltas y se conservan por el
razonamiento; las demás siguen abiertas en el backlog de [plan.md](plan.md).

1. ~~**No hay `account_type` en `profiles`.**~~ **Resuelto en F1.3, y no con una
   columna:** `profiles` representa **personas** y nada más. Empresas e
   iniciativas son entidades propias, con su tabla desde F2.1. Ver la decisión
   en el [archivo de notas, F1.3](notas-archivo-f0-f2.md#2026-09-18--f13-perfiles-completos-y-seguimiento).
2. ~~**No hay `category` en `posts`.**~~ **Resuelto en F1.4, y tampoco con una
   columna:** la clasificación temática de una publicación son sus `hashtags`,
   libres y escritos por quien publica. Las categorías ambientales
   estructuradas pertenecen a las entidades y a las capas del mapa, no al
   contenido social. Ver la decisión en el
   [archivo de notas, F1.4](notas-archivo-f0-f2.md#2026-09-18--f14-composición-de-publicaciones).
3. ~~**`verified` es escribible por su dueño.**~~ **Resuelto con la `010`**
   (aplicada el 2026-11-15): un trigger la congela para todo rol que no sea
   `service_role`, así que la insignia solo se pone desde el servidor. El flujo de verificación (quién la pide y
   quién la concede) sigue en el backlog.
4. ~~**`likes` no es la valoración comunitaria.**~~ **Resuelto en F2.1/F2.4:**
   `likes` sigue siendo el "me gusta" de una publicación, y la valoración de la
   visión es `entity_ratings` —de 1 a 5 con comentario, una por persona y
   entidad— con su media en `entity_rating_summary`. Se valora desde el perfil
   ambiental de la entidad.
5. **`location` de `profiles` sigue siendo texto libre.** `entities` sí tiene
   `lat`/`lng`; para consultas por área con volumen haría falta PostGIS, pero
   con un índice normal basta para la demo.
6. **Las entidades no tienen imagen.** `cover_image_url` es nulo en todo el
   seed: no se enlazan fotos de terceros y todavía no hay imágenes propias. La
   portada del perfil ambiental es un degradado del color de la categoría con
   su icono (F2.4).
7. **El seed no trae valoraciones.** `entity_ratings` referencia a `profiles`,
   así que una valoración necesita una persona real detrás. Por eso las fichas
   dicen "Nuevo" o "Sé el primero en valorar" en vez de un 0,0.
