import type { components, paths } from './v1.generated'

export type { components, paths } from './v1.generated'

type Schemas = components['schemas']
export type Me = Schemas['Me']
export type Person = Schemas['Person']
export type Circle = Schemas['Circle']
export type CircleRole = Schemas['CircleRole']
export type Agenda = Schemas['Agenda']
export type AgendaEntry = Schemas['AgendaEntry']
export type Quorum = Schemas['Quorum']
export type CampaignSummary = Schemas['CampaignSummary']
export type Campaign = Schemas['Campaign']
export type Listing = Schemas['Listing']
export type Visibility = Schemas['Visibility']
export type Seat = Schemas['Seat']
export type CampaignSessions = Schemas['CampaignSessions']
export type PastSession = Schemas['PastSession']
export type Session = Schemas['Session']
export type GameDay = Schemas['GameDay']
export type Poll = Schemas['Poll']
export type PollDate = Schemas['PollDate']
export type PublicCampaign = Schemas['PublicCampaign']
export type ErrorBody = Schemas['Error']
export type ErrorCode = ErrorBody['error']['code']

type Method = 'get' | 'put' | 'post'
/** The 200 answer of a route, as the contract says. */
export type Answer<P extends keyof paths, M extends Method> = paths[P][M] extends {
  responses: { 200: { content: { 'application/json': infer T } } }
}
  ? T
  : never
/** The JSON body a route takes. */
export type Body<P extends keyof paths, M extends Method> = paths[P][M] extends {
  requestBody: { content: { 'application/json': infer B } }
}
  ? B
  : never

/** Every refusal Kith gives, in the one shape `/v1` answers with. */
export class KithError extends Error {
  readonly status: number
  readonly code: ErrorCode

  constructor(status: number, code: ErrorCode, message: string) {
    super(message)
    this.name = 'KithError'
    this.status = status
    this.code = code
  }
}

export interface KithClientOptions {
  /** Where `/v1` is. Default `https://kith.town/api/v1`; `/api/v1` on kith.town itself. */
  baseUrl?: string
  /** A fetch to call it with: a service binding's, or a test's. Default the global fetch. */
  fetch?: (request: Request) => Promise<Response>
  /** Sent with every request, such as a token once Kith takes one. */
  headers?: Record<string, string>
  /** `include` to send the cookie to another origin from a page; a page's own origin sends it anyway. */
  credentials?: 'omit' | 'same-origin' | 'include'
}

/** Kith's `/v1` for one caller. Each method answers what the contract says, or throws a `KithError`. */
export interface KithClient {
  /** Who you are, and your circles with your role in each. */
  me(): Promise<Answer<'/me', 'get'>>
  circle(id: string): Promise<Answer<'/circles/{id}', 'get'>>
  /** Every session on your calendar for the next six weeks. */
  agenda(): Promise<Answer<'/me/agenda', 'get'>>
  campaigns(): Promise<Answer<'/campaigns', 'get'>>
  campaign(id: string): Promise<Answer<'/campaigns/{id}', 'get'>>
  roster(campaignId: string): Promise<Answer<'/campaigns/{id}/roster', 'get'>>
  campaignSessions(campaignId: string): Promise<Answer<'/campaigns/{id}/sessions', 'get'>>
  session(id: string): Promise<Answer<'/sessions/{id}', 'get'>>
  gameDays(): Promise<Answer<'/game-days', 'get'>>
  gameDay(id: string): Promise<Answer<'/game-days/{id}', 'get'>>
  poll(id: string): Promise<Answer<'/polls/{id}', 'get'>>
  /** Say whether you can make a session, with a line beside it if you like. */
  rsvp(
    sessionId: string,
    body: Body<'/sessions/{id}/rsvp', 'put'>
  ): Promise<Answer<'/sessions/{id}/rsvp', 'put'>>
  /** Take a seat at a game day, queue for one, say you're interested, or give it back. */
  seat(
    gameDayId: string,
    body: Body<'/game-days/{id}/seat', 'put'>
  ): Promise<Answer<'/game-days/{id}/seat', 'put'>>
  /** The dates you can make on a poll, all at once. */
  answerPoll(
    pollId: string,
    body: Body<'/polls/{id}/response', 'put'>
  ): Promise<Answer<'/polls/{id}/response', 'put'>>
  /** The campaigns running or signing up, as a stranger sees them: the same for every caller. */
  directory(): Promise<Answer<'/directory/campaigns', 'get'>>
}

