#!/bin/sh
# Installs the portico command on Linux and macOS.
#
#   curl -fsSL https://raw.githubusercontent.com/blackkspydo/portico/main/scripts/install.sh | sh
#
# It downloads the release for this computer, checks it against the release's
# checksums.txt, and puts one file, "portico", in ~/.local/bin (or /usr/local/bin
# when run as root). It never asks for a password and never uses sudo.
#
# Settings, all optional:
#   PORTICO_VERSION      the release to install, such as v0.3.0 (default: the latest)
#   PORTICO_INSTALL_DIR  where to put the command
#   PORTICO_BASE_URL     where to download from, for mirrors and tests
#
# Plain POSIX sh: it runs under dash, ash and bash alike.

set -eu

REPO="blackkspydo/portico"
RELEASES="https://github.com/$REPO/releases"

say() {
	printf '%s\n' "$*"
}

fail() {
	printf 'Error: %s\n' "$1" >&2
	shift
	for line in "$@"; do
		printf '  %s\n' "$line" >&2
	done
	exit 1
}

have() {
	command -v "$1" >/dev/null 2>&1
}

# detect_os prints the name releases use for this operating system.
detect_os() {
	case "$(uname -s)" in
	Linux) say linux ;;
	Darwin) say darwin ;;
	MINGW* | MSYS* | CYGWIN*)
		fail "This installer is for Linux and macOS." \
			"On Windows, download portico_windows_amd64.zip from" \
			"$RELEASES/latest" \
			"and unpack portico.exe somewhere on your PATH."
		;;
	*)
		fail "There is no portico download for $(uname -s)." \
			"If you have Go installed you can build it yourself:" \
			"  go install github.com/$REPO/cmd/portico@latest"
		;;
	esac
}

# detect_arch prints the name releases use for this processor.
detect_arch() {
	os="$1"
	machine="$(uname -m)"
	# A Mac with Apple silicon reports x86_64 to programs running under Rosetta.
	if [ "$os" = darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then
		machine=arm64
	fi
	case "$machine" in
	x86_64 | amd64) say amd64 ;;
	aarch64 | arm64) say arm64 ;;
	armv7* | armv8l)
		if [ "$os" != linux ]; then
			fail "There is no portico download for $machine on this system."
		fi
		say armv7
		;;
	armv6*)
		fail "This computer's processor ($machine) is too old for the portico downloads." \
			"That is the case on a Raspberry Pi Zero and the first Raspberry Pi." \
			"If you have Go installed you can build it yourself:" \
			"  GOARM=6 go install github.com/$REPO/cmd/portico@latest"
		;;
	*)
		fail "There is no portico download for this computer's processor ($machine)." \
			"If you have Go installed you can build it yourself:" \
			"  go install github.com/$REPO/cmd/portico@latest"
		;;
	esac
}

# fetch downloads a URL to a file. Over https it refuses to be sent anywhere that is not.
fetch() {
	url="$1"
	to="$2"
	if have curl; then
		case "$url" in
		https://*) curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 2 --output "$to" "$url" ;;
		*) curl --fail --silent --show-error --location --output "$to" "$url" ;;
		esac
	elif have wget; then
		case "$url" in
		https://*) wget --quiet --https-only --output-document="$to" "$url" 2>/dev/null || wget -q -O "$to" "$url" ;;
		*) wget -q -O "$to" "$url" ;;
		esac
	else
		fail "This installer needs curl or wget, and neither is installed." \
			"Install one of them and run this again."
	fi
}

# sha256_of prints the SHA-256 of a file, with whichever tool this computer has.
sha256_of() {
	if have sha256sum; then
		sha256sum "$1" | cut -d ' ' -f 1
	elif have shasum; then
		shasum -a 256 "$1" | cut -d ' ' -f 1
	else
		return 1
	fi
}

# on_path says whether a directory is on the PATH.
on_path() {
	case ":$PATH:" in
	*":$1:"*) return 0 ;;
	*) return 1 ;;
	esac
}

# What to tidy away however this ends: the downloads, and a half-installed file.
tmp=""
staged=""

cleanup() {
	if [ -n "$tmp" ]; then
		rm -rf "$tmp"
	fi
	if [ -n "$staged" ]; then
		rm -f "$staged"
	fi
}

