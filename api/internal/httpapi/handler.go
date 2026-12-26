package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

const maxBoardBodyBytes = 1 << 20

// BoardStore loads and saves the current board and its puzzle.
type BoardStore interface {
	LoadBoard(ctx context.Context) (game.Puzzle, game.Board, error)
	SaveBoard(ctx context.Context, board game.Board) error
}

type api struct {
	store BoardStore
}

type boardResponse struct {
	Size   int         `json:"size"`
	Cells  []game.Cell `json:"cells"`
	Solved bool        `json:"solved"`
}

type putBoardRequest struct {
	Size  int         `json:"size"`
	Cells []game.Cell `json:"cells"`
}

type errorResponse struct {
	Error string `json:"error"`
}

// NewHandler returns the HTTP handler for the API.
func NewHandler(store BoardStore) http.Handler {
	server := &api{store: store}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", handleHealth)
	mux.HandleFunc("GET /api/board", server.handleGetBoard)
	mux.HandleFunc("PUT /api/board", server.handlePutBoard)
	return mux
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *api) handleGetBoard(w http.ResponseWriter, r *http.Request) {
	puzzle, board, err := a.store.LoadBoard(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load board")
		return
	}
	writeJSON(w, http.StatusOK, newBoardResponse(puzzle, board))
}

func (a *api) handlePutBoard(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxBoardBodyBytes)

	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	var request putBoardRequest
	if err := decoder.Decode(&request); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	board, err := game.NewBoard(request.Size, request.Cells)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid board")
		return
	}
	puzzle, _, err := a.store.LoadBoard(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load board")
		return
	}
	if board.Size != puzzle.Size {
		writeError(w, http.StatusBadRequest, "board size does not match current puzzle")
		return
	}
	if err := a.store.SaveBoard(r.Context(), board); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save board")
		return
	}
	writeJSON(w, http.StatusOK, newBoardResponse(puzzle, board))
}

func newBoardResponse(puzzle game.Puzzle, board game.Board) boardResponse {
	return boardResponse{
		Size:   board.Size,
		Cells:  board.Cells,
		Solved: game.StandardRules().IsSolved(board, puzzle),
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, errorResponse{Error: message})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
