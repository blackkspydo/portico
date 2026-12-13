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

Cloudflare Pages builds and serves the site. The project is connected to this repository
with these settings:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `cd site && go run . -out _site` |
| Build output directory | `site/_site` |
| Environment variable | `GO_VERSION` = the version in `site/go.mod` |

Every push to `main` is published, and every pull request gets a preview address.
`static/_headers` makes Cloudflare serve the installer as plain text.
