package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
)

// Categorías de mensajería. Cada conversación se agrupa según el perfil de la
// otra persona para que los chats no queden mezclados.
const (
	chatCategoryProfessional = "profesional"
	chatCategoryBusiness     = "empresario"
	chatCategoryFounder      = "emprendedor"
	chatCategoryInvestor     = "inversionista"
	chatCategoryCommunity    = "comunidad"
)

const maxMessageRunes = 2000

// conversationSummary es la vista de una conversación para la bandeja de
// entrada. Incluye al interlocutor, la categoría y el estado de lectura.
type conversationSummary struct {
	ID                  string `json:"id"`
	Peer                User   `json:"peer"`
	Category            string `json:"category"`
	CategoryLabel       string `json:"categoryLabel"`
	LastMessage         string `json:"lastMessage"`
	LastMessageAt       int64  `json:"lastMessageAt"`
	LastMessageSenderID string `json:"lastMessageSenderId"`
	Unread              int    `json:"unread"`
}

// chatMessage es un mensaje tal como lo consume el frontend.
type chatMessage struct {
	ID             string `json:"id"`
	ConversationID string `json:"conversationId"`
	SenderID       string `json:"senderId"`
	SenderName     string `json:"senderName"`
	SenderInitials string `json:"senderInitials"`
	Body           string `json:"body"`
	CreatedAt      int64  `json:"createdAt"`
	Time           string `json:"time"`
	Own            bool   `json:"own"`
}

type sendMessageRequest struct {
	Body string `json:"body"`
}

type createConversationRequest struct {
	UserID string `json:"userId"`
}

// chatCategoryFor deduce la categoría de una conversación a partir del rol de
// la otra persona. Los roles del registro son textos libres, por eso se
// normalizan antes de comparar.
func chatCategoryFor(role, roleLabel string) (key, label string) {
	value := strings.ToLower(strings.TrimSpace(role + " " + roleLabel))

	switch {
	case strings.Contains(value, "inversion") || strings.Contains(value, "inversor") ||
		strings.Contains(value, "fondo"):
		return chatCategoryInvestor, "Inversionistas"
	case strings.Contains(value, "empresari") || strings.Contains(value, "empresa") ||
		strings.Contains(value, "business") || strings.Contains(value, "corporativ") ||
		strings.Contains(value, "gerente") || strings.Contains(value, "director") ||
		strings.Contains(value, "ceo"):
		return chatCategoryBusiness, "Empresarios"
	case strings.Contains(value, "emprend") || strings.Contains(value, "fundador") ||
		strings.Contains(value, "founder") || strings.Contains(value, "startup"):
		return chatCategoryFounder, "Emprendedores"
	case strings.Contains(value, "profesional") || strings.Contains(value, "desarrollador") ||
		strings.Contains(value, "consultor") || strings.Contains(value, "talento") ||
		strings.Contains(value, "freelance") || strings.Contains(value, "especialista"):
		return chatCategoryProfessional, "Profesionales"
	default:
		return chatCategoryCommunity, "Comunidad"
	}
}

// conversationSummaryByID arma la vista de una conversación para un usuario.
func (a *App) conversationSummaryByID(ctx context.Context, conversationID, viewerID string) (*conversationSummary, error) {
	peer, err := scanUser(a.db.QueryRowContext(ctx, `
		SELECT `+userColumns+`
		FROM conversation_members m
		JOIN users u ON u.id = m.user_id
		WHERE m.conversation_id = ? AND m.user_id <> ?
		LIMIT 1`,
		conversationID, viewerID,
	))
	if err != nil {
		return nil, err
	}

	peerView, err := a.toUser(ctx, peer, viewerID, false)
	if err != nil {
		return nil, err
	}

	category, categoryLabel := chatCategoryFor(peer.Role, peer.RoleLabel)

	summary := &conversationSummary{
		ID:            conversationID,
		Peer:          *peerView,
		Category:      category,
		CategoryLabel: categoryLabel,
	}

	var (
		senderID string
		body     string
		created  int64
	)
	err = a.db.QueryRowContext(ctx, `
		SELECT sender_id, body, created_at
		FROM messages
		WHERE conversation_id = ?
		ORDER BY created_at DESC
		LIMIT 1`,
		conversationID,
	).Scan(&senderID, &body, &created)
	if err == nil {
		summary.LastMessageSenderID = senderID
		summary.LastMessage = body
		summary.LastMessageAt = created
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}

	if err := a.db.QueryRowContext(ctx, `
		SELECT COUNT(*)
		FROM messages
		WHERE conversation_id = ?
			AND sender_id <> ?
			AND created_at > COALESCE((
				SELECT last_read_at FROM conversation_members
				WHERE conversation_id = ? AND user_id = ?
			), 0)`,
		conversationID, viewerID, conversationID, viewerID,
	).Scan(&summary.Unread); err != nil {
		return nil, err
	}

	return summary, nil
}

