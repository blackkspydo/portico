.PHONY: build worker test check docs

build:
	go build -o bin/portico ./cmd/portico

# Rebuilds the embedded Worker bundle. Needs Node.js and pnpm; only for people
# changing files under worker/.
worker:
	cd worker && pnpm install --frozen-lockfile && pnpm run typecheck && pnpm run build

test:
	go vet ./... && go test ./...
	cd worker && pnpm run test

# Fails if the committed Worker bundle is out of date with its source.
check: worker
	git diff --exit-code -- internal/bundle/dist

# Builds the documentation site into site/_site. Needs only Go.
docs:
	cd site && go run . -out _site
