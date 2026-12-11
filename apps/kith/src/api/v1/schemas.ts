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
      code: z.enum(["invalid", "unauthenticated", "forbidden", "not_found", "internal"]),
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
