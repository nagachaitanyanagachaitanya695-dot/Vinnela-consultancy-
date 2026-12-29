# Vineela Teaching Careers

The website of Vineela Teaching Careers: teachers and schools across South India.

## Run it

```
pnpm install
pnpm dev      # http://localhost:3000
pnpm build    # the version that goes live
```

## Change the words

Openings, states, subjects, phone numbers and all other copy are in `lib/content.ts`.
Add or remove a line in `OPENINGS` and the search, the map and the cards follow.

Without a database the forms open the visitor's own email app, addressed to Vineela.
With one, they save the registration and the staff section lists it.

## Database

Postgres. On Vercel: Storage, Create database, Neon, connect it to the project, deploy again.

| Setting | What for |
| --- | --- |
| `DATABASE_URL` | the pooled address, used by the site |
| `DATABASE_URL_UNPOOLED` | the direct address, used by migrations (Neon sets it) |
| `DATABASE_URL_READ` | optional: a read replica for the lists. If it is away, the main database answers |

Every change to the tables is a new numbered file in `db/migrations`. The build runs the new
ones once and remembers them in `schema_migrations`. Never edit a file that has run.
Short outages are retried with growing waits (`lib/retry.ts`), on the server and in the form.

## Staff section

At `/staff/<STAFF_KEY>`: the list of people, status, search, Excel download and a read-only SQL box.
Any other address under `/staff` is a page that does not exist. Settings: `STAFF_KEY`, `STAFF_USER`,
`STAFF_PASSWORD_HASH` and `SESSION_SECRET`. `pnpm password` makes a new set; a new password signs everyone out.
Never put these in the code, this repository is public.

## Safety

`next.config.ts` holds the security headers of the public page and how long pictures are cached.
`proxy.ts` holds the stricter ones of the staff section. `lib/server/guard.ts` refuses requests that
come from other websites (CSRF) and counts how often one visitor sends something.

## Uptime and load

`.github/workflows/uptime.yml` looks at the site every ten minutes and opens an issue when it is
down, which GitHub sends by email. GitHub pauses it after 60 days without a change to the repository.
`pnpm load` tests how many people a copy on your own computer can take.

## Where the 3D lives

| File | What it holds |
| --- | --- |
| `three/world.ts` | camera flight, opening, quality keeper |
| `three/scenes.ts` | the chapters: the night studio, map, subjects, door, classroom, steps, forms, globe, name |
| `three/studio.ts` | the studio itself: dark wall, mirror floor, neon rings, floating beads |
| `three/warp.ts` | streaks of light during the flights |
| `three/objects.ts` | the school objects |
| `three/dust.ts` | the chalk dust and the words it writes |
| `lib/director.ts` | ties the scroll position to the flight |

The name in the opening is written in `write()` in `three/dust.ts`.
Visitors without WebGL get the pictures in `public/stage`.

## Credits

Map outlines from [SVG Maps](https://github.com/VictorCazanave/svg-maps), CC BY 4.0, simplified.
Fonts are under the SIL Open Font License.

The WhatsApp number is `CONTACT.whatsapp` in `lib/content.ts`. The message that is already typed is in `chatLink()` in the same file; job cards add the role and city.
