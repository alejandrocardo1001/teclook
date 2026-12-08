package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
)

const sessionCookie = "teclook_session"

type userRecord struct {
	ID           string
	Email        string
	PasswordHash string
	Role         string
	RoleLabel    string
	DisplayName  string
	Sub          string
	Initials     string
	Headline     string
	Bio          string
	Location     string
	Company      string
	Website      string
	CreatedAt    int64
}

const userColumns = `u.id, u.email, u.password_hash, u.role, u.role_label, u.display_name,
	u.sub, u.initials, u.headline, u.bio, u.location, u.company, u.website, u.created_at`

func scanUser(row interface{ Scan(...any) error }) (*userRecord, error) {
	var user userRecord
	err := row.Scan(
		&user.ID,
		&user.Email,
		&user.PasswordHash,
		&user.Role,
		&user.RoleLabel,
		&user.DisplayName,
		&user.Sub,
		&user.Initials,
		&user.Headline,
		&user.Bio,
		&user.Location,
		&user.Company,
		&user.Website,
		&user.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (a *App) userByID(ctx context.Context, id string) (*userRecord, error) {
	user, err := scanUser(a.db.QueryRowContext(ctx, `SELECT `+userColumns+` FROM users u WHERE u.id = ?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, errNotFound
	}
	return user, err
}

func (a *App) userByEmail(ctx context.Context, email string) (*userRecord, error) {
	user, err := scanUser(a.db.QueryRowContext(ctx, `SELECT `+userColumns+` FROM users u WHERE u.email = ?`, strings.ToLower(strings.TrimSpace(email))))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, errNotFound
	}
	return user, err
}

func (a *App) currentUser(r *http.Request) (*userRecord, error) {
	cookie, err := r.Cookie(sessionCookie)
	if err != nil || cookie.Value == "" {
		return nil, nil
	}

	user, err := scanUser(a.db.QueryRowContext(r.Context(), `
		SELECT `+userColumns+`
		FROM sessions s
		JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ?`,
		hashToken(cookie.Value),
		time.Now().UnixMilli(),
	))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (a *App) requireUser(w http.ResponseWriter, r *http.Request) (*userRecord, bool) {
	user, err := a.currentUser(r)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos validar tu sesión.")
		return nil, false
	}
	if user == nil {
		writeError(w, http.StatusUnauthorized, "Inicia sesión para continuar.")
		return nil, false
	}
	return user, true
}

func (a *App) createSession(ctx context.Context, userID string) (string, time.Time, error) {
	token := randomToken()
	now := time.Now()
	expires := now.Add(a.cfg.SessionTTL)
	_, err := a.db.ExecContext(ctx, `
		INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
		VALUES (?, ?, ?, ?)`,
		hashToken(token), userID, now.UnixMilli(), expires.UnixMilli(),
	)
	return token, expires, err
}

func (a *App) setSessionCookie(w http.ResponseWriter, token string, expires time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   a.cfg.SecureCookie,
		SameSite: http.SameSiteLaxMode,
		Expires:  expires,
		MaxAge:   int(time.Until(expires).Seconds()),
	})
}

func (a *App) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   a.cfg.SecureCookie,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
}

func (a *App) destroySession(r *http.Request) {
	cookie, err := r.Cookie(sessionCookie)
	if err != nil || cookie.Value == "" {
		return
	}
	_, _ = a.db.ExecContext(r.Context(), `DELETE FROM sessions WHERE token_hash = ?`, hashToken(cookie.Value))
}

func (a *App) followerCounts(ctx context.Context, userID string) (followers, following int, err error) {
	err = a.db.QueryRowContext(ctx, `
		SELECT
			(SELECT COUNT(*) FROM follows WHERE followee_id = ?),
			(SELECT COUNT(*) FROM follows WHERE follower_id = ?)`,
		userID, userID,
	).Scan(&followers, &following)
	return
}

func (a *App) isFollowing(ctx context.Context, viewerID, targetID string) (bool, error) {
	if viewerID == "" || viewerID == targetID {
		return false, nil
	}
	var exists bool
	err := a.db.QueryRowContext(ctx, `
		SELECT EXISTS(SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?)`,
		viewerID, targetID,
	).Scan(&exists)
	return exists, err
}

func (a *App) toUser(ctx context.Context, user *userRecord, viewerID string, includeEmail bool) (*User, error) {
	followers, following, err := a.followerCounts(ctx, user.ID)
	if err != nil {
		return nil, err
	}
	isFollowing, err := a.isFollowing(ctx, viewerID, user.ID)
	if err != nil {
		return nil, err
	}

	result := &User{
		ID:          user.ID,
		Role:        user.Role,
		RoleLabel:   user.RoleLabel,
		DisplayName: user.DisplayName,
		Sub:         user.Sub,
		Initials:    user.Initials,
		Headline:    user.Headline,
		Bio:         user.Bio,
		Location:    user.Location,
		Company:     user.Company,
		Website:     user.Website,
		Followers:   followers,
		Following:   following,
		IsFollowing: isFollowing,
		CreatedAt:   user.CreatedAt,
	}
	if includeEmail {
		result.Email = user.Email
	}
	return result, nil
}