const DEFAULT_BASE = 'https://kith.town/api/v1'
/** What a refusal means when it comes from something in front of Kith, with no body of Kith's. */
const BY_STATUS: Partial<Record<number, ErrorCode>> = {
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  415: 'unsupported',
  429: 'rate_limited'
}
const CODES: readonly ErrorCode[] = [
  'invalid',
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
  'unsupported',
  'rate_limited',
  'internal'
]

export function kithClient(options: KithClientOptions = {}): KithClient {
  const given = (options.baseUrl ?? DEFAULT_BASE).replace(/\/+$/, '')
  // A relative base (`/api/v1`) is the page's own origin, as fetch would read it; off a page there is none.
  const page = (globalThis as { location?: { origin: string } }).location?.origin
  if (!/^https?:/.test(given) && !page) {
    throw new TypeError(
      `kithClient: a relative baseUrl (${given}) needs a page to be relative to; give a full URL.`
    )
  }
  const base = /^https?:/.test(given) ? given : `${page}/${given.replace(/^\/+/, '')}`
  const send = options.fetch ?? ((request: Request) => fetch(request))
  const id = (value: string): string => encodeURIComponent(value)

  async function call<T>(method: 'GET' | 'PUT', path: string, body?: unknown): Promise<T> {
    const headers = new Headers(options.headers)
    headers.set('accept', 'application/json')
    if (body !== undefined) headers.set('content-type', 'application/json')
    const response = await send(
      new Request(`${base}${path}`, {
        method,
        headers,
        // Only when asked: a Worker's Request has historically refused the field.
        ...(options.credentials ? { credentials: options.credentials } : {}),
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      })
    )
    const text = await response.text()
    let parsed: unknown
    try {
      parsed = text ? JSON.parse(text) : undefined
    } catch {
      parsed = undefined
    }
    if (!response.ok) throw refusal(response.status, parsed)
    return parsed as T
  }

  return {
    me: () => call('GET', '/me'),
    circle: circleId => call('GET', `/circles/${id(circleId)}`),
    agenda: () => call('GET', '/me/agenda'),
    campaigns: () => call('GET', '/campaigns'),
    campaign: campaignId => call('GET', `/campaigns/${id(campaignId)}`),
    roster: campaignId => call('GET', `/campaigns/${id(campaignId)}/roster`),
    campaignSessions: campaignId => call('GET', `/campaigns/${id(campaignId)}/sessions`),
    session: sessionId => call('GET', `/sessions/${id(sessionId)}`),
    gameDays: () => call('GET', '/game-days'),
    gameDay: gameDayId => call('GET', `/game-days/${id(gameDayId)}`),
    poll: pollId => call('GET', `/polls/${id(pollId)}`),
    rsvp: (sessionId, body) => call('PUT', `/sessions/${id(sessionId)}/rsvp`, body),
    seat: (gameDayId, body) => call('PUT', `/game-days/${id(gameDayId)}/seat`, body),
    answerPoll: (pollId, body) => call('PUT', `/polls/${id(pollId)}/response`, body),
    directory: () => call('GET', '/directory/campaigns')
  }
}

/** A refusal as a `KithError`, whatever came back: the contract's shape, or something else in the way. */
function refusal(status: number, parsed: unknown): KithError {
  if (parsed && typeof parsed === 'object' && 'error' in parsed) {
    const error = parsed.error
    if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
      const code = CODES.find(c => c === error.code)
      if (code && typeof error.message === 'string')
        return new KithError(status, code, error.message)
    }
  }
  return new KithError(
    status,
    BY_STATUS[status] ?? (status >= 500 ? 'internal' : 'invalid'),
    `Kith answered ${status}.`
  )
}
