export type OutputVariant = 'idle' | 'ok' | 'err';

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function appendTermHeader(
  container: HTMLElement,
  title: string,
  subtitle: string,
  headingId?: string,
): HTMLDivElement {
  const header = createElement('div', 'term-head');
  if (headingId) header.id = headingId;
  const strong = createElement('b', undefined, title);
  header.append(strong, document.createTextNode(` — ${subtitle}`));
  container.append(header);
  return header;
}

export function appendDescription(container: HTMLElement, description: string): HTMLDivElement {
  const paragraph = createElement('div', 'desc', description);
  container.append(paragraph);
  return paragraph;
}

export interface TextFieldOptions {
  id: string;
  label: string;
  placeholder?: string;
}

export function appendTextArea(container: HTMLElement, options: TextFieldOptions): HTMLTextAreaElement {
  const label = createElement('label', 'prompt', options.label);
  label.htmlFor = options.id;
  const control = createElement('textarea');
  control.id = options.id;
  if (options.placeholder !== undefined) control.placeholder = options.placeholder;
  container.append(label, control);
  return control;
}

export function appendTextInput(container: HTMLElement, options: TextFieldOptions): HTMLInputElement {
  const label = createElement('label', 'prompt', options.label);
  label.htmlFor = options.id;
  const control = createElement('input');
  control.type = 'text';
  control.id = options.id;
  if (options.placeholder !== undefined) control.placeholder = options.placeholder;
  container.append(label, control);
  return control;
}

export function appendRow(container: HTMLElement): HTMLDivElement {
  const row = createElement('div', 'row');
  container.append(row);
  return row;
}

export interface ButtonOptions {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'ghost';
  id?: string;
}

export function appendButton(container: HTMLElement, options: ButtonOptions): HTMLButtonElement {
  const button = createElement('button', options.variant === 'ghost' ? 'btn ghost' : 'btn', options.label);
  button.type = 'button';
  if (options.id) button.id = options.id;
  button.addEventListener('click', options.onClick);
  container.append(button);
  return button;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectOptions {
  id: string;
  ariaLabel: string;
  options: readonly SelectOption[];
  selected?: string;
}

export function appendSelect(container: HTMLElement, options: SelectOptions): HTMLSelectElement {
  const select = createElement('select');
  select.id = options.id;
  select.setAttribute('aria-label', options.ariaLabel);
  for (const item of options.options) {
    const option = createElement('option', undefined, item.label);
    option.value = item.value;
    option.selected = item.value === options.selected;
    select.append(option);
  }
  container.append(select);
  return select;
}

export function appendCopyButton(
  container: HTMLElement,
  ariaLabel: string,
  onCopy: () => void,
): HTMLButtonElement {
  const button = createElement('button', 'copy', 'copy');
  button.type = 'button';
  button.setAttribute('aria-label', ariaLabel);
  button.addEventListener('click', onCopy);
  container.append(button);
  return button;
}

export function appendOutputHead(
  container: HTMLElement,
  labelText: string,
  copy?: { ariaLabel: string; onCopy: () => void },
): HTMLDivElement {
  const head = createElement('div', 'out-head');
  const label = createElement('span', 'out-label', labelText);
  head.append(label);
  if (copy) appendCopyButton(head, copy.ariaLabel, copy.onCopy);
  container.append(head);
  return head;
}

export interface OutputOptions {
  id: string;
  initial?: string;
  className?: string;
  live?: 'polite' | 'off';
}

export function appendOutput(container: HTMLElement, options: OutputOptions): HTMLDivElement {
  const output = createElement('div', options.className ?? 'out', options.initial ?? '—');
  output.id = options.id;
  output.setAttribute('aria-live', options.live ?? 'polite');
  output.setAttribute('aria-atomic', 'true');
  output.setAttribute('role', 'status');
  container.append(output);
  return output;
}

export function setOutput(element: HTMLElement, text: string, variant: OutputVariant = 'ok'): void {
  element.textContent = text;
  element.className = 'out' + (variant === 'idle' ? '' : ` ${variant}`);
  element.setAttribute('role', variant === 'err' ? 'alert' : 'status');
  element.setAttribute('aria-live', 'polite');
  element.setAttribute('aria-atomic', 'true');
}

export function resetOutput(element: HTMLElement): void {
  setOutput(element, '—', 'idle');
}

/** Mirrors the baseline JSON input handler: only stale status text is cleared. */
export function clearOutputIfStale(element: HTMLElement): void {
  if (element.className !== 'out') resetOutput(element);
}

export function appendBanner(container: HTMLElement, text: string): HTMLDivElement {
  const banner = createElement('div', 'banner', text);
  banner.setAttribute('role', 'note');
  container.append(banner);
  return banner;
}
