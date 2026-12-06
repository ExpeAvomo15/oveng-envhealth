import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Import directo del archivo de color, no del barrel `@/theme`: este documento
// se renderiza en el servidor durante el export estático y no debe arrastrar
// react-native al HTML shell.
import { colors } from '@/theme/colors';

/**
 * Documento HTML de la build web (solo web; en nativo no se usa).
 * Fija idioma, viewport y el fondo del design system para que no haya un
 * destello blanco antes de que monte la app.
 */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta
          name="description"
          content="Red social ambiental que conecta personas, empresas e iniciativas verdes."
        />
        <title>OVENG EnvHealth</title>

        {/*
          Vista previa de un enlace en WhatsApp, Telegram o X (F4.7). Genérica
          para toda la app: los rastreadores no ejecutan JavaScript, y en Pages
          una publicación entra por el 404.html, así que no hay HTML propio por
          ruta donde poner su título y su foto. Eso llega con un servidor
          (notas, F4.7). Van también en public/404.html.
          F5.5: la imagen es el lockup de OVENG a 1200×630 (la proporción que
          piden WhatsApp, X y Facebook), en vez del icono cuadrado.
        */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="OVENG EnvHealth" />
        <meta property="og:title" content="OVENG EnvHealth · la red social ambiental" />
        <meta property="og:description" content={SHARE_DESCRIPTION} />
        <meta property="og:url" content={`${SITE_URL}/`} />
        <meta property="og:image" content={`${SITE_URL}/og-oveng.png`} />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Logo de OVENG: la tortuga-O y el nombre, en verde" />
        <meta property="og:locale" content="es_ES" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="OVENG EnvHealth · la red social ambiental" />
        <meta name="twitter:description" content={SHARE_DESCRIPTION} />
        <meta name="twitter:image" content={`${SITE_URL}/og-oveng.png`} />

        {/*
          La webapp instalable (F6.2). Van también, iguales, en public/404.html.
          - theme-color blanco: la barra del sistema continúa la cabecera blanca
            de F5.3 (la interfaz no decora; el verde se queda en el icono).
          - Icono táctil: la tortuga-O blanca sobre verde, opaca (iOS rellena de
            negro lo transparente), el mismo que el maskable de Android.
          - iOS: abre a pantalla completa, barra de estado con texto oscuro
            sobre blanco y «OVENG» bajo el icono.
        */}
        <meta name="theme-color" content={colors.background} />
        <link rel="manifest" href={`${BASE_PATH}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href={`${BASE_PATH}/apple-touch-icon.png`} />
        <meta name="application-name" content="OVENG" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="OVENG" />

        {/*
          Recupera la ruta que guardó public/404.html antes de que el router
          lea la URL. Sin esto, un enlace profundo recargado en GitHub Pages
          aterrizaría en la raíz.
        */}
        <script dangerouslySetInnerHTML={{ __html: restoreDeepLink }} />

        {/* Evita que el scroll del body compita con el de la app. */}
        <ScrollViewStyleReset />

        <style dangerouslySetInnerHTML={{ __html: backgroundStyle }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

/**
 * Subpath de GitHub Pages. Va a juego con `experiments.baseUrl` de app.json, con
 * `public/404.html` y con `start_url` de `public/manifest.webmanifest`: los
 * cuatro están atados al nombre del repositorio.
 */
const BASE_PATH = '/oveng-envhealth';

/** Dónde vive la demo: las etiquetas OG necesitan URLs absolutas. */
const SITE_URL = `https://expeavomo15.github.io${BASE_PATH}`;

const SHARE_DESCRIPTION =
  'Cómo está el aire, el agua y la naturaleza donde vives, y quién está haciendo algo por cuidarlos.';

const backgroundStyle = `
body {
  background-color: ${colors.background};
}
`;

/**
 * Contraparte de `public/404.html`: convierte `/oveng-envhealth/?/mapa` de
 * vuelta en `/oveng-envhealth/mapa` sin recargar. Va en el <head> para que se
 * ejecute antes de que hidrate la app.
 */
const restoreDeepLink = `
(function (l) {
  if (l.search[1] === '/') {
    var decoded = l.search
      .slice(1)
      .split('&')
      .map(function (part) { return part.replace(/~and~/g, '&'); })
      .join('?');
    window.history.replaceState(null, '', l.pathname.slice(0, -1) + decoded + l.hash);
  }
})(window.location);
`;
