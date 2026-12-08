import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * La webapp como app instalable (F6.2): service worker, aviso de versión
 * nueva, conexión e invitación a instalar.
 *
 * **Solo web, y solo en el build publicado.** En nativo todo esto no existe y
 * las funciones no hacen nada; en desarrollo (`expo start`) no se registra el
 * service worker, para que una carcasa en caché no esconda los cambios.
 *
 * Un único almacén con suscriptores (`useSyncExternalStore`): el aviso de
 * versión, la pantalla sin conexión y la invitación leen lo mismo sin que el
 * layout raíz tenga que repartirlo.
 *
 * ## Lo que hace el service worker (`scripts/build-sw.mjs`)
 *
 * Precachea la carcasa (index, bundle, fuentes, iconos) y **nunca** toca nada
 * fuera de su origen: Supabase, Open-Meteo, GBIF, las teselas y Realtime van
 * siempre a la red. El HTML va **red primero**, así que una recarga con red
 * trae siempre la versión publicada aunque el service worker viejo siga
 * activo: el aviso de versión es para la pestaña que ya está abierta.
 */

/**
 * Subpath de GitHub Pages. Atado al nombre del repositorio, como
 * `experiments.baseUrl` de app.json, `public/404.html`, `+html.tsx` y el
 * `start_url` del manifest.
 */
export const PWA_BASE = '/oveng-envhealth/';

/** El evento que Chrome emite cuando la web se puede instalar. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type PwaState = {
  /** Hay un service worker nuevo esperando: se ofrece «Actualizar». */
  updateReady: boolean;
  /** Sin red (lo que dice el navegador). */
  offline: boolean;
  /** La app arrancó sin red: al volver, se recarga entera para ponerse al día. */
  bootedOffline: boolean;
  /** Abierta como app instalada (pantalla de inicio), no en el navegador. */
  standalone: boolean;
  /** Chrome/Android: se puede ofrecer el diálogo propio de instalar. */
  canPrompt: boolean;
};

const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';

let state: PwaState = {
  updateReady: false,
  offline: false,
  bootedOffline: false,
  standalone: false,
  canPrompt: false,
};
const listeners = new Set<() => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let registration: ServiceWorkerRegistration | null = null;
let reloadRequested = false;

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const SERVER_STATE = state;

/** El estado de la PWA, reactivo. En nativo y en el render estático, todo en falso. */
export function usePwa(): PwaState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
}

