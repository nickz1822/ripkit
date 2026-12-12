# RipKit

Electric dirt bike parts finder. Pick your bike, browse parts that fit it, build a list with a running total, and share it.

Live site: https://ripkit.vercel.app

## What's in here

| File | What it does |
|------|--------------|
| `index.html` | The whole app: page, styles, parts database and logic in one file |
| `manifest.webmanifest`, `sw.js`, `icons/` | Make RipKit installable on a phone and usable offline |
| `vercel.json` | Hosting config (empty is fine) |

## Run it locally

No install needed. From this folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. (Use the server rather than double-clicking the file, otherwise the install files and share links won't work.)

## Adding or editing parts

Open `index.html` and find `const PARTS`. Each part looks like this:

```js
{ id:'s29', model:'R Series', cat:'Power / Drivetrain', name:'Part name', brand:'Brand',
  level:'beginner', desc:'One or two sentences.', price:699, badge:'hot', link:'https://...' }
```

- `id` must be unique.
- `model` is one variant name from `BIKES`, or a list like `['R Series','S Series']` if the part fits several.
- `level` is `beginner` or `advanced`. `badge` is `hot`, `top`, `new` or `''`.
- `link` is the product page. Leave it `'#'` and RipKit builds an Amazon search for the part instead.
- Only list a part as "fits" if you have checked it fits. Brakes and forks matter.

Adding a new bike: add it to `BIKES`, add a `PARTS` list for it, and add a card for it in the bike picker.

## Turning on affiliate earnings

1. Join Amazon Associates and get your tracking ID (looks like `yourname-20`).
2. In `index.html`, set `AFFILIATE.amazonTag` near the top of the script.
3. The affiliate disclosure line in the footer turns on automatically.

Vendor links (REVRides, Charged Cycle Works, Chi Battery Systems and so on) need their own affiliate programs. Apply to each, then swap in the tracked links.

## Putting it on a phone

Open the site on the phone. On Android tap "Install app". On iPhone tap Share, then Add to Home Screen. It opens full screen like a normal app.

After changing the install files, bump `CACHE_VERSION` in `sw.js` so phones pick up the new version.

## Known gaps

- Prices are estimates. Check them against the seller before relying on them.
- Footer links (About, Submit a Part, Community, Contact) don't go anywhere yet.
- Many parts still use an Amazon search link instead of a specific product link.
- `ripkit.pdf` is an old snapshot of an earlier design.


## Tabs and the 3D bike

The site has three tabs: Home, Parts and My Build. My Build shows a spinnable 3D bike that changes with the parts you pick
(battery, motor, controller, wheels, brakes, suspension, bars, seat, body, lights, drivetrain).

- `src/bike3d.src.js` is the readable source. `bike3d.js` is the built file the site loads.
- After editing the source, run `npm install` once, then `npm run build:3d`, and commit both files.
- `compOf()` in `index.html` decides which part of the bike each catalog part changes (based on its name and category).
