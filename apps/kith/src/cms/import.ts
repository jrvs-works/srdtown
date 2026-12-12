import { HOME_CIRCLE } from "../circles/index.ts";
import { db, schema } from "../db/index.ts";
import type { Env } from "../env.ts";
import { CMS_ORIGIN, MEDIA_KEY, cmsConfigured, fetchAll, resetCmsCache } from "./client.ts";
import { mediaUrl } from "./content.ts";

/** Every collection Kith reads from EmDash (cms/seed/seed.json). */
export const COLLECTIONS = ["games", "characters", "pages", "links", "sections"] as const;

export interface WordsImport {
  /** Entries copied into `words`, by collection. */
  entries: Record<string, number>;
  /** Media the words name: already in R2, copied into it now, or not found anywhere. */
  media: { kept: number; copied: number; missing: string[] };
}

export class CmsNotReachable extends Error {
  constructor() {
    super("Kith can't reach kith-cms (the CMS binding or CMS_TOKEN is missing), so there is nothing to import.");
  }
}

/**
 * EmDash's published words, copied into D1's `words` table, and the media they
 * name made sure of in R2. Once a collection has rows there, Kith reads it
 * from D1 and stops asking EmDash (src/cms/client.ts).
 *
 * Run it again whenever: an entry is updated in place by its slug, nothing is
 * deleted, and a file already in R2 is left alone. Every row is the home
 * circle's: EmDash only ever held the first circle's words.
 */
export async function importWords(env: Env, actorUserId: string | null): Promise<WordsImport> {
  if (!cmsConfigured(env)) throw new CmsNotReachable();
  const result: WordsImport = { entries: {}, media: { kept: 0, copied: 0, missing: [] } };
  const keys = new Set<string>();

  for (const collection of COLLECTIONS) {
    const entries = await fetchAll(env, collection);
    for (const [position, entry] of entries.entries()) {
      for (const key of mediaKeysIn(entry.data)) keys.add(key);
      await db(env)
        .insert(schema.words)
        .values({
          collection,
          slug: entry.slug,
          circleId: HOME_CIRCLE,
          data: entry.data,
          position,
          sourceId: entry.id,
          updatedAt: entry.updatedAt,
        })
        .onConflictDoUpdate({
          target: [schema.words.collection, schema.words.slug],
          set: { data: entry.data, position, sourceId: entry.id, updatedAt: entry.updatedAt },
        });
    }
    result.entries[collection] = entries.length;
  }

  for (const key of [...keys].sort()) {
    const outcome = await keepMedia(env, key);
    if (outcome === "missing") result.media.missing.push(key);
    else result.media[outcome] += 1;
  }

  await db(env)
    .insert(schema.auditLog)
    .values({
      id: crypto.randomUUID(),
      actorUserId,
      action: "words.import",
      targetType: "circle",
      targetId: HOME_CIRCLE,
      detail: result,
    });
  resetCmsCache();
  return result;
}

/** Every media key an entry's fields name, at any depth (a hero, a cover, an image in a page). */
export function mediaKeysIn(value: unknown, out: Set<string> = new Set()): Set<string> {
  const url = mediaUrl(value);
  const key = url?.startsWith("/media/") ? url.slice("/media/".length) : undefined;
  if (key) out.add(key);
  if (Array.isArray(value)) for (const item of value) mediaKeysIn(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) mediaKeysIn(item, out);
  return out;
}

async function keepMedia(env: Env, key: string): Promise<"kept" | "copied" | "missing"> {
  if (!MEDIA_KEY.test(key) || !env.MEDIA) return "missing";
  if (await env.MEDIA.head(key)) return "kept";
  try {
    const response = await env.CMS!.fetch(new URL(`/_emdash/api/media/file/${key}`, CMS_ORIGIN), {
      headers: { Authorization: `Bearer ${env.CMS_TOKEN}` },
    });
    if (!response.ok || !response.body) return "missing";
    const contentType = response.headers.get("content-type");
    await env.MEDIA.put(key, await response.arrayBuffer(), contentType ? { httpMetadata: { contentType } } : {});
    return "copied";
  } catch (error) {
    console.error(`words import: media ${key} failed`, error);
    return "missing";
  }
}
