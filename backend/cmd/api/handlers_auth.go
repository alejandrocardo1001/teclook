package main

import (
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type registerRequest struct {
	Email       string `json:"email"`
	Password    string `json:"password"`
	Role        string `json:"role"`
	RoleLabel   string `json:"roleLabel"`
	DisplayName string `json:"displayName"`
	Sub         string `json:"sub"`
	Headline    string `json:"headline"`
	Bio         string `json:"bio"`
	Location    string `json:"location"`
	Company     string `json:"company"`
	Website     string `json:"website"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type profileUpdate struct {
	Role        *string `json:"role"`
	RoleLabel   *string `json:"roleLabel"`
	DisplayName *string `json:"displayName"`
	Sub         *string `json:"sub"`
	Headline    *string `json:"headline"`
	Bio         *string `json:"bio"`
	Location    *string `json:"location"`
	Company     *string `json:"company"`
	Website     *string `json:"website"`
}

func (a *App) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Datos de registro inválidos.")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	address, err := mail.ParseAddress(email)
	if err != nil || address.Address != email || !strings.Contains(email, "@") {
		writeError(w, http.StatusBadRequest, "Ingresa un correo válido.")
		return
	}
	if len([]rune(req.Password)) < 8 {
		writeError(w, http.StatusBadRequest, "La contraseña debe tener al menos 8 caracteres.")
		return
	}

	displayName := cleanText(req.DisplayName, 80)
	if len([]rune(displayName)) < 2 {
		writeError(w, http.StatusBadRequest, "Escribe tu nombre.")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos crear la cuenta.")
		return
	}

	now := time.Now().UnixMilli()
	user := &userRecord{
		ID:           randomID("usr_"),
		Email:        email,
		PasswordHash: string(hash),
		Role:         cleanText(req.Role, 40),
		RoleLabel:    cleanText(req.RoleLabel, 60),
		DisplayName:  displayName,
		Sub:          cleanText(req.Sub, 80),
		Initials:     initialsFor(displayName),
		Headline:     cleanText(req.Headline, 120),
		Bio:          cleanText(req.Bio, 600),
		Location:     cleanText(req.Location, 120),
		Company:      cleanText(req.Company, 120),
		Website:      cleanText(req.Website, 200),
		CreatedAt:    now,
	}

	_, err = a.db.ExecContext(r.Context(), `
		INSERT INTO users (id, email, password_hash, role, role_label, display_name, sub,
			initials, headline, bio, location, company, website, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		user.ID, user.Email, user.PasswordHash, user.Role, user.RoleLabel, user.DisplayName,
		user.Sub, user.Initials, user.Headline, user.Bio, user.Location, user.Company,
		user.Website, user.CreatedAt,
	)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "unique") {
			writeError(w, http.StatusConflict, "Ya existe una cuenta con ese correo.")
			return
		}
		writeError(w, http.StatusInternalServerError, "No pudimos crear la cuenta.")
		return
	}

	token, expires, err := a.createSession(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "La cuenta se creó, pero no pudimos iniciar sesión.")
		return
	}
	a.setSessionCookie(w, token, expires)

	result, err := a.toUser(r.Context(), user, user.ID, true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tu perfil.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"user": result})
}

func (a *App) handleLogin(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Datos de acceso inválidos.")
		return
	}

	user, err := a.userByEmail(r.Context(), req.Email)
	if err != nil {
		if errors.Is(err, errNotFound) {
			writeError(w, http.StatusUnauthorized, "Correo o contraseña incorrectos.")
			return
		}
		writeError(w, http.StatusInternalServerError, "No pudimos validar tus credenciales.")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)) != nil {
		writeError(w, http.StatusUnauthorized, "Correo o contraseña incorrectos.")
		return
	}

	token, expires, err := a.createSession(r.Context(), user.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos iniciar sesión.")
		return
	}
	a.setSessionCookie(w, token, expires)

	result, err := a.toUser(r.Context(), user, user.ID, true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tu perfil.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": result})
}

func (a *App) handleLogout(w http.ResponseWriter, r *http.Request) {
	a.destroySession(r)
	a.clearSessionCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (a *App) handleMe(w http.ResponseWriter, r *http.Request) {
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	result, err := a.toUser(r.Context(), user, user.ID, true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tu perfil.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": result})
}

func (a *App) handleProfileUpdate(w http.ResponseWriter, r *http.Request) {
	user, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	var req profileUpdate
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Datos de perfil inválidos.")
		return
	}

	if req.DisplayName != nil {
		name := cleanText(*req.DisplayName, 80)
		if len([]rune(name)) < 2 {
			writeError(w, http.StatusBadRequest, "El nombre debe tener al menos 2 caracteres.")
			return
		}
		user.DisplayName = name
		user.Initials = initialsFor(name)
	}
	if req.Role != nil {
		user.Role = cleanText(*req.Role, 40)
	}
	if req.RoleLabel != nil {
		user.RoleLabel = cleanText(*req.RoleLabel, 60)
	}
	if req.Sub != nil {
		user.Sub = cleanText(*req.Sub, 80)
	}
	if req.Headline != nil {
		user.Headline = cleanText(*req.Headline, 120)
	}
	if req.Bio != nil {
		user.Bio = cleanText(*req.Bio, 600)
	}
	if req.Location != nil {
		user.Location = cleanText(*req.Location, 120)
	}
	if req.Company != nil {
		user.Company = cleanText(*req.Company, 120)
	}
	if req.Website != nil {
		user.Website = cleanText(*req.Website, 200)
	}

	_, err := a.db.ExecContext(r.Context(), `
		UPDATE users SET role = ?, role_label = ?, display_name = ?, sub = ?, initials = ?,
			headline = ?, bio = ?, location = ?, company = ?, website = ?
		WHERE id = ?`,
		user.Role, user.RoleLabel, user.DisplayName, user.Sub, user.Initials,
		user.Headline, user.Bio, user.Location, user.Company, user.Website, user.ID,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos guardar tu perfil.")
		return
	}

	result, err := a.toUser(r.Context(), user, user.ID, true)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tu perfil.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": result})
}
