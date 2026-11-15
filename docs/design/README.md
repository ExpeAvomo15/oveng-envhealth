# Sistema visual de OVENG

**Fuente de verdad visual desde F5.3** (noviembre de 2026): el sistema de
Instagram, en verde OVENG. Los tokens viven en `src/theme/` y ninguna pantalla
define colores, tamaños ni radios propios.

Las dos infografías de esta carpeta (`Infografia_Oveng_1.jpg` y
`Infografia_Oveng_2.jpeg`) pasan a ser **históricas**: fijaron la paleta y la
estructura de las pantallas de F0–F2, y siguen valiendo como referencia de
**qué** enseña cada pantalla (secciones, datos, capas), no de **cómo** se
pinta. Donde digan otra cosa que este documento —fondo gris, cards de 16 px
con sombra, botones en píldora—, manda este documento. La marca
(`brand/`) no cambia.

---

## Regla 1 — La interfaz no decora

Instagram es **blanco plano**: sin texturas, sin sombras, sin degradados en la
interfaz. La jerarquía se hace con **hairlines de 1 px, espacio en blanco y
tipografía**. El contenido —fotos, el mapa, el color de una categoría
ambiental— es el único color grande.

En la práctica:

- **Nada de sombra** en cards, filas, módulos ni botones. Solo lo que **flota**
  sobre otra cosa —la tarjeta y los controles del mapa, un toast, una hoja, un
  menú— lleva la sombra difusa mínima de `shadows.floating`.
- **Nada de fondo gris** tras el contenido. Página y superficies son `#FFFFFF`.
- **Nada de degradados.** La portada de una ficha sin foto es gris plano con
  el glifo de su categoría.
- **Nada de tintes de color** de fondo en módulos, badges o iconos. El tono de
  algo (aviso, verde, categoría) va en el icono o en una franja, no en un
  relleno.
- **Ningún emoji como icono de interfaz.** Iconos outline de un solo set.
  *Excepción documentada:* las marcas de procedencia 🛰️ 📡 📋 del dato vivo
  (@docs/08_DATOS_EN_VIVO.md), que son una regla de marca anterior y la
  comprueban las verificaciones. Se revisan aparte (ver notas).

## Tokens

### Color (`src/theme/colors.ts`)

| Token | Valor | Uso |
| ----- | ----- | --- |
| `background` / `surface` | `#FFFFFF` | Página y superficies. |
| `surfaceMuted` | `#EFEFEF` | Buscador, botón secundario, chip inactivo, burbuja recibida, esqueletos. |
| `border` | `#DBDBDB` | La única línea: hairline de 1 px. |
| `text` | `#262626` | Texto primario. |
| `textSecondary` / `textMuted` | `#737373` | Tiempos, contadores, metadatos, procedencia. |
| `textDisabled` | `#C7C7C7` | Deshabilitado y placeholder. |
| `iconPrimary` | `#262626` | Iconos en reposo: monocromos. |
| `icon` | `#8E8E8E` | Lupa del buscador, chevrons, iconos secundarios. **Solo glifos.** |
| `accent` | `#2E7D32` | El verde OVENG en el papel del azul de Instagram: enlaces, botón primario, estado activo, no leídos. |
| `like` | `#ED4956` | Corazón activo, el rojo de Instagram tal cual. Solo icono. |
| `danger` | `#C62828` | Error. |
| `info`, `warning`, `warningText` | azul, amarillo, ámbar | **Color de dato** (categorías, capas, estrellas), nunca decoración. |

**Por qué el gris secundario es `#737373` y no `#8E8E8E`:** el encargo pedía
`#8E8E8E` para tiempos y metadatos, pero sobre blanco da **3,3:1** y no pasa AA
en texto normal (F5.0 dejó la app en AA). `#737373` da 4,7:1 y es el gris que
usa hoy Instagram para ese texto. `#8E8E8E` se queda para iconos (3:1).

### Contraste medido (WCAG AA)

| Par | Ratio | |
| --- | ----- | - |
| `text` sobre blanco | 15,1:1 | ✓ |
| `textSecondary` sobre blanco | 4,7:1 | ✓ |
| `accent` sobre blanco (enlaces, texto activo) | 5,1:1 | ✓ |
| blanco sobre `accent` (botón primario) | 5,1:1 | ✓ |
| `text` sobre `surfaceMuted` (botón secundario, chips) | 13,2:1 | ✓ |
| `accent` sobre `surfaceMuted` | 4,46:1 | ✗ por poco: **no se usa**; ahí el texto va en `text` |
| `icon` sobre blanco | 3,3:1 | ✓ solo iconos |
| `like` sobre blanco | 3,7:1 | ✓ solo icono |

### Tipografía (`src/theme/typography.ts`)

