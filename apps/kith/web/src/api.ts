import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * The site's one door to the Worker. Same origin, so the session cookie rides
 * along and there is no CORS. The shapes mirror src/hub/*.ts; they are written
 * out here rather than imported so the site never pulls Worker code into the
 * browser bundle.
 */
export interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * `server` is where they stand with the Kith Discord server: somebody who
 * signed up from the site without being in it waits to be let in, and their
 * signups are held until then. `invite` is theirs once they're let in.
 */
export type ServerStanding = "member" | "pending" | "approved" | "declined";

export type Me =
  | { signedIn: false }
  | { signedIn: true; user: Person; organiser: boolean; server: ServerStanding; invite: string | null };

export type Visibility = "public" | "members" | "organisers";

export interface Listing {
  kind: "campaign";
  id: string;
  name: string;
  state: string;
  visibility: Visibility;
  open: boolean;
  game: { id: string; name: string; category: "ttrpg" | "board" } | null;
  tagline: string | null;
  pitch: string | null;
  heroUrl: string | null;
  logoUrl: string | null;
  system: string | null;
  soundUrl: string | null;
  lead: Person | null;
  capacity: number | null;
  taken: number;
  waitlist: number;
  interested: number;
  when: { startsAt: number | null; endsAt: number | null; intervalWeeks: number | null };
  where: string | null;
  mine: "in" | "waitlisted" | "interested" | null;
  /** The viewer's signup is held until they're let into the Kith server. */
  held: boolean;
  /** The game's scheduling channel in Discord, once the viewer is signed up and not held. */
  channelUrl: string | null;
}

export interface CatalogEntry {
  id: string;
  name: string;
  category: "ttrpg" | "board";
  summary: string | null;
  coverUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  defaultDurationMinutes: number | null;
}

export type Intent = "in" | "out" | "maybe";

export interface AgendaRow {
  sessionId: string;
  title: string;
  startsAt: number;
  endsAt: number;
  day: string;
  dayLabel: string;
  state: string;
  location: string | null;
  campaignId: string | null;
  rosterSize: number;
  tally: { in: number; out: number; maybe: number; noReply: number };
  quorum: { rule: string; required: number | null; saidIn: number; roster: number; met: boolean; confirmed: boolean };
  inJeopardy: boolean;
  mine: boolean;
  canAnswer: boolean;
  myIntent: Intent | null;
  /** The circle the table belongs to. */
  circleId: string;
  /** Your seat at the table: running it, playing, or none (a row you only see). */
  role: "gm" | "player" | null;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? "GET",
    credentials: "same-origin",
    headers: init.body === undefined ? {} : { "content-type": "application/json" },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : {};
  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(parsed) ?? `Kith answered ${response.status}.`);
  }
  return parsed as T;
}

/** `/v1` says `{ error: { code, message } }`; the console's routes still say `{ error: "..." }`. */
function errorMessage(parsed: unknown): string | undefined {
  if (!parsed || typeof parsed !== "object" || !("error" in parsed)) return undefined;
  const error = parsed.error;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return undefined;
}

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/v1/session") });

export const useListing = (kind: string, id: string) =>
  useQuery({
    queryKey: ["listing", kind, id],
    queryFn: () => api<{ asOf: number; listing: Listing }>(`/api/v1/listings/${kind}/${encodeURIComponent(id)}`),
    retry: false,
  });

/** One section of the site's own copy, from the words table. */
export interface Copy {
  title: string | null;
  kicker: string | null;
  body: string | null;
}

/** The site's own copy by slug; a page falls back to its built-in words for anything missing. */
export const useCopy = () =>
  useQuery({
    queryKey: ["copy"],
    queryFn: () => api<{ copy: Record<string, Copy> }>("/api/v1/copy"),
    staleTime: 60_000,
    select: (data) => data.copy,
  });

export const useGames = () =>
  useQuery({ queryKey: ["games"], queryFn: () => api<{ games: CatalogEntry[] }>("/api/v1/games") });

export const useAgenda = (scope: "mine" | "public") =>
  useQuery({
    queryKey: ["agenda", scope],
    queryFn: () => api<{ asOf: number; rows: AgendaRow[] }>(`/api/v1/agenda?scope=${scope}`),
  });

