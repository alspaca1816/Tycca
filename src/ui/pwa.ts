import { createElement } from './components';

export const PWA_UPDATE_TEXT = '[ UPDATE AVAILABLE — CLICK TO RELOAD ]';

export type PwaStatusState = 'pending' | 'registered' | 'ready' | 'error' | 'unavailable';

export interface PwaServiceWorkerContainerLike {
  controller?: unknown;
  ready?: Promise<unknown>;
}

export interface PwaNavigatorLike {
  onLine?: boolean;
  serviceWorker?: PwaServiceWorkerContainerLike;
}

export interface PwaRegisterOptions {
  immediate?: boolean;
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
  onRegisteredSW?: (
    swScriptUrl: string,
    registration: ServiceWorkerRegistration | undefined,
  ) => void;
  onRegisterError?: (error: unknown) => void;
}

export type PwaRegister = (options?: PwaRegisterOptions) => (reloadPage?: boolean) => Promise<void>;

export interface PwaUiElements {
  banner: HTMLDivElement;
  updateButton: HTMLButtonElement;
  networkStatus: HTMLElement;
  swStatus: HTMLElement;
  offlineFoot: HTMLElement;
}

export interface PwaIntegration {
  loadRegister: () => Promise<PwaRegister>;
  navigator?: PwaNavigatorLike;
  secureContext?: boolean;
  eventTarget?: EventTarget;
}

export interface PwaController {
  destroy(): void;
}

/**
 * Builds the persistent PWA chrome. The banner stays hidden until a waiting
 * Service Worker reports an update; every status region is created with
 * textContent (never innerHTML).
 */
export function createPwaUi(): PwaUiElements {
  const banner = createElement('div', 'update-banner');
  banner.id = 'pwa-update';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('aria-atomic', 'true');

  const updateButton = createElement('button', 'update-action', PWA_UPDATE_TEXT);
  updateButton.type = 'button';
  banner.append(updateButton);

  const networkStatus = createElement('span', 'status-network', 'checking');
  networkStatus.id = 'status-network';
  networkStatus.setAttribute('role', 'status');
  networkStatus.setAttribute('aria-live', 'polite');

  const swStatus = createElement('span', 'status-sw', 'checking');
  swStatus.id = 'status-sw';
  swStatus.setAttribute('role', 'status');
  swStatus.setAttribute('aria-live', 'polite');

  const offlineFoot = createElement('span', 'pwa-foot', 'offline cache: checking');
  offlineFoot.id = 'pwa-foot';
  offlineFoot.setAttribute('aria-hidden', 'true');

  return { banner, updateButton, networkStatus, swStatus, offlineFoot };
}

function defaultNavigator(): PwaNavigatorLike | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator as PwaNavigatorLike);
}

function defaultSecureContext(): boolean {
  if (typeof window === 'undefined' || typeof window.isSecureContext !== 'boolean') {
    return true;
  }
  return window.isSecureContext;
}

/**
 * Connects the PWA chrome to a registration function. Support, secure-context,
 * registration, network, and true offline-readiness states are intentionally
 * distinct. No update is activated without a user click.
 */
export function connectPwa(elements: PwaUiElements, integration: PwaIntegration): PwaController {
  const nav = integration.navigator ?? defaultNavigator();
  const secureContext = integration.secureContext ?? defaultSecureContext();
  const eventTarget = integration.eventTarget ?? (typeof window === 'undefined' ? undefined : window);
  let destroyed = false;
  let offlineReady = false;
  let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | undefined;

  const setNetwork = (online: boolean): void => {
    elements.networkStatus.textContent = online ? 'online' : 'offline';
    elements.networkStatus.dataset.state = online ? 'online' : 'offline';
  };

  const setSw = (text: string, state: PwaStatusState): void => {
    elements.swStatus.textContent = text;
    elements.swStatus.dataset.state = state;
  };

  const setFoot = (text: string, ready = false): void => {
    elements.offlineFoot.textContent = text;
    elements.offlineFoot.dataset.state = ready ? 'ready' : 'pending';
  };

  const markOfflineReady = (): void => {
    if (destroyed) return;
    offlineReady = true;
    setSw('cached', 'ready');
    setFoot('offline ready', true);
  };

  const onNetworkEvent = (event: Event): void => {
    if (destroyed) return;
    setNetwork(event.type === 'online');
  };

  const onUpdateClick = (): void => {
    if (destroyed || elements.updateButton.disabled || !updateServiceWorker) return;
    elements.updateButton.disabled = true;
    elements.updateButton.setAttribute('aria-busy', 'true');
    void updateServiceWorker(true).catch(() => {
      if (destroyed) return;
      elements.updateButton.disabled = false;
      elements.updateButton.removeAttribute('aria-busy');
      setSw('update failed', 'error');
    });
  };

  setNetwork(nav?.onLine !== false);
  elements.updateButton.addEventListener('click', onUpdateClick);
  eventTarget?.addEventListener('online', onNetworkEvent);
  eventTarget?.addEventListener('offline', onNetworkEvent);

  const controller: PwaController = {
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      elements.updateButton.removeEventListener('click', onUpdateClick);
      eventTarget?.removeEventListener('online', onNetworkEvent);
      eventTarget?.removeEventListener('offline', onNetworkEvent);
    },
  };

  if (!nav?.serviceWorker) {
    setSw('unavailable', 'unavailable');
    setFoot('offline caching unavailable');
    return controller;
  }

  if (!secureContext) {
    setSw('secure context required', 'unavailable');
    setFoot('offline caching unavailable');
    return controller;
  }

  if (nav.serviceWorker.controller) {
    markOfflineReady();
  } else {
    setSw('registering', 'pending');
    setFoot('offline cache: caching');
  }

  const ready = nav.serviceWorker.ready;
  if (ready && typeof ready.then === 'function') {
    ready.then(
      () => {
        if (!offlineReady) markOfflineReady();
      },
      () => undefined,
    );
  }

  void integration
    .loadRegister()
    .then((register) => {
      if (destroyed) return;
      updateServiceWorker = register({
        immediate: true,
        onNeedRefresh: () => {
          if (!destroyed) elements.banner.hidden = false;
        },
        onOfflineReady: markOfflineReady,
        onRegisteredSW: () => {
          if (!destroyed && !offlineReady) {
            setSw('registered', 'registered');
            setFoot('offline cache: caching');
          }
        },
        onRegisterError: () => {
          if (destroyed) return;
          setSw('error', 'error');
          setFoot('offline cache: failed');
        },
      });
    })
    .catch(() => {
      if (destroyed) return;
      setSw('unavailable', 'unavailable');
      setFoot('offline caching unavailable');
    });

  return controller;
}
