---
name: Al Wakeel Limousine
description: "Arabic-first private-car and airport-transfer booking site for Alexandria, in midnight black and champagne gold, Cairo structure over Naskh running text."
colors:
  midnight: "#101010"
  obsidian: "#111111"
  graphite: "#171717"
  executive: "#242424"
  surface-raised: "#252525"
  champagne: "#C9A96B"
  champagne-light: "#DFC89B"
  champagne-pale: "#F0DFB9"
  champagne-deep: "#B89560"
  gold-edge: "#80643E"
  ivory: "#F6F5F1"
  ivory-bright: "#F7F4ED"
  body-muted: "#C2C2C2"
  muted-grey: "#9A9A96"
  ink: "#211A10"
typography:
  display:
    fontFamily: "Cairo, 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "4.75rem"
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Cairo, 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.36
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Cairo, 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.42
  body:
    fontFamily: "'Noto Naskh Arabic', 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  lead:
    fontFamily: "'Noto Naskh Arabic', 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.9
  label:
    fontFamily: "'Noto Naskh Arabic', 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "0.88235294rem"
    fontWeight: 700
    lineHeight: 1.45
  eyebrow:
    fontFamily: "'Plus Jakarta Sans', sans-serif"
    fontSize: "0.7059rem"
    fontWeight: 600
    letterSpacing: "0.12em"
  control:
    fontFamily: "Cairo, 'Plus Jakarta Sans', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
rounded:
  header-cta: "3px"
  control: "10px"
  chip: "12px"
  field: "13px"
  shell: "18px"
  card: "10px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "13px"
  md: "17px"
  lg: "25px"
  xl: "34px"
  section: "80.75px"
components:
  button-primary:
    backgroundColor: "{colors.champagne-light}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 25px"
    height: "54px"
    typography: "{typography.control}"
  button-primary-hover:
    backgroundColor: "{colors.champagne-pale}"
    textColor: "{colors.ink}"
  header-cta:
    backgroundColor: "{colors.champagne-light}"
    textColor: "{colors.ink}"
    rounded: "{rounded.header-cta}"
    padding: "0 21px"
    height: "44px"
  option-selected:
    backgroundColor: "{colors.champagne}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    height: "52px"
  option-idle:
    backgroundColor: "{colors.executive}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.chip}"
    height: "52px"
  card-surface:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.card}"
  input-field:
    backgroundColor: "{colors.executive}"
    textColor: "{colors.ivory-bright}"
    rounded: "{rounded.field}"
    height: "54px"
  nav-link:
    textColor: "{colors.ivory}"
    rounded: "6px"
    padding: "8.5px 0"
---

# Design System: Al Wakeel Limousine

## Overview

**Creative North Star: "The Night Concierge Desk"**

A brass-lit desk in a black marble lobby at eleven at night, keys already laid out on the counter, the car idling under the airport lights. The surface is almost black, but never flat: every panel is a brushed gradient with a hairline of brass catching one edge. One warm metal does the pointing: the price, the selected trip type, the button that starts the booking. Nothing else is allowed to glow.

The type does the talking. Headlines are Cairo at display size, heavy and tightly tracked, because the Arabic headline is the picture on this site; the photographs behind them are real cars and real airports, darkened and desaturated so the words stay legible. Running copy drops to Noto Naskh Arabic, the face the owner chose for the متن, so a paragraph reads like a business letter rather than a headline. Small uppercase Latin labels in Plus Jakarta Sans sit above the Arabic as a register mark: *PRIVATE TRANSPORT EXPERIENCE · 2014*.

The system was built in several passes, and `src/index.css` still carries those passes as ordered overrides. The prose below describes what the live page computes, not every rule in the file; when a value matters, read the computed style on the running page.

**Key Characteristics:**
- Near-black surfaces (`#101010` → `#242424`), never `#000`, never a light section.
- One accent only: champagne gold, from `#F0DFB9` down to `#80643E`.
- Cairo for structure, Noto Naskh Arabic for prose, Plus Jakarta Sans for Latin micro-labels.
- 17px root; 15px is the floor for supporting text.
- Physical buttons: gold gradient, hard 4px bottom edge, sinking on press.
- Cards are 145° gradients with a hairline border, lifting 3px on hover.

## Colors

One metal on black: a warm champagne accent over four steps of near-black, with ivory instead of white.