**La fuente del sistema**, como Instagram: `-apple-system, BlinkMacSystemFont,
"Segoe UI", Roboto, Helvetica, Arial, sans-serif`. Sin webfont: Inter se
retiró en F5.3 (ni descarga ni salto de forma al cargar).

| Variante | Tamaño | Peso | Uso |
| -------- | ------ | ---- | --- |
| `display` | 22/28 | 700 | Cabecera de pantalla (Buscar, Mensajes), nombre de usuario arriba del perfil. |
| `title` | 16/20 | 600 | Título de pantalla o sección, cifras del perfil. |
| `subtitle` | 14/18 | 600 | Nombre de usuario, cabecera de módulo. |
| `body` | 14/18 | 400 | Cuerpo. **La base.** |
| `bodyStrong` | 14/18 | 600 | Botones, "X Me gusta". |
| `caption` | 12/16 | 400 | Secundario. |
| `label` / `captionStrong` | 12/16 | 600 | Badges, chips pequeños. |
| `micro` | 11/14 | 400 | Procedencia, contadores diminutos. |
| `timestamp` | 10/12 | 400 | El tiempo bajo una publicación, en mayúsculas. |

Semibold para nombres y botones; nunca bold pesado salvo `display`.

### Iconos

**Ionicons** (ya en el proyecto con `@expo/vector-icons`): tiene la pareja
outline/relleno de cada icono, así que no hizo falta añadir Lucide. Outline de
24 px y trazo fino, monocromos en `iconPrimary`; la versión rellena **solo para
el estado activo** (corazón dado, pestaña actual).

### Radios (`src/theme/radius.ts`)

- **0** en todo lo que va a sangre: publicaciones del feed, filas, módulos.
- **8** (`sm`, y `md`/`lg` como alias) en botones, campos, chips, miniaturas y
  en lo que flota (tarjeta del mapa, toast).
- **12** (`xl`) arriba en las hojas inferiores.
- **Circular** en avatares y en el buscador (píldora).

### Botones (`Button`)

- **Primario:** verde lleno, texto blanco 14 semibold, radio 8, de 32 a 44 de
  alto (`sm` 32, `md` 36, `lg` 44).
- **Secundario** (`secondary` y `tonal`, que son el mismo): `#EFEFEF` con texto
  `#262626`.
- **Enlace de acción** (`ghost`): texto verde semibold, sin fondo ni subrayado.
- **Deshabilitado:** el mismo botón al 40 % de opacidad.

## Pantalla a pantalla

1. **Barra superior** (Inicio): blanca, hairline debajo, la marca a la
   izquierda y la campana y el bocadillo outline a la derecha, con su número en
   un círculo verde. El avatar ya no está: el perfil es la quinta pestaña.
2. **Barra inferior:** blanca, hairline arriba, **cinco iconos sin etiquetas**;
   el activo relleno y en negro; Crear es un "+" dentro de un cuadrado
   redondeado con contorno. Sustituye la decisión de F0.2c (etiquetas y disco
   verde). Cada pestaña conserva su nombre accesible.
3. **Feed:** publicaciones a sangre, sin línea entre ellas. Cabecera con avatar
   de 32, nombre en semibold y el lugar debajo; foto cuadrada a todo el ancho;
   corazón, comentario y avión de papel a la izquierda; "X Me gusta"; pie
   "nombre texto"; "Ver los N comentarios" en gris; el tiempo en 10 px y
   mayúsculas. Sin foto, el texto va arriba, solo. Los módulos ambientales
   (datos de zona, destacado, iniciativas cerca) son blancos con hairlines.
4. **Buscar:** buscador en píldora `#EFEFEF` con la lupa gris; chips de radio
   8, el activo negro con texto blanco; resultados en filas.
5. **Perfil:** avatar de 86 a la izquierda, tres cifras en fila (número arriba,
   etiqueta gris de 12 debajo), nombre y bio en 14, botones a lo ancho —"Editar
   perfil" gris; "Seguir" verde y "Mensaje" gris—, pestañas de iconos y
   **rejilla de tres columnas** con 2 px entre celdas.
6. **Chat:** el de F4.6b con los tokens nuevos: burbujas propias verdes,
   recibidas `#EFEFEF`, fondo blanco.
7. **Mapa, Turismo Verde, Empleo, fichas:** conservan su estructura —son el
   diferencial— con los tokens: blanco, hairlines, iconos outline, botones y
   chips nuevos, cero sombras salvo lo que flota sobre el mapa.
8. **Estados:** esqueletos `#EFEFEF` pulsando (feed y rejilla del perfil); los
   vacíos, centrados con un icono outline grande dentro de un círculo con
   contorno, como Instagram. Tirar para refrescar en nativo; botón en web.

## Modo oscuro

**No existe** en la app (solo modo claro desde F0.2), así que F5.3 no lo
construye. Queda en el backlog con sus valores: negro `#000`, texto `#F5F5F5`,
hairlines `#262626` y el mismo verde.
