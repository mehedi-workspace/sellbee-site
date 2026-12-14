# Play Console setup kit

Sets up a **new Google Play app listing** the same way every time: privacy policy, sign-in details,
ads, advertising ID, government / financial / health declarations, target audience, data safety,
content rating, contact details, category, store listing (text, icon, feature graphic, screenshots
in order) and countries. Used for Honio (`apps/honio.json`); copy that file for other apps.

## Files

| File | What it is |
|---|---|
| `play-kit.js` | The steps. Each step runs on its own Play Console page. |
| `make-step.py` | Prints the exact JavaScript to paste for `load` (or one step), with an app's settings filled in. |
| `apps/<app>.json` | One app's answers. Public — keep secrets out (pass them on the command line). |
| `apps/<app>-description.txt` | Full store description. |

## Run it (Claude, in the built-in browser)

1. Create the app in Play Console (name, package, App, Free, both declarations) and put the new
   app number from the URL into `apps/<app>.json` → `appId`.
2. `python3 make-step.py apps/<app>.json load review.password=<reviewer code>`
   Open the URL it prints, paste the JavaScript into the page-script tool once.
3. `PK.start(['privacy','signin','ads','adid','government','finance','health','target','datasafety','rating','contact'], __cfg)`
   then poll `PK.log` / `PK.done` (each tool call can wait ~40 s; long steps keep running).
4. **Real-click steps** (Play ignores scripted clicks there):
   - `PK.run('category', __cfg)` → click the point it returns with the real mouse,
     `PK.run('categoryPick', __cfg)` → click that point, then `PK.run('categorySave', __cfg)`.
   - `PK.run('countries', __cfg)` → click the point, then `PK.run('countriesSave', __cfg)`.
   Points are in the 800×600 screenshot frame. Use `PK.go(step, __cfg)` to switch pages without
   losing the kit.
5. `PK.start(['listing'], __cfg)`. Images are fetched from the URLs in the JSON (host them first).
6. Check: Dashboard → "Set up your app" should say 11 of 11.

## Rules learnt the hard way

- Sign-in details must be saved **before** Target audience (Play refuses otherwise).
- A full page reload drops the kit; switch pages with `PK.go`.
- "Change saved" toasts linger; the kit waits for the old one to clear before each step.
- Question text can share a box with its answers or contain links; options are matched by the
  first text after the radio/checkbox.
- In Data safety step 3, sections fold/unfold; the kit only opens folded sections when it needs one.
- Store listing "Save as draft" is not enough; the kit also does Next → Save.
- Play Console blocks loading outside scripts (CSP / Trusted Types) — don't try to get round it;
  paste the kit instead.
- The first app bundle for a new app has to go through the website (not the Publishing API);
  the build helper's `serve.flag` lets the browser pane load the `.aab` from the laptop only.