### Primary
- **Champagne** (`#C9A96B`): the canonical accent: selected chips, label text, icon strokes, hairline borders at 20–44% alpha, the stepper's current step.
- **Champagne Light** (`#DFC89B`): the middle stop of every gold gradient and the fill of the header CTA.
- **Champagne Pale** (`#F0DFB9`): the top stop of the primary button gradient and its hover state.
- **Champagne Deep** (`#B89560`): the bottom stop of the gradient, where the metal goes into shadow.
- **Gold Edge** (`#80643E`): the 4px solid bottom edge that makes a primary button physical. It is a shadow colour, never a fill.

### Neutral
- **Midnight** (`#101010`): hero and footer ground.
- **Obsidian** (`#111111`): page background under everything.
- **Graphite** (`#171717`): alternating section bands, laid over a vertical gradient.
- **Executive** (`#242424`): the idle fill of segmented options and the base of the input gradient.
- **Surface Raised** (`#252525`): the mid-stop of card gradients.
- **Ivory** (`#F6F5F1`): body text on dark.
- **Ivory Bright** (`#F7F4ED`): headings and input values.
- **Body Muted** (`#C2C2C2`): card and section paragraphs.
- **Muted Grey** (`#9A9A96`): placeholders, metadata, disabled text.
- **Ink** (`#211A10`): the text colour that sits on gold. Never use ivory on gold.

### Named Rules

**The One Gold Rule.** Gold marks the next action and the current selection, and nothing else. It fills one button per view (the primary CTA), the selected option and the current step. A second action beside the primary is a ghost button: transparent fill, 1px champagne hairline at ~45% alpha, ivory label. Field borders, form labels and icons are neutral or ivory, never gold. Gold hairlines stay on panel edges, section dividers and the focus ring.

*Reference:* the primary-fill plus ghost-secondary pairing is adopted from Lamborghini's button system (gold fill for the main CTA, transparent outlined button for the second action), applied to this palette. Nothing else is taken from it: no `#000000`, no `#FFC000`, no square corners.

**The No Flat Black Rule.** No surface is a single flat colour. Cards, panels and inputs are linear gradients between two near-black steps plus a 1px hairline (`rgba(255,255,255,.11-.12)` on neutral cards, `rgba(220,196,148,.18-.24)` on branded panels). A flat `#000` or `#101010` block inside a card reads as a hole.

**The Ivory Rule.** There is no `#FFFFFF` text on this site. Headings are `#F7F4ED`, body is `#F6F5F1`, muted body is `#C2C2C2`. Pure white next to champagne reads as a different, colder material.

## Typography

**Display / Body / Label Fonts:** Cairo for anything structural, Noto Naskh Arabic for anything read as a sentence, Plus Jakarta Sans for uppercase Latin micro-labels. Both Arabic faces are self-hosted with Arabic and Latin subsets (`public/fonts/`), so a number or a Latin word inside an Arabic sentence stays in the same family.

Cairo is set heavy: display at weight 800 with `-0.045em` tracking, headings at 700 with `-0.025em`. That negative tracking is what keeps a four-line Arabic headline from looking like a poster of separate words. Noto Naskh Arabic carries weight 600 at body size, bolder than a typical reading face, chosen by the owner so Arabic body copy does not look thin against the dark ground.

### Hierarchy
- **Display** (Cairo 800, 80.75px / 1.28, −0.045em): the home hero `h1` only, one per page, max width 690px.
- **Headline** (Cairo 700, 29.75px / 1.36, −0.025em): section titles and card titles that own a block.
- **Title** (Cairo 600, 21px / 1.42): card headings, dialog headings, the booking shell's step title.
- **Lead** (Noto Naskh 600, 19.125px / 1.9): the hero description and other one-paragraph introductions, at `rgba(244,241,233,.78)`.
- **Body** (Noto Naskh 600, 17px / 1.5; long-form prose 17px / 1.68): everything else, at `#F2EFE7` on the page and `#C2C2C2` inside cards.
- **Label** (Noto Naskh 700, 15px / 1.45, ivory `#F0EDE4`): form labels, field captions, small facts under a heading. Labels are not gold; gold is reserved for the action and the current selection.
- **Eyebrow** (Plus Jakarta Sans 600, 12px, `0.12em`, uppercase, `#D4B779`): one line of Latin above an Arabic headline. Always `dir="ltr"`.

### Named Rules

**The Two-Script Rule.** Cairo sets structure: headings, navigation, buttons, tabs, form controls. Noto Naskh Arabic sets running text. Swapping them is the fastest way to make the site look generic: Cairo paragraphs read as UI, Naskh headings read as a newspaper.

**The 17px Floor Rule.** Root is 17px (`html { font-size: 17px }`). Body copy is 17px; supporting text (`--text-xs`, labels, captions) is 15px and nothing smaller. `text-sm` is redefined to 17px on purpose.

