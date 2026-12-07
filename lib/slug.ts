import { randomInt } from "node:crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function randomSuffix(n = 6) {
  let out = "";
  for (let i = 0; i < n; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** <first-name>-<last-name>-<role>-<6 random chars>. `taken` is mutated so slugs in one batch never collide. */
export function makeSlug(name: string, role: string, taken: Set<string>) {
  const parts = name.trim().split(/\s+/);
  const first = slugify(parts[0] ?? "");
  const last = parts.length > 1 ? slugify(parts[parts.length - 1]) : "";
  const base = [first || "candidate", last, slugify(role) || "role"].filter(Boolean).join("-").slice(0, 80);
  for (;;) {
    const slug = `${base}-${randomSuffix()}`;
    if (!taken.has(slug)) {
      taken.add(slug);
      return slug;
    }
  }
}
