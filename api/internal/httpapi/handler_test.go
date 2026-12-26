package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

type fakeStore struct {
	puzzle  game.Puzzle
	board   game.Board
	loadErr error
	saveErr error
	saved   []game.Board
}

func newFakeStore(t *testing.T) *fakeStore {
	t.Helper()
	puzzle, err := game.NewPuzzle(
		"1x1-starter",
		1,
		[]int{0},
		game.DifficultyEasy,
		[]game.Position{{Row: 0, Col: 0}},
	)
	if err != nil {
		t.Fatalf("NewPuzzle() error = %v", err)
	}
	board, err := game.NewBoard(1, []game.Cell{game.NewCell()})
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	return &fakeStore{puzzle: puzzle, board: board}
}

func (f *fakeStore) LoadBoard(context.Context) (game.Puzzle, game.Board, error) {
	if f.loadErr != nil {
		return game.Puzzle{}, game.Board{}, f.loadErr
	}
	return f.puzzle, f.board, nil
}

func (f *fakeStore) SaveBoard(_ context.Context, board game.Board) error {
	if f.saveErr != nil {
		return f.saveErr
	}
	f.board = board
	f.saved = append(f.saved, board)
	return nil
}

func requestJSON(t *testing.T, handler http.Handler, method, path string, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), method, path, bytes.NewBufferString(body))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func decodeBoardResponse(t *testing.T, rec *httptest.ResponseRecorder) boardResponse {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d; body = %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", ct, "application/json")
	}
	var body boardResponse
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	return body
}

func TestHealth(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeStore(t)), http.MethodGet, "/healthz", "")

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", ct, "application/json")
	}

	var body map[string]string
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if body["status"] != "ok" {
		t.Fatalf("status = %q, want %q", body["status"], "ok")
	}
}

func TestHealthMethodNotAllowed(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeStore(t)), http.MethodPost, "/healthz", "")

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
}

func TestNotFound(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeStore(t)), http.MethodGet, "/nope", "")

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
}

func TestGetBoardReturnsSeededState(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeStore(t)), http.MethodGet, "/api/board", "")

	body := decodeBoardResponse(t, rec)
	if body.Size != 1 {
		t.Fatalf("Size = %d, want 1", body.Size)
	}
	if len(body.Cells) != 1 || body.Cells[0].State != game.StateUnmarked {
		t.Fatalf("Cells = %v, want one unmarked cell", body.Cells)
	}
	if body.Solved {
		t.Fatal("Solved = true, want false")
	}
}

func TestPutBoardSavesAndEvaluatesRules(t *testing.T) {
	store := newFakeStore(t)
	handler := NewHandler(store)

	rec := requestJSON(
		t,
		handler,
		http.MethodPut,
		"/api/board",
		`{"size":1,"cells":[{"state":"excluded"}]}`,
	)
	excluded := decodeBoardResponse(t, rec)
	if excluded.Cells[0].State != game.StateExcluded {
		t.Fatalf("state = %q, want %q", excluded.Cells[0].State, game.StateExcluded)
	}
	if excluded.Solved {
		t.Fatal("excluded board reported solved")
	}
	if len(store.saved) != 1 || store.saved[0].Cells[0].State != game.StateExcluded {
		t.Fatalf("saved boards = %v, want one excluded board", store.saved)
	}

	rec = requestJSON(
		t,
		handler,
		http.MethodPut,
		"/api/board",
		`{"size":1,"cells":[{"state":"occupied"}]}`,
	)
	occupied := decodeBoardResponse(t, rec)
	if occupied.Cells[0].State != game.StateOccupied {
		t.Fatalf("state = %q, want %q", occupied.Cells[0].State, game.StateOccupied)
	}
	if !occupied.Solved {
		t.Fatal("occupied 1x1 board reported unsolved")
	}

	rec = requestJSON(t, handler, http.MethodGet, "/api/board", "")
	loaded := decodeBoardResponse(t, rec)
	if loaded.Cells[0].State != game.StateOccupied || !loaded.Solved {
		t.Fatalf("GET after PUT = %+v, want occupied solved board", loaded)
	}
}

func TestPutBoardRejectsInvalidPayloads(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "malformed json", body: `{`},
		{name: "unknown field", body: `{"size":1,"cells":[{"state":"unmarked"}],"extra":true}`},
		{name: "trailing json", body: `{"size":1,"cells":[{"state":"unmarked"}]}{"size":1}`},
		{name: "missing size", body: `{"cells":[{"state":"unmarked"}]}`},
		{name: "wrong cell count", body: `{"size":1,"cells":[]}`},
		{name: "invalid state", body: `{"size":1,"cells":[{"state":"sleeping"}]}`},
		{name: "size mismatch", body: `{"size":2,"cells":[{"state":"unmarked"},{"state":"unmarked"},{"state":"unmarked"},{"state":"unmarked"}]}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			store := newFakeStore(t)
			rec := requestJSON(t, NewHandler(store), http.MethodPut, "/api/board", test.body)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			if len(store.saved) != 0 {
				t.Fatalf("saved boards = %v, want none", store.saved)
			}
		})
	}
}

func TestBoardStoreErrors(t *testing.T) {
	store := newFakeStore(t)
	store.loadErr = errors.New("load failed")
	handler := NewHandler(store)

	rec := requestJSON(t, handler, http.MethodGet, "/api/board", "")
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("GET status = %d, want %d", rec.Code, http.StatusInternalServerError)
	}

	rec = requestJSON(t, handler, http.MethodPut, "/api/board", `{"size":1,"cells":[{"state":"unmarked"}]}`)
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("PUT load status = %d, want %d", rec.Code, http.StatusInternalServerError)
	}

	store.loadErr = nil
	store.saveErr = errors.New("save failed")
	rec = requestJSON(t, handler, http.MethodPut, "/api/board", `{"size":1,"cells":[{"state":"unmarked"}]}`)
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("PUT save status = %d, want %d", rec.Code, http.StatusInternalServerError)
	}
}

func TestBoardMethodNotAllowed(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeStore(t)), http.MethodPost, "/api/board", "")

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
}