**The Latin Label Rule.** English is never a sentence on this site. It appears only as an uppercase micro-label in Plus Jakarta Sans with wide tracking, or as a Latin proper noun (Al Wakeel Limousine, AL WAKEEL).

## Layout

- **Shell:** content sits in a 1360px max-width container with 34px side gutters (Tailwind `max-w-7xl` at the 17px root). Inner content columns step down to 1280px / 1024px / 768px (`max-w-5xl`, `max-w-3xl`, `max-w-md`).
- **Rhythm:** sections are `80.75px` top and bottom from 1024px up, `63.75px` from 640px, and `46.75px` on phones (`.section-shell`). Section bands are separated by a 1px `rgba(214,193,154,.10)` top border, not by whitespace alone.
- **Hero:** two columns on desktop, a 690px copy column on the right (RTL) and a full-bleed darkened photograph behind. On phones it collapses to one column and the photograph becomes the background of the copy block.
- **Header:** 86px tall, sticky, `rgba(16,16,16,.84)` with `backdrop-filter: blur(22px) saturate(135%)`; on scroll it goes to `rgba(13,13,13,.96)` with a champagne hairline and a `0 12px 34px rgba(0,0,0,.28)` shadow. Navigation is right-aligned RTL with the gold CTA at the far right edge.
- **Density:** comfortable, not airy. Card interiors are usually `p-6` (25.5px) or `p-5` (21.25px), and the booking form's fields are 54px tall so the whole flow stays thumb-height.
- **RTL:** `dir="rtl"` on the document. Numbers, phone numbers, English labels and prices are wrapped `dir="ltr"` where they sit inside Arabic text.

## Elevation & Depth

Depth comes from gradients and hairlines first, shadows second. Nothing floats on a pure drop shadow without a border to define its edge.

**Shadow Vocabulary**
- **Card ambient**: `0 14px 34px rgba(0,0,0,.30), inset 0 1px rgba(255,255,255,.024)`: every resting card.
- **Card lift**: `0 20px 42px rgba(0,0,0,.32)`: hover, together with `translateY(-3px)` and a champagne border at 42%.
- **Button edge**: `0 4px 0 #80643E, 0 8px 17px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.54), inset 0 -1px 0 rgba(111,79,39,.20)`: the primary button's physical lift. On press it collapses to `0 1px 0 rgba(0,0,0,.55), 0 2px 5px rgba(0,0,0,.22)` while the button moves down 3px.
- **Header scrolled**: `0 12px 34px rgba(0,0,0,.28)`.
- **Gold glow**: `0 0 25px rgba(201,169,107,.14)`: reserved for the booking pulse and the focused field ring, never for cards.
- **Focus ring**: `outline: 2px solid #E5CC9C; outline-offset: 4px` on buttons, `2px` champagne with `3px` offset on links and fields.

**The Hairline Rule.** A raised surface always has a visible 1px border. If a card needs to read as separate from the page, add the hairline before adding shadow.

## Shapes

- **10px**: buttons, cards, section panels. The default control radius.
- **13px**: text inputs, selects, textareas.
- **12px**: segmented options and chips inside the booking flow.
- **18px**: the booking shell and its stage panels.
- **3px**: the header CTA and the contact form controls. This is a legacy pass that never got reconciled; treat 10px as the rule and 3px as the exception already live in the header.
- **999px**: circular icon buttons (phone, WhatsApp, notification bell) and status pills.
- Borders are always 1px. There are no 2px or 3px borders, no dashed borders, and no fully square corners except table cells.

## Components

### Buttons
**Character:** a brass key you press. Every primary button is gold, physical, and the only gold fill in its view.

- **Primary CTA**: `linear-gradient(180deg, #F0DFB9 0%, #D7BD8D 54%, #B89560 100%)`, 1px `rgba(255,239,207,.88)` border, 10px radius, 54px tall, `0 25px` padding, Cairo 800 at 16px, text `#211A10`. Hover: `filter: brightness(1.045)`. Active: `translateY(3px)` with the edge shadow collapsed. Disabled: `opacity: .52`, no shadow, `cursor: not-allowed`.
- **Header CTA** («احجز رحلتك»): the same gold at 3px radius, Cairo 700 at 17px, `0 21px` padding. It is the one deliberate 3px shape in the system.
- **Segmented option** («حجز رحلة / تأجير يومي», «استقبال من المطار / توصيل إلى المطار»): 12px radius, 52px tall. Selected: solid champagne gradient (`135deg #E2C995 → #C9A96B 58% → #A98243`) with `#171715` text. Idle: `linear-gradient(145deg,#303333,#202222)` with `#E0D2B4` text and a `rgba(220,196,148,.26)` hairline. Selection is a fill change, never a border-only change.
- **Icon button**: circular, 1px champagne hairline at ~40% alpha, dark fill, champagne icon stroke at 17px.
- **Text link**: ivory at 75% opacity, no underline, champagne on hover.

