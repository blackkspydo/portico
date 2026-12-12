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
		if err == nil || err.Error() != "no code entered" {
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
	if err := runAgentForget([]string{"--identity", path}, &out); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("the identity was not deleted")
	}
}
