package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	maxImageBytes = 8 << 20
	maxVideoBytes = 50 << 20
)

type mediaRecord struct {
	ID        string
	UserID    string
	Kind      string
	MIME      string
	Name      string
	Path      string
	Size      int64
	CreatedAt int64
}

func (a *App) saveMedia(ctx context.Context, userID string, header *multipart.FileHeader) (*mediaRecord, error) {
	if header == nil {
		return nil, errors.New("Falta el archivo.")
	}
	if header.Size <= 0 {
		return nil, errors.New("El archivo está vacío.")
	}

	file, err := header.Open()
	if err != nil {
		return nil, errors.New("No pudimos leer el archivo.")
	}
	defer file.Close()

	head := make([]byte, 512)
	read, _ := io.ReadFull(file, head)
	detected := http.DetectContentType(head[:read])
	declared := strings.TrimSpace(header.Header.Get("Content-Type"))
	if declared != "" && detected == "application/octet-stream" {
		detected = declared
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return nil, errors.New("No pudimos leer el archivo.")
	}

	kind := ""
	switch {
	case strings.HasPrefix(detected, "image/"):
		kind = "image"
		if header.Size > maxImageBytes {
			return nil, errors.New("La imagen supera el máximo de 8 MB.")
		}
	case strings.HasPrefix(detected, "video/"):
		kind = "video"
		if header.Size > maxVideoBytes {
			return nil, errors.New("El video supera el máximo de 50 MB.")
		}
	default:
		return nil, errors.New("Solo se permiten imágenes o videos.")
	}

	id := randomID("med_")
	extension := mediaExtension(detected, header.Filename)
	destination := filepath.Join(a.cfg.MediaDir, id+extension)
	if err := os.MkdirAll(a.cfg.MediaDir, 0o755); err != nil {
		return nil, errors.New("No pudimos preparar el almacenamiento.")
	}

	target, err := os.Create(destination)
	if err != nil {
		return nil, errors.New("No pudimos guardar el archivo.")
	}
	written, copyErr := io.Copy(target, io.LimitReader(file, maxVideoBytes+1))
	closeErr := target.Close()
	if copyErr != nil || closeErr != nil || written != header.Size {
		_ = os.Remove(destination)
		return nil, errors.New("No pudimos guardar el archivo.")
	}

	name := filepath.Base(strings.ReplaceAll(header.Filename, "\\", "/"))
	media := &mediaRecord{
		ID:        id,
		UserID:    userID,
		Kind:      kind,
		MIME:      detected,
		Name:      cleanText(name, 160),
		Path:      destination,
		Size:      written,
		CreatedAt: time.Now().UnixMilli(),
	}
	_, err = a.db.ExecContext(ctx, `
		INSERT INTO media (id, user_id, kind, mime, name, path, size, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		media.ID, media.UserID, media.Kind, media.MIME, media.Name, media.Path, media.Size, media.CreatedAt,
	)
	if err != nil {
		_ = os.Remove(destination)
		return nil, errors.New("No pudimos registrar el archivo.")
	}
	return media, nil
}

func mediaExtension(mimeType, filename string) string {
	switch mimeType {
	case "image/jpeg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	case "image/gif":
		return ".gif"
	case "image/avif":
		return ".avif"
	case "video/mp4":
		return ".mp4"
	case "video/webm":
		return ".webm"
	case "video/quicktime":
		return ".mov"
	}
	if extensions, err := mime.ExtensionsByType(mimeType); err == nil && len(extensions) > 0 {
		return extensions[0]
	}
	extension := strings.ToLower(filepath.Ext(filename))
	if len(extension) <= 6 {
		return extension
	}
	return ""
}

func (a *App) deleteMedia(ctx context.Context, id string) {
	var path string
	if err := a.db.QueryRowContext(ctx, `SELECT path FROM media WHERE id = ?`, id).Scan(&path); err == nil {
		if path != "" {
			_ = os.Remove(path)
		}
	}
	_, _ = a.db.ExecContext(ctx, `DELETE FROM media WHERE id = ?`, id)
}

func (a *App) handleMedia(w http.ResponseWriter, r *http.Request) {
	var (
		path       string
		mimeType   string
		name       string
		ownerID    string
		visibility string
	)
	err := a.db.QueryRowContext(r.Context(), `
		SELECT m.path, m.mime, m.name, s.user_id, s.visibility
		FROM media m
		JOIN stories s ON s.media_id = m.id
		WHERE m.id = ?`,
		r.PathValue("id"),
	).Scan(&path, &mimeType, &name, &ownerID, &visibility)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Ese archivo no existe.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el archivo.")
		return
	}

	allowed := visibility == "publico"
	if !allowed {
		viewer, err := a.currentUser(r)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos validar tu sesión.")
			return
		}
		if viewer != nil {
			if viewer.ID == ownerID {
				allowed = true
			} else if following, err := a.isFollowing(r.Context(), viewer.ID, ownerID); err == nil && following {
				allowed = true
			}
		}
	}
	if !allowed {
		// No revelamos si el archivo existe cuando no hay permiso.
		writeError(w, http.StatusNotFound, "Ese archivo no existe.")
		return
	}

	file, err := os.Open(path)
	if err != nil {
		writeError(w, http.StatusNotFound, "Ese archivo no existe.")
		return
	}
	defer file.Close()

	info, err := file.Stat()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos leer el archivo.")
		return
	}

	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Cache-Control", "private, max-age=3600")
	w.Header().Set("Content-Disposition", fmt.Sprintf("inline; filename=%q", strings.ReplaceAll(name, `"`, "")))
	http.ServeContent(w, r, name, info.ModTime(), file)
}

// purgeExpired elimina historias vencidas, sus medios y sesiones caducadas.
func (a *App) purgeExpired(ctx context.Context) {
	now := time.Now().UnixMilli()

	rows, err := a.db.QueryContext(ctx, `SELECT id, media_id FROM stories WHERE expires_at <= ?`, now)
	if err == nil {
		type expired struct {
			id      string
			mediaID sql.NullString
		}
		var expiredStories []expired
		for rows.Next() {
			var item expired
			if err := rows.Scan(&item.id, &item.mediaID); err == nil {
				expiredStories = append(expiredStories, item)
			}
		}
		rows.Close()

		for _, item := range expiredStories {
			_, _ = a.db.ExecContext(ctx, `DELETE FROM stories WHERE id = ?`, item.id)
			if item.mediaID.Valid && item.mediaID.String != "" {
				a.deleteMedia(ctx, item.mediaID.String)
			}
		}
	}

	_, _ = a.db.ExecContext(ctx, `DELETE FROM sessions WHERE expires_at <= ?`, now)
	_, _ = a.db.ExecContext(ctx, `
		DELETE FROM media
		WHERE created_at < ?
		  AND NOT EXISTS (SELECT 1 FROM stories s WHERE s.media_id = media.id)`,
		time.Now().Add(-time.Hour).UnixMilli(),
	)
}
