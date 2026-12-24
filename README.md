# SanFlorence website

The public website of **SanFlorence Digital LLC**, a software company in the San Francisco Bay Area: https://sanflorence.com

It is the home of the apps (Tunnel, DIY Decor, Heya, Muslim Mindscape and Fuzzmotor Club). Each app has its own page, next to the FAQ, Contact, Waitlist, Privacy Policy and Terms of Use.

## What is in this repository

Plain static files, served by GitHub Pages from `main` at the repository root. There is no framework and nothing to build here.

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `tunnel.html`, `diy-decor.html`, `heya.html`, `muslim-mindscape.html`, `fuzzmotor.html` | App pages |
| `faq.html`, `contact.html`, `waitlist.html`, `privacy.html`, `terms.html` | Support and legal pages |
| `404.html` | Shown for any address that does not exist |
| `site.css`, `js/` | One style sheet and three small scripts |
| `assets/` | Font, icons and pictures |
| `pair.html`, `.well-known/apple-app-site-association` | Tunnel pairing links and universal links. Do not remove. |
| `app-ads.txt`, `CNAME`, `.nojekyll`, `robots.txt`, `sitemap.xml`, `site.webmanifest` | Hosting and search files |

Pages are reached without the `.html` ending, for example `/faq` and `/tunnel`.

`assets/icons/*.png`, `assets/icons/decor.jpg`, `assets/tunnel-icon.png` and `assets/tunnel/` belong to the previous version of the site. They stay because links outside the site may still point at them.

## Editing

The pages, `site.css`, `sitemap.xml` and `site.webmanifest` are written by a small Python build that is kept outside this repository. Change the source and build again instead of editing these files by hand: the next build overwrites a hand edit.

## Local preview

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Links without `.html` only work on GitHub Pages, so open a page by its file name when previewing locally, for example `/faq.html`.

## Deploy

Push to `main`. GitHub Pages serves the root of the branch at sanflorence.com (the custom domain is set in `CNAME`).

## License

All rights reserved © 2026 SanFlorence Digital LLC.
