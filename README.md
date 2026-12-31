# Madhav Dubey — Portfolio

![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-24+-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![Commits](https://img.shields.io/badge/commits-conventional-FE5196?style=flat-square)

Personal developer portfolio: a fast, accessible, dependency-free front end built with Vite,
linted and tested on every push (deployment is switched off for now; Vercel-ready).

## Quick start

```bash
nvm use            # Node 24 (see .nvmrc)
npm ci
npm run dev        # http://localhost:5173
```

| Command                                           | What it does                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`                                     | Vite dev server                                                        |
| `npm run build`                                   | Production build to `dist/`                                            |
| `npm run preview`                                 | Serve the production build                                             |
| `npm run lint`                                    | Structure, assets, hygiene, ESLint, Stylelint, html-validate, Prettier |
| `npm test`                                        | Vitest unit tests                                                      |
| `npm run e2e`                                     | Playwright smoke tests against the production build                    |
| `npm run build:ci`                                | Everything CI runs: lint + build + bundle budget                       |
| `npm run images:optimize -- <file> [--width=900]` | Convert an image to compressed WebP                                    |

## Project structure

```
index.html              Page markup (single entry, Vite root)
src/
  main.js               Entry: wires all behaviour modules
  styles/               fonts -> tokens -> base -> nav -> layout -> components -> about -> shelf -> demos -> stack -> feature -> viewer -> activity -> review -> contact -> effects -> responsive
  scripts/              nav, about + about-film (the About story), film-gl + film-shaders + film-shapes + film-numbers (its WebGL2 points), cursor (what follows the mouse, or a finger on wide touch screens), theme, reveal, shelf (project books), demos (the apps inside them), flow, gallery, review (the pull request), signature, contact-form, globe (the contact globe), stack + keyboard + keyboard-gl (the 3D tools keyboard, WebGL2 without a library), tools-data (which project used which tool), config
  assets/geo/           world.json: land, countries and states for the contact globe
  assets/fonts/         Poppins, Inter and Caveat (latin woff2), served from the site
  assets/images/        Optimized WebP images (profile/, projects/)
public/                 Served as-is: favicon, robots.txt, 404.html, og-image.jpg, Madhav_Resume.pdf, Project_Detailed_Overview.pptx
scripts/                Repo guardrails: check-structure / check-assets / check-hygiene / optimize-images
tests/unit/             Vitest tests
tests/e2e/              Playwright smoke tests
.github/                Workflows, composite setup action, PR template
.husky/                 Git hooks: pre-commit (lint-staged), commit-msg (commitlint), pre-push
```

## Design system

Warm paper and ink with a few earth tones (light default, dark toggle). Poppins for headings, Inter for everything else.
No gradients and no blur shadows: depth comes from borders, tinted section bands and a flat, solid offset shadow.
All colours, type sizes and shadows live in `src/styles/tokens.css`.

## Pipeline (GitHub Actions)

`validate -> test -> build -> smoke`. There is no deploy workflow for now:

| Workflow      | Trigger                 | Jobs                                                                                                   |
| ------------- | ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `ci.yml`      | every push, PRs to main | structure, hygiene+assets, lint, commitlint (PRs), unit tests, build + bundle budget, Playwright smoke |
| `release.yml` | manual                  | Next semver tag, versioned `.tar.gz` + sha256, GitHub Release                                          |
| `stale.yml`   | daily                   | Closes inactive issues/PRs                                                                             |

### One-time GitHub setup

1. **Settings -> Branches:** protect `main`, require the CI jobs above.
2. **Contact form:** [Web3Forms](https://web3forms.com) emails every message to the inbox that owns the
   `access_key` in `index.html`. To use another inbox, create a key with that email and replace it.
3. Add your resume at `public/Madhav_Resume.pdf` (the resume buttons point there). When it changes, also
   replace `src/assets/images/profile/resume-page.webp`, a 420 px wide picture of its first page: it is the
   paper that prints out of the button.

## Commit convention

[Conventional Commits](https://www.conventionalcommits.org), enforced by commitlint (locally and on PRs):

```
feat(projects): add Chat Analyzer card
fix(nav): close menu after selecting a link
chore(deps): bump vite
```

## Deploying later

GitHub Pages deployment was removed. To bring it back, restore `.github/workflows/deploy.yml` from git history.

### Vercel

Import the repo in Vercel (framework: Vite). Nothing else is needed — `VITE_BASE` defaults to `/`.
Set `SITE_URL` (canonical / Open Graph URL) in Vercel's env settings.

## Privacy

The phone number is shown on the contact section on purpose (it copies to the clipboard on click and is
not a `tel:` link). `npm run hygiene:check` still blocks debug leftovers and secrets.

## Credits

The land, countries and states on the contact globe come from [Natural Earth](https://www.naturalearthdata.com/) (public domain).
