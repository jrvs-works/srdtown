import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "../src/db/index.ts";
import { published, resetCmsCache } from "../src/cms/client.ts";
import { cmsGames } from "../src/cms/content.ts";
import { importWords, mediaKeysIn } from "../src/cms/import.ts";
import { HOME_CIRCLE } from "../src/circles/index.ts";
import { createApp } from "../src/http/app.ts";
import type { Env } from "../src/env.ts";

/**
 * Retiring EmDash: its words move into D1's `words` table and its media are
 * read from R2. EmDash is faked at its content API, as in cms.test.ts.
 */
type Item = { id?: string; slug: string; data: Record<string, unknown> };

let collections: Record<string, Item[]> = {};
let asked: string[] = [];

function cmsEnv(): Env {
  const CMS = {
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(new Request(input, init).url);
      asked.push(url.pathname);
      const media = url.pathname.match(/^\/_emdash\/api\/media\/file\/(.+)$/);
      if (media) {
        if (media[1] === "01GONE.png") return new Response("gone", { status: 404 });
        return new Response(`file ${media[1]}`, { headers: { "Content-Type": "image/png" } });
      }
      const m = url.pathname.match(/^\/_emdash\/api\/content\/([^/]+)$/);
      if (!m) return new Response("nope", { status: 404 });
      const items = (collections[m[1]!] ?? []).map((i, n) => ({ id: i.id ?? `id-${n}`, status: "published", ...i }));
      return Response.json({ success: true, data: { items } });
    },
  } as unknown as Fetcher;
  return { ...env, CMS, CMS_TOKEN: "ec_pat_test" } as Env;
}

beforeEach(async () => {
  collections = {};
  asked = [];
  resetCmsCache();
  await db(env as Env).delete(schema.words);
  await db(env as Env).delete(schema.auditLog);
  for (const key of ["01KEPT.png", "01NEW.png", "01GONE.png", "01R2.png"]) await (env as Env).MEDIA!.delete(key);
});

describe("words in D1", () => {
  it("answers for a collection once it has rows, without asking EmDash", async () => {
    collections.games = [{ slug: "from-cms", data: { title: "From the CMS" } }];
    await db(env as Env)
      .insert(schema.words)
      .values({ collection: "games", slug: "hollowmere", circleId: HOME_CIRCLE, data: { title: "Hollowmere" } });
    expect((await cmsGames(cmsEnv())).map((g) => g.name)).toEqual(["Hollowmere"]);
    expect(asked).toEqual([]);
  });

  it("still asks EmDash for a collection D1 has nothing of", async () => {
    collections.sections = [{ slug: "home", data: { title: "Every game we run" } }];
    expect((await published(cmsEnv(), "sections")).map((e) => e.slug)).toEqual(["home"]);
  });

  it("names a file's type by its extension when R2 has none", async () => {
    await (env as Env).MEDIA!.put("01KEPT.png", "bare");
    const res = await createApp().fetch(new Request("https://kith.test/media/01KEPT.png"), env as Env);
    expect(res.headers.get("content-type")).toBe("image/png");
  });

  it("serves media from R2 first, and from EmDash for a file R2 lacks", async () => {
    await (env as Env).MEDIA!.put("01R2.png", "from r2", { httpMetadata: { contentType: "image/png" } });
    const app = createApp();
    const kept = await app.fetch(new Request("https://kith.test/media/01R2.png"), cmsEnv());
    expect(await kept.text()).toBe("from r2");
    expect(kept.headers.get("content-type")).toBe("image/png");
    const part = await app.fetch(new Request("https://kith.test/media/01R2.png", { headers: { Range: "bytes=0-3" } }), cmsEnv());
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-3/7");
    expect(await part.text()).toBe("from");
    const past = await app.fetch(new Request("https://kith.test/media/01R2.png", { headers: { Range: "bytes=100-200" } }), cmsEnv());
    expect(past.status).toBe(200);
    expect(await past.text()).toBe("from r2");
    const asking = await app.fetch(new Request("https://kith.test/media/01NEW.png"), cmsEnv());
    expect(await asking.text()).toBe("file 01NEW.png");
  });
});

describe("importing EmDash's words", () => {
  it("copies every collection in order, and the media they name into R2", async () => {
    await (env as Env).MEDIA!.put("01KEPT.png", "already here");
    collections.games = [
      { id: "g2", slug: "zeta", data: { title: "Zeta", hero: { src: "/_emdash/api/media/file/01KEPT.png" } } },
      { id: "g1", slug: "alpha", data: { title: "Alpha", cover: { meta: { storageKey: "01NEW.png" } } } },
    ];
    collections.pages = [
      { slug: "lore", data: { title: "Lore", game: "zeta", content: [{ _type: "image", asset: { src: "/_emdash/api/media/file/01GONE.png" } }] } },
    ];

    const result = await importWords(cmsEnv(), null);
    expect(result).toEqual({
      entries: { games: 2, characters: 0, pages: 1, links: 0, sections: 0 },
      media: { kept: 1, copied: 1, missing: ["01GONE.png"] },
    });
    expect(await (await (env as Env).MEDIA!.get("01NEW.png"))?.text()).toBe("file 01NEW.png");

    // EmDash's order, not the slugs'.
    asked = [];
    expect((await cmsGames(cmsEnv())).map((g) => g.slug)).toEqual(["zeta", "alpha"]);
    expect(asked).toEqual([]);
  });

  it("updates in place when run again, and deletes nothing", async () => {
    collections.games = [{ slug: "alpha", data: { title: "Alpha" } }, { slug: "beta", data: { title: "Beta" } }];
    await importWords(cmsEnv(), null);
    collections.games = [{ slug: "alpha", data: { title: "Alpha, renamed" } }];
    await importWords(cmsEnv(), null);
    const rows = await db(env as Env).select().from(schema.words).all();
    expect(rows.map((r) => [r.slug, (r.data as { title: string }).title, r.circleId]).sort()).toEqual([
      ["alpha", "Alpha, renamed", HOME_CIRCLE],
      ["beta", "Beta", HOME_CIRCLE],
    ]);
  });

  it("refuses without a CMS to read", async () => {
    await expect(importWords(env as Env, null)).rejects.toThrow(/can't reach kith-cms/);
  });

  it("finds media keys at any depth, and nothing that isn't one", () => {
    expect([
      ...mediaKeysIn({ a: [{ b: { src: "/_emdash/api/media/file/01A.png" } }], c: "https://elsewhere.example/x.png", d: { meta: { storageKey: "../etc" } } }),
    ]).toEqual(["01A.png"]);
  });
});
