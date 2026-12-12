import { z } from "@hono/zod-openapi";

/**
 * The `/v1` contract: what each resource returns. `scripts/contract.ts` turns
 * them into `@srdtown/kith`'s OpenAPI file and types, so the sites and the
 * dashboard compile against the same shapes Kith answers with. Once that is
 * on npm, `/v1` changes only by addition.
 */

/**
 * A named schema or null. `.nullable()` on a named schema renders as
 * `allOf: [$ref, {type: [object, null]}]`, which no null can match; a union
 * renders as `anyOf: [$ref, {type: null}]`, which says what is meant.
 */
export const orNull = <T extends z.ZodTypeAny>(schema: T) => z.union([schema, z.null()]);

/** Every refusal: a stable code to branch on and a sentence to show. */
export const ErrorBody = z
  .object({
    error: z.object({
      code: z.enum(["invalid", "unauthenticated", "forbidden", "not_found", "conflict", "unsupported", "rate_limited", "internal"]),
      message: z.string(),
    }),
  })
  .openapi("Error");

/** A person as Kith shows them: a name and maybe a picture, never more. */
export const Person = z
  .object({
    id: z.string().openapi({ description: "Their Discord id." }),
    name: z.string(),
    avatarUrl: z.string().nullable(),
  })
  .openapi("Person");

/**
 * What the viewer is in a circle. `owner` connected its server; `organiser`
 * runs it (stored by Kith, or by the server's organiser role); `member` sits
 * at, or is signed up to, one of its tables. A campaign's GMs are `member`
 * here: their say is over that campaign, not the circle.
 */
export const CircleRole = z.enum(["owner", "organiser", "member"]).openapi("CircleRole");

export const Circle = z
  .object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    timezone: z.string().openapi({ description: "An IANA zone, the circle's clock." }),
    role: CircleRole,
  })
  .openapi("Circle");

export const Me = z
  .object({
    user: Person,
    circles: z.array(Circle),
  })
  .openapi("Me");

export type Person = z.infer<typeof Person>;
export type CircleRole = z.infer<typeof CircleRole>;
export type Circle = z.infer<typeof Circle>;
export type Me = z.infer<typeof Me>;

const Visibility = z.enum(["public", "members", "organisers"]).openapi("Visibility");

/** A table people can join or sit at: a campaign (a one-shot is a campaign of one session). */
export const Listing = z
  .object({
    kind: z.enum(["campaign"]),
    id: z.string(),
    name: z.string(),
    state: z.string(),
    visibility: Visibility,
    open: z.boolean().openapi({ description: "Takes signups: a FORMING campaign." }),
    game: z.object({ id: z.string(), name: z.string(), category: z.enum(["ttrpg", "board"]) }).nullable(),
    tagline: z.string().nullable(),
    pitch: z.string().nullable().openapi({ description: "Markdown." }),
    heroUrl: z.string().nullable(),
    logoUrl: z.string().nullable(),
    system: z.string().nullable(),
    soundUrl: z.string().nullable(),
    lead: orNull(Person).openapi({ description: "The campaign's GM." }),
    capacity: z.number().int().nullable(),
    taken: z.number().int(),
    waitlist: z.number().int(),
    interested: z.number().int(),
    when: z.object({
      startsAt: z.number().int().nullable(),
      endsAt: z.number().int().nullable(),
      intervalWeeks: z.number().int().nullable(),
    }),
    where: z.string().nullable(),
    mine: z.enum(["in", "waitlisted", "interested"]).nullable(),
    held: z.boolean().openapi({ description: "Your signup waits until you're let into the server." }),
    channelUrl: z.string().nullable(),
  })
  .openapi("Listing");

const Tally = z.object({ in: z.number().int(), out: z.number().int(), maybe: z.number().int(), noReply: z.number().int() });

/**
 * Whether a session runs, by its rule. Who is holding it up (the vetoes) is
 * left out: it names who said they can't make it, which is the table's
 * business, and an agenda row is shown to anybody who can see the table.
 */
const Quorum = z
  .object({
    rule: z.enum(["quorum", "unanimous"]),
    required: z.number().int().nullable(),
    saidIn: z.number().int(),
    roster: z.number().int(),
    met: z.boolean(),
    confirmed: z.boolean(),
    state: z.string(),
    slipped: z.boolean(),
  })
  .openapi("Quorum");

