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

export function button(
  name: string,
  press: () => void,
  ...inner: (Node | string)[]
): HTMLButtonElement {
  const made = make("button", name, ...inner);
  made.type = "button";
  made.addEventListener("click", press);
  return made;
}

export function write(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

export function mark(element: Element, name: string, on: boolean): void {
  if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
}

export function label(element: HTMLElement | SVGElement, name: string, value: string): void {
  if (element.dataset[name] !== value) element.dataset[name] = value;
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

export function yen(amount: number): string {
  return "¥" + Math.round(amount).toLocaleString("ja-JP");
}

export function minutes(secs: number): string {
  const left = Math.max(0, Math.floor(secs));
  return Math.floor(left / 60).toString() + ":" + (left % 60).toString().padStart(2, "0");
}
