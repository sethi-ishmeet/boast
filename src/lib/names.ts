// "Ingrid Pereira" -> "Ingrid P."
export function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last[0]}.` : (first ?? "");
}