/** One session on somebody's calendar, with the table's answers and their own. Times are unix seconds. */
export const AgendaEntry = z
  .object({
    sessionId: z.string(),
    title: z.string(),
    startsAt: z.number().int(),
    endsAt: z.number().int(),
    day: z.string().openapi({ description: "YYYY-MM-DD in the circle's zone." }),
    dayLabel: z.string(),
    state: z.string(),
    location: z.string().nullable(),
    campaignId: z.string().nullable(),
    rosterSize: z.number().int(),
    tally: Tally,
    quorum: Quorum,
    inJeopardy: z.boolean(),
    mine: z.boolean(),
    canAnswer: z.boolean(),
    myIntent: z.enum(["in", "out", "maybe"]).nullable(),
    circleId: z.string().openapi({ description: "The circle the table belongs to." }),
    role: z.enum(["gm", "player"]).nullable().openapi({ description: "Your seat at the table; null on a row you only see." }),
  })
  .openapi("AgendaEntry");

export const Agenda = z.object({ asOf: z.number().int(), rows: z.array(AgendaEntry) }).openapi("Agenda");

const InboxTable = orNull(z.object({ id: z.string(), name: z.string() }));
const InboxSession = z.object({ id: z.string(), title: z.string(), startsAt: z.number().int() });
const inboxBase = {
  id: z.string().openapi({ description: "Stable for as long as the item waits: kind and what it is about." }),
  at: z.number().int().openapi({ description: "When it started waiting, unix seconds." }),
  circleId: z.string(),
  table: InboxTable,
};

/**
 * One thing waiting on you. Each kind is asked of the people the bot DMs about
 * it, and leaves the inbox once it is dealt with, wherever that happened.
 */
export const InboxItem = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("on-hold"),
      ...inboxBase,
      session: InboxSession,
      out: z.array(z.string()).openapi({ description: "Who can't make it." }),
      saidIn: z.number().int(),
      roster: z.number().int(),
    }),
    z.object({
      kind: z.literal("door"),
      ...inboxBase,
      person: Person,
      tables: z.array(z.string()).openapi({ description: "The tables they signed up to." }),
    }),
    z.object({ kind: z.literal("recap"), ...inboxBase, session: InboxSession }),
    z.object({ kind: z.literal("stop-sign"), ...inboxBase, game: z.string(), person: orNull(Person) }),
    z.object({
      kind: z.literal("suggestion"),
      ...inboxBase,
      game: z.string(),
      suggestionId: z.string(),
      body: z.string(),
      author: orNull(Person).openapi({ description: "Null when it was left anonymously." }),
      dayOnly: z.boolean().openapi({ description: "Only the day is known: an anonymous one." }),
    }),
  ])
  .openapi("InboxItem");

export const Inbox = z.object({ asOf: z.number().int(), items: z.array(InboxItem) }).openapi("Inbox");

export const TableLink = z
  .object({ id: z.string(), label: z.string(), url: z.string(), kind: z.string(), visibility: Visibility })
  .openapi("TableLink");

export const PageSummary = z
  .object({ slug: z.string(), title: z.string(), visibility: Visibility, updatedAt: z.number().int() })
  .openapi("PageSummary");

/** A campaign you can see, and what you may do at it. */
export const Campaign = z
  .object({
    id: z.string(),
    listing: Listing,
    member: z.boolean(),
    canEdit: z.boolean(),
    canName: z.boolean().openapi({ description: "May give past sessions their episode names." }),
    calendarUrl: z.string().nullable().openapi({ description: "Your own feed of it; only for its players." }),
    links: z.array(TableLink),
    pages: z.array(PageSummary),
  })
  .openapi("Campaign");

/** One of your tables, as a list shows it. */
export const CampaignSummary = z
  .object({
    id: z.string(),
    circleId: z.string(),
    name: z.string(),
    state: z.enum(["FORMING", "RUNNING", "HIATUS", "CONCLUDED"]),
    role: z.enum(["gm", "player"]),
  })
  .openapi("CampaignSummary");

/** A seat: the person only for those at the table, the character for all. */
export const Seat = z
  .object({
    person: orNull(Person),
    character: z.string().nullable(),
    sheetUrl: z.string().nullable(),
    description: z.string().nullable(),
    mine: z.boolean(),
    role: z.enum(["gm", "player"]),
    state: z.enum(["in", "waitlisted"]),
  })
  .openapi("Seat");

export const PastSession = z
  .object({ sessionId: z.string(), number: z.number().int().nullable(), startsAt: z.number().int(), title: z.string().nullable() })
  .openapi("PastSession");

export const CampaignSessions = z
  .object({ upcoming: z.array(AgendaEntry), past: z.array(PastSession) })
  .openapi("CampaignSessions");

/** One session and who has answered, for the people at its table. */
export const Session = z
  .object({
    id: z.string(),
    campaignId: z.string().nullable(),
    number: z.number().int().nullable(),
    title: z.string().nullable(),
    startsAt: z.number().int(),
    endsAt: z.number().int(),
    state: z.string(),
    location: z.string().nullable(),
    attendance: z.array(z.object({ person: Person, intent: z.enum(["in", "out", "maybe"]).nullable() })),
  })
  .openapi("Session");

