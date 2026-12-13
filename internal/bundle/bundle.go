// Package bundle holds the files setup uploads to the user's Cloudflare account.
// The Worker is built from worker/ by `make worker` and committed, so building the
// Go binary never needs Node.js.
package bundle

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
)

// WorkerModuleName is the file name the Worker is uploaded under.
const WorkerModuleName = "worker.js"

// CompatibilityDate pins the Workers runtime behaviour the bundle was tested against.
const CompatibilityDate = "2026-12-01"

//go:embed dist/worker.js
var Worker []byte

//go:embed schema.sql
var Schema string

// Hash identifies this dashboard: the Worker, its database's layout and the runtime
// date it is published with. Two builds with the same hash publish the same dashboard.
func Hash() string {
	sum := sha256.New()
	sum.Write(Worker)
	sum.Write([]byte{0})
	sum.Write([]byte(Schema))
	sum.Write([]byte{0})
	sum.Write([]byte(CompatibilityDate))
	return hex.EncodeToString(sum.Sum(nil))[:16]
}
