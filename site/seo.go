package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"html/template"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
)

// What search engines and link previews are told about each page: its address, its
// title and description, the picture shown when it is shared, and a description of
// what the page is, in the vocabulary of schema.org.

const (
	siteURL  = "https://portico.blackkspydo.com"
	siteName = "Portico"
	repoURL  = "https://github.com/blackkspydo/portico"
	// One sentence that says what Portico is, for the places that describe the whole
	// site rather than one page.
	siteAbout = "Portico is an open-source dashboard for Cloudflare Tunnel. It gives the web apps on your Raspberry Pi, home server or PC private addresses you can open from anywhere, and runs entirely in your own Cloudflare account."
)

// meta is what one page says about itself.
type meta struct {
	// Title is the whole <title>. Heading is the page's own name, for the picture and
	// for the trail of pages that leads to it.
	Title, Heading, Description string
	// Path is the page's address on the site, without ".html": "/", "/docs/cli".
	Path string
	// Card names the page's picture: "home", "docs-cli".
	Card string
	// Eyebrow is the small line above the heading on the picture.
	Eyebrow string
	// Kind is "home", "page" (outside the docs) or "doc".
	Kind string
	// Source is the file the page is written in, for the date it last changed.
	Source string
	// NoIndex keeps the page out of search results and the site map.
	NoIndex bool
}

func (m meta) url() string { return siteURL + m.Path }

// rootMeta describes the pages outside the docs, by the file each is written to.
var rootMeta = map[string]meta{
	"index.html": {
		Title:       "Portico: an open-source dashboard for Cloudflare Tunnel",
		Heading:     "Your home services, on private addresses, from anywhere",
		Description: "Reach the web apps on your Raspberry Pi, home server or PC from anywhere. One dashboard for Cloudflare Tunnel, running entirely in your own Cloudflare account. Free and open source.",
		Path:        "/", Card: "home", Eyebrow: "Open source · Runs in your own Cloudflare account", Kind: "home", Source: "landing.html",
	},
	"architecture.html": {
		Title:       "How Portico works: architecture and traffic flow",
		Heading:     "How Portico works",
		Description: "How Portico works, drawn: the path a request takes from your phone to an app at home, what stops a stranger, how machines stay in step with the dashboard, and where every secret lives.",
		Path:        "/architecture", Card: "architecture", Eyebrow: "Architecture", Kind: "page", Source: "architecture.html",
	},
	"404.html": {
		Title:       "Page not found · Portico",
		Heading:     "Page not found",
		Description: "There is no page at this address.",
		Path:        "/404", Kind: "page", Source: "404.html", NoIndex: true,
	},
}

// docMeta describes one page of the docs.
func docMeta(p *page, source string) meta {
	m := meta{
		Title:       p.Title + " · Portico docs",
		Heading:     p.Title,
		Description: p.Description,
		Path:        "/" + docsDir + "/" + p.Slug,
		Card:        "docs-" + p.Slug,
		Eyebrow:     "Docs · " + p.Section,
		Kind:        "doc",
		Source:      source,
	}
	if p.Search != "" {
		m.Title = p.Search
		if !strings.Contains(m.Title, siteName) {
			m.Title += " · " + siteName
		}
	}
	if p.Slug == "index" {
		m.Title, m.Heading, m.Path, m.Eyebrow = "Portico documentation: setup, machines, services and devices", "Portico documentation", "/"+docsDir+"/", "Docs"
	}
	return m
}

// modified is when a file last changed, by the repository's history. It is empty when
// that cannot be told, such as in a copy of the files without their history.
func modified(source string) string {
	if source == "" {
		return ""
	}
	out, err := exec.Command("git", "log", "-1", "--format=%cI", "--", source).Output()
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(out))
}

