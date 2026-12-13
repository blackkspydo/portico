# The website

<https://portico.blackkspydo.com> is built from this folder by a small Go program:

| Address | Comes from |
|---|---|
| `/` | `landing.html`, with `static/landing.css` |
| `/architecture` | `architecture.html`, with `static/arch.css` and `static/arch.js` |
| both of those | their shared header and footer, from `chrome.html` |
| `/docs/` | the Markdown files in `content/`, plus `docs/API.md`, inside `layout.html` |
| `/install.sh` | `scripts/install.sh`, which is what the install command downloads |
| everything else | `static/` |

```sh
make docs     # from the repository's root; writes the site to site/_site
```

Open `site/_site/index.html` to read it. The build fails if a page links to a page, heading
or file that does not exist.

A page of the docs starts with a few lines of front matter:

```
---
title: Machines
search: Machines: connect a home server or Raspberry Pi   # optional: a longer title for search results
description: One sentence, shown to search engines and on the page's link preview.
section: Guides        # Start, Guides, Reference or Project
order: 1               # its place within the section
---
```

## Search engines and link previews

Every page gets its title and description, the address search engines should use for it,
the tags link previews read (Open Graph and Twitter), and a description of itself in
schema.org's vocabulary. All of that is written by `seo.go`. The pages outside the docs
are described in `rootMeta` there; a page of the docs is described by its front matter.
The build also writes `sitemap.xml` and `robots.txt`, and `404.html`, which makes an
address with no page answer "not found" instead of showing the front page.

The picture in a link preview is made per page, 1200×630, in `static/og/`. Its file name
includes a hash of the title and description it shows, so after changing either the build
stops and says to make the pictures again:

```sh
make og       # from the repository's root; needs Node.js and Chrome
```

Commit the pictures it adds and removes. To change how they look, edit `cardTemplate` in
`seo.go` and raise `cardVersion`.

## Publishing

The site is served by Cloudflare Pages, from a project called `portico-docs` with the
address `portico.blackkspydo.com`. It is uploaded directly, so a push to `main` does not
publish by itself. To publish, build and upload:

```sh
make docs
cd site && npx wrangler pages deploy _site --project-name portico-docs --branch main
```

`wrangler` asks you to log in to Cloudflare the first time, or reads `CLOUDFLARE_API_TOKEN`
(a token with "Pages Write" on the account) and `CLOUDFLARE_ACCOUNT_ID`.

`static/_headers` makes Cloudflare serve the installer as plain text, and `static/_redirects`
sends the addresses the docs had before they moved under `/docs/` to their new place.
