import { asc, eq } from "drizzle-orm";
import { db, schema } from "../db/index.ts";
import type { Env } from "../env.ts";

/**
 * Reading kith-cms (cms/, EmDash): the only door from this Worker into it.
 *
 * Every word a visitor reads is written there (docs/CMS.md). This Worker asks
 * EmDash's content API for published entries over the `CMS` service binding,
 * with a read-only API token, and never reads EmDash's tables directly. A
 * service binding never leaves Cloudflare, so the request skips Access; the
 * token is what EmDash checks instead.
 *
 * Without the binding or the token (before kith-cms is set up, in tests, in
 * `wrangler dev`), every collection reads as empty, and the site falls back to
 * what D1 has. The CMS being down is the same: the site keeps working, with
 * less to say.
 *
 * EmDash is being retired: its words move into D1's `words` table
 * (`importWords`, below), and its media are read from the same R2 bucket.
 * Once a collection has rows in `words`, D1 answers for it and EmDash is not
 * asked; until then, EmDash still does.
 */

/** The hostname kith-cms's gateway (cms/src/gateway.ts) lets binding requests in on. */
export const CMS_ORIGIN = "https://cms.internal";

export interface CmsEntry {
  /** EmDash's own id: a ULID. */
  id: string;
  /** The entry's slug: for a game, its address in Kith. */
  slug: string;
  data: Record<string, unknown>;
  /** Unix seconds of the entry's last change. */
  updatedAt: number;
}

interface ListBody {
  success?: boolean;
  data?: {
    items?: Array<{
      id: string;
      slug: string | null;
      status: string;
      data: Record<string, unknown>;
      liveData?: Record<string, unknown>;
      updatedAt?: string;
      publishedAt?: string | null;
    }>;
    nextCursor?: string;
  };
}

/** How long an isolate keeps a collection before asking again. Publishing shows up within this. */
export const CMS_TTL_MS = 30_000;
const cache = new Map<string, { at: number; entries: Promise<CmsEntry[]> }>();

/** For tests: forget every cached collection. */
export function resetCmsCache(): void {
  cache.clear();
}

export function cmsConfigured(env: Env): boolean {
  return Boolean(env.CMS && env.CMS_TOKEN);
}

/**
 * Every published entry of a collection, in EmDash's order. Never throws: a
 * CMS that is missing, slow or broken reads as an empty collection, and says
 * so in the log.
 */
export function published(env: Env, collection: string, now = Date.now()): Promise<CmsEntry[]> {
  const hit = cache.get(collection);
  if (hit && now - hit.at < CMS_TTL_MS) return hit.entries;
  const entries: Promise<CmsEntry[]> = fromD1OrCms(env, collection).catch((error: unknown) => {
    console.error(`kith-cms: reading ${collection} failed`, error);
    // Don't keep a failure for the whole TTL: the next request tries again.
    if (cache.get(collection)?.entries === entries) cache.delete(collection);
    return [] as CmsEntry[];
  });
  cache.set(collection, { at: now, entries });
  return entries;
}

async function fromD1OrCms(env: Env, collection: string): Promise<CmsEntry[]> {
  const kept = await wordsOf(env, collection);
  if (kept.length > 0) return kept;
  return cmsConfigured(env) ? fetchAll(env, collection) : [];
}

/** A collection's rows in D1, in EmDash's order. */
async function wordsOf(env: Env, collection: string): Promise<CmsEntry[]> {
  const rows = await db(env)
    .select()
    .from(schema.words)
    .where(eq(schema.words.collection, collection))
    .orderBy(asc(schema.words.position), asc(schema.words.slug))
    .all();
  return rows.map((row) => ({ id: row.sourceId ?? row.slug, slug: row.slug, data: row.data, updatedAt: row.updatedAt }));
}

