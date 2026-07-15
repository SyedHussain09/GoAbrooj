# Design system

Last reviewed: 2026-07-15  
Implementation authority: `apps/web/app/premium.css`, `apps/web/app/globals.css`, and `apps/web/components`

## Design intent

GoAbrooj should feel like a premium, focused AI decision product: clear, fast, confident, and precise without looking governmental or making promotional guarantees. The interface separates user evidence, explainable fit, roadmap actions, official-source evidence, uncertainty, and limitations. "Verified" refers to a reviewed source/version/process state, never a guaranteed job, recruiter, admission, visa, or result.

## Current tokens

- Homepage surfaces: forest `#061c16`, near black green `#03110d`, clean white and cool ivory `#f7f8f5`.
- Homepage text: ivory `#f9f7ef`, dark forest ink `#0b1e17`, body `#56655e`, and champagne `#d5b55f` for controlled accents.
- Authenticated product actions retain accessible indigo where it supports task clarity; public brand actions use forest and champagne.
- Supporting teal remains reserved for privacy and positive state. Gold does not replace semantic labels.
- Homepage borders are fine square edged rules. Product surfaces retain 12/18/24px radii where they improve interaction clarity.
- UI stack: Inter then system sans. Large product headings use the same UI family for a direct software-product voice.
- Main content container: maximum 1,240px with responsive gutters.

## Existing primitives

Brand mark, public header/footer, route specific luxury landing shell, content-page shell, auth shell/form, buttons, notices, cards, status pills, dashboard/sidebar, onboarding steps/fields, evidence registry, contact routes, Career Coach, country status cards, and responsive grids are CSS/component patterns rather than a published component package.

## Interaction and accessibility rules

- Use semantic landmarks, headings, lists, forms, explicit labels, fieldsets/legends, and real buttons/links.
- Keep a visible three-pixel focus indicator and logical keyboard order.
- Text/status cannot rely on color alone. Errors use text and an associated live/alert region where appropriate.
- Honor reduced motion under `prefers-reduced-motion`.
- Maintain readable line length, touch targets, zoom/reflow, contrast, and mobile behavior at 1,120px, 920px, and 680px product breakpoints while preserving legacy 1,000px/640px behavior.
- Production-browser coverage must stay green for desktop and mobile Chromium, horizontal overflow, semantic auth controls, and WCAG 2.1 AA rules.
- Avoid flags as legal-system shortcuts, official seals/logos, fake live indicators, countdown pressure, hidden renewals, or dark patterns.

## Content patterns

Show authority, jurisdiction, last checked/effective date, evidence status, confidence/unknowns, and safe next action near high-risk guidance. Use plain language and active verbs. Distinguish "not available," "not verified," "not eligible," and "not yet assessed."

## Gaps

There is no Storybook/component catalogue, screenshot-diff visual regression, localization/RTL validation, PDF parity check, or published design-token package. These remain release work. Automated Playwright accessibility, responsive overflow, and auth-interaction coverage is active.
