package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/crnvl96/meowdoku/api/internal/httpapi"
	"github.com/crnvl96/meowdoku/api/internal/play"
	"github.com/crnvl96/meowdoku/api/internal/store"
)

const (
	defaultPort         = "8080"
	defaultDatabasePath = "data/meowdoku.db"
	shutdownTimeout     = 10 * time.Second
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	port := envOrDefault("PORT", defaultPort)
	databasePath := envOrDefault("DATABASE_PATH", defaultDatabasePath)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	boardStore, err := store.OpenSQLite(ctx, databasePath)
	if err != nil {
		logger.Error("open database failed", "err", err)
		os.Exit(1)
	}
	defer func() {
		if err := boardStore.Close(); err != nil {
			logger.Error("close database failed", "err", err)
		}
	}()

	playService := play.NewService(boardStore)
	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           httpapi.NewHandler(playService),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	serverErr := make(chan error, 1)
	go func() {
		logger.Info("starting server", "addr", srv.Addr, "database", databasePath)
		serverErr <- srv.ListenAndServe()
	}()

	select {
	case err := <-serverErr:
		if !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server failed", "err", err)
			os.Exit(1)
		}
	case <-ctx.Done():
		logger.Info("shutting down server")

		shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
		defer cancel()

		if err := srv.Shutdown(shutdownCtx); err != nil {
			logger.Error("graceful shutdown failed", "err", err)
			os.Exit(1)
		}
	}
}

func envOrDefault(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}
