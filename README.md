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

The forms open the visitor's own email app, addressed to Vineela. No message is stored on a server.

## Where the 3D lives

| File | What it holds |
| --- | --- |
| `three/world.ts` | camera flight, opening, quality keeper |
| `three/scenes.ts` | the chapters: book, map, subjects, door, classroom, steps, forms, globe, name |
| `three/objects.ts` | the school objects |
| `three/dust.ts` | the chalk dust and the words it writes |
| `lib/director.ts` | ties the scroll position to the flight |

The name in the opening is written in `write()` in `three/dust.ts`.
Visitors without WebGL get the pictures in `public/stage`.

## Credits

Map outlines from [SVG Maps](https://github.com/VictorCazanave/svg-maps), CC BY 4.0, simplified.
Fonts are under the SIL Open Font License.