export async function fetchAll(env: Env, collection: string): Promise<CmsEntry[]> {
  const out: CmsEntry[] = [];
  let cursor: string | undefined;
  // A hundred is EmDash's page size cap; ten pages is far more than Kith has.
  for (let page = 0; page < 10; page++) {
    const url = new URL(`/_emdash/api/content/${encodeURIComponent(collection)}`, CMS_ORIGIN);
    url.searchParams.set("status", "published");
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await env.CMS!.fetch(url, {
      headers: { Authorization: `Bearer ${env.CMS_TOKEN}`, Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`GET ${url.pathname} -> ${response.status}`);
    const body = (await response.json()) as ListBody;
    for (const item of body.data?.items ?? []) {
      if (item.status !== "published" || !item.slug) continue;
      // With a draft open, `data` is the draft and `liveData` what is published.
      const stamp = Date.parse(item.publishedAt ?? item.updatedAt ?? "");
      out.push({
        id: item.id,
        slug: item.slug,
        data: item.liveData ?? item.data,
        updatedAt: Number.isFinite(stamp) ? Math.floor(stamp / 1000) : 0,
      });
    }
    cursor = body.data?.nextCursor;
    if (!cursor) break;
  }
  return out;
}

/** Types for a file stored without one, by its extension. */
const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
};

function rangeOf(
  range: { offset?: number; length?: number; suffix?: number },
  size: number,
): { offset: number; length: number } {
  const offset = range.suffix !== undefined ? Math.max(size - range.suffix, 0) : (range.offset ?? 0);
  const length = range.suffix !== undefined ? size - offset : (range.length ?? size - offset);
  return { offset, length: Math.min(length, size - offset) };
}

/**
 * A file from the `MEDIA` bucket, honouring a Range request with a 206 (Safari
 * plays and seeks a game's sound only with one). Null when R2 lacks it.
 */
async function fromR2(env: Env, id: string, request?: Request): Promise<Response | null> {
  if (!env.MEDIA) return null;
  const ranged = request?.headers.has("range") === true;
  // R2 refuses a range it can't satisfy (past the end, several at once): the
  // whole file is the answer then, as it was before Range was honoured.
  const object = ranged
    ? await env.MEDIA.get(id, { range: request!.headers }).catch(() => env.MEDIA!.get(id))
    : await env.MEDIA.get(id);
  if (!object) return null;
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has("content-type")) {
    const type = TYPES[id.slice(id.lastIndexOf(".") + 1).toLowerCase()];
    if (type) headers.set("content-type", type);
  }
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  // A range that is the whole file (or one R2 widened to it) is a plain 200.
  const part = range ? rangeOf(range, object.size) : undefined;
  if (ranged && part && part.length < object.size && part.length > 0) {
    const { offset, length } = part;
    headers.set("content-range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set("content-length", String(length));
    return new Response(object.body, { status: 206, headers });
  }
  headers.set("content-length", String(object.size));
  return new Response(object.body, { headers });
}

/**
 * A media storage key: one path segment of dot-separated parts, as EmDash
 * writes them (`<ULID>.<ULID>.png`). No slash and no empty part, so never `..`.
 */
export const MEDIA_KEY = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;

/**
 * Uploaded media (a hero, a cover, a sound), fetched from kith-cms for the
 * `/media/:id` route. Media ids are fresh per upload, so a copy never changes.
 */
export async function media(env: Env, id: string, request?: Request): Promise<Response | null> {
  if (!MEDIA_KEY.test(id)) return null;
  const kept = await fromR2(env, id, request);
  if (kept) return kept;
  if (!cmsConfigured(env)) return null;
  try {
    const range = request?.headers.get("range");
    const response = await env.CMS!.fetch(new URL(`/_emdash/api/media/file/${id}`, CMS_ORIGIN), {
      headers: { Authorization: `Bearer ${env.CMS_TOKEN}`, ...(range ? { Range: range } : {}) },
    });
    return response.ok ? response : null;
  } catch (error) {
    console.error("kith-cms: media failed", error);
    return null;
  }
}
