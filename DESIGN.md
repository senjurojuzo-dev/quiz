# Quiz Game Design System

This document records the visual system present in the project reference styles. The implementation is currently CSS, not Tailwind; Tailwind snippets below are closest equivalents for future work. Values marked "source" are explicit in the stylesheets. Values marked "approx." are conversions of source `rgba()` colors to opaque hex and should not replace the alpha value when translucency matters.

## 1. Colors

### Core tokens

| Role | Exact source value | Closest Tailwind class / config entry |
|---|---|---|
| Primary / gold | `#e4b85c` | `amber-400` is closest; use `primary: '#e4b85c'` |
| Champagne highlight | `#f5dfab` | `amber-200` is closest; `champagne: '#f5dfab'` |
| Secondary / red | `#c4233b` (used in gradients/glows) | `secondary: '#c4233b'` |
| Accent green | `#138a53` (used in glows) | `emerald-600` is closest; `accent: '#138a53'` |
| Background | `#050a08` | `green-950` is closest; `background: '#050a08'` |
| Deep stage background | `#060b09` -> `#0a1410` -> `#07090b` gradient | `background: '#050a08'`; preserve the source gradient |
| Surface / glass | `rgba(11, 21, 17, 0.68)` | `surface: 'rgba(11,21,17,.68)'` |
| Text / ivory | `#f8f5ee` | `stone-100` is closest; `text: '#f8f5ee'` |
| Muted text | `rgba(248, 245, 238, 0.68)` | `text-white/70` is closest; `muted: 'rgba(248,245,238,.68)'` |
| Subtle text | `rgba(248, 245, 238, 0.45)` | `text-white/50` is closest; `subtle: 'rgba(248,245,238,.45)'` |
| Hairline border | `rgba(255, 255, 255, 0.11)` | `border-white/10` is closest |
| Gold border | `rgba(228, 184, 92, 0.34)` | `border-amber-400/35` is closest |
| Success | `#22b570` / `#68e9a8` for live indicators | `success: '#22b570'` |
| Warning | `#e4b85c` | `warning: '#e4b85c'` |
| Error | `#e03c55` / `#ff4237` in game effects | `error: '#e03c55'` |

Suggested `tailwind.config.js` extension:

```js
extend: {
  colors: {
    primary: '#e4b85c',
    champagne: '#f5dfab',
    secondary: '#c4233b',
    accent: '#138a53',
    background: '#050a08',
    surface: 'rgba(11, 21, 17, 0.68)',
    ink: '#f8f5ee',
    muted: 'rgba(248, 245, 238, 0.68)',
    subtle: 'rgba(248, 245, 238, 0.45)',
    success: '#22b570',
    warning: '#e4b85c',
    error: '#e03c55',
  },
}
```

The stage background is not a flat color. Preserve this source treatment:

```css
background:
  radial-gradient(ellipse 75% 55% at 50% -10%, rgba(168,28,48,.28), transparent 68%),
  radial-gradient(ellipse 65% 55% at 12% 90%, rgba(19,138,83,.22), transparent 65%),
  radial-gradient(ellipse 60% 50% at 88% 85%, rgba(228,184,92,.14), transparent 65%),
  linear-gradient(175deg, #060b09 0%, #0a1410 52%, #07090b 100%);
```

The admin screen is a related variant with source tokens `#09251b` background, `#fff` text, `#b7c9bd` muted, `#42bd78` green, `#e94d4d` red, and `#f5d477` yellow.

## 2. Typography

### Fonts

- Game display: `Syne`, fallback `Plus Jakarta Sans`, then `sans-serif`.
- Game body: `Plus Jakarta Sans`, fallback `system-ui, -apple-system, sans-serif`.
- Admin display: `Space Grotesk`, weights 500/600/700.
- Admin body: `DM Sans`, weights 400/500/600/700/800.
- The game stylesheet uses these names but does not include its Google Fonts import. The admin stylesheet imports: [`DM Sans` and `Space Grotesk`](https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap). A separate game font link is not confirmed in the source and should be verified before adding one.

### Scale and rhythm

The source uses responsive `clamp()` values rather than a complete fixed scale. Use these confirmed values:

| Element | Size | Weight | Line height |
|---|---:|---:|---:|
| H1 / hero title | `clamp(2.3rem, 11vw, 3.5rem)` on admin mobile; other game hero values are component-specific | 700–800 | Not explicitly set; do not assume |
| H2 / game heading | `clamp(2rem, 5vw, 3.25rem)` in admin | 700 | Not explicitly set |
| H3 / panel heading | `1.34rem` in admin | 700 | Browser default / not explicitly set |
| Body | `1rem` browser base | 400 | Not globally set in game; admin body copy uses `1.55` in selected blocks |
| Small / utility | `0.56rem–0.86rem` depending on component | 600–800 | Not globally set |
| Form textarea | `0.8rem` | inherited | `1.5` |