function detectStandalone(): boolean {
  if (!isWeb) return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

// --- Escuchas que tienen que existir antes de que monte React -----------------
//
// Chrome emite `beforeinstallprompt` muy pronto, a veces antes de que pinte la
// primera pantalla: si la escucha la pusiera un componente, se perdería.
if (isWeb) {
  const offline = window.navigator.onLine === false;
  state = { ...state, offline, bootedOffline: offline, standalone: detectStandalone() };

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    set({ canPrompt: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    set({ canPrompt: false });
  });
  window.addEventListener('offline', () => set({ offline: true }));
  window.addEventListener('online', () => {
    // Si arrancó sin red, lo que hay en pantalla es una carcasa vacía: se
    // recarga para ponerse al día. Si la red solo parpadeó, se quita el aviso
    // y lo escrito a medias sigue donde estaba.
    if (state.bootedOffline) window.location.reload();
    else set({ offline: false });
  });
}

/**
 * Registra el service worker. Lo llama una vez el layout raíz.
 *
 * `updateViaCache: 'none'`: Pages sirve todo con 10 minutos de caché HTTP, y
 * sin esto el navegador podría tardar en ver un `sw.js` nuevo.
 */
export function registerServiceWorker(): void {
  if (!isWeb || __DEV__ || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;

  sw.addEventListener('controllerchange', () => {
    // Solo si lo pidió la persona («Actualizar»). El primer registro también
    // cambia de controlador (clients.claim), y ahí no hay que recargar.
    if (reloadRequested) window.location.reload();
  });

  const watch = (reg: ServiceWorkerRegistration) => {
    registration = reg;
    // Ya había uno nuevo esperando de una visita anterior.
    if (reg.waiting && sw.controller) set({ updateReady: true });
    reg.addEventListener('updatefound', () => {
      const incoming = reg.installing;
      incoming?.addEventListener('statechange', () => {
        // Instalado y con otro controlando la página: es una versión nueva,
        // no la primera instalación.
        if (incoming.state === 'installed' && sw.controller) set({ updateReady: true });
      });
    });
    // Al volver a la app (cambiar de pestaña, desbloquear el móvil) se mira si
    // hay versión nueva: una PWA abierta días no recarga nunca por sí sola.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void reg.update().catch(() => {});
    });
  };

  const start = () => {
    sw.register(`${PWA_BASE}sw.js`, { scope: PWA_BASE, updateViaCache: 'none' })
      .then(watch)
      // Sin `sw.js` (un export sin `build-sw`) la app sigue igual, sin caché.
      .catch(() => {});
  };
  // Después de cargar: precachear no compite con la primera pintura.
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

/**
 * Vuelve a leer la red al montar. El primer render se hidrata con el estado
 * del HTML estático («con red»), y según cuándo hidrate React podía quedarse
 * con él aunque la app hubiera arrancado sin red.
 */
export function syncConnection(): void {
  if (!isWeb) return;
  const offline = window.navigator.onLine === false;
  // Siempre `set`, aunque el valor no cambie: un objeto nuevo obliga a pintar
  // otra vez a quien se quedó con la instantánea de la hidratación.
  set({ offline, bootedOffline: state.bootedOffline || offline, standalone: detectStandalone() });
}

/** «Actualizar»: activa la versión que espera y recarga una vez. */
export function applyUpdate(): void {
  if (!isWeb) return;
  reloadRequested = true;
  const waiting = registration?.waiting;
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  else window.location.reload();
}

/** Comprobar la red a mano («Reintentar»): recarga si ha vuelto. */
export async function retryConnection(): Promise<boolean> {
  if (!isWeb) return true;
  if (window.navigator.onLine === false) return false;
  try {
    // `sw.js` es del propio sitio y el service worker no lo guarda ni lo
    // responde: si contesta, es la red de verdad (el manifest lo daría la caché).
    const response = await fetch(`${PWA_BASE}sw.js?ping=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return false;
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Abre el diálogo de instalar de Chrome. `accepted`/`dismissed` según la
 * persona; `unavailable` si Chrome no lo ofreció (o falló al abrirlo): quien
 * llama enseña entonces los pasos a mano, nunca un toque que no hace nada.
 *
 * `prompt()` se llama antes de cualquier `await`: Chrome solo lo acepta dentro
 * del gesto.
 */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferredPrompt;
  if (!event) return 'unavailable';
  deferredPrompt = null;
  set({ canPrompt: false });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome;
  } catch {
    return 'unavailable';
  }
}

/**
 * Qué invitación cabe aquí (F6.2b). Cada una tiene una acción al tocarla:
 *
 * - `android`: Chrome u otro navegador de Android. Con el evento de Chrome,
 *   su diálogo; sin él (ya rechazado, ya instalada, otro navegador), los pasos
 *   del menú ⋮.
 * - `android-inapp`: dentro de Instagram, Facebook, WhatsApp…: no se puede
 *   instalar; «Abrir en Chrome».
 * - `ios`: Safari de iPhone o iPad. Instalar es un gesto de Safari y la hoja
 *   con los pasos **es** la acción.
 * - `ios-other`: Chrome, Firefox o el navegador de otra app en iPhone: «Abre
 *   este enlace en Safari».
 * - `desktop`: Chrome de escritorio, solo si ofreció instalar.
 * - `null`: ya instalada, nativo, o un escritorio sin nada que ofrecer.
 */
export type InstallPlatform = 'android' | 'android-inapp' | 'ios' | 'ios-other' | 'desktop' | null;

export function installPlatform(pwa: PwaState): InstallPlatform {
  if (!isWeb || pwa.standalone) return null;
  const ua = window.navigator.userAgent;
  if (isIos()) return isInAppBrowser(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/.test(ua) ? 'ios-other' : 'ios';
  if (/Android/.test(ua)) return isInAppBrowser(ua) || /; wv\)/.test(ua) ? 'android-inapp' : 'android';
  return pwa.canPrompt ? 'desktop' : null;
}

/** iPhone, iPod o iPad (que desde iPadOS 13 dice ser un Mac con pantalla táctil). */
export function isIos(): boolean {
  if (!isWeb) return false;
  const { userAgent, maxTouchPoints } = window.navigator;
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/** Navegadores dentro de otra app: no ofrecen instalar. */
function isInAppBrowser(ua: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|GSA\/|TikTok|musical_ly|Snapchat/.test(ua);
}

/**
 * Enlace que abre la página en Chrome desde el navegador de otra app en
 * Android (`intent:`). Si Chrome no está, Android abre la tienda o lo ignora:
 * por eso va siempre junto a «Copiar enlace».
 */
export function chromeIntentUrl(href: string): string {
  const url = new URL(href);
  return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;end`;
}

/** Si el navegador dice ser un móvil: cambia el texto de la invitación. */
export function isMobile(): boolean {
  return isWeb && /Android|iPhone|iPad|iPod|Mobile/.test(window.navigator.userAgent);
}
