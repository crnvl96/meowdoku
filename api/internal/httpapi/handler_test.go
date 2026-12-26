package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/play"
)

type fakeBoardService struct {
	board      game.Board
	currentErr error
	saveErr    error
	savedSize  int
	savedCells []game.Cell
	saveCalls  int
}

func unmarkedCells(size int) []game.Cell {
	cells := make([]game.Cell, size*size)
	for index := range cells {
		cells[index] = game.NewCell()
	}
	return cells
}

func newFakeBoardService(t *testing.T) *fakeBoardService {
	t.Helper()
	board, err := game.NewBoard(game.MinBoardSize, unmarkedCells(game.MinBoardSize))
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	return &fakeBoardService{board: board}
}

func (f *fakeBoardService) CurrentBoard(context.Context) (game.Board, error) {
	if f.currentErr != nil {
		return game.Board{}, f.currentErr
	}
	return f.board, nil
}

func (f *fakeBoardService) SaveBoard(
	_ context.Context,
	size int,
	cells []game.Cell,
) (game.Board, error) {
	f.saveCalls++
	f.savedSize = size
	f.savedCells = append([]game.Cell(nil), cells...)
	if f.saveErr != nil {
		return game.Board{}, f.saveErr
	}
	return f.board, nil
}

func requestJSON(
	t *testing.T,
	handler http.Handler,
	method, path, body string,
) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), method, path, bytes.NewBufferString(body))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func decodeBoardResponse(t *testing.T, rec *httptest.ResponseRecorder) game.Board {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d; body = %s", rec.Code, http.StatusOK, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Fatalf("Content-Type = %q, want %q", ct, "application/json")
	}
	var body game.Board
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	return body
}

func decodeErrorResponse(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var body errorResponse
	if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
		t.Fatalf("decode error response: %v", err)
	}
	return body.Error
}

func TestHealth(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeBoardService(t)), http.MethodGet, "/healthz", "")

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
	rec := requestJSON(t, NewHandler(newFakeBoardService(t)), http.MethodPost, "/healthz", "")

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
}

func TestNotFound(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeBoardService(t)), http.MethodGet, "/nope", "")

	if rec.Code != http.StatusNotFound {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusNotFound)
	}
}

func TestGetBoardReturnsServiceBoard(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeBoardService(t)), http.MethodGet, "/api/board", "")

	body := decodeBoardResponse(t, rec)
	if body.Size != game.MinBoardSize {
		t.Fatalf("Size = %d, want %d", body.Size, game.MinBoardSize)
	}
	if len(body.Cells) != game.MinBoardSize*game.MinBoardSize ||
		body.Cells[0].State != game.StateUnmarked {
		t.Fatalf("Cells = %v, want %d unmarked cells", body.Cells, game.MinBoardSize*game.MinBoardSize)
	}
}

func TestPutBoardPassesPayloadAndReturnsServiceBoard(t *testing.T) {
	service := newFakeBoardService(t)
	occupiedCells := unmarkedCells(game.MinBoardSize)
	occupiedCells[0] = game.Cell{State: game.StateOccupied}
	occupiedBoard, err := game.NewBoard(game.MinBoardSize, occupiedCells)
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	service.board = occupiedBoard
	payload, err := json.Marshal(occupiedBoard)
	if err != nil {
		t.Fatalf("Marshal() error = %v", err)
	}

	rec := requestJSON(
		t,
		NewHandler(service),
		http.MethodPut,
		"/api/board",
		string(payload),
	)

	body := decodeBoardResponse(t, rec)
	if body.Size != game.MinBoardSize ||
		len(body.Cells) != game.MinBoardSize*game.MinBoardSize ||
		body.Cells[0].State != game.StateOccupied {
		t.Fatalf("body = %+v, want minimum-size board with one occupied cell", body)
	}
	if service.saveCalls != 1 || service.savedSize != game.MinBoardSize {
		t.Fatalf(
			"SaveBoard() calls = %d size = %d, want 1 call for size %d",
			service.saveCalls,
			service.savedSize,
			game.MinBoardSize,
		)
	}
	if !slices.Equal(service.savedCells, occupiedCells) {
		t.Fatalf("saved cells = %v, want %v", service.savedCells, occupiedCells)
	}
}

func TestPutBoardRejectsMalformedPayloads(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "malformed json", body: `{`},
		{name: "wrong field type", body: `{"size":"4","cells":[]}`},
		{name: "unknown field", body: `{"size":4,"cells":[{"state":"unmarked"}],"extra":true}`},
		{name: "trailing json", body: `{"size":4,"cells":[{"state":"unmarked"}]}{"size":4}`},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			service := newFakeBoardService(t)
			rec := requestJSON(t, NewHandler(service), http.MethodPut, "/api/board", test.body)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, http.StatusBadRequest, rec.Body.String())
			}
			if message := decodeErrorResponse(t, rec); message != "invalid request body" {
				t.Fatalf("error = %q, want %q", message, "invalid request body")
			}
			if service.saveCalls != 0 {
				t.Fatalf("SaveBoard() calls = %d, want 0", service.saveCalls)
			}
		})
	}
}

func TestPutBoardMapsServiceErrors(t *testing.T) {
	payload, err := json.Marshal(
		game.Board{Size: game.MinBoardSize, Cells: unmarkedCells(game.MinBoardSize)},
	)
	if err != nil {
		t.Fatalf("Marshal() error = %v", err)
	}
	tests := []struct {
		name        string
		err         error
		wantStatus  int
		wantMessage string
	}{
		{
			name:        "invalid board",
			err:         fmt.Errorf("%w: invalid cell state", play.ErrInvalidBoard),
			wantStatus:  http.StatusBadRequest,
			wantMessage: "invalid board",
		},
		{
			name:        "size mismatch",
			err:         play.ErrBoardSizeMismatch,
			wantStatus:  http.StatusBadRequest,
			wantMessage: "board size does not match current board",
		},
		{
			name:        "internal error",
			err:         errors.New("save failed"),
			wantStatus:  http.StatusInternalServerError,
			wantMessage: "failed to save board",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			service := newFakeBoardService(t)
			service.saveErr = test.err
			rec := requestJSON(
				t,
				NewHandler(service),
				http.MethodPut,
				"/api/board",
				string(payload),
			)

			if rec.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d; body = %s", rec.Code, test.wantStatus, rec.Body.String())
			}
			if message := decodeErrorResponse(t, rec); message != test.wantMessage {
				t.Fatalf("error = %q, want %q", message, test.wantMessage)
			}
		})
	}
}

func TestGetBoardMapsServiceError(t *testing.T) {
	service := newFakeBoardService(t)
	service.currentErr = errors.New("load failed")
	rec := requestJSON(t, NewHandler(service), http.MethodGet, "/api/board", "")

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusInternalServerError)
	}
	if message := decodeErrorResponse(t, rec); message != "failed to load board" {
		t.Fatalf("error = %q, want %q", message, "failed to load board")
	}
}

func TestBoardMethodNotAllowed(t *testing.T) {
	rec := requestJSON(t, NewHandler(newFakeBoardService(t)), http.MethodPost, "/api/board", "")

	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusMethodNotAllowed)
	}
}
