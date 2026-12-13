# The documentation site

The pages at <https://portico.blackkspydo.com> are the Markdown files in `content/`, plus
`docs/API.md`, turned into plain HTML by the small Go program in this folder. The site also
serves `scripts/install.sh` as `/install.sh`, which is what the install command downloads.

```sh
make docs     # from the repository's root; writes the site to site/_site
```

Open `site/_site/index.html` to read it. The build fails if a page links to a page, heading
or file that does not exist.

A page starts with a few lines of front matter:

```
---
title: Machines
description: One sentence, shown to search engines.
section: Guides        # Start, Guides, Reference or Project
order: 1               # its place within the section
---
```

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

`static/_headers` makes Cloudflare serve the installer as plain text.
