/** "Reiki Nível 1: Cura Energética" -> "reiki-nivel-1-cura-energetica" */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const RESERVED = new Set(["admin", "api", "_next", "health", "tracker.js", "favicon.ico", "r"]);

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= 80 && !RESERVED.has(slug);
}
