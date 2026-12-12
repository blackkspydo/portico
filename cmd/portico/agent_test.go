package main

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/blackkspydo/portico/internal/agent"
)

func TestPairWithNoCodeSendsNothing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "identity.json")
	for _, input := range []string{"\n", "   \n", ""} {
		var out bytes.Buffer
		// The address is unreachable on purpose: reaching for it would be a different error.
		err := runAgentPair(context.Background(), []string{"--url", "https://portico.invalid", "--identity", path, "--name", "pi"}, strings.NewReader(input), &out)
		if err == nil || err.Error() != "No pairing code was entered." {
			t.Fatalf("input %q: got %v", input, err)
		}
	}
}

func TestPairRefusesWhenAlreadyPairedAndForgetOnlyDeletesIdentities(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "identity.json")
	id, _ := agent.NewIdentity("https://portico.example.com", "pi")
	id.MachineID = "00000000000000aa"
	if err := agent.SaveIdentity(path, id); err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	err := runAgentPair(context.Background(), []string{"--url", "https://portico.example.com", "--identity", path}, strings.NewReader("ABCDE-FGHJK\n"), &out)
	if err == nil || !strings.Contains(err.Error(), "already paired") {
		t.Fatalf("got %v", err)
	}

	other := filepath.Join(dir, "state.json")
	if err := os.WriteFile(other, []byte(`{"version":2,"install_id":"abc","name":"agent"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := runAgentForget([]string{"--identity", other}, &out); err == nil {
		t.Fatal("forget deleted a file that is not a machine identity")
	}
	if _, err := os.Stat(other); err != nil {
		t.Fatalf("the other file is gone: %v", err)
	}
	// Its own tunnel files go with it; a neighbouring identity's stay.
	mine, neighbour := agent.TunnelFilesFor(path), agent.TunnelFilesFor(filepath.Join(dir, "work.json"))
	for _, files := range []agent.TunnelFiles{mine, neighbour} {
		if err := os.MkdirAll(files.Dir, 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(files.Credentials, []byte("{}"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if err := runAgentForget([]string{"--identity", path}, &out); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(mine.Dir); !os.IsNotExist(err) {
		t.Fatal("the identity's tunnel files were not deleted")
	}
	if _, err := os.Stat(neighbour.Credentials); err != nil {
		t.Fatalf("a neighbouring identity's tunnel files were deleted: %v", err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("the identity was not deleted")
	}
}

func TestRunRejectsBadOptionsBeforeDoingAnything(t *testing.T) {
	path := filepath.Join(t.TempDir(), "identity.json")
	id, _ := agent.NewIdentity("https://portico.invalid", "pi")
	id.MachineID = "00000000000000aa"
	if err := agent.SaveIdentity(path, id); err != nil {
		t.Fatal(err)
	}
	var out bytes.Buffer
	err := runAgentRun(context.Background(), []string{"--identity", path, "--cloudflared", "/bin/true", "--check-every", "1s"}, &out)
	if err == nil || !strings.Contains(err.Error(), "--check-every") {
		t.Fatalf("got %v", err)
	}
	if _, statErr := os.Stat(agent.TunnelFilesFor(path).Dir); !os.IsNotExist(statErr) {
		t.Fatal("tunnel files were written before the options were checked")
	}
}
