# Design system — MarketIntel

Read this before changing anything visual. These are not preferences. They come
from §6 of the client's build plan, they are enforced in code and tests, and a
change that breaks one is a defect rather than a restyle.

The whole palette and type scale live in `apps/web/src/app/globals.css`. That
file is the only place a colour is allowed to be defined.

---

## The one rule everything else serves

**This is a financial instrument table, not a marketing page.** A reader scans
it for a number and a direction. Every decision below exists to make a price
easier to compare and harder to misread. Decoration that competes with the data
is a regression, however good it looks in isolation.

---

## Hard constraints

Breaking any of these is a bug.

| Rule | Why | Enforced by |
|---|---|---|
| **Zero box-shadows** | Depth comes from spacing, not elevation | `* { box-shadow: none }` in `globals.css` |
| **Saturated colour means direction and nothing else** | Green/red are `--bull`/`--bear`. If a decorative element is green, a falling price is harder to spot | review |
| **`--action` is for links and buttons only** | The one non-directional accent | review |
| **One radius: 6px** (`--radius-ui`) | More than one reads as two design systems | token |
| **One border colour, one weight** (`--color-line`) | Borders separate; they do not emphasise | token |
| **No gradients, no tinted section washes, no coloured panel headers** | All three are decoration competing with a signal badge | review |
| **Tables, not card grids**, for anything comparable | Comparison is a table's job; cards make two prices hard to line up | review |
| **Every figure is `tabular-nums`** | Set globally on `td`/`th`; proportional digits make a price column wobble | `globals.css` |
| **Colours only in `globals.css`** | A hex in a component is invisible to dark mode | review |
| **Skeletons match final row height exactly** | `ROW_HEIGHT` is shared with `TickerTable`; layout shift on a price table reads as a bug | `components/ui/Skeleton.tsx` |
| **The logged-out homepage hero IS the live dashboard** | No marketing headline above real data | `app/page.tsx` |

## Type scale

Body plus two sizes above it. That is the entire budget.

- `--text-small` 13px — labels, timestamps
- `--text-body` 14px — default
- `--text-lg` 18px — section headings
- `--text-xl` 28px — page title, price hero

Two families, no more: `--font-sans` (Public Sans) for UI, `--font-mono`
(IBM Plex Mono) for figures.

## Spacing

8px scale. `--spacing-row` (52px) is the table row height and is shared with the
skeleton loader — change one and you must change the other.

## Colour tokens

```
--color-bg       page            --color-bull       up
--color-surface  tables, panels  --color-bear       down
--color-ink      primary text    --color-flat       unchanged / unknown
--color-muted    labels, times   --color-action     links and buttons only
--color-line     borders         --color-bull-wash  behind a signal badge only
                                 --color-bear-wash  behind a signal badge only
```

## Dark mode

`@theme` emits custom properties on `:root`; dark mode redefines those same
properties under `@media (prefers-color-scheme: dark)` and
`:root[data-theme="dark"]`. **No component changes for theming, ever.**

The directional colours are *not* the light ones reused — `#0e8a5f` on `#0f1114`
is under 3:1. The dark palette lifts bull and bear until they clear 4.5:1 on the
dark surface. Any new colour must clear 4.5:1 in **both** themes.

`color-scheme` is set alongside, or the browser keeps light scrollbars and
flashes white between navigations.

---

## What this product may never do

- **Never render "unknown" as a value.** A sector with nothing to weight is grey
  and labelled `n/a`, never flat green. A scheduled earnings date shows `—` for
  its actual, never `0.00`. A missing signal says "No signal yet", never a score.
- **Never show simulated data unlabelled.** Rows carry `source`; the UI names
  which part is simulated.
- **Never drop the "not financial advice" line.** It lives in the root layout so
  a new page cannot omit it.
- **Never let a gate be enforced in the UI.** Paid data is absent from the
  payload, not hidden with CSS.

---

## Where improvement is genuinely wanted

Within everything above, these are open and worth attention:

- **Hierarchy on the dashboard.** Seven rows, a feed and a disclaimer compete;
  the eye does not land anywhere first.
- **Empty and loading states.** "No signal yet" repeated down a column reads as
  broken rather than as honest. Same for an empty feed panel.
- **The signal badge's hover breakdown** is the product's main explainability
  feature and is easy to miss entirely.
- **Density and rhythm.** The 8px scale is respected but not used expressively;
  sections run together.
- **`/markets` on a narrow screen.** The treemap and two tables were built
  desktop-first.
- **Typographic detail** — alignment of the figure columns, label casing,
  treatment of the "Updated …" timestamp.

Improve these by removing and arranging, not by adding colour, shadow or motion.