### Cards
**Character:** a brushed panel with one lit edge. `linear-gradient(145deg,#303030 0%,#252525 56%,#1D1D1D 100%)`, 1px `rgba(255,255,255,.12)` border, 10px radius, `0 14px 34px rgba(0,0,0,.30)` plus a 1px inner top highlight. Titles are Cairo 700 at 29.75px in `#F7F4EC`; body is Noto Naskh at 17px in `#C2C2C2`. Hover: `translateY(-3px)`, border `rgba(220,196,148,.42)`, shadow `0 20px 42px rgba(0,0,0,.32)`. Photographs inside a card sit at `saturate(.84) contrast(1.04)` and go to `saturate(1)` with a 1.045 scale over 800ms on hover. On pointer devices the card also carries a radial "sheen" (`radial-gradient(360px circle at pointer, rgba(255,232,184,.19), transparent 72%)`) that fades in over 360ms.

### Inputs and Fields
**Character:** a recessed slot in the metal. 54px minimum height, 13px radius, `linear-gradient(180deg,#252828 0%,#191B1B 100%)` fill, 1px `rgba(220,196,148,.20)` border, inner shadows `inset 0 1px 2px rgba(0,0,0,.38)` and `inset 0 -1px 0 rgba(255,255,255,.035)`, Cairo 600 at 17px, value colour `#F7F7F5`, placeholder `#858985`. Focus: border `rgba(226,201,149,.86)` plus `0 0 0 3px rgba(201,169,107,.13)`, with no browser default outline. Invalid: border `#D66F6F`. Labels sit above the field in Noto Naskh 700 at 15px, `#D7C39B`. Checkboxes use `accent-color: #D6BD8D`.

### Navigation
Sticky header, 86px, blurred near-black. Links are Cairo 500 at 17px in `rgba(246,245,241,.75)`, with a 2px champagne underline on the active item and champagne text on hover. The right edge of the bar holds the phone link, the WhatsApp icon button, the install button and the gold CTA, in that order. On phones the same items move into a full-height drawer; every control inside the drawer stays Cairo.

### Booking Shell and Stepper
**Character:** a dark instrument panel. 18px radius stage panels over `radial-gradient(ellipse at 100% 0%, rgba(214,193,154,.07), transparent 48%)` plus a `145deg` near-black gradient, 1px `rgba(214,193,154,.23)` border, `0 12px 26px rgba(0,0,0,.18)`. The header band carries the wordmark, the shell title («احجز رحلتك الخاصة»), a 3px progress track, and a circular WhatsApp button. The stepper is three 12px chips: current step is champagne-tinted (`rgba(214,193,154,.13)`) with a solid gold number circle in `#171613`; completed steps show champagne text and a gold-tinted circle; upcoming steps are muted. The submit action lives in a sticky bottom bar with `backdrop-filter: blur(18px)`, a 52px secondary button and a 58% flex submit.

### Signature Behaviours
- **Reveal on scroll:** content enters with a 680ms `cubic-bezier(.16,1,.3,1)` translate of 28px plus `scale(.985)`; staggering is per block, never per character.
- **Tilt and sheen:** cards may tilt up to 5° on pointer move, with the sheen following the pointer.
- **Photography treatment:** hero and card images are darkened and desaturated (`brightness(.87) saturate(.82) contrast(1.045)`) so ivory type stays legible; they warm up on hover.
- **Reduced motion:** every reveal, tilt, sheen and pulse is disabled under `prefers-reduced-motion: reduce`: disabled, not shortened.
- **WhatsApp bubble:** floats bottom-left and steps aside while the hero or the mobile booking form is on screen, so it never covers a CTA.

## Responsive Behavior

The site is mobile-first: most bookings arrive on a phone, in RTL, one thumb.

### Breakpoints
| Width | What changes |
|---|---|
| `1023px` and below | Hero switches to the smaller hero image, `min-height: 710px`, copy block bottom-aligned over the photograph. |
| `767px` and below | Form controls are forced to `1rem` so iOS does not zoom when a field takes focus. |
| `639px` and below | The booking shell becomes a bottom sheet: `96dvh`, `24px 24px 0 0` radius, sticky submit bar padded with `env(safe-area-inset-bottom)`. The journey strip stacks to one column. |
| `430px` and below | Hero `700px`, gutters drop to `19px`, brand mark to `29px`. |
| `420px` and below | Booking header `80px`, brand mark `36px`, stepper labels `10px`, stage padding `12px`. |
| `390px` and below | Smallest supported phone width. |

