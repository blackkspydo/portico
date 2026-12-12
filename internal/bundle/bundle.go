// Package bundle holds the files setup uploads to the user's Cloudflare account.
// The Worker is built from worker/ by `make worker` and committed, so building the
// Go binary never needs Node.js.
package bundle

import (
	_ "embed"
)

// WorkerModuleName is the file name the Worker is uploaded under.
const WorkerModuleName = "worker.js"

// CompatibilityDate pins the Workers runtime behaviour the bundle was tested against.
const CompatibilityDate = "2026-12-01"

//go:embed dist/worker.js
var Worker []byte

//go:embed schema.sql
var Schema string
