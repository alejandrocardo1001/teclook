package main

import (
	"errors"
	"net/http"
	"strings"
	"time"
)

func (a *App) handleListUsers(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	search := strings.TrimSpace(r.URL.Query().Get("q"))
	args := []any{viewer.ID}
	query := `
		SELECT u.id, u.display_name, u.role_label, u.sub, u.initials,
			(SELECT COUNT(*) FROM follows f WHERE f.followee_id = u.id),
			(SELECT COUNT(*) FROM follows f WHERE f.follower_id = u.id),
			EXISTS(SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = u.id)
		FROM users u
		WHERE u.id <> ?`
	args = []any{viewer.ID, viewer.ID}
	if search != "" {
		query += ` AND (u.display_name LIKE ? OR u.role_label LIKE ?)`
		like := "%" + search + "%"
		args = append(args, like, like)
	}
	query += ` ORDER BY u.display_name COLLATE NOCASE LIMIT 100`

	rows, err := a.db.QueryContext(r.Context(), query, args...)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar la red.")
		return
	}
	defer rows.Close()

	users := make([]User, 0)
	for rows.Next() {
		var user User
		if err := rows.Scan(
			&user.ID,
			&user.DisplayName,
			&user.RoleLabel,
			&user.Sub,
			&user.Initials,
			&user.Followers,
			&user.Following,
			&user.IsFollowing,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos cargar la red.")
			return
		}
		users = append(users, user)
	}
	writeJSON(w, http.StatusOK, map[string]any{"users": users})
}

func (a *App) handleGetUser(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	target, err := a.userByID(r.Context(), r.PathValue("id"))
	if err != nil {
		if errors.Is(err, errNotFound) {
			writeError(w, http.StatusNotFound, "Ese usuario no existe.")
			return
		}
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el perfil.")
		return
	}

	result, err := a.toUser(r.Context(), target, viewer.ID, target.ID == viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el perfil.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": result})
}

func (a *App) handleFollow(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	targetID := r.PathValue("id")
	if targetID == viewer.ID {
		writeError(w, http.StatusBadRequest, "No puedes seguirte a ti mismo.")
		return
	}
	if _, err := a.userByID(r.Context(), targetID); err != nil {
		writeError(w, http.StatusNotFound, "Ese usuario no existe.")
		return
	}

	_, err := a.db.ExecContext(r.Context(), `
		INSERT INTO follows (follower_id, followee_id, created_at)
		VALUES (?, ?, ?)
		ON CONFLICT(follower_id, followee_id) DO NOTHING`,
		viewer.ID, targetID, time.Now().UnixMilli(),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos seguir a este usuario.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"following": true})
}

func (a *App) handleUnfollow(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	_, err := a.db.ExecContext(r.Context(), `
		DELETE FROM follows WHERE follower_id = ? AND followee_id = ?`,
		viewer.ID, r.PathValue("id"),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos dejar de seguir a este usuario.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"following": false})
}

func (a *App) handleFollowers(w http.ResponseWriter, r *http.Request) {
	a.handleRelationships(w, r, true)
}

func (a *App) handleFollowing(w http.ResponseWriter, r *http.Request) {
	a.handleRelationships(w, r, false)
}

func (a *App) handleRelationships(w http.ResponseWriter, r *http.Request, followers bool) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	targetID := r.PathValue("id")

	query := `SELECT follower_id FROM follows WHERE followee_id = ? ORDER BY created_at DESC LIMIT 200`
	if !followers {
		query = `SELECT followee_id FROM follows WHERE follower_id = ? ORDER BY created_at DESC LIMIT 200`
	}
	rows, err := a.db.QueryContext(r.Context(), query, targetID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar la red.")
		return
	}
	defer rows.Close()

	users := make([]User, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			continue
		}
		target, err := a.userByID(r.Context(), id)
		if err != nil || target == nil {
			continue
		}
		result, err := a.toUser(r.Context(), target, viewer.ID, false)
		if err != nil {
			continue
		}
		users = append(users, *result)
	}
	writeJSON(w, http.StatusOK, map[string]any{"users": users})
}