Display text is often uppercase or letter-spaced: hero buttons use `0.96rem`, weight `700`, `0.06em` letter spacing, uppercase. Eyebrows and live labels use approximately `0.1em–0.2em` letter spacing and weight `800`.

## 3. Spacing

The source does not define a formal spacing token scale. Confirmed recurring values are:

`4px, 5px, 6px, 7px, 8px, 9px, 10px, 11px, 12px, 13px, 14px, 15px, 16px, 18px, 20px, 22px, 24px, 32px, 34px, 36px, 40px, 72px`.

For Tailwind work, map the practical scale as `1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 18` in 4px units, while retaining one-off values where the source requires them.

- Game screen padding: `72px 24px 40px`.
- Arena screen: `padding-top: 74px`, `padding-bottom: 36px`, `gap: 20px`.
- Arena inner layout gap: `22px`.
- Admin panel padding: `22px`; `18px` at `max-width: 760px`; `15px` at `max-width: 430px`.
- Common component gaps: `8px`, `10px`, `12px`, `18px`, `20px`.
- Admin game layout gap: `18px`.

## 4. Layout

- Main game content max width: `1320px` for scoreboard, `1180px` for the arena center, `1120px` for the roster-style content, and `780px` for some modal content. There is no single global container width.
- Game screen is centered with flex; arena content is stacked vertically.
- Scoreboard grid: `1fr auto 1fr`, gap `16px`.
- Duel / matchup sections use two columns; at `max-width: 720px`, they become one column.
- Wide wheel arena at large screens uses `minmax(220px, 1fr) minmax(0, min(44vw, 72vh, 1000px)) minmax(220px, 1fr)`.
- Admin desktop game layout: `minmax(0, .94fr) minmax(0, 1.06fr)`, gap `18px`.
- Admin breakpoint: `760px` collapses the layout to one column.
- Admin mobile breakpoint: `430px` changes stage tabs to five equal columns with `5px` gap and reduces panel padding to `15px`.
- Additional game breakpoint: `520px` makes action buttons full width and stacks action groups.
- Large presentation breakpoint: `min-width: 1500px` and `min-height: 760px` locks the app to the viewport and hides overflow.
- Mobile behavior: collapse multi-column layouts, stack actions, reduce panel/wheel sizes, and keep controls within the viewport. Do not introduce horizontal scrolling.

## 5. Components

The following Tailwind class strings are direct equivalents of the source selectors, not currently-used classes.

### Buttons

Primary/gold:

```html
class="inline-flex items-center justify-center gap-2.5 rounded-full border border-white/25 px-8 py-[15px] font-sans text-[0.96rem] font-bold uppercase tracking-[0.06em] text-[#1f1404] shadow-[0_12px_34px_rgba(228,184,92,0.28),inset_0_1px_0_rgba(255,255,255,0.85)] transition-[transform,box-shadow,filter] duration-300 ease-out hover:-translate-y-0.5 hover:scale-[1.02] hover:brightness-105 active:translate-y-px active:scale-[0.985]"
```

Use `bg-[linear-gradient(135deg,#fbf0cd_0%,#e4b85c_52%,#c98b2c_100%)]` and `border-[rgba(255,245,214,0.65)]` on the same button. Disabled: `disabled:cursor-not-allowed disabled:opacity-[0.48]`.

Secondary:

```html
class="inline-flex items-center gap-2 rounded-full border border-white/[0.11] bg-white/[0.045] px-[18px] py-2.5 text-[0.86rem] font-semibold text-[#f8f5ee] backdrop-blur-[10px] transition-[transform,border-color,background] duration-200 hover:-translate-y-0.5 hover:border-[rgba(228,184,92,0.34)] hover:bg-[rgba(228,184,92,0.09)]"
```

### Cards / panels

Game glass card: `relative overflow-hidden rounded-[22px] border border-white/[0.11] bg-[rgba(11,21,17,0.68)] shadow-[0_20px_46px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-[18px]`.

Admin panel: `rounded-[18px] border border-[rgba(240,212,139,0.2)] bg-[rgba(9,39,29,0.91)] p-[22px] shadow-[0_18px_55px_rgba(5,2,22,0.2)]`; responsive padding is `p-[18px]` at 760px and `p-[15px]` at 430px.

### Inputs / forms