main() {
	os="$(detect_os)"
	arch="$(detect_arch "$os")"
	archive="portico_${os}_${arch}.tar.gz"

	# Without a way to check the download, nothing is installed.
	if ! have sha256sum && ! have shasum; then
		fail "This installer checks what it downloads, and needs sha256sum or shasum to do it. Neither is installed." \
			"Install one (sha256sum is part of coreutils) and run this again."
	fi
	have tar || fail "This installer needs tar, which is not installed." "Install it and run this again."

	version="${PORTICO_VERSION:-}"
	if [ -n "${PORTICO_BASE_URL:-}" ]; then
		base="${PORTICO_BASE_URL%/}"
		case "$base" in
		https://* | http://127.0.0.1:* | http://localhost:*) ;;
		*) fail "PORTICO_BASE_URL must start with https://." ;;
		esac
	elif [ -n "$version" ]; then
		case "$version" in
		v*) ;;
		*) version="v$version" ;;
		esac
		base="$RELEASES/download/$version"
	else
		base="$RELEASES/latest/download"
	fi

	if [ -n "${PORTICO_INSTALL_DIR:-}" ]; then
		dir="$PORTICO_INSTALL_DIR"
	elif [ "$(id -u)" = 0 ]; then
		dir="/usr/local/bin"
	else
		[ -n "${HOME:-}" ] || fail "HOME is not set, so there is nowhere to install to." "Set PORTICO_INSTALL_DIR to a directory and run this again."
		dir="$HOME/.local/bin"
	fi

	tmp="$(mktemp -d 2>/dev/null || mktemp -d -t portico)"
	trap cleanup EXIT
	trap 'exit 130' INT
	trap 'exit 143' TERM

	say "Downloading portico for $os $arch"
	if ! fetch "$base/$archive" "$tmp/$archive"; then
		if [ -n "$version" ]; then
			fail "Could not download $archive for $version." \
				"Check the version at $RELEASES" \
				"and this computer's internet connection, then run this again."
		fi
		fail "Could not download $archive." \
			"Check this computer's internet connection and run this again." \
			"The downloads are also at $RELEASES"
	fi
	if ! fetch "$base/checksums.txt" "$tmp/checksums.txt"; then
		fail "Could not download the release's checksums, so the download cannot be checked." \
			"Nothing was installed. Run this again in a moment."
	fi

	say "Checking it against the release's checksums"
	expected="$(awk -v name="$archive" '$2 == name || $2 == "*" name { print $1; exit }' "$tmp/checksums.txt")"
	if [ -z "$expected" ]; then
		fail "The release's checksums do not list $archive, so the download cannot be checked." \
			"Nothing was installed. Please report this at https://github.com/$REPO/issues"
	fi
	actual="$(sha256_of "$tmp/$archive")"
	if [ "$actual" != "$expected" ]; then
		fail "The download does not match the release's checksum, so it was thrown away." \
			"expected $expected" \
			"got      $actual" \
			"Nothing was installed. A broken download is the usual cause: run this again." \
			"If it happens again, please report it at https://github.com/$REPO/issues"
	fi

	if ! tar -xzf "$tmp/$archive" -C "$tmp" portico; then
		fail "Could not unpack $archive." "Nothing was installed."
	fi

	if ! mkdir -p "$dir" 2>/dev/null; then
		fail "Could not create $dir." \
			"Choose a directory you can write to and run this again, for example:" \
			"  curl -fsSL https://raw.githubusercontent.com/$REPO/main/scripts/install.sh | PORTICO_INSTALL_DIR=\"\$HOME/bin\" sh"
	fi
	# Copied in under another name and then renamed, so a portico that is running
	# keeps working and a half-written file is never left under the real name.
	staged="$dir/.portico.new.$$"
	if ! cp "$tmp/portico" "$staged" 2>/dev/null || ! chmod 755 "$staged" || ! mv -f "$staged" "$dir/portico"; then
		fail "Could not write to $dir." \
			"Choose a directory you can write to and run this again, for example:" \
			"  curl -fsSL https://raw.githubusercontent.com/$REPO/main/scripts/install.sh | PORTICO_INSTALL_DIR=\"\$HOME/bin\" sh"
	fi
	staged=""

	installed="$("$dir/portico" version 2>/dev/null || true)"
	say ""
	if [ -n "$installed" ]; then
		say "Portico $installed is installed at $dir/portico"
	else
		say "Portico is installed at $dir/portico"
	fi

	command="portico"
	if ! on_path "$dir"; then
		command="$dir/portico"
		case "${SHELL:-}" in
		*/zsh) profile="$HOME/.zshrc" ;;
		*/bash) profile="$HOME/.bashrc" ;;
		*) profile="$HOME/.profile" ;;
		esac
		say ""
		say "$dir is not on your PATH, so typing \"portico\" will not find it yet."
		say "To fix that, add this line to $profile and open a new terminal:"
		say ""
		case "$dir" in
		"$HOME"/*) say "    export PATH=\"\$HOME${dir#"$HOME"}:\$PATH\"" ;;
		*) say "    export PATH=\"$dir:\$PATH\"" ;;
		esac
		say ""
		say "Until then, use the full path as shown below."
	elif other="$(command -v portico 2>/dev/null)" && [ "$other" != "$dir/portico" ]; then
		say ""
		say "Another portico, at $other, comes first on your PATH and will be the one that runs."
		say "Remove it, or use $dir/portico."
	fi

	say ""
	say "Next:"
	say "  $command init"
	say "      Set up your dashboard. Do this once, on one computer."
	say "  $command join <dashboard address>"
	say "      Add this computer to a dashboard you already have."
	say "  $command help"
	say "      See everything it can do."
}

# Everything above only defines things. Nothing runs until the whole script has
# arrived, so a download that is cut short does nothing at all.
main "$@"
