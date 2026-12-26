package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/play"
)

const maxBoardBodyBytes = 1 << 20

// BoardService provides the play use cases needed by the HTTP API.
type BoardService interface {
	CurrentBoard(ctx context.Context) (play.Snapshot, error)
	SaveBoard(ctx context.Context, size int, cells []game.Cell) (play.Snapshot, error)
}

type api struct {
	service BoardService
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
func NewHandler(service BoardService) http.Handler {
	server := &api{service: service}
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
	snapshot, err := a.service.CurrentBoard(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load board")
		return
	}
	writeJSON(w, http.StatusOK, newBoardResponse(snapshot))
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

	snapshot, err := a.service.SaveBoard(r.Context(), request.Size, request.Cells)
	if err != nil {
		switch {
		case errors.Is(err, play.ErrInvalidBoard):
			writeError(w, http.StatusBadRequest, "invalid board")
		case errors.Is(err, play.ErrBoardSizeMismatch):
			writeError(w, http.StatusBadRequest, "board size does not match current puzzle")
		default:
			writeError(w, http.StatusInternalServerError, "failed to save board")
		}
		return
	}
	writeJSON(w, http.StatusOK, newBoardResponse(snapshot))
}

func newBoardResponse(snapshot play.Snapshot) boardResponse {
	return boardResponse{
		Size:   snapshot.Board.Size,
		Cells:  snapshot.Board.Cells,
		Solved: snapshot.Solved,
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
