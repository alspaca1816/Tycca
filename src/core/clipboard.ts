export interface ClipboardController {
  copy(text: string, toastMessage?: string): void;
  showToast(message: string): void;
  dispose(): void;
}

export interface ClipboardDependencies {
  document?: Document;
  navigator?: Navigator;
  toastDuration?: number;
}

export function fallbackCopy(text: string, documentRef: Document = document): boolean {
  if (!documentRef.body) return false;

  const textarea = documentRef.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  documentRef.body.appendChild(textarea);

  try {
    textarea.select();
    if (typeof documentRef.execCommand !== 'function') return false;
    return documentRef.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

/**
 * Creates the shared copy/toast controller. Clipboard failures are handled by
 * falling back to a hidden textarea, matching the baseline behaviour.
 */
export function createClipboard(
  toastElement: HTMLElement,
  dependencies: ClipboardDependencies = {},
): ClipboardController {
  const documentRef = dependencies.document ?? document;
  const navigatorRef = dependencies.navigator
    ?? (typeof navigator === 'undefined' ? undefined : navigator);
  const toastDuration = dependencies.toastDuration ?? 1400;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const showToast = (message: string): void => {
    toastElement.textContent = message;
    toastElement.classList.add('show');
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      toastElement.classList.remove('show');
      timer = undefined;
    }, toastDuration);
  };

  const copy = (text: string, toastMessage = 'Copied ✓'): void => {
    if (!text || text === '—') return;

    const done = (): void => showToast(toastMessage);
    let clipboard: Clipboard | undefined;
    try {
      clipboard = navigatorRef?.clipboard;
    } catch {
      clipboard = undefined;
    }

    if (clipboard && typeof clipboard.writeText === 'function') {
      try {
        void clipboard.writeText(text).then(done, () => {
          fallbackCopy(text, documentRef);
          done();
        });
        return;
      } catch {
        // Fall through to the legacy copy path.
      }
    }

    fallbackCopy(text, documentRef);
    done();
  };

  const dispose = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    toastElement.classList.remove('show');
  };

  return { copy, showToast, dispose };
}