func (a *App) handleListConversations(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	rows, err := a.db.QueryContext(r.Context(), `
		SELECT c.id
		FROM conversations c
		JOIN conversation_members m ON m.conversation_id = c.id
		WHERE m.user_id = ?
		ORDER BY c.updated_at DESC
		LIMIT 200`,
		viewer.ID,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tus conversaciones.")
		return
	}
	defer rows.Close()

	ids := make([]string, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos cargar tus conversaciones.")
			return
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tus conversaciones.")
		return
	}

	conversations := make([]conversationSummary, 0, len(ids))
	for _, id := range ids {
		summary, err := a.conversationSummaryByID(r.Context(), id, viewer.ID)
		if err != nil {
			// Una conversación sin interlocutor (datos incompletos) no debe
			// romper toda la bandeja.
			continue
		}
		conversations = append(conversations, *summary)
	}

	writeJSON(w, http.StatusOK, map[string]any{"conversations": conversations})
}

func (a *App) handleCreateConversation(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	var req createConversationRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Datos de conversación inválidos.")
		return
	}

	targetID := strings.TrimSpace(req.UserID)
	if targetID == "" {
		writeError(w, http.StatusBadRequest, "Selecciona una persona para iniciar el chat.")
		return
	}
	if targetID == viewer.ID {
		writeError(w, http.StatusBadRequest, "No puedes abrir un chat contigo mismo.")
		return
	}
	if _, err := a.userByID(r.Context(), targetID); err != nil {
		writeError(w, http.StatusNotFound, "Esa persona no existe.")
		return
	}

	conversationID, err := a.findConversation(r.Context(), viewer.ID, targetID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos buscar la conversación.")
		return
	}

	if conversationID == "" {
		conversationID = randomID("conv_")
		now := time.Now().UnixMilli()
		tx, err := a.db.BeginTx(r.Context(), nil)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos crear la conversación.")
			return
		}
		if _, err := tx.ExecContext(r.Context(), `
			INSERT INTO conversations (id, created_at, updated_at) VALUES (?, ?, ?)`,
			conversationID, now, now,
		); err != nil {
			_ = tx.Rollback()
			writeError(w, http.StatusInternalServerError, "No pudimos crear la conversación.")
			return
		}
		if _, err := tx.ExecContext(r.Context(), `
			INSERT INTO conversation_members (conversation_id, user_id, last_read_at)
			VALUES (?, ?, ?), (?, ?, ?)`,
			conversationID, viewer.ID, now, conversationID, targetID, now,
		); err != nil {
			_ = tx.Rollback()
			writeError(w, http.StatusInternalServerError, "No pudimos crear la conversación.")
			return
		}
		if err := tx.Commit(); err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos crear la conversación.")
			return
		}
	}

	summary, err := a.conversationSummaryByID(r.Context(), conversationID, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar la conversación.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"conversation": summary})
}

