package cloudflared

// The one cloudflared release Portico will download, and what its files must hash to.
//
// Portico never downloads "the latest" cloudflared: it downloads exactly this version and
// refuses anything whose SHA-256 differs from the values below. There is no flag to skip
// the check. A person who wants another version installs it themselves and Portico uses
// the one on their PATH.
//
// Where these values came from (checked on PinnedOn):
//
//  1. Each file was downloaded from
//     https://github.com/cloudflare/cloudflared/releases/download/<Version>/<Name>
//     and hashed locally with `shasum -a 256`. That is SHA256 below.
//  2. They were compared with the "SHA256 Checksums" list Cloudflare publishes in the
//     release notes at https://github.com/cloudflare/cloudflared/releases/tag/<Version>,
//     and with the digest GitHub reports for each release asset.
//
// For Linux and Windows the three agree. For macOS, Cloudflare's notes list the hash of
// the program inside the .tgz rather than of the .tgz itself, so both are recorded: the
// archive must match SHA256 (which is also GitHub's digest for it) before it is unpacked,
// and the program that comes out must match BinarySHA256 (Cloudflare's published value)
// before it is made executable.
//
// To move to a newer release: change Version and PinnedOn, repeat both steps for every
// entry, and run the tests.
const (
	// Version is the newest stable cloudflared release as of PinnedOn (published 2026-12-03).
	Version = "2026.12.0"
	// PinnedOn is the day the values below were fetched and cross-checked.
	PinnedOn = "2026-12-13"
)

// Asset is one file of the pinned release.
type Asset struct {
	// Name is the file's name in the release.
	Name string
	// Size is the file's length in bytes.
	Size int64
	// SHA256 is the hash of the file as downloaded, in lowercase hex.
	SHA256 string
	// BinarySHA256 and BinarySize describe the program inside, for files that are archives.
	BinarySHA256 string
	BinarySize   int64
}

// pinned maps an operating system and processor, as Go names them, to the file for it.
var pinned = map[string]Asset{
	"darwin/arm64": {
		Name:         "cloudflared-darwin-arm64.tgz",
		Size:         19979778,
		SHA256:       "898c3fbb9660b56c1badc03e9cb978e9c503c206dc9ce611126da681de726d60",
		BinarySHA256: "95b34a85e06aa1d11e3b62fc305fa41078f33db0774f9c6ef5a298f52b1ba9dc",
		BinarySize:   39678976,
	},
	"darwin/amd64": {
		Name:         "cloudflared-darwin-amd64.tgz",
		Size:         21901409,
		SHA256:       "09d1bf18ac1659e14d008e4111be2e312b0227173ace39f96219c8e1fa3bf5a7",
		BinarySHA256: "0a36e20797f48bf8db09baa95a99a5f1293ebdc027b46ad9bc82b3166e0d791b",
		BinarySize:   42676272,
	},
	"linux/amd64": {
		Name:   "cloudflared-linux-amd64",
		Size:   40420102,
		SHA256: "55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef",
	},
	"linux/arm64": {
		Name:   "cloudflared-linux-arm64",
		Size:   37846263,
		SHA256: "113022beb797eb4bb1fa4a32f451aac7ea013dbfad1a55ee22b59c424bf2d373",
	},
	// The plain "arm" build runs on every 32-bit Raspberry Pi, including the first ones
	// and the Zero. Cloudflare's "armhf" build needs ARMv7 and would not start on those.
	"linux/arm": {
		Name:   "cloudflared-linux-arm",
		Size:   37300441,
		SHA256: "df03c66aee487f6b4e51329ae170eb1179ccfd967bf0bca9e992966bc36a04a0",
	},
	"windows/amd64": {
		Name:   "cloudflared-windows-amd64.exe",
		Size:   55584112,
		SHA256: "d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba",
	},
}

// Pinned returns the file for an operating system and processor, if there is one.
func Pinned(goos, goarch string) (Asset, bool) {
	asset, ok := pinned[goos+"/"+goarch]
	return asset, ok
}