export type Listing = z.infer<typeof Listing>;
export type AgendaEntry = z.infer<typeof AgendaEntry>;
export type Campaign = z.infer<typeof Campaign>;
export type CampaignSummary = z.infer<typeof CampaignSummary>;
export type Seat = z.infer<typeof Seat>;
export type Session = z.infer<typeof Session>;

/** One date a poll offers, and who can make it. */
export const PollDate = z
  .object({
    id: z.string(),
    startsAt: z.number().int(),
    endsAt: z.number().int(),
    outcome: z.enum(["open", "won", "lost", "withdrawn"]),
    available: z.number().int().openapi({ description: "How many can make it." }),
    people: z
      .array(Person)
      .nullable()
      .openapi({
        description:
          "Who can make it. A campaign's poll names them only to its players and organisers (null for anybody else).",
      }),
    mine: z
      .boolean()
      .nullable()
      .openapi({ description: "Whether you picked it; null when you haven't answered the poll at all." }),
  })
  .openapi("PollDate");

export const Poll = z
  .object({
    id: z.string(),
    circleId: z.string(),
    campaignId: z.string().nullable(),
    gameId: z.string().nullable(),
    status: z.enum(["open", "closed"]),
    closesAt: z.number().int().nullable(),
    dates: z.array(PollDate),
  })
  .openapi("Poll");

export type Poll = z.infer<typeof Poll>;

/*
 * The site's own views (p10/5). They are what kith.town's pages read, in the
 * shapes those pages already render, so moving the site onto `/v1` changes
 * nothing anybody sees.
 */

export const CatalogEntry = z
  .object({
    id: z.string(),
    name: z.string(),
    category: z.enum(["ttrpg", "board"]),
    summary: z.string().nullable(),
    coverUrl: z.string().nullable(),
    minPlayers: z.number().int().nullable(),
    maxPlayers: z.number().int().nullable(),
    defaultDurationMinutes: z.number().int().nullable(),
  })
  .openapi("CatalogEntry");

export const Page = PageSummary.extend({
  body: z.string().openapi({ description: "Markdown." }),
  updatedBy: orNull(Person),
  source: z.enum(["cms", "kith"]),
}).openapi("Page");

export const TableView = z
  .object({
    listing: Listing,
    member: z.boolean(),
    canEdit: z.boolean(),
    links: z.array(TableLink),
    pages: z.array(PageSummary),
  })
  .openapi("TableView");

export const Copy = z
  .object({ title: z.string().nullable(), kicker: z.string().nullable(), body: z.string().nullable() })
  .openapi("Copy");

export const GameSummary = z
  .object({
    kind: z.enum(["campaign"]),
    slug: z.string(),
    name: z.string(),
    state: z.string(),
    label: z.string().nullable(),
    tagline: z.string().nullable(),
    pitch: z.string().nullable(),
    imageUrl: z.string().nullable(),
    logoUrl: z.string().nullable(),
    lead: orNull(Person),
    soundUrl: z.string().nullable(),
    players: z.number().int(),
    capacity: z.number().int().nullable(),
    next: z.number().int().nullable(),
    mine: z.boolean(),
    open: z.boolean(),
  })
  .openapi("GameSummary");

const CampaignHome = z
  .object({
    kind: z.literal("campaign"),
    slug: z.string(),
    listing: Listing,
    member: z.boolean(),
    canEdit: z.boolean(),
    roster: z.array(Seat),
    upcoming: z.array(AgendaEntry),
    past: z.array(PastSession),
    canName: z.boolean(),
    calendarUrl: z.string().nullable(),
    links: z.array(TableLink),
    pages: z.array(PageSummary),
  })
  .openapi("CampaignHome");

/** A game's home base: a campaign's roster and sessions. */
export const HomeBase = z.discriminatedUnion("kind", [CampaignHome]).openapi("HomeBase");

export const PublicCampaign = z
  .object({
    slug: z.string(),
    name: z.string(),
    state: z.enum(["RUNNING", "FORMING"]),
    open: z.boolean(),
    system: z.string().nullable(),
    tagline: z.string().nullable(),
    description: z.string().nullable(),
    url: z.string(),
    imageUrl: z.string().nullable(),
    logoUrl: z.string().nullable(),
    next: z.number().int().nullable(),
    players: z.number().int(),
    capacity: z.number().int().nullable(),
  })
  .openapi("PublicCampaign");

/** Who is looking, for the site's chrome: signed in or not, and where they stand at the server's door. */
export const SiteSession = z
  .discriminatedUnion("signedIn", [
    z.object({ signedIn: z.literal(false) }),
    z.object({
      signedIn: z.literal(true),
      user: Person,
      organiser: z.boolean(),
      server: z.enum(["member", "pending", "approved", "declined"]),
      invite: z.string().nullable(),
    }),
  ])
  .openapi("SiteSession");
