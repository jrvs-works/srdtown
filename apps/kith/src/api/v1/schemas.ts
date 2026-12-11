import { z } from "@hono/zod-openapi";

/**
 * The `/v1` contract: what each resource returns. Phase 10's last slice moves
 * these into `@srdtown/kith`, so the sites and the dashboard compile against
 * the same shapes Kith answers with. `/v1` changes only by addition.
 */

/** Every refusal: a stable code to branch on and a sentence to show. */
export const ErrorBody = z
  .object({
    error: z.object({
      code: z.enum(["invalid", "unauthenticated", "forbidden", "not_found", "conflict", "unsupported", "internal"]),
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

/** A table people can join or sit at: a campaign or a game day, in one shape. */
export const Listing = z
  .object({
    kind: z.enum(["campaign", "game-day"]),
    id: z.string(),
    name: z.string(),
    state: z.string(),
    visibility: Visibility,
    open: z.boolean().openapi({ description: "Takes signups: a FORMING campaign, a SEATING day." }),
    game: z.object({ id: z.string(), name: z.string(), category: z.enum(["ttrpg", "board"]) }).nullable(),
    tagline: z.string().nullable(),
    pitch: z.string().nullable().openapi({ description: "Markdown." }),
    heroUrl: z.string().nullable(),
    logoUrl: z.string().nullable(),
    system: z.string().nullable(),
    soundUrl: z.string().nullable(),
    lead: Person.nullable().openapi({ description: "A campaign's GM, a day's host." }),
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
    gameDayId: z.string().nullable(),
    rosterSize: z.number().int(),
    tally: Tally,
    quorum: Quorum,
    inJeopardy: z.boolean(),
    mine: z.boolean(),
    canAnswer: z.boolean(),
    myIntent: z.enum(["in", "out", "maybe"]).nullable(),
  })
  .openapi("AgendaEntry");

export const Agenda = z.object({ asOf: z.number().int(), rows: z.array(AgendaEntry) }).openapi("Agenda");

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
    person: Person.nullable(),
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
    gameDayId: z.string().nullable(),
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

/** A game day you can see, and its seats (people only for those at it). */
export const GameDay = z
  .object({ id: z.string(), circleId: z.string(), listing: Listing, seats: z.array(Seat) })
  .openapi("GameDay");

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
          "Who can make it. A campaign's poll names them only to its players and organisers (null for anybody else); a game day's poll, to its circle.",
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

export type GameDay = z.infer<typeof GameDay>;
export type Poll = z.infer<typeof Poll>;
