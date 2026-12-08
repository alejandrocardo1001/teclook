package main

import (
	"context"
	"database/sql"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"time"
)

type App struct {
	cfg Config
	db  *sql.DB
}

func newApp(cfg Config) (*App, error) {
	db, err := openDB(cfg.DBPath)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(cfg.MediaDir, 0o755); err != nil {
		db.Close()
		return nil, err
	}

	app := &App{cfg: cfg, db: db}
	if cfg.SeedDemo {
		if err := app.seedDemo(context.Background()); err != nil {
			log.Printf("aviso: no se pudieron crear los datos demo: %v", err)
		}
	}
	app.purgeExpired(context.Background())
	return app, nil
}

func (a *App) routes() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("POST /api/auth/register", a.handleRegister)
	mux.HandleFunc("POST /api/auth/login", a.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", a.handleLogout)
	mux.HandleFunc("GET /api/auth/me", a.handleMe)

	mux.HandleFunc("PUT /api/profile", a.handleProfileUpdate)

	mux.HandleFunc("GET /api/users", a.handleListUsers)
	mux.HandleFunc("GET /api/users/{id}", a.handleGetUser)
	mux.HandleFunc("POST /api/users/{id}/follow", a.handleFollow)
	mux.HandleFunc("DELETE /api/users/{id}/follow", a.handleUnfollow)
	mux.HandleFunc("GET /api/users/{id}/followers", a.handleFollowers)
	mux.HandleFunc("GET /api/users/{id}/following", a.handleFollowing)

	mux.HandleFunc("GET /api/stories", a.handleListStories)
	mux.HandleFunc("POST /api/stories", a.handleCreateStory)
	mux.HandleFunc("PUT /api/stories/{id}", a.handleUpdateStory)
	mux.HandleFunc("DELETE /api/stories/{id}", a.handleDeleteStory)
	mux.HandleFunc("POST /api/stories/{id}/view", a.handleStoryView)

	mux.HandleFunc("GET /api/conversations", a.handleListConversations)
	mux.HandleFunc("POST /api/conversations", a.handleCreateConversation)
	mux.HandleFunc("GET /api/conversations/{id}/messages", a.handleListMessages)
	mux.HandleFunc("POST /api/conversations/{id}/messages", a.handleSendMessage)

	mux.HandleFunc("GET /api/media/{id}", a.handleMedia)

	mux.HandleFunc("GET /api/events", a.handleListEvents)
	mux.HandleFunc("GET /api/events/mine", a.handleListMyEvents)
	mux.HandleFunc("POST /api/events", a.handleCreateEvent)
	mux.HandleFunc("GET /api/events/{id}", a.handleGetEvent)
	mux.HandleFunc("PUT /api/events/{id}", a.handleUpdateEvent)
	mux.HandleFunc("DELETE /api/events/{id}", a.handleDeleteEvent)
	mux.HandleFunc("POST /api/events/{id}/attend", a.handleAttendEvent)
	mux.HandleFunc("DELETE /api/events/{id}/attend", a.handleLeaveEvent)

	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "Ruta no encontrada.")
	})
	mux.Handle("/", spaHandler(a.cfg.WebDir))

	return withMiddleware(mux)
}

func (a *App) cleanupLoop(ctx context.Context) {
	ticker := time.NewTicker(time.Hour)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			a.purgeExpired(ctx)
		}
	}
}

func withMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}

		defer func() {
			if recovered := recover(); recovered != nil {
				log.Printf("panic en %s %s: %v", r.Method, r.URL.Path, recovered)
				writeError(recorder, http.StatusInternalServerError, "Error interno del servidor.")
			}
			log.Printf("%s %s %d %s", r.Method, r.URL.Path, recorder.status, time.Since(start).Round(time.Millisecond))
		}()

		recorder.Header().Set("X-Content-Type-Options", "nosniff")
		recorder.Header().Set("Referrer-Policy", "same-origin")
		next.ServeHTTP(recorder, r)
	})
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

func spaHandler(root string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			methodNotAllowed(w)
			return
		}

		clean := path.Clean("/" + r.URL.Path)
		candidate := filepath.Join(root, filepath.FromSlash(clean))
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			http.ServeFile(w, r, candidate)
			return
		}

		index := filepath.Join(root, "index.html")
		if _, err := os.Stat(index); err != nil {
			writeError(w, http.StatusServiceUnavailable, "El frontend no está compilado. Ejecuta `npm run build` en teclook.")
			return
		}
		http.ServeFile(w, r, index)
	})
}
