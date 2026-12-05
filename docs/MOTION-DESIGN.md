# DorkForge motion design

Reference: [Scrolltide SELENE](https://www.scrolltide.co/templates/selene). Its published description pairs layered parallax with an orbital path. The prompt link redirected to the gallery, so the implementation uses an original brief based on those public design ideas.

> Build a dark, editorial public-footprint review site around a browser-rendered orbital atlas. Use a deep navy grid, an ice-blue line globe, mint orbit traces, and a small satellite for depth. Let cursor position nudge the camera orientation, and let the atlas pitch as the user scrolls. Keep the input, checklist, and live review grade readable at all times. Include a static illustration, a motion toggle, and reduced-motion support. Keep the existing Astro app and its manual review workflow.

The motion is confined to the atlas. The rendering module loads on entry into the viewport, caps pixel density, and stops animation when paused, off-screen, or in a hidden tab.

## Matrix theme

Superdesign’s **Terminal Portfolio Website: Retro CRT Phosphor-Green Developer Portfolio** informed the monochrome green palette, subtle scanlines, command prompt glyph and dark framed panels. The visuals use original Canvas 2D code rain and the app’s Three.js atlas. The same motion toggle controls both. Canvas glyphs are generated locally. Off-screen effects stop rendering, and reduced motion starts with a static scene.

## Uploaded HUD backdrop

The supplied JPEG is served locally as the hero background. Its perspective layer responds to mouse position and scroll, with a slow idle drift.

## Cyber-search video

The current design replaces the hero's orbiting atlas with an original eight-second video. A simulated public search panel floats in perspective while a beam moves over sample document titles. The video is mute and uses local assets. The same control pauses the clip, backdrop and code rain. The functional exposure grade lives in the review workspace.

## Foreshore redesign

The Foreshore brief is applied to DorkForge’s review workflow. The cyan WebGL background moves over the supplied HUD image. The silent search preview plays in the workflow section and the main motion toggle controls both. The allocation bar uses live assessed, inconclusive, and unchecked counts so reviewers can see the coverage behind a grade.