// cardFile is the name of a page's picture under static/. The name carries a hash of
// what the picture says, so a changed title needs a new picture (the build says so),
// and a site that kept the old one in memory asks for the new one.
func cardFile(m meta) string {
	sum := sha256.Sum256([]byte(cardVersion + "\x00" + m.Eyebrow + "\x00" + m.Heading + "\x00" + m.Description))
	return fmt.Sprintf("og/%s-%x.png", m.Card, sum[:4])
}

// head is everything in a page's <head> that describes it to others.
func head(m meta) (template.HTML, error) {
	var b bytes.Buffer
	esc := template.HTMLEscapeString
	tag := func(format string, args ...any) { fmt.Fprintf(&b, format+"\n", args...) }
	tag(`<title>%s</title>`, esc(m.Title))
	tag(`<meta name="description" content="%s">`, esc(m.Description))
	if m.NoIndex {
		tag(`<meta name="robots" content="noindex">`)
		return template.HTML(b.String()), nil
	}
	image := siteURL + "/" + cardFile(m)
	alt := siteName + ": " + m.Heading
	tag(`<link rel="canonical" href="%s">`, esc(m.url()))
	tag(`<meta name="robots" content="index,follow,max-image-preview:large">`)
	kind := "article"
	if m.Kind == "home" {
		kind = "website"
	}
	for _, pair := range [][2]string{
		{"og:site_name", siteName}, {"og:type", kind}, {"og:locale", "en_US"},
		{"og:title", m.Title}, {"og:description", m.Description}, {"og:url", m.url()},
		{"og:image", image}, {"og:image:type", "image/png"}, {"og:image:width", "1200"}, {"og:image:height", "630"}, {"og:image:alt", alt},
	} {
		tag(`<meta property="%s" content="%s">`, pair[0], esc(pair[1]))
	}
	for _, pair := range [][2]string{
		{"twitter:card", "summary_large_image"}, {"twitter:title", m.Title}, {"twitter:description", m.Description},
		{"twitter:image", image}, {"twitter:image:alt", alt},
	} {
		tag(`<meta name="%s" content="%s">`, pair[0], esc(pair[1]))
	}
	tag(`<meta name="theme-color" content="#fafaf9" media="(prefers-color-scheme: light)">`)
	tag(`<meta name="theme-color" content="#171816" media="(prefers-color-scheme: dark)">`)
	tag(`<link rel="apple-touch-icon" href="%s/img/logo.png">`, siteURL)

	// json.Marshal writes < > & as \u escapes, so the text is safe inside a script.
	data, err := json.Marshal(map[string]any{"@context": "https://schema.org", "@graph": graph(m, image)})
	if err != nil {
		return "", err
	}
	tag(`<script type="application/ld+json">%s</script>`, data)
	return template.HTML(b.String()), nil
}

