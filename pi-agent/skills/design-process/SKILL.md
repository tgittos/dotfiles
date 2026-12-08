---
name: design-process
description: "Use whenever the user asks to design, mock up, prototype, restyle or build anything visual — a website, landing page, app screen, dashboard, component, artifact, poster or deck. Enforces a real design process: several divergent directions with real imagery, each rendered and looked at as screenshots, critique, and repeated revision before anything is handed over."
---

# Design process

This is creative work. Think like a designer with a full toolbox, not a developer styling a template. Never hand over a design you haven't seen rendered, and never hand over the first draft.

## 1. Brief

Write a few lines: who sees this, what they should do or feel, and what is true and specific about the subject. Use the user's design system or brand when one exists; otherwise the look is yours to invent.

## 2. Diverge

Build **3–4 directions** as separate local HTML files in the scratchpad. Each is a full first screen with real content, and they should differ in concept, not just styling. Pull on every lever a designer would: layout and composition, photography and illustration, typography, colour, texture, motion, scale, density, voice, interaction. At least one should be a risk you would not normally take.

**Aim for confident and tasteful, not maximal.** The idea should be the boldest thing about a direction. When the styling outshouts the idea (very saturated colour, extreme type, heavy effects, everything at full volume), pull those choices back towards something a good studio would actually ship.

## 3. Imagery

Most good sites carry real imagery. Don't settle for CSS shapes and empty boxes when a photo or illustration would do the work.

- **Photos:** find real stock photos (Unsplash, Pexels and similar) that fit the subject, and hotlink or download them. Check each one renders in the screenshot.
- **Generated images:** make photos, illustrations, product shots or textures specific to the design with `scripts/illustrate.sh` in this skill's directory. It runs draw-things-cli locally, about 20 seconds an image, so run several in the background while you build:

  ```sh
  scripts/illustrate.sh "$OUT/img/hero.png" "<subject, style, lighting, composition>" 16:9   # or 4:3, 1:1, 3:4
  ```

  Read each image before using it, and regenerate any with garbled text, hands or faces.
- **Drawn graphics:** SVG illustration and CSS graphics are still fine where they're the right call, not as a substitute for imagery.

Only fall back to a labelled placeholder when nothing can be sourced, and say so at handover.

## 4. Render and look

Screenshot every file at desktop (1440px) and phone (390px) width with `scripts/shoot.sh` in this skill's directory:

```sh
scripts/shoot.sh "$OUT/A.html" [desktopHeight] [phoneHeight]   # writes $OUT/shots/A-desktop.png and A-phone.png
```

Make the heights tall enough to reach the footer. Then **Read every PNG** and look at it properly.

## 5. Critique like a designer

Write a blunt critique of each screenshot, judged as a whole: hierarchy, first impression, personality, whether anything is a gimmick or costume, craft (type, spacing, alignment, image quality), copy that sounds like a slogan or a model, whether it's shouting, and whether the phone version is designed or just stacked. Kill the weak directions with a one-line reason each.

## 6. Iterate

Take the strongest direction (or two) through **at least three render → critique → revise rounds**, comparing each round with the last and reverting changes that didn't clearly help. Borrow good ideas from the killed directions. Stop when the critique finds nothing you'd be embarrassed to show.

## 7. Hand over

Then publish or deliver. Tell the user in a few lines: the direction chosen, what you rejected and why, where the imagery came from, and any placeholders. Offer the rejected directions' screenshots if they'd help.
