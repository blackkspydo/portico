// Command site builds Portico's website: landing.html becomes the front page, and the
// Markdown pages in content/, with docs/API.md, become the documentation under docs/.
// The result is plain files in one folder that any static host can serve.
//
//	go run . -out _site
//
// It is its own Go module so that the Markdown library it needs is never a dependency of
// the portico command.
package main

import (
	"bytes"
	"crypto/sha256"
	"flag"
	"fmt"
	"html/template"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/renderer/html"
)

// page is one file of the site.
type page struct {
	Slug  string // "machines"; the file is machines.html
	Title string
	// Search is a longer title for search results and link previews, where the page is
	// seen without the menu around it. Optional.
	Search      string
	Description string
	Section     string
	Order       int
	Wide        bool // the home page: no list of headings beside it
	Body        template.HTML
	Headings    []heading
}

type heading struct{ ID, Text string }

// sections is the order of the groups in the side menu. A page names its group in its
// front matter.
var sections = []string{"Start", "Guides", "Reference", "Project"}

// extra lists pages whose text lives elsewhere in the repository, so there is one copy.
var extra = []struct {
	path string
	page page
}{
	{"../docs/API.md", page{Slug: "api", Title: "Dashboard API", Search: "Dashboard API reference", Section: "Reference", Order: 2,
		Description: "The HTTP API between the dashboard page, the Worker and the machines."}},
}

const installScript = "../scripts/install.sh"

// docsDir is the folder of the site that holds the documentation. The layout reaches the
// style sheet and the landing page with "../", so it assumes this is one level deep.
const docsDir = "docs"

var markdown = goldmark.New(
	goldmark.WithExtensions(extension.GFM),
	goldmark.WithParserOptions(parser.WithAutoHeadingID()),
	goldmark.WithRendererOptions(html.WithUnsafe()),
)

func main() {
	out := flag.String("out", "_site", "the folder to write the site into")
	cards := flag.String("cards", "", "instead of the site, write the pages that og.mjs turns into pictures into this `folder`")
	flag.Parse()
	if err := build(*out, *cards); err != nil {
		fmt.Fprintln(os.Stderr, "site:", err)
		os.Exit(1)
	}
}