// graph describes the page, and the site and program it belongs to.
func graph(m meta, image string) []map[string]any {
	const (
		siteID = siteURL + "/#website"
		orgID  = siteURL + "/#project"
		appID  = siteURL + "/#software"
	)
	project := map[string]any{
		"@type": "Organization", "@id": orgID, "name": siteName, "url": siteURL + "/",
		"logo": siteURL + "/img/logo.png", "sameAs": []string{repoURL},
	}
	site := map[string]any{
		"@type": "WebSite", "@id": siteID, "name": siteName, "url": siteURL + "/",
		"description": siteAbout, "inLanguage": "en", "publisher": map[string]any{"@id": orgID},
	}
	crumb := func(names ...[2]string) map[string]any {
		var items []map[string]any
		for i, n := range names {
			items = append(items, map[string]any{"@type": "ListItem", "position": i + 1, "name": n[0], "item": siteURL + n[1]})
		}
		return map[string]any{"@type": "BreadcrumbList", "itemListElement": items}
	}
	page := map[string]any{
		"@id": m.url() + "#page", "url": m.url(), "name": m.Title, "description": m.Description,
		"inLanguage": "en", "isPartOf": map[string]any{"@id": siteID},
		"primaryImageOfPage": map[string]any{"@type": "ImageObject", "url": image, "width": 1200, "height": 630},
	}
	if when := modified(m.Source); when != "" {
		page["dateModified"] = when
	}
	switch m.Kind {
	case "home":
		page["@type"] = "WebPage"
		page["about"] = map[string]any{"@id": appID}
		app := map[string]any{
			"@type": "SoftwareApplication", "@id": appID, "name": siteName, "url": siteURL + "/",
			"description":         siteAbout,
			"applicationCategory": "DeveloperApplication", "applicationSubCategory": "Self-hosted remote access",
			"operatingSystem": "Linux, macOS, Windows",
			"offers":          map[string]any{"@type": "Offer", "price": "0", "priceCurrency": "USD"},
			"license":         "https://opensource.org/license/mit", "isAccessibleForFree": true,
			"downloadUrl": repoURL + "/releases/latest", "installUrl": siteURL + "/docs/getting-started",
			"softwareHelp":   map[string]any{"@type": "CreativeWork", "url": siteURL + "/docs/"},
			"codeRepository": repoURL, "image": image,
			"screenshot": siteURL + "/img/dashboard.png",
			"author":     map[string]any{"@id": orgID},
		}
		return []map[string]any{project, site, page, app}
	case "doc":
		page["@type"] = "TechArticle"
		page["headline"] = m.Heading
		page["image"] = image
		page["author"] = map[string]any{"@id": orgID}
		page["publisher"] = map[string]any{"@id": orgID}
		page["about"] = map[string]any{"@id": appID, "@type": "SoftwareApplication", "name": siteName, "url": siteURL + "/"}
		trail := [][2]string{{"Portico", "/"}, {"Docs", "/" + docsDir + "/"}}
		if m.Path != "/"+docsDir+"/" {
			trail = append(trail, [2]string{m.Heading, m.Path})
		}
		page["breadcrumb"] = crumb(trail...)
	default:
		page["@type"] = "WebPage"
		page["breadcrumb"] = crumb([2]string{"Portico", "/"}, [2]string{m.Heading, m.Path})
	}
	return []map[string]any{project, site, page}
}

