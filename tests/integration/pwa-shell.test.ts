// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mountApp, type AppHandle } from '../../src/main';
import {
  PWA_UPDATE_TEXT,
  type PwaNavigatorLike,
  type PwaRegister,
  type PwaRegisterOptions,
} from '../../src/ui/pwa';

let root: HTMLElement;
let app: AppHandle | undefined;

function createRegistrar(): {
  register: PwaRegister;
  readonly options: PwaRegisterOptions | undefined;
  update: ReturnType<typeof vi.fn>;
} {
  let captured: PwaRegisterOptions | undefined;
  const update = vi.fn(async (_reloadPage?: boolean) => undefined);
  const register: PwaRegister = (options) => {
    captured = options;
    return update;
  };
  return {
    register,
    get options() {
      return captured;
    },
    update,
  };
}

function mountWithPwa(
  registrar: ReturnType<typeof createRegistrar>,
  navigatorLike: PwaNavigatorLike,
  secureContext = true,
): AppHandle {
  app = mountApp(root, {
    pwa: {
      loadRegister: async () => registrar.register,
      navigator: navigatorLike,
      secureContext,
      eventTarget: window,
    },
  });
  return app;
}

function text(id: string): string {
  return (document.getElementById(id)?.textContent ?? '').trim();
}

function banner(): HTMLElement {
  return document.getElementById('pwa-update') as HTMLElement;
}

function updateButton(): HTMLButtonElement {
  return banner().querySelector('.update-action') as HTMLButtonElement;
}

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  localStorage.clear();
  root = document.getElementById('app') as HTMLElement;
});

afterEach(() => {
  app?.destroy();
  app = undefined;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('service-worker update banner', () => {
  it('stays hidden until an update is waiting and shows the exact terminal prompt', async () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });

    await vi.waitFor(() => expect(registrar.options).toBeDefined());

    expect(banner().hidden).toBe(true);
    expect(updateButton().textContent).toBe(PWA_UPDATE_TEXT);
    expect(PWA_UPDATE_TEXT).toBe('[ UPDATE AVAILABLE — CLICK TO RELOAD ]');

    registrar.options?.onNeedRefresh?.();

    expect(banner().hidden).toBe(false);
    expect(updateButton().getAttribute('aria-busy')).toBeNull();
  });

  it('activates the waiting worker only after user activation and never clears active input', async () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });
    await vi.waitFor(() => expect(registrar.options).toBeDefined());

    const input = document.getElementById('jsonIn') as HTMLTextAreaElement;
    input.value = '{"unsaved":true}';

    registrar.options?.onNeedRefresh?.();
    expect(registrar.update).not.toHaveBeenCalled();

    updateButton().click();
    updateButton().click();

    expect(registrar.update).toHaveBeenCalledTimes(1);
    expect(registrar.update).toHaveBeenCalledWith(true);
    expect(input.value).toBe('{"unsaved":true}');
    expect(updateButton().disabled).toBe(true);
    expect(updateButton().getAttribute('aria-busy')).toBe('true');
  });

  it('reports update failures and restores the update control', async () => {
    const registrar = createRegistrar();
    registrar.update.mockRejectedValueOnce(new Error('update failed'));
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });
    await vi.waitFor(() => expect(registrar.options).toBeDefined());

    registrar.options?.onNeedRefresh?.();
    expect(banner().hidden).toBe(false);

    updateButton().click();

    expect(registrar.update).toHaveBeenCalledTimes(1);
    expect(registrar.update).toHaveBeenCalledWith(true);
    expect(updateButton().disabled).toBe(true);
    expect(updateButton().getAttribute('aria-busy')).toBe('true');

    await vi.waitFor(() => expect(updateButton().disabled).toBe(false));

    expect(updateButton().getAttribute('aria-busy')).toBeNull();
    expect(text('status-sw')).toBe('update failed');
    expect(document.getElementById('status-sw')?.dataset.state).toBe('error');
    expect(banner().hidden).toBe(false);
  });
});

describe('network and offline-readiness status', () => {
  it('updates the network status from online/offline events inside the statusbar', () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });

    const network = document.getElementById('status-network') as HTMLElement;
    expect(network.closest('.statusbar')).not.toBeNull();
    expect(network.textContent).toBe('online');

    window.dispatchEvent(new Event('offline'));
    expect(network.textContent).toBe('offline');
    expect(network.dataset.state).toBe('offline');

    window.dispatchEvent(new Event('online'));
    expect(network.textContent).toBe('online');
  });

  it('removes network listeners when the shell is destroyed', () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });

    const network = document.getElementById('status-network') as HTMLElement;
    app?.destroy();
    app = undefined;

    window.dispatchEvent(new Event('offline'));
    expect(network.textContent).toBe('online');
  });

  it('distinguishes registration from actual offline readiness', async () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });

    await vi.waitFor(() => expect(registrar.options).toBeDefined());
    expect(text('status-sw')).toBe('registering');
    expect(text('pwa-foot')).toBe('offline cache: caching');

    registrar.options?.onRegisteredSW?.('/sw.js', undefined);
    expect(text('status-sw')).toBe('registered');
    expect(text('pwa-foot')).toBe('offline cache: caching');

    registrar.options?.onOfflineReady?.();
    expect(text('status-sw')).toBe('cached');
    expect(text('pwa-foot')).toBe('offline ready');
    expect(document.getElementById('pwa-foot')?.dataset.state).toBe('ready');
  });

  it('reports an already-controlled page as offline-ready without waiting for callbacks', () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, {
      onLine: true,
      serviceWorker: { controller: {} },
    });

    expect(text('status-sw')).toBe('cached');
    expect(text('pwa-foot')).toBe('offline ready');
  });

  it('reports registration failures without throwing', async () => {
    const registrar = createRegistrar();
    mountWithPwa(registrar, { onLine: true, serviceWorker: {} });
    await vi.waitFor(() => expect(registrar.options).toBeDefined());

    registrar.options?.onRegisterError?.(new Error('registration failed'));

    expect(text('status-sw')).toBe('error');
    expect(text('pwa-foot')).toBe('offline cache: failed');
  });
});

describe('unsupported and insecure environments', () => {
  it('degrades gracefully when navigator.serviceWorker is unavailable', async () => {
    const loadRegister = vi.fn(async () => createRegistrar().register);
    app = mountApp(root, {
      pwa: {
        loadRegister,
        navigator: { onLine: true },
        secureContext: true,
        eventTarget: window,
      },
    });

    expect(text('status-sw')).toBe('unavailable');
    expect(text('pwa-foot')).toBe('offline caching unavailable');
    expect(text('status-network')).toBe('online');
    expect(banner().hidden).toBe(true);

    await Promise.resolve();
    expect(loadRegister).not.toHaveBeenCalled();
  });

  it('skips registration outside a secure context', async () => {
    const loadRegister = vi.fn(async () => createRegistrar().register);
    app = mountApp(root, {
      pwa: {
        loadRegister,
        navigator: { onLine: true, serviceWorker: {} },
        secureContext: false,
        eventTarget: window,
      },
    });

    expect(text('status-sw')).toBe('secure context required');
    expect(text('pwa-foot')).toBe('offline caching unavailable');

    await Promise.resolve();
    expect(loadRegister).not.toHaveBeenCalled();
  });
});
