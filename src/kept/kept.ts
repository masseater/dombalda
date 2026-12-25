const PREFIX = "dombalda.";

export function recalled(name: string): string | undefined {
  try {
    return localStorage.getItem(PREFIX + name) ?? undefined;
  } catch {
    return undefined;
  }
}

export function keep(name: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch {
    return;
  }
}

export function chosen<T extends string>(name: string, among: readonly T[], first: T): T {
  const kept = recalled(name);
  return among.find((each) => each === kept) ?? first;
}