func build(out, cards string) error {
	var pages []*page
	sources := map[string]string{}
	files, err := filepath.Glob("content/*.md")
	if err != nil {
		return err
	}
	for _, file := range files {
		p, err := load(file, page{Slug: strings.TrimSuffix(filepath.Base(file), ".md")})
		if err != nil {
			return err
		}
		sources[p.Slug] = file
		pages = append(pages, p)
	}
	for _, e := range extra {
		p, err := load(e.path, e.page)
		if err != nil {
			return err
		}
		sources[p.Slug] = e.path
		pages = append(pages, p)
	}
	rank := map[string]int{}
	for i, s := range sections {
		rank[s] = i
	}
	for _, p := range pages {
		if _, ok := rank[p.Section]; !ok {
			return fmt.Errorf("%s: section %q is not one of %v", p.Slug, p.Section, sections)
		}
	}
	sort.SliceStable(pages, func(i, j int) bool {
		a, b := pages[i], pages[j]
		if rank[a.Section] != rank[b.Section] {
			return rank[a.Section] < rank[b.Section]
		}
		return a.Order < b.Order
	})
	// What every page says about itself to search engines and link previews.
	var all []meta
	for _, m := range rootMeta {
		all = append(all, m)
	}
	for _, p := range pages {
		if p.Description == "" {
			return fmt.Errorf("%s: a page needs a description, for search engines and link previews", p.Slug)
		}
		all = append(all, docMeta(p, sources[p.Slug]))
	}
	if cards != "" {
		return writeCards(cards, all)
	}
	if err := checkCards(all); err != nil {
		return err
	}
	// The pages outside the docs are finished HTML that share a header and footer.
	rootPages := map[string]string{}
	for file, m := range rootMeta {
		t, err := template.ParseFiles("chrome.html", m.Source)
		if err != nil {
			return err
		}
		tags, err := head(m)
		if err != nil {
			return err
		}
		var buf bytes.Buffer
		if err := t.ExecuteTemplate(&buf, m.Source, map[string]any{"Head": tags}); err != nil {
			return fmt.Errorf("%s: %w", m.Source, err)
		}
		rootPages[file] = buf.String()
	}
	if err := checkLinks(pages, rootPages); err != nil {
		return err
	}

	layout, err := template.ParseFiles("layout.html")
	if err != nil {
		return err
	}
	if err := os.RemoveAll(out); err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Join(out, docsDir), 0o755); err != nil {
		return err
	}
	stamp, err := stamper()
	if err != nil {
		return err
	}
	for file, html := range rootPages {
		if err := os.WriteFile(filepath.Join(out, file), stamp([]byte(html)), 0o644); err != nil {
			return err
		}
	}
	type group struct {
		Name  string
		Pages []*page
	}
	var menu []group
	for _, s := range sections {
		g := group{Name: s}
		for _, p := range pages {
			if p.Section == s {
				g.Pages = append(g.Pages, p)
			}
		}
		menu = append(menu, g)
	}
	for i, p := range pages {
		tags, err := head(docMeta(p, sources[p.Slug]))
		if err != nil {
			return err
		}
		data := map[string]any{"Page": p, "Menu": menu, "Head": tags}
		if i > 0 {
			data["Previous"] = pages[i-1]
		}
		if i < len(pages)-1 {
			data["Next"] = pages[i+1]
		}
		var buf bytes.Buffer
		if err := layout.Execute(&buf, data); err != nil {
			return fmt.Errorf("%s: %w", p.Slug, err)
		}
		if err := os.WriteFile(filepath.Join(out, docsDir, p.Slug+".html"), stamp(buf.Bytes()), 0o644); err != nil {
			return err
		}
	}
	if err := copyTree("static", out); err != nil {
		return err
	}
	// The site also serves the installer, so that the command people paste is short:
	//   curl -fsSL https://<the site>/install.sh | sh
	// It is copied from scripts/ so there is only ever one installer.
	installer, err := os.ReadFile(installScript)
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(out, "install.sh"), installer, 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(out, "sitemap.xml"), siteMap(all), 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(out, "robots.txt"), []byte(robots), 0o644); err != nil {
		return err
	}
	fmt.Printf("Wrote %d pages and %d pages of docs to %s\n", len(rootPages), len(pages), out)
	return nil
}

// load reads a Markdown file. Front matter, when present, is lines of "key: value"
// between two lines of three dashes; it overrides what was passed in.
func load(path string, p page) (*page, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	text := strings.ReplaceAll(string(raw), "\r\n", "\n")
	if rest, ok := strings.CutPrefix(text, "---\n"); ok {
		front, body, found := strings.Cut(rest, "\n---\n")
		if !found {
			return nil, fmt.Errorf("%s: the front matter is not closed with ---", path)
		}
		text = body
		for _, line := range strings.Split(front, "\n") {
			key, value, ok := strings.Cut(line, ":")
			if !ok {
				continue
			}
			value = strings.TrimSpace(value)
			switch strings.TrimSpace(key) {
			case "title":
				p.Title = value
			case "search":
				p.Search = value
			case "description":
				p.Description = value
			case "section":
				p.Section = value
			case "order":
				if p.Order, err = strconv.Atoi(value); err != nil {
					return nil, fmt.Errorf("%s: order must be a number", path)
				}
			case "wide":
				p.Wide = value == "true"
			default:
				return nil, fmt.Errorf("%s: unknown front matter key %q", path, key)
			}
		}
	}
	if p.Title == "" || p.Section == "" {
		return nil, fmt.Errorf("%s: needs a title and a section", path)
	}
	var buf bytes.Buffer
	if err := markdown.Convert([]byte(text), &buf); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	body := buf.String()
	// The layout prints the title, so a page that opens with the same heading loses it.
	body = firstHeading.ReplaceAllString(body, "")
	// A wide table scrolls inside its own box and never widens the page.
	body = strings.ReplaceAll(body, "<table>", `<div class="table"><table>`)
	body = strings.ReplaceAll(body, "</table>", "</table></div>")
	for _, m := range sectionHeading.FindAllStringSubmatch(body, -1) {
		p.Headings = append(p.Headings, heading{ID: m[1], Text: template.HTMLEscapeString(stripTags.ReplaceAllString(m[2], ""))})
	}
	p.Body = template.HTML(body)
	return &p, nil
}