/** Sign up In or Interested, or un-sign up. In on a full table is the waitlist. */
export function useSignup(listing: Pick<Listing, "kind" | "id">) {
  const client = useQueryClient();
  return useMutation({
    // In is `seat` to the API; In on a full table is the waitlist.
    mutationFn: (action: "in" | "interested" | "out") =>
      api<unknown>(`/api/v1/campaigns/${encodeURIComponent(listing.id)}/signup`, {
        method: "PUT",
        body: { action: action === "in" ? "seat" : action },
      }),
    onSuccess: () => {
      // Read the listing again rather than trust the answer: a write sees its table's own circle, the page the site's.
      void client.invalidateQueries({ queryKey: ["listing", listing.kind, listing.id] });
      void client.invalidateQueries({ queryKey: ["agenda"] });
      void client.invalidateQueries({ queryKey: ["table", listing.kind, listing.id] });
      void client.invalidateQueries({ queryKey: ["home"] });
      void client.invalidateQueries({ queryKey: ["homes"] });
      // A first signup from somebody outside the server makes them wait at the door.
      void client.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

/** Interested by typed Discord username, for somebody who fell off sign-in. */
export function useInterestClaim(listing: Pick<Listing, "kind" | "id">) {
  return useMutation({
    mutationFn: (username: string) =>
      api<{ ok: true; username: string }>(
        `/api/v1/campaigns/${encodeURIComponent(listing.id)}/interest`,
        { method: "POST", body: { username } },
      ),
  });
}

export function useIntent() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, intent }: { sessionId: string; intent: Intent }) =>
      api(`/api/v1/sessions/${encodeURIComponent(sessionId)}/rsvp`, { method: "PUT", body: { intent } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["agenda"] });
      void client.invalidateQueries({ queryKey: ["home"] });
    },
  });
}

export function useListingEdit(listing: Pick<Listing, "kind" | "id">) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Pick<Listing, "visibility" | "tagline" | "pitch" | "heroUrl" | "soundUrl">>) =>
      api(
        `/api/campaigns/${encodeURIComponent(listing.id)}/listing`,
        { method: "PATCH", body: patch },
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["listing", listing.kind, listing.id] });
      void client.invalidateQueries({ queryKey: ["table", listing.kind, listing.id] });
      void client.invalidateQueries({ queryKey: ["home"] });
      void client.invalidateQueries({ queryKey: ["homes"] });
    },
  });
}

export function useCatalogEdit(gameId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Pick<CatalogEntry, "category" | "summary" | "coverUrl">>) =>
      api(`/api/games/${encodeURIComponent(gameId)}/catalog`, { method: "PATCH", body: patch }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["games"] });
      void client.invalidateQueries({ queryKey: ["home"] });
      void client.invalidateQueries({ queryKey: ["homes"] });
    },
  });
}

export interface TableLink {
  id: string;
  label: string;
  url: string;
  kind: string;
  visibility: Visibility;
}

export interface PageSummary {
  slug: string;
  title: string;
  visibility: Visibility;
  updatedAt: number;
}

export interface Page extends PageSummary {
  body: string;
  updatedBy: Person | null;
  source: "cms" | "kith";
}

export interface Table {
  listing: Listing;
  member: boolean;
  canEdit: boolean;
  links: TableLink[];
  pages: PageSummary[];
}

export const useTable = (kind: string, id: string) =>
  useQuery({
    queryKey: ["table", kind, id],
    queryFn: () => api<Table>(`/api/v1/tables/${kind}/${encodeURIComponent(id)}`),
    retry: false,
  });

export const usePage = (kind: string, id: string, slug: string, enabled = true) =>
  useQuery({
    queryKey: ["page", kind, id, slug],
    queryFn: () => api<{ page: Page }>(`/api/v1/tables/${kind}/${encodeURIComponent(id)}/pages/${encodeURIComponent(slug)}`),
    retry: false,
    enabled,
  });