```html
class="w-full rounded-[9px] border border-[rgba(190,215,194,0.19)] bg-[rgba(4,20,14,0.58)] px-[11px] py-2.5 text-[0.8rem] text-white outline-none placeholder:text-[#766e91] focus:border-[rgba(87,190,112,0.8)] focus:ring-4 focus:ring-[rgba(87,190,112,0.12)]"
```

Textarea uses the same classes plus `resize-y leading-[1.5]`. Admin inputs use `bg-[rgba(5,23,15,0.78)]` and a champagne focus border/ring.

### Navbar / HUD

There is no conventional full navbar. The game uses a floating HUD pill: `inline-flex items-center gap-2 rounded-full border border-white/[0.11] bg-[rgba(9,17,14,0.72)] px-[15px] py-2 text-[0.82rem] font-semibold text-[#f8f5ee] shadow-[0_8px_24px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-[18px]`.

The admin topbar is `flex items-center justify-between gap-5 rounded-[16px] border border-[rgba(240,212,139,0.18)] bg-[linear-gradient(105deg,rgba(12,49,34,0.88),rgba(25,38,29,0.82))] px-[13px] py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.2),inset_0_1px_rgba(255,255,255,0.035)] backdrop-blur-[14px]`.

### Modals

Backdrop: `fixed inset-0 z-50 grid place-items-center bg-black/[0.82] p-4`; source modal panels use `max-width: 780px`, `rounded-[26px]`, `border border-[rgba(228,184,92,0.34)]`, and `shadow-[0_34px_96px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.1)]`.

### Tables

No dedicated table component or table-specific styles were found in the reference CSS. Treat table styling as unspecified; do not invent a striped, bordered, or dense table treatment until a reference is provided.

### Badges

Live badge: `inline-flex items-center gap-1.5 rounded-[99px] border border-[rgba(82,240,178,0.2)] px-2.5 py-1.5 text-[0.56rem] font-extrabold uppercase tracking-[0.1em] text-[#89efc1]`. The live dot is `h-1.5 w-1.5 rounded-full bg-[#68e9a8] shadow-[0_0_9px_#68e9a8]`.

## 6. Style details

- Radius language: pills `999px`; circular controls `50%`; main glass cards `22px`; modal cards `26px`; admin panels `18px`; compact cards `10px–16px`.
- Borders are hairline, low-opacity white or champagne gold. Avoid solid bright borders except for active/highlighted states.
- Shadows are soft, large, and layered: common values include `0 8px 24px rgba(0,0,0,.32)`, `0 20px 46px rgba(0,0,0,.4)`, `0 24px 70px rgba(0,0,0,.28)`, and `0 34px 96px rgba(0,0,0,.82)` for modals.
- Glass treatment uses `backdrop-filter: blur(10px–18px)` with translucent dark surfaces.
- Motion uses spring/expo curves: `cubic-bezier(0.22, 1.22, 0.36, 1)` and `cubic-bezier(0.16, 1, 0.3, 1)`. Typical transitions are `0.18s–0.35s`; modal and reveal animation is roughly `0.35s–0.78s`.
- Hover feedback is a small upward translation, brighter border/background, or glow. Disabled controls reduce opacity and use `cursor: not-allowed`.
- Icons are inline SVGs in the game HUD. Do not substitute emoji for interface icons. Preserve thin, geometric, monochrome icon styling; icon size is commonly `15px` in the HUD.
- Respect `prefers-reduced-motion: reduce`: disable decorative animation and reduce transition duration to approximately `0.01ms`.

## 7. Do’s and don’ts

### Do

- Keep the palette dark, warm, and cinematic: obsidian/green base with champagne-gold hierarchy and restrained red/green accents.
- Use translucent glass surfaces, hairline borders, soft depth shadows, and restrained glow.
- Keep controls pill-shaped when they are actions or status pills.
- Use uppercase, tracked labels only for eyebrows, HUD metadata, and action buttons.
- Keep the game-show stage centered and symmetrical where the source uses a wheel or matchup layout.
- Maintain visible keyboard focus and preserve reduced-motion behavior.

### Don't

- Do not introduce bright white page backgrounds, cool blue SaaS styling, flat cards, or heavy black outlines.
- Do not mix the older Poppins/Christmas red-green card treatment from `css/style.css` with the newer Syne/Plus Jakarta Sans glass system unless intentionally maintaining that legacy screen.
- Do not replace the gold gradient with a flat yellow button.
- Do not use large opaque panels where the source calls for glass/transparency.
- Do not use random border radii, hard-edged drop shadows, or excessive neon effects.
- Do not use emoji as icons, hover-only interactions, or icon-only buttons without accessible labels.
- Do not add table styling or other component patterns that are not evidenced in the reference.
