package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strings"
	"time"
)

const storyTTL = 24 * time.Hour

const storySelect = `
	SELECT s.id, s.user_id, u.display_name, u.initials,
		s.kind, s.caption, s.link, s.visibility,
		s.media_id, COALESCE(m.kind, ''), COALESCE(m.name, ''),
		s.background, s.text_color,
		s.color_a_hue, s.color_a_sat, s.color_b_hue, s.color_b_sat,
		s.text_hue, s.text_sat, s.font_style,
		s.created_at, s.expires_at,
		(SELECT COUNT(*) FROM story_views v WHERE v.story_id = s.id),
		EXISTS(SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?),
		EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = s.user_id)
	FROM stories s
	JOIN users u ON u.id = s.user_id
	LEFT JOIN media m ON m.id = s.media_id`

func (a *App) handleListStories(w http.ResponseWriter, r *http.Request) {
	viewer, err := a.currentUser(r)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos validar tu sesión.")
		return
	}
	viewerID := ""
	if viewer != nil {
		viewerID = viewer.ID
	}

	stories, err := a.listStories(r.Context(), viewerID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar las historias.")
		return
	}

	items := make([]map[string]any, 0, len(stories))
	for i := range stories {
		item := map[string]any{"story": stories[i], "createdAt": stories[i].CreatedAt}
		if stories[i].MediaURL != "" {
			item["mediaUrl"] = stories[i].MediaURL
		}
		items = append(items, item)
	}
	writeJSON(w, http.StatusOK, map[string]any{"stories": items})
}