### Touch targets
- Inputs, selects, textareas and the primary CTA: `54px`.
- Secondary buttons and stacked hero actions: `52px`.
- Icon buttons, stepper items, segmented options: `44px` minimum (`42px` at `420px`).
- Text links inside the form keep a `44px` row height even when the label is smaller.

### Collapsing
- Hero actions stack full-width under `639px`.
- Navigation collapses into a full-height drawer; every control inside stays Cairo.
- The booking form's submit moves to a sticky bottom bar; it never scrolls away.
- Photography keeps its aspect ratio and stays darkened; it is never cropped to hide the subject.

### Type scaling
Root is `17px`. `text-sm` is redefined to `17px`. Supporting text never goes below `15px`. Nothing shrinks below that on a phone.

## Do's and Don'ts

### Do:
- **Do** keep one gold action per view; the second action is a ghost button (transparent fill, 1px champagne hairline at ~45% alpha, ivory label), never a second gold fill.
- **Do** set headings and every control in Cairo, and running text in Noto Naskh Arabic.
- **Do** give every card a `145deg` gradient between two near-black steps and a 1px hairline.
- **Do** use `#F7F4ED` / `#F6F5F1` for text and `#211A10` for text on gold.
- **Do** keep the 4px `#80643E` bottom edge on primary buttons and the 3px sink on press.
- **Do** keep the focus ring (`2px #E5CC9C`, 3–4px offset) on every interactive element.
- **Do** write prices, phone numbers and times with `dir="ltr"` inside Arabic sentences.
- **Do** keep touch targets at 54px tall to match the inputs and buttons.

### Don't:
- **Don't** introduce a second accent colour, a purple/blue gradient, or a glassmorphism panel.
- **Don't** use `#FFFFFF`, `#000000`, or a flat single-colour card fill.
- **Don't** add a light section, a white card, or a light-mode variant; this system has no light mode.
- **Don't** set paragraphs in Cairo or headings in Naskh.
- **Don't** drop supporting text below 15px or body text below 17px.
- **Don't** round cards past 10px (18px is reserved for the booking shell) or set a control to a full pill unless it is circular.
- **Don't** ship a shadow without its hairline, or a glow on anything except focus and the booking pulse.
- **Don't** use emoji or emoji-style illustration as an icon; icons are 1.7px-stroke line icons in champagne or ivory.
- **Don't** add English sentences, marketing superlatives, or exclamation marks to Arabic copy.

## Agent Prompt Guide

Quick reference for any agent asked to build or change a screen on this site.

### Tokens to repeat in the prompt
- Canvas: `#111111` page, `#101010` hero and footer, `#171717` section bands.
- Surfaces: card gradient `145deg #303030 → #252525 → #1D1D1D`, 1px `rgba(255,255,255,.12)` hairline.
- Accent: champagne `#C9A96B`; button gradient `180deg #F0DFB9 → #D7BD8D → #B89560`; bottom edge `#80643E`.
- Text: headings `#F7F4ED`, body `#F6F5F1`, muted body `#C2C2C2`, text on gold `#211A10`.
- Radii: `10px` controls and cards, `13px` fields, `12px` chips, `18px` booking shell, `999px` circular icon buttons.
- Type: Cairo 800 for display, Cairo 700 for headings, Noto Naskh Arabic 600 for body, Plus Jakarta Sans 600 uppercase for Latin eyebrows.

### Prompts that fit this system
- "Add a section below the fleet grid: near-black `145deg` gradient card, 1px hairline, Cairo 700 heading, Noto Naskh body, one gold CTA, everything `dir="rtl"`."
- "Rebuild this block so the only gold is the primary button and the selected chip; make the second button a ghost button with a 1px champagne hairline."
- "Audit this component against DESIGN.md and list every rule it breaks, with the line number. Do not change the copy."

### Restate these in every prompt
- Arabic first, RTL, `dir="ltr"` only on numbers, prices, phone numbers and Latin labels.
- One gold action per view. Second action is a ghost button.
- No `#FFFFFF` text, no `#000000` fill, no flat single-colour card.
- Every raised surface gets a 1px hairline before any shadow.
- Nothing below `15px`; body copy `17px`.
- No emoji, no second accent colour, no light mode.
