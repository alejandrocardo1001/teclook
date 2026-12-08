package main

import (
	"os"
	"path/filepath"
	"strconv"
	"time"
)

// Config reúne los valores de configuración del servidor. Todo se puede
// sobrescribir con variables de entorno para desplegar sin recompilar.
type Config struct {
	Addr         string
	DBPath       string
	MediaDir     string
	WebDir       string
	SecureCookie bool
	SeedDemo     bool
	SessionTTL   time.Duration
}

func loadConfig() Config {
	cfg := Config{
		Addr:         env("TECLOOK_ADDR", ":8080"),
		DBPath:       env("TECLOOK_DB", filepath.Join("data", "teclook.db")),
		MediaDir:     env("TECLOOK_MEDIA_DIR", filepath.Join("data", "media")),
		WebDir:       env("TECLOOK_WEB_DIR", filepath.Join("..", "teclook", "dist", "teclook", "browser")),
		SecureCookie: envBool("TECLOOK_SECURE_COOKIE", false),
		SeedDemo:     envBool("TECLOOK_SEED_DEMO", true),
		SessionTTL:   envDuration("TECLOOK_SESSION_TTL", 30*24*time.Hour),
	}

	cfg.DBPath = absPath(cfg.DBPath)
	cfg.MediaDir = absPath(cfg.MediaDir)
	cfg.WebDir = absPath(cfg.WebDir)
	return cfg
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func envBool(key string, fallback bool) bool {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	value, err := strconv.ParseBool(raw)
	if err != nil {
		return fallback
	}
	return value
}

func envDuration(key string, fallback time.Duration) time.Duration {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	value, err := time.ParseDuration(raw)
	if err != nil {
		return fallback
	}
	return value
}

func absPath(path string) string {
	if abs, err := filepath.Abs(path); err == nil {
		return abs
	}
	return path
}
