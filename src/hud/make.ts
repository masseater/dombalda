export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inner: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = name;
  element.append(...inner);
  return element;
}

export function write(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

export function mark(element: HTMLElement, name: string, on: boolean): void {
  if (element.classList.contains(name) !== on) element.classList.toggle(name, on);
}

export function yen(amount: number): string {
  return "¥" + Math.round(amount).toLocaleString("ja-JP");
}