func (a *App) handleListMessages(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	conversationID := r.PathValue("id")
	if !a.isConversationMember(r.Context(), conversationID, viewer.ID) {
		writeError(w, http.StatusNotFound, "Esa conversación no existe.")
		return
	}

	rows, err := a.db.QueryContext(r.Context(), `
		SELECT m.id, m.conversation_id, m.sender_id, u.display_name, u.initials, m.body, m.created_at
		FROM messages m
		JOIN users u ON u.id = m.sender_id
		WHERE m.conversation_id = ?
		ORDER BY m.created_at ASC
		LIMIT 300`,
		conversationID,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar los mensajes.")
		return
	}
	defer rows.Close()

	messages := make([]chatMessage, 0)
	for rows.Next() {
		var (
			item       chatMessage
			senderName string
			initials   string
		)
		if err := rows.Scan(
			&item.ID,
			&item.ConversationID,
			&item.SenderID,
			&senderName,
			&initials,
			&item.Body,
			&item.CreatedAt,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos cargar los mensajes.")
			return
		}
		item.SenderName = senderName
		item.SenderInitials = initials
		item.Own = item.SenderID == viewer.ID
		item.Time = storyTimeLabel(item.CreatedAt)
		messages = append(messages, item)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar los mensajes.")
		return
	}

	if _, err := a.db.ExecContext(r.Context(), `
		UPDATE conversation_members SET last_read_at = ?
		WHERE conversation_id = ? AND user_id = ?`,
		time.Now().UnixMilli(), conversationID, viewer.ID,
	); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos actualizar la conversación.")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"messages": messages})
}

func (a *App) handleSendMessage(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	conversationID := r.PathValue("id")
	if !a.isConversationMember(r.Context(), conversationID, viewer.ID) {
		writeError(w, http.StatusNotFound, "Esa conversación no existe.")
		return
	}

	var req sendMessageRequest
	if err := decodeJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, "Datos de mensaje inválidos.")
		return
	}

	body := cleanText(req.Body, maxMessageRunes)
	if body == "" {
		writeError(w, http.StatusBadRequest, "Escribe un mensaje antes de enviarlo.")
		return
	}

	now := time.Now().UnixMilli()
	messageID := randomID("msg_")

	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos enviar el mensaje.")
		return
	}
	if _, err := tx.ExecContext(r.Context(), `
		INSERT INTO messages (id, conversation_id, sender_id, body, created_at)
		VALUES (?, ?, ?, ?, ?)`,
		messageID, conversationID, viewer.ID, body, now,
	); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "No pudimos enviar el mensaje.")
		return
	}
	if _, err := tx.ExecContext(r.Context(), `
		UPDATE conversations SET updated_at = ? WHERE id = ?`,
		now, conversationID,
	); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "No pudimos enviar el mensaje.")
		return
	}
	if _, err := tx.ExecContext(r.Context(), `
		UPDATE conversation_members SET last_read_at = ?
		WHERE conversation_id = ? AND user_id = ?`,
		now, conversationID, viewer.ID,
	); err != nil {
		_ = tx.Rollback()
		writeError(w, http.StatusInternalServerError, "No pudimos enviar el mensaje.")
		return
	}
	if err := tx.Commit(); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos enviar el mensaje.")
		return
	}

	message := chatMessage{
		ID:             messageID,
		ConversationID: conversationID,
		SenderID:       viewer.ID,
		SenderName:     viewer.DisplayName,
		SenderInitials: viewer.Initials,
		Body:           body,
		CreatedAt:      now,
		Time:           "Ahora",
		Own:            true,
	}

	writeJSON(w, http.StatusCreated, map[string]any{"message": message})
}

// findConversation devuelve la conversación uno a uno entre dos usuarios, o ""
// si todavía no existe.
func (a *App) findConversation(ctx context.Context, userA, userB string) (string, error) {
	var id string
	err := a.db.QueryRowContext(ctx, `
		SELECT c.id
		FROM conversations c
		JOIN conversation_members a ON a.conversation_id = c.id AND a.user_id = ?
		JOIN conversation_members b ON b.conversation_id = c.id AND b.user_id = ?
		LIMIT 1`,
		userA, userB,
	).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return id, nil
}

func (a *App) isConversationMember(ctx context.Context, conversationID, userID string) bool {
	var exists bool
	err := a.db.QueryRowContext(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM conversation_members
			WHERE conversation_id = ? AND user_id = ?
		)`,
		conversationID, userID,
	).Scan(&exists)
	return err == nil && exists
}