/** Organisers' writes to a table's links and pages. */
export function useTableEdits(kind: string, id: string) {
  const client = useQueryClient();
  const base = `/api/tables/${kind}/${encodeURIComponent(id)}`;
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["table", kind, id] });
    void client.invalidateQueries({ queryKey: ["home"] });
  };
  return {
    addLink: useMutation({
      mutationFn: (link: { label: string; url: string; kind: string; visibility: Visibility }) =>
        api(`${base}/links`, { method: "POST", body: link }),
      onSuccess: refresh,
    }),
    removeLink: useMutation({
      mutationFn: (linkId: string) => api(`/api/links/${encodeURIComponent(linkId)}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
    putPage: useMutation({
      mutationFn: ({ slug, ...page }: { slug: string; title: string; body: string; visibility: Visibility }) =>
        api(`${base}/pages/${encodeURIComponent(slug)}`, { method: "PUT", body: page }),
      onSuccess: (_data, vars) => {
        refresh();
        void client.invalidateQueries({ queryKey: ["page", kind, id, vars.slug] });
      },
    }),
    removePage: useMutation({
      mutationFn: (slug: string) => api(`${base}/pages/${encodeURIComponent(slug)}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}

/** One seat at a table: the person (when signed in) and who they play. */
export interface Seat {
  person: Person | null;
  character: string | null;
  /** The character's sheet: the player's own link, or the words table's. */
  sheetUrl: string | null;
  /** A few words about the character, as the player wrote them. */
  description: string | null;
  /** The viewer's own seat, whose character they can write. */
  mine: boolean;
  role: "gm" | "player";
  state: "in" | "waitlisted";
}

/** A card on the games hub. Mirrors src/hub/home-base.ts. */
export interface GameSummary {
  kind: "campaign";
  slug: string;
  name: string;
  state: string;
  label: string | null;
  tagline: string | null;
  /** Markdown. */
  pitch: string | null;
  imageUrl: string | null;
  logoUrl: string | null;
  lead: Person | null;
  soundUrl: string | null;
  players: number;
  capacity: number | null;
  next: number | null;
  mine: boolean;
  open: boolean;
}

export interface CampaignHome {
  kind: "campaign";
  slug: string;
  listing: Listing;
  member: boolean;
  canEdit: boolean;
  roster: Seat[];
  upcoming: AgendaRow[];
  /** Sessions already played, newest first. */
  past: PastSession[];
  /** The viewer may name past sessions: the GM or an organiser. */
  canName: boolean;
  calendarUrl: string | null;
  links: TableLink[];
  pages: PageSummary[];
}

export interface PastSession {
  sessionId: string;
  number: number | null;
  startsAt: number;
  title: string | null;
}

export type HomeBase = CampaignHome;

export const useHomes = () =>
  useQuery({
    queryKey: ["homes"],
    queryFn: () => api<{ asOf: number; games: GameSummary[] }>("/api/v1/homes"),
  });

export const useHome = (slug: string) =>
  useQuery({
    queryKey: ["home", slug],
    queryFn: () => api<{ asOf: number; home: HomeBase }>(`/api/v1/homes/${encodeURIComponent(slug)}`),
    retry: false,
  });

/** Organisers: call off one session. The console's own cancel, so Discord and calendars follow. */
export function useCancelSession() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => api(`/api/sessions/${encodeURIComponent(sessionId)}/cancel`, { method: "POST", body: {} }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["home"] });
      void client.invalidateQueries({ queryKey: ["homes"] });
      void client.invalidateQueries({ queryKey: ["agenda"] });
    },
  });
}

/** Name an episode after it was played, or clear its name with an empty one. */
export function useNameSession() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, title }: { sessionId: string; title: string }) =>
      api(`/api/v1/sessions/${encodeURIComponent(sessionId)}/title`, { method: "PUT", body: { title } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["home"] });
    },
  });
}

/** The stop sign: an alert naming you in the game's Discord, and an email to the organiser. */
export function useStopSign(slug: string) {
  return useMutation({
    mutationFn: () =>
      api<{ id: string; posted: boolean; unconfirmed: boolean; emailed: boolean }>(
        `/api/v1/homes/${encodeURIComponent(slug)}/stop`,
        { method: "POST", body: {} },
      ),
  });
}

/** The suggestion box. Anonymous keeps no name at all. */
export function useSuggestion(slug: string) {
  return useMutation({
    mutationFn: (input: { body: string; anonymous: boolean }) =>
      api<{ ok: true }>(`/api/v1/homes/${encodeURIComponent(slug)}/suggestions`, { method: "POST", body: input }),
  });
}