var (
	firstHeading   = regexp.MustCompile(`^\s*<h1[^>]*>.*?</h1>`)
	sectionHeading = regexp.MustCompile(`<h2 id="([^"]+)">(.*?)</h2>`)
	stripTags      = regexp.MustCompile(`<[^>]+>`)
	anyID          = regexp.MustCompile(` id="([^"]+)"`)
	localLink      = regexp.MustCompile(` (?:href|src|srcset)="([^"#:]*)(#[^"]*)?"`)
)

// checkLinks fails the build when a page links to a page, heading or file that is not
// there, so a renamed page cannot leave a dead link behind.
func checkLinks(pages []*page, rootPages map[string]string) error {
	type doc struct{ file, body string }
	var docs []doc
	for file, html := range rootPages {
		docs = append(docs, doc{file, html})
	}
	for _, p := range pages {
		docs = append(docs, doc{path.Join(docsDir, p.Slug+".html"), string(p.Body)})
	}
	// Every file the site will have, and for each page the headings it has.
	ids := map[string]map[string]bool{"install.sh": nil}
	for _, d := range docs {
		ids[d.file] = map[string]bool{}
		for _, m := range anyID.FindAllStringSubmatch(d.body, -1) {
			ids[d.file][m[1]] = true
		}
	}
	err := filepath.WalkDir("static", func(file string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			rel, _ := filepath.Rel("static", file)
			ids[filepath.ToSlash(rel)] = nil
		}
		return err
	})
	if err != nil {
		return err
	}
	var broken []string
	for _, d := range docs {
		for _, m := range localLink.FindAllStringSubmatch(d.body, -1) {
			target, anchor := m[1], strings.TrimPrefix(m[2], "#")
			switch {
			case target == "":
				target = d.file
			case strings.HasSuffix(target, "/"):
				target = path.Join(path.Dir(d.file), target, "index.html")
			default:
				target = path.Join(path.Dir(d.file), target)
			}
			known, exists := ids[target]
			switch {
			case !exists:
				broken = append(broken, fmt.Sprintf("%s links to %s, which does not exist", d.file, target))
			case anchor != "" && !known[anchor]:
				broken = append(broken, fmt.Sprintf("%s links to %s#%s, and that heading does not exist", d.file, target, anchor))
			}
		}
	}
	if len(broken) > 0 {
		return fmt.Errorf("broken links:\n  %s", strings.Join(broken, "\n  "))
	}
	return nil
}

var assetLink = regexp.MustCompile(`((?:href|src)="(?:\.\./)?)([a-z]+\.(?:css|js))"`)

// stamper returns a function that adds a short hash of each style sheet and script to the
// links that load it: style.css becomes style.css?v=1a2b3c4d. Browsers keep those files
// for hours, and without this a page could be shown with the previous version of its
// styles after the site changes.
func stamper() (func([]byte) []byte, error) {
	hashes := map[string]string{}
	files, err := filepath.Glob("static/*.*")
	if err != nil {
		return nil, err
	}
	for _, file := range files {
		data, err := os.ReadFile(file)
		if err != nil {
			return nil, err
		}
		hashes[filepath.Base(file)] = fmt.Sprintf("%x", sha256.Sum256(data))[:8]
	}
	return func(page []byte) []byte {
		return assetLink.ReplaceAllFunc(page, func(link []byte) []byte {
			m := assetLink.FindSubmatch(link)
			hash, ok := hashes[string(m[2])]
			if !ok {
				return link
			}
			return []byte(fmt.Sprintf(`%s%s?v=%s"`, m[1], m[2], hash))
		})
	}, nil
}

func copyTree(from, to string) error {
	return filepath.WalkDir(from, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(from, path)
		target := filepath.Join(to, rel)
		if d.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return os.WriteFile(target, data, 0o644)
	})
}
