import { type OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { HOME_CIRCLE } from "../../circles/index.ts";
import { db, schema } from "../../db/index.ts";
import { eq } from "drizzle-orm";
import { cmsSections, toMarkdown } from "../../cms/content.ts";
import { agendaFor } from "../../hub/agenda.ts";
import { catalog } from "../../hub/catalog.ts";
import { gamesFor, homeBase } from "../../hub/home-base.ts";
import { linksFor, pageFor, pagesFor } from "../../hub/knowledge.ts";
import { listingFor, openListings } from "../../hub/listings.ts";
import { isMemberOf } from "../../hub/membership.ts";
import { personFrom } from "../../hub/people.ts";
import { publicCampaigns } from "../../hub/public-campaigns.ts";
import { serverStatusFor } from "../../hub/server-door.ts";
import { viewerIn } from "./viewer.ts";
import { json, origin, refusal, refuse, type V1Env } from "./http.ts";
import {
  Agenda,
  CatalogEntry,
  Copy,
  GameSummary,
  HomeBase,
  Listing,
  Page,
  PublicCampaign,
  SiteSession,
  TableView,
} from "./schemas.ts";

/**
 * kith.town's own views under `/v1` (p10/5): what the site's pages read, in
 * the shapes they render, from the same functions `/api/hub` called. The site
 * is the home circle's until the dashboard spans circles (phase 11), so the
 * viewer here is the home circle's, as it always was on the site.
 */

const unixNow = () => Math.floor(Date.now() / 1000);
const TableKind = z.enum(["campaign", "game-day"]);
const TableParams = z.object({ kind: TableKind, id: z.string().min(1).max(80) });

const sessionRoute = createRoute({
  method: "get",
  path: "/session",
  summary: "Who is looking, for the site's chrome; anybody may ask",
  responses: { 200: json(SiteSession, "Signed in or not") },
});

const listingsRoute = createRoute({
  method: "get",
  path: "/listings",
  summary: "Every open table you may see, campaigns first",
  responses: { 200: json(z.object({ asOf: z.number().int(), listings: z.array(Listing) }), "Open tables") },
});

const listingRoute = createRoute({
  method: "get",
  path: "/listings/{kind}/{id}",
  summary: "One table's listing",
  request: { params: TableParams },
  responses: {
    200: json(z.object({ asOf: z.number().int(), listing: Listing }), "The listing"),
    400: refusal("Not a kind of table"),
    404: refusal("Not one you can see"),
  },
});

const tableRoute = createRoute({
  method: "get",
  path: "/tables/{kind}/{id}",
  summary: "A table's own page: its listing, links and knowledge pages",
  request: { params: TableParams },
  responses: { 200: json(TableView, "The table"), 400: refusal("Not a kind of table"), 404: refusal("Not one you can see") },
});

const pageRoute = createRoute({
  method: "get",
  path: "/tables/{kind}/{id}/pages/{slug}",
  summary: "One knowledge page of a table",
  request: { params: TableParams.extend({ slug: z.string().min(1).max(120) }) },
  responses: {
    200: json(z.object({ page: Page }), "The page"),
    400: refusal("Not a kind of table"),
    404: refusal("Not one you can see"),
  },
});

const gamesRoute = createRoute({
  method: "get",
  path: "/games",
  summary: "The game catalog: what the group plays, not who or when",
  responses: { 200: json(z.object({ games: z.array(CatalogEntry) }), "The catalog") },
});

const copyRoute = createRoute({
  method: "get",
  path: "/copy",
  summary: "The site's own words, by slug, as written in the CMS",
  responses: { 200: json(z.object({ copy: z.record(z.string(), Copy) }), "The copy") },
});

const homesRoute = createRoute({
  method: "get",
  path: "/homes",
  summary: "One card per game you may see",
  responses: { 200: json(z.object({ asOf: z.number().int(), games: z.array(GameSummary) }), "The games") },
});

const homeRoute = createRoute({
  method: "get",
  path: "/homes/{slug}",
  summary: "One game's home base",
  request: { params: z.object({ slug: z.string().min(1).max(80) }) },
  responses: {
    200: json(z.object({ asOf: z.number().int(), home: HomeBase }), "The home base"),
    400: refusal("A malformed slug"),
    404: refusal("Not one you can see"),
  },
});

const publicAgendaRoute = createRoute({
  method: "get",
  path: "/agenda",
  summary: "The next six weeks: every session anybody may see (public, the default), or only your own tables' (mine)",
  request: { query: z.object({ scope: z.enum(["public", "mine"]).optional() }) },
  responses: { 200: json(Agenda, "The agenda") },
});

const directoryRoute = createRoute({
  method: "get",
  path: "/directory/campaigns",
  summary: "The campaigns running or signing up, as a stranger sees them, for other sites to list",
  responses: {
    200: json(z.object({ asOf: z.number().int(), campaigns: z.array(PublicCampaign) }), "The campaigns"),
  },
});

export function siteRoutes(v1: OpenAPIHono<V1Env>): void {
  const viewer = (env: V1Env["Bindings"], userId: string | undefined) => viewerIn(env, userId, HOME_CIRCLE);

  v1.openapi(sessionRoute, async (c) => {
    const userId = c.get("userId");
    const user = userId
      ? await db(c.env).select().from(schema.users).where(eq(schema.users.discordId, userId)).get()
      : undefined;
    if (!user) return c.json({ signedIn: false as const }, 200);
    return c.json(
      SiteSession.parse({
        signedIn: true,
        user: personFrom(user),
        organiser: (await viewer(c.env, user.discordId)).organiser,
        ...(await serverStatusFor(c.env, user.discordId)),
      }),
      200,
    );
  });

  v1.openapi(listingsRoute, async (c) => {
    const listings = await openListings(c.env, await viewer(c.env, c.get("userId")));
    return c.json({ asOf: unixNow(), listings: listings.map((l) => Listing.parse(l)) }, 200);
  });

  v1.openapi(listingRoute, async (c) => {
    const { kind, id } = c.req.valid("param");
    const listing = await listingFor(c.env, kind, id, await viewer(c.env, c.get("userId")));
    // Not there and not yours to see are the same answer, so a guess learns nothing.
    if (!listing) return refuse(c, "not_found", "Kith has no listing here, or it is not public.");
    return c.json({ asOf: unixNow(), listing: Listing.parse(listing) }, 200);
  });

  v1.openapi(tableRoute, async (c) => {
    const { kind, id } = c.req.valid("param");
    const v = await viewer(c.env, c.get("userId"));
    const listing = await listingFor(c.env, kind, id, v);
    if (!listing) return refuse(c, "not_found", "Kith has no table here, or it is not yours to see.");
    const member = await isMemberOf(c.env, kind, id, v.userId);
    return c.json(
      TableView.parse({
        listing,
        member,
        canEdit: v.organiser,
        links: await linksFor(c.env, kind, id, v, member),
        pages: await pagesFor(c.env, kind, id, v, member),
      }),
      200,
    );
  });

  v1.openapi(pageRoute, async (c) => {
    const { kind, id, slug } = c.req.valid("param");
    const v = await viewer(c.env, c.get("userId"));
    const missing = "Kith has no page here, or it is not yours to see.";
    if (!(await listingFor(c.env, kind, id, v))) return refuse(c, "not_found", missing);
    const member = await isMemberOf(c.env, kind, id, v.userId);
    const page = await pageFor(c.env, kind, id, slug, v, member);
    return page ? c.json({ page: Page.parse(page) }, 200) : refuse(c, "not_found", missing);
  });

  v1.openapi(gamesRoute, async (c) => {
    const games = await catalog(c.env, await viewer(c.env, c.get("userId")));
    return c.json({ games: games.map((g) => CatalogEntry.parse(g)) }, 200);
  });

  v1.openapi(copyRoute, async (c) => {
    const sections = await cmsSections(c.env);
    const copy = Object.fromEntries(
      Object.values(sections).map((s) => [
        s.slug,
        { title: s.title ?? null, kicker: s.kicker ?? null, body: toMarkdown(s.body) || null },
      ]),
    );
    return c.json({ copy }, 200);
  });

  v1.openapi(homesRoute, async (c) => {
    const games = await gamesFor(c.env, await viewer(c.env, c.get("userId")));
    return c.json({ asOf: unixNow(), games: games.map((g) => GameSummary.parse(g)) }, 200);
  });

  v1.openapi(homeRoute, async (c) => {
    const home = await homeBase(c.env, c.req.valid("param").slug, await viewer(c.env, c.get("userId")), origin(c));
    if (!home) return refuse(c, "not_found", "Kith has no game here, or it is not yours to see.");
    return c.json({ asOf: unixNow(), home: HomeBase.parse(home) }, 200);
  });

  v1.openapi(publicAgendaRoute, async (c) => {
    const agenda = await agendaFor(c.env, await viewer(c.env, c.get("userId")), c.req.valid("query").scope ?? "public", new Date());
    return c.json(Agenda.parse(agenda), 200);
  });

  /**
   * The same for every caller, whatever cookie it sends, so it may be cached
   * anywhere and read from any origin (src/hub/public-campaigns.ts).
   */
  v1.openapi(directoryRoute, async (c) => {
    const campaigns = await publicCampaigns(c.env, origin(c));
    return c.json({ asOf: unixNow(), campaigns: campaigns.map((p) => PublicCampaign.parse(p)) }, 200, {
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    });
  });
}
