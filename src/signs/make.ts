export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inner: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (name) element.className = name;
  element.append(...inner);
  return element;
}

export function drawing(name: string, drawn: string): HTMLElement {
  const element = make("i", name);
  element.innerHTML = drawn;
  return element;
}

export function write(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

export function mark(element: Element, name: string, on: boolean): void {
  if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
}

const worn = new WeakMap<ElementCSSInlineStyle, Map<string, string>>();

export function wear(element: ElementCSSInlineStyle, name: string, value: string): void {
  let kept = worn.get(element);
  if (!kept) {
    kept = new Map();
    worn.set(element, kept);
  }
  if (kept.get(name) === value) return;
  kept.set(name, value);
  element.style.setProperty(name, value);
}

export function minutes(secs: number): string {
  const left = Math.max(0, Math.floor(secs));
  return Math.floor(left / 60).toString() + ":" + (left % 60).toString().padStart(2, "0");
}

export function tons(mass: number): string {
  return Math.round(mass).toLocaleString("ja-JP");
}