// siteMap lists every page a search engine should know, with when it last changed.
func siteMap(all []meta) []byte {
	sort.SliceStable(all, func(i, j int) bool { return all[i].Path < all[j].Path })
	var b bytes.Buffer
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>` + "\n" + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n")
	for _, m := range all {
		if m.NoIndex {
			continue
		}
		fmt.Fprintf(&b, "  <url><loc>%s</loc>", template.HTMLEscapeString(m.url()))
		if when := modified(m.Source); when != "" {
			fmt.Fprintf(&b, "<lastmod>%s</lastmod>", when)
		}
		b.WriteString("</url>\n")
	}
	b.WriteString("</urlset>\n")
	return b.Bytes()
}

const robots = `User-agent: *
Allow: /

Sitemap: ` + siteURL + `/sitemap.xml
`

// --- The pictures ---------------------------------------------------------------------

// cardVersion changes when the look of the pictures does, so that all are made again.
const cardVersion = "1"

var cardTemplate = template.Must(template.New("card").Parse(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<style>
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Helvetica,Arial,sans-serif;color:#222321;background:#fafaf9;position:relative;-webkit-font-smoothing:antialiased}
.glow{position:absolute;inset:0;background:radial-gradient(900px 520px at 88% 0%,#fff1e8 0%,rgba(255,241,232,0) 70%),radial-gradient(700px 420px at 0% 100%,#f1f1ec 0%,rgba(241,241,236,0) 70%)}
.frame{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:16px;font-size:34px;font-weight:700;letter-spacing:-.02em}
.brand svg{width:44px;height:47px;fill:#e45631}
.text{margin-top:auto;margin-bottom:auto;max-width:{{if .Shot}}560px{{else}}980px{{end}}}
.eyebrow{font-size:23px;font-weight:600;color:#ae3817;margin-bottom:20px}
h1{font-size:{{.Size}}px;line-height:1.06;font-weight:750;letter-spacing:-.035em;text-wrap:balance}
p{margin-top:24px;font-size:26px;line-height:1.4;color:#676863;display:-webkit-box;-webkit-line-clamp:{{if .Shot}}4{{else}}3{{end}};-webkit-box-orient:vertical;overflow:hidden}
.foot{display:flex;justify-content:space-between;align-items:center;font-size:22px;color:#676863}
.foot b{color:#222321;font-weight:600}
.pill{border:1.5px solid #d8d9d3;border-radius:999px;padding:8px 18px;background:#fff}
.shot{position:absolute;left:690px;top:110px;width:860px;border-radius:14px;border:1.5px solid #d8d9d3;box-shadow:0 30px 70px rgba(34,35,33,.18),0 4px 14px rgba(34,35,33,.08);overflow:hidden;transform:rotate(-2.5deg)}
.shot img{display:block;width:100%}
.bar{position:absolute;left:0;top:0;bottom:0;width:10px;background:#e45631}
</style></head><body>
<div class="glow"></div><div class="bar"></div>
{{if .Shot}}<div class="shot"><img src="{{.Shot}}" alt=""></div>{{end}}
<div class="frame">
  <div class="brand"><svg viewBox="0 0 30 32"><path d="M1 29V16a14 14 0 1 1 28 0v13h-5V16a9 9 0 1 0-18 0v13z"/><path d="M9 29V16a6 6 0 1 1 12 0v13h-5V16a1 1 0 1 0-2 0v13z"/></svg>Portico</div>
  <div class="text">
    <div class="eyebrow">{{.Eyebrow}}</div>
    <h1>{{.Heading}}</h1>
    {{if .Description}}<p>{{.Description}}</p>{{end}}
  </div>
  <div class="foot"><b>portico.blackkspydo.com</b>{{if not .Shot}}<span class="pill">Open source · MIT</span>{{end}}</div>
</div>
</body></html>
`))

// writeCards writes one small page per picture into dir, named for the picture it
// becomes. og.mjs opens each in a browser and saves what it shows.
func writeCards(dir string, all []meta) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	shot, err := filepath.Abs("static/img/dashboard.png")
	if err != nil {
		return err
	}
	for _, m := range all {
		if m.NoIndex {
			continue
		}
		data := map[string]any{"Eyebrow": m.Eyebrow, "Heading": m.Heading, "Description": m.Description, "Size": 68, "Shot": ""}
		switch {
		case m.Kind == "home":
			data["Shot"], data["Size"], data["Description"] = template.URL("file://"+shot), 58, "One dashboard for Cloudflare Tunnel. Add machines with a code, give apps private addresses, add your phone by QR code."
		case len(m.Heading) > 34:
			data["Size"] = 58
		case len(m.Heading) < 16:
			data["Size"] = 84
		}
		var b bytes.Buffer
		if err := cardTemplate.Execute(&b, data); err != nil {
			return err
		}
		name := strings.TrimSuffix(filepath.Base(cardFile(m)), ".png") + ".html"
		if err := os.WriteFile(filepath.Join(dir, name), b.Bytes(), 0o644); err != nil {
			return err
		}
	}
	return nil
}

// checkCards fails the build when a page's picture has not been made.
func checkCards(all []meta) error {
	var missing []string
	for _, m := range all {
		if m.NoIndex {
			continue
		}
		if _, err := os.Stat(filepath.Join("static", cardFile(m))); err != nil {
			missing = append(missing, m.Path)
		}
	}
	if len(missing) > 0 {
		return fmt.Errorf("these pages have no picture for link previews, or their title or description changed since it was made: %s\n  Run `make og` from the repository's root, then build again", strings.Join(missing, ", "))
	}
	return nil
}