func (a *App) handleCreateStory(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	input, upload, err := parseStoryRequest(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "No pudimos leer la historia.")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}
	if err := validateStoryInput(&input, upload != nil); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	var media *mediaRecord
	if input.Kind == "media" {
		media, err = a.saveMedia(r.Context(), viewer.ID, upload)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
	}

	now := time.Now()
	storyID := randomID("story_")
	_, err = a.db.ExecContext(r.Context(), `
		INSERT INTO stories (id, user_id, kind, caption, link, visibility, media_id, background,
			text_color, color_a_hue, color_a_sat, color_b_hue, color_b_sat, text_hue, text_sat,
			font_style, created_at, expires_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		storyID, viewer.ID, input.Kind, input.Caption, input.Link, input.Visibility,
		mediaID(media), input.Background, input.TextColor,
		colorHue(input.ColorA), colorSat(input.ColorA),
		colorHue(input.ColorB), colorSat(input.ColorB),
		colorHue(input.TextValue), colorSat(input.TextValue),
		input.FontStyle, now.UnixMilli(), now.Add(storyTTL).UnixMilli(),
	)
	if err != nil {
		if media != nil {
			a.deleteMedia(context.Background(), media.ID)
		}
		writeError(w, http.StatusInternalServerError, "No pudimos publicar la historia.")
		return
	}

	saved, err := a.storyByID(r.Context(), storyID, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "La historia se publicó, pero no pudimos cargarla.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"story": saved})
}

func (a *App) handleUpdateStory(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	storyID := r.PathValue("id")

	var ownerID string
	var previousMedia sql.NullString
	var createdAt, expiresAt int64
	err := a.db.QueryRowContext(r.Context(), `
		SELECT user_id, media_id, created_at, expires_at FROM stories WHERE id = ?`,
		storyID,
	).Scan(&ownerID, &previousMedia, &createdAt, &expiresAt)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Esa historia no existe.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar la historia.")
		return
	}
	if ownerID != viewer.ID {
		writeError(w, http.StatusForbidden, "Solo puedes editar tus propias historias.")
		return
	}

	input, upload, err := parseStoryRequest(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "No pudimos leer la historia.")
		return
	}
	if r.MultipartForm != nil {
		defer r.MultipartForm.RemoveAll()
	}
	hasExistingMedia := previousMedia.Valid && previousMedia.String != ""
	if err := validateStoryInput(&input, upload != nil || hasExistingMedia); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	var newMedia *mediaRecord
	if input.Kind == "media" && upload != nil {
		newMedia, err = a.saveMedia(r.Context(), viewer.ID, upload)
		if err != nil {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
	}

	targetMediaID := mediaID(newMedia)
	if input.Kind == "texto" {
		targetMediaID = nil
	} else if newMedia == nil && previousMedia.Valid {
		targetMediaID = &previousMedia.String
	}

	_, err = a.db.ExecContext(r.Context(), `
		UPDATE stories SET kind = ?, caption = ?, link = ?, visibility = ?, media_id = ?,
			background = ?, text_color = ?, color_a_hue = ?, color_a_sat = ?,
			color_b_hue = ?, color_b_sat = ?, text_hue = ?, text_sat = ?, font_style = ?
		WHERE id = ? AND user_id = ?`,
		input.Kind, input.Caption, input.Link, input.Visibility, targetMediaID,
		input.Background, input.TextColor,
		colorHue(input.ColorA), colorSat(input.ColorA),
		colorHue(input.ColorB), colorSat(input.ColorB),
		colorHue(input.TextValue), colorSat(input.TextValue),
		input.FontStyle, storyID, viewer.ID,
	)
	if err != nil {
		if newMedia != nil {
			a.deleteMedia(context.Background(), newMedia.ID)
		}
		writeError(w, http.StatusInternalServerError, "No pudimos guardar los cambios.")
		return
	}

	if previousMedia.Valid && previousMedia.String != "" && (newMedia != nil || input.Kind == "texto") {
		a.deleteMedia(context.Background(), previousMedia.String)
	}

	saved, err := a.storyByID(r.Context(), storyID, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Los cambios se guardaron, pero no pudimos cargar la historia.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"story": saved})
}

func (a *App) handleDeleteStory(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	storyID := r.PathValue("id")

	var ownerID string
	var mediaID sql.NullString
	err := a.db.QueryRowContext(r.Context(), `SELECT user_id, media_id FROM stories WHERE id = ?`, storyID).
		Scan(&ownerID, &mediaID)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Esa historia no existe.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar la historia.")
		return
	}
	if ownerID != viewer.ID {
		writeError(w, http.StatusForbidden, "Solo puedes eliminar tus propias historias.")
		return
	}

	if _, err := a.db.ExecContext(r.Context(), `DELETE FROM stories WHERE id = ?`, storyID); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos eliminar la historia.")
		return
	}
	if mediaID.Valid && mediaID.String != "" {
		a.deleteMedia(context.Background(), mediaID.String)
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) handleStoryView(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	storyID := r.PathValue("id")

	story, err := a.storyByID(r.Context(), storyID, viewer.ID)
	if err != nil || story == nil {
		writeError(w, http.StatusNotFound, "Esa historia no está disponible.")
		return
	}
	if !story.Own {
		_, err = a.db.ExecContext(r.Context(), `
			INSERT INTO story_views (story_id, user_id, viewed_at)
			VALUES (?, ?, ?)
			ON CONFLICT(story_id, user_id) DO NOTHING`,
			storyID, viewer.ID, time.Now().UnixMilli(),
		)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos registrar la vista.")
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) listStories(ctx context.Context, viewerID string) ([]Story, error) {
	query := storySelect + `
		WHERE s.expires_at > ?
		  AND (s.user_id = ? OR s.visibility = 'publico'`
	args := []any{viewerID, viewerID, time.Now().UnixMilli(), viewerID}
	if viewerID == "" {
		query = storySelect + `
			WHERE s.expires_at > ? AND s.visibility = 'publico'`
		args = []any{"", "", time.Now().UnixMilli()}
	} else {
		query += `
		  OR (s.visibility = 'red' AND EXISTS(
			SELECT 1 FROM follows f2
			WHERE f2.follower_id = ? AND f2.followee_id = s.user_id)))`
		args = append(args, viewerID)
	}
	query += ` ORDER BY s.created_at DESC LIMIT 200`

	rows, err := a.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	return scanStories(rows, viewerID)
}

func (a *App) storyByID(ctx context.Context, storyID, viewerID string) (*Story, error) {
	query := storySelect + `
		WHERE s.id = ? AND s.expires_at > ?
		  AND (s.user_id = ? OR s.visibility = 'publico'`
	args := []any{viewerID, viewerID, storyID, time.Now().UnixMilli(), viewerID}
	if viewerID == "" {
		query = storySelect + `
			WHERE s.id = ? AND s.expires_at > ? AND s.visibility = 'publico'`
		args = []any{"", "", storyID, time.Now().UnixMilli()}
	} else {
		query += `
		  OR (s.visibility = 'red' AND EXISTS(
			SELECT 1 FROM follows f2
			WHERE f2.follower_id = ? AND f2.followee_id = s.user_id)))`
		args = append(args, viewerID)
	}

	rows, err := a.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	stories, err := scanStories(rows, viewerID)
	if err != nil {
		return nil, err
	}
	if len(stories) == 0 {
		return nil, errNotFound
	}
	return &stories[0], nil
}

func parseStoryRequest(r *http.Request) (storyInput, *multipart.FileHeader, error) {
	var input storyInput
	contentType := r.Header.Get("Content-Type")

	if strings.HasPrefix(contentType, "multipart/form-data") {
		if err := r.ParseMultipartForm(64 << 20); err != nil {
			return input, nil, err
		}
		raw := r.FormValue("story")
		if raw == "" {
			return input, nil, fmt.Errorf("falta el campo story")
		}
		if err := json.Unmarshal([]byte(raw), &input); err != nil {
			return input, nil, err
		}
		file, header, err := r.FormFile("media")
		if errors.Is(err, http.ErrMissingFile) {
			return input, nil, nil
		}
		if err != nil {
			return input, nil, err
		}
		_ = file.Close()
		return input, header, nil
	}

	defer r.Body.Close()
	if err := json.NewDecoder(io.LimitReader(r.Body, maxJSONBody)).Decode(&input); err != nil {
		return input, nil, err
	}
	return input, nil, nil
}

func validateStoryInput(input *storyInput, hasMedia bool) error {
	input.Kind = strings.TrimSpace(input.Kind)
	if input.Kind != "texto" && input.Kind != "media" {
		return errors.New("Tipo de historia inválido.")
	}
	input.Visibility = strings.TrimSpace(input.Visibility)
	if input.Visibility == "" {
		input.Visibility = "publico"
	}
	if input.Visibility != "publico" && input.Visibility != "red" {
		return errors.New("Visibilidad inválida.")
	}
	input.Caption = cleanText(input.Caption, 180)
	input.Link = cleanText(input.Link, 2048)
	if input.Link != "" && !isHTTPURL(input.Link) {
		return errors.New("El enlace debe empezar con http:// o https://.")
	}
	input.Background = cleanText(input.Background, 500)
	input.TextColor = cleanText(input.TextColor, 120)
	input.FontStyle = strings.TrimSpace(input.FontStyle)
	if input.FontStyle != "body" {
		input.FontStyle = "display"
	}
	if input.Kind == "texto" {
		if input.Caption == "" {
			return errors.New("Escribe el texto de tu historia.")
		}
		return nil
	}
	if !hasMedia {
		return errors.New("Sube una foto o un video para continuar.")
	}
	return nil
}

func mediaID(media *mediaRecord) *string {
	if media == nil {
		return nil
	}
	return &media.ID
}

func colorHue(color *ColorValue) *int {
	if color == nil {
		return nil
	}
	value := clamp(color.Hue, 0, 360)
	return &value
}

func colorSat(color *ColorValue) *int {
	if color == nil {
		return nil
	}
	value := clamp(color.Saturation, 0, 100)
	return &value
}

func clamp(value, min, max int) int {
	if value < min {
		return min
	}
	if value > max {
		return max
	}
	return value
}