/** A player's own character on a campaign they're on the roster of. */
export function useCharacter(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; sheetUrl: string; description: string }) =>
      api<{ ok: true }>(`/api/v1/homes/${encodeURIComponent(slug)}/character`, { method: "PUT", body: input }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["home", slug] });
    },
  });
}

/** One of your circles, with your role in it. Mirrors `Circle` in src/api/v1/schemas.ts. */
export interface Circle {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  role: "owner" | "organiser" | "member";
}

/** Your circles, for naming the circle a row or an inbox item belongs to. */
export const useCircles = () =>
  useQuery({
    queryKey: ["circles"],
    queryFn: () => api<{ user: Person; circles: Circle[] }>("/api/v1/me"),
    staleTime: 5 * 60_000,
    select: (data) => data.circles,
  });

interface InboxSession {
  id: string;
  title: string;
  startsAt: number;
}

interface InboxBase {
  /** Stable for as long as the item waits. */
  id: string;
  /** When it started waiting, unix seconds. */
  at: number;
  circleId: string;
  table: { id: string; name: string } | null;
}

/** One thing waiting on you. Mirrors `InboxItem` in src/api/v1/schemas.ts. */
export type InboxItem =
  | (InboxBase & { kind: "on-hold"; session: InboxSession; out: string[]; saidIn: number; roster: number })
  | (InboxBase & { kind: "door"; person: Person; tables: string[] })
  | (InboxBase & { kind: "recap"; session: InboxSession })
  | (InboxBase & { kind: "stop-sign"; game: string; person: Person | null })
  | (InboxBase & {
      kind: "suggestion";
      game: string;
      suggestionId: string;
      body: string;
      author: Person | null;
      dayOnly: boolean;
    });

export const useInbox = (enabled = true) =>
  useQuery({
    queryKey: ["inbox"],
    queryFn: () => api<{ asOf: number; items: InboxItem[] }>("/api/v1/me/inbox"),
    enabled,
  });

/** After an answer from the inbox: the inbox, and whatever the answer moved on the agenda. */
function useInboxRefresh() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ["inbox"] });
    void client.invalidateQueries({ queryKey: ["agenda"] });
    void client.invalidateQueries({ queryKey: ["home"] });
  };
}

/** An evening on hold: call it off, or find another date. The DM's own buttons. */
export function useGmCall() {
  const refresh = useInboxRefresh();
  return useMutation({
    mutationFn: ({ sessionId, choice, startsAt }: { sessionId: string; choice: "cancel" | "move"; startsAt: number }) =>
      api<{ outcome: "cancelled" | "moving"; message: string }>(`/api/v1/sessions/${encodeURIComponent(sessionId)}/gm-call`, {
        method: "POST",
        body: { choice, startsAt },
      }),
    onSettled: refresh,
  });
}

/** Somebody at the door: let them into the server, or turn them away. */
export function useDoor() {
  const refresh = useInboxRefresh();
  return useMutation({
    mutationFn: ({ userId, answer }: { userId: string; answer: "let-in" | "turn-away" }) =>
      api<{ outcome: "let-in" | "turned-away" | "unchanged"; inviteUrl: string | null }>(`/api/v1/door/${encodeURIComponent(userId)}`, {
        method: "PUT",
        body: { answer },
      }),
    onSettled: refresh,
  });
}

/** The recap of a session you ran, posted in its thread. */
export function useRecap() {
  const refresh = useInboxRefresh();
  return useMutation({
    mutationFn: ({ sessionId, body }: { sessionId: string; body: string }) =>
      api<{ body: string }>(`/api/v1/sessions/${encodeURIComponent(sessionId)}/recap`, { method: "POST", body: { body } }),
    // Refused too: written already, or no longer theirs, it may have left the inbox.
    onSettled: refresh,
  });
}

/** Mark a suggestion read: it leaves the inbox. */
export function useSuggestionRead() {
  const refresh = useInboxRefresh();
  return useMutation({
    mutationFn: ({ suggestionId, read }: { suggestionId: string; read: boolean }) =>
      api<{ read: boolean }>(`/api/v1/suggestions/${encodeURIComponent(suggestionId)}`, { method: "PUT", body: { read } }),
    onSettled: refresh,
  });
}
