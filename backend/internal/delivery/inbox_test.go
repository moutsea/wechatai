package delivery_test

import (
	"database/sql"
	"encoding/json"
	"path/filepath"
	"testing"

	"github.com/moutsea/wechatai/backend/internal/delivery"
	"github.com/moutsea/wechatai/backend/internal/platform/sqlite"
)

func TestLegacyInboxGainsLinkColumnsWithoutReplacingMessages(t *testing.T) {
	ctx := t.Context()
	db, err := sqlite.Open(ctx, filepath.Join(t.TempDir(), "legacy.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err := db.Exec("CREATE TABLE inbox(id TEXT PRIMARY KEY,payload TEXT,state TEXT,reply TEXT,part INTEGER,attempts INTEGER,createdAt INTEGER); INSERT INTO inbox(id,payload) VALUES('old','{}')"); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if err := delivery.Migrate(ctx, db); err != nil {
			t.Fatal(err)
		}
	}
	var link, payload string
	if err := db.QueryRow("SELECT connectionId,payload FROM inbox WHERE id='old' AND sessionId IS NULL AND wechatTextReceipts IS NULL").Scan(&link, &payload); err != nil || link != "default" || payload != "{}" {
		t.Fatalf("old message: %s %s %v", link, payload, err)
	}
}

func TestFreshContextWakesBackedOffCloudReplyOnItsLink(t *testing.T) {
	ctx := t.Context()
	db, err := sqlite.Open(ctx, filepath.Join(t.TempDir(), "account.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err := delivery.Migrate(ctx, db); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(`INSERT INTO inbox(id,payload,state,reply,part,attempts,replyRetryAt,createdAt,connectionId) VALUES
		('cloud:local','{}','reply','answer',1,5,5000,1,'default'),
		('cloud:other','{}','reply','answer',1,5,5000,1,'other')`); err != nil {
		t.Fatal(err)
	}
	if err := sqlite.Within(ctx, db, func(tx *sql.Tx) error {
		_, err := delivery.InsertIncoming(ctx, tx, "new", "default", json.RawMessage(`{"message_type":1,"context_token":"fresh"}`), 2)
		return err
	}); err != nil {
		t.Fatal(err)
	}
	for _, expected := range []struct {
		id                string
		attempts, retryAt int
	}{
		{id: "cloud:local"},
		{id: "cloud:other", attempts: 5, retryAt: 5000},
	} {
		var part, attempts, retryAt int
		if err := db.QueryRow("SELECT part,attempts,replyRetryAt FROM inbox WHERE id=? AND state='reply'", expected.id).Scan(&part, &attempts, &retryAt); err != nil {
			t.Fatal(err)
		}
		if part != 1 || attempts != expected.attempts || retryAt != expected.retryAt {
			t.Fatalf("%s: part=%d attempts=%d retryAt=%d", expected.id, part, attempts, retryAt)
		}
	}
}
