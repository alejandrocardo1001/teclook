package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type eventScanner interface {
	Scan(dest ...any) error
}

const eventSelect = `
	SELECT e.id, e.owner_id, u.display_name, u.initials,
		e.title, e.summary, e.description, e.starts_at, e.ends_at,
		e.modality, e.location, e.address, e.landmark, e.capacity,
		e.attendees_base, e.cover_index, e.status, e.created_at, e.updated_at,
		(SELECT COUNT(*) FROM event_participants p WHERE p.event_id = e.id),
		EXISTS(SELECT 1 FROM event_participants p WHERE p.event_id = e.id AND p.user_id = ?)
	FROM events e
	JOIN users u ON u.id = e.owner_id`

type eventFilters struct {
	Query       string
	Modality    string
	When        string
	Sort        string
	From        int64
	To          int64
	OwnerID     string
	AttendingID string
	MineID      string
	Page        int
	PageSize    int
}

func (a *App) handleListEvents(w http.ResponseWriter, r *http.Request) {
	viewer, err := a.currentUser(r)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos validar tu sesión.")
		return
	}
	viewerID := ""
	if viewer != nil {
		viewerID = viewer.ID
	}

	filters := parseEventFilters(r)
	items, total, err := a.listEvents(r.Context(), viewerID, filters)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar los eventos.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items":    items,
		"total":    total,
		"page":     filters.Page,
		"pageSize": filters.PageSize,
	})
}

func (a *App) handleListMyEvents(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	filters := parseEventFilters(r)
	switch r.URL.Query().Get("scope") {
	case "created":
		filters.OwnerID = viewer.ID
	case "attending":
		filters.AttendingID = viewer.ID
	default:
		filters.MineID = viewer.ID
	}

	items, total, err := a.listEvents(r.Context(), viewer.ID, filters)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar tus eventos.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items":    items,
		"total":    total,
		"page":     filters.Page,
		"pageSize": filters.PageSize,
	})
}

func (a *App) handleGetEvent(w http.ResponseWriter, r *http.Request) {
	viewer, err := a.currentUser(r)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos validar tu sesión.")
		return
	}
	viewerID := ""
	if viewer != nil {
		viewerID = viewer.ID
	}

	event, err := a.eventByID(r.Context(), r.PathValue("id"), viewerID)
	if errors.Is(err, errNotFound) {
		writeError(w, http.StatusNotFound, "Ese evento no existe.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el evento.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"event": event})
}

func (a *App) handleCreateEvent(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}

	var input eventInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "No pudimos leer los datos del evento.")
		return
	}
	if err := validateEventInput(&input); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	id := eventID()
	now := time.Now().UnixMilli()
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos crear el evento.")
		return
	}
	defer tx.Rollback()

	_, err = tx.ExecContext(r.Context(), `
		INSERT INTO events (id, owner_id, title, summary, description, starts_at, ends_at,
			modality, location, address, landmark, capacity, cover_index, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'activo', ?, ?)`,
		id, viewer.ID, input.Title, input.Summary, input.Description, input.StartsAt, input.EndsAt,
		input.Modality, input.Location, input.Address, input.Landmark, input.Capacity,
		input.CoverIndex, now, now,
	)
	if err == nil {
		err = insertEventChildren(r.Context(), tx, id, input)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos guardar el evento.")
		return
	}
	if err := tx.Commit(); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos guardar el evento.")
		return
	}

	saved, err := a.eventByID(r.Context(), id, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "El evento se creó, pero no pudimos cargarlo.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"event": saved})
}

func (a *App) handleUpdateEvent(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	ownerID, ok := a.assertEventOwner(w, r, id, viewer)
	if !ok {
		return
	}
	_ = ownerID

	var input eventInput
	if err := decodeJSON(r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "No pudimos leer los datos del evento.")
		return
	}
	if err := validateEventInput(&input); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos actualizar el evento.")
		return
	}
	defer tx.Rollback()

	_, err = tx.ExecContext(r.Context(), `
		UPDATE events SET title = ?, summary = ?, description = ?, starts_at = ?, ends_at = ?,
			modality = ?, location = ?, address = ?, landmark = ?, capacity = ?,
			cover_index = ?, updated_at = ?
		WHERE id = ? AND owner_id = ?`,
		input.Title, input.Summary, input.Description, input.StartsAt, input.EndsAt,
		input.Modality, input.Location, input.Address, input.Landmark, input.Capacity,
		input.CoverIndex, time.Now().UnixMilli(), id, viewer.ID,
	)
	if err == nil {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM event_agenda WHERE event_id = ?`, id)
	}
	if err == nil {
		_, err = tx.ExecContext(r.Context(), `DELETE FROM event_sponsors WHERE event_id = ?`, id)
	}
	if err == nil {
		err = insertEventChildren(r.Context(), tx, id, input)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos actualizar el evento.")
		return
	}
	if err := tx.Commit(); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos actualizar el evento.")
		return
	}

	saved, err := a.eventByID(r.Context(), id, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "El evento se actualizó, pero no pudimos cargarlo.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"event": saved})
}

func (a *App) handleDeleteEvent(w http.ResponseWriter, r *http.Request) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	if _, ok := a.assertEventOwner(w, r, id, viewer); !ok {
		return
	}

	if _, err := a.db.ExecContext(r.Context(), `DELETE FROM events WHERE id = ?`, id); err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos eliminar el evento.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"deleted": true})
}

func (a *App) handleAttendEvent(w http.ResponseWriter, r *http.Request) {
	a.setAttendance(w, r, true)
}

func (a *App) handleLeaveEvent(w http.ResponseWriter, r *http.Request) {
	a.setAttendance(w, r, false)
}

func (a *App) setAttendance(w http.ResponseWriter, r *http.Request, attend bool) {
	viewer, ok := a.requireUser(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")

	var ownerID string
	var capacity, base int
	err := a.db.QueryRowContext(r.Context(), `
		SELECT owner_id, capacity, attendees_base FROM events WHERE id = ? AND status = 'activo'`,
		id,
	).Scan(&ownerID, &capacity, &base)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Ese evento no existe.")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el evento.")
		return
	}
	if ownerID == viewer.ID {
		writeError(w, http.StatusBadRequest, "Ya eres el organizador de este evento.")
		return
	}

	if attend && capacity > 0 {
		var current int
		if err := a.db.QueryRowContext(r.Context(), `
			SELECT COUNT(*) FROM event_participants WHERE event_id = ?`, id).Scan(&current); err != nil {
			writeError(w, http.StatusInternalServerError, "No pudimos validar el aforo.")
			return
		}
		if base+current >= capacity {
			writeError(w, http.StatusConflict, "Este evento ya alcanzó su capacidad.")
			return
		}
	}

	if attend {
		_, err = a.db.ExecContext(r.Context(), `
			INSERT INTO event_participants (event_id, user_id, created_at) VALUES (?, ?, ?)
			ON CONFLICT(event_id, user_id) DO NOTHING`, id, viewer.ID, time.Now().UnixMilli())
	} else {
		_, err = a.db.ExecContext(r.Context(), `
			DELETE FROM event_participants WHERE event_id = ? AND user_id = ?`, id, viewer.ID)
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos actualizar tu asistencia.")
		return
	}

	event, err := a.eventByID(r.Context(), id, viewer.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el evento.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"event": event})
}

func (a *App) assertEventOwner(w http.ResponseWriter, r *http.Request, id string, viewer *userRecord) (string, bool) {
	var ownerID string
	err := a.db.QueryRowContext(r.Context(), `SELECT owner_id FROM events WHERE id = ?`, id).Scan(&ownerID)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, http.StatusNotFound, "Ese evento no existe.")
		return "", false
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "No pudimos cargar el evento.")
		return "", false
	}
	if ownerID != viewer.ID {
		writeError(w, http.StatusForbidden, "Solo el organizador puede modificar este evento.")
		return "", false
	}
	return ownerID, true
}

func (a *App) eventByID(ctx context.Context, id, viewerID string) (*Event, error) {
	event, err := scanEvent(
		a.db.QueryRowContext(ctx, eventSelect+` WHERE e.id = ?`, viewerID, id),
		viewerID,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, errNotFound
	}
	if err != nil {
		return nil, err
	}
	if err := a.loadEventExtras(ctx, event); err != nil {
		return nil, err
	}
	return event, nil
}

func (a *App) listEvents(ctx context.Context, viewerID string, filters eventFilters) ([]*Event, int, error) {
	where, args := eventWhere(filters)

	var total int
	countArgs := append([]any{}, args...)
	if err := a.db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM events e JOIN users u ON u.id = e.owner_id`+where,
		countArgs...,
	).Scan(&total); err != nil {
		return nil, 0, err
	}

	order := "e.starts_at ASC, e.id ASC"
	if filters.Sort == "popular" {
		order = `(e.attendees_base + (SELECT COUNT(*) FROM event_participants p WHERE p.event_id = e.id)) DESC, e.starts_at ASC`
	}

	queryArgs := append([]any{viewerID}, args...)
	queryArgs = append(queryArgs, filters.PageSize, (filters.Page-1)*filters.PageSize)
	rows, err := a.db.QueryContext(ctx, eventSelect+where+` ORDER BY `+order+` LIMIT ? OFFSET ?`, queryArgs...)
	if err != nil {
		return nil, 0, err
	}

	events := make([]*Event, 0, filters.PageSize)
	for rows.Next() {
		event, err := scanEvent(rows, viewerID)
		if err != nil {
			rows.Close()
			return nil, 0, err
		}
		events = append(events, event)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, 0, err
	}
	rows.Close()

	for _, event := range events {
		if err := a.loadEventExtras(ctx, event); err != nil {
			return nil, 0, err
		}
	}
	return events, total, nil
}

func scanEvent(row eventScanner, viewerID string) (*Event, error) {
	var event Event
	var ownerName, ownerInitials string
	var baseAttendeeCount, participantCount int
	var isAttending bool

	err := row.Scan(
		&event.ID,
		&event.OwnerID,
		&ownerName,
		&ownerInitials,
		&event.Title,
		&event.Summary,
		&event.Description,
		&event.StartsAt,
		&event.EndsAt,
		&event.Modality,
		&event.Location,
		&event.Address,
		&event.Landmark,
		&event.Capacity,
		&baseAttendeeCount,
		&event.CoverIndex,
		&event.Status,
		&event.CreatedAt,
		&event.UpdatedAt,
		&participantCount,
		&isAttending,
	)
	if err != nil {
		return nil, err
	}
	event.OwnerName = ownerName
	event.OwnerInitials = ownerInitials
	event.AttendeeCount = baseAttendeeCount + participantCount
	event.IsMine = event.OwnerID == viewerID
	event.IsAttending = isAttending
	return &event, nil
}

func (a *App) loadEventExtras(ctx context.Context, event *Event) error {
	event.Agenda = []EventAgendaStep{}
	event.Sponsors = []EventSponsor{}
	event.Participants = []EventParticipant{}

	agendaRows, err := a.db.QueryContext(ctx, `
		SELECT time, title, detail FROM event_agenda WHERE event_id = ? ORDER BY position`, event.ID)
	if err != nil {
		return err
	}
	for agendaRows.Next() {
		var step EventAgendaStep
		if err := agendaRows.Scan(&step.Time, &step.Title, &step.Detail); err != nil {
			agendaRows.Close()
			return err
		}
		event.Agenda = append(event.Agenda, step)
	}
	err = agendaRows.Err()
	agendaRows.Close()
	if err != nil {
		return err
	}

	sponsorRows, err := a.db.QueryContext(ctx, `
		SELECT name, tier, initials FROM event_sponsors WHERE event_id = ? ORDER BY position`, event.ID)
	if err != nil {
		return err
	}
	for sponsorRows.Next() {
		var sponsor EventSponsor
		if err := sponsorRows.Scan(&sponsor.Name, &sponsor.Tier, &sponsor.Initials); err != nil {
			sponsorRows.Close()
			return err
		}
		event.Sponsors = append(event.Sponsors, sponsor)
	}
	err = sponsorRows.Err()
	sponsorRows.Close()
	if err != nil {
		return err
	}

	participantRows, err := a.db.QueryContext(ctx, `
		SELECT u.id, u.display_name, u.initials
		FROM event_participants p
		JOIN users u ON u.id = p.user_id
		WHERE p.event_id = ?
		ORDER BY p.created_at DESC
		LIMIT 16`, event.ID)
	if err != nil {
		return err
	}
	for participantRows.Next() {
		var participant EventParticipant
		if err := participantRows.Scan(&participant.ID, &participant.Name, &participant.Initials); err != nil {
			participantRows.Close()
			return err
		}
		event.Participants = append(event.Participants, participant)
	}
	err = participantRows.Err()
	participantRows.Close()
	return err
}

func eventWhere(f eventFilters) (string, []any) {
	clauses := []string{"e.status = 'activo'"}
	args := []any{}

	if f.Query != "" {
		like := "%" + strings.ToLower(f.Query) + "%"
		clauses = append(clauses, `(LOWER(e.title) LIKE ? OR LOWER(e.summary) LIKE ? OR LOWER(e.location) LIKE ? OR LOWER(u.display_name) LIKE ?)`)
		args = append(args, like, like, like, like)
	}
	if f.Modality != "" {
		clauses = append(clauses, `e.modality = ?`)
		args = append(args, f.Modality)
	}
	switch f.When {
	case "upcoming":
		clauses = append(clauses, `e.starts_at >= ?`)
		args = append(args, time.Now().UnixMilli())
	case "past":
		clauses = append(clauses, `e.starts_at < ?`)
		args = append(args, time.Now().UnixMilli())
	}
	if f.From > 0 {
		clauses = append(clauses, `e.starts_at >= ?`)
		args = append(args, f.From)
	}
	if f.To > 0 {
		clauses = append(clauses, `e.starts_at <= ?`)
		args = append(args, f.To)
	}
	if f.OwnerID != "" {
		clauses = append(clauses, `e.owner_id = ?`)
		args = append(args, f.OwnerID)
	}
	if f.AttendingID != "" {
		clauses = append(clauses, `EXISTS(SELECT 1 FROM event_participants p WHERE p.event_id = e.id AND p.user_id = ?)`)
		args = append(args, f.AttendingID)
	}
	if f.MineID != "" {
		clauses = append(clauses, `(e.owner_id = ? OR EXISTS(SELECT 1 FROM event_participants p WHERE p.event_id = e.id AND p.user_id = ?))`)
		args = append(args, f.MineID, f.MineID)
	}

	return " WHERE " + strings.Join(clauses, " AND "), args
}

func parseEventFilters(r *http.Request) eventFilters {
	q := r.URL.Query()
	filters := eventFilters{
		Query:    cleanText(q.Get("q"), 120),
		Page:     1,
		PageSize: 18,
	}
	if modality, ok := normalizeModality(q.Get("modality")); ok {
		filters.Modality = modality
	}
	switch q.Get("when") {
	case "upcoming", "past":
		filters.When = q.Get("when")
	default:
		filters.When = "all"
	}
	if q.Get("sort") == "popular" {
		filters.Sort = "popular"
	} else {
		filters.Sort = "date"
	}
	filters.From = parsePositiveInt64(q.Get("from"))
	filters.To = parsePositiveInt64(q.Get("to"))
	if page := parsePositiveInt(q.Get("page")); page > 0 {
		filters.Page = page
	}
	if size := parsePositiveInt(q.Get("pageSize")); size > 0 {
		filters.PageSize = size
	}
	if filters.PageSize > 60 {
		filters.PageSize = 60
	}
	return filters
}

func parsePositiveInt(raw string) int {
	value, err := strconv.Atoi(raw)
	if err != nil || value < 0 {
		return 0
	}
	return value
}

func parsePositiveInt64(raw string) int64 {
	value, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || value < 0 {
		return 0
	}
	return value
}

func insertEventChildren(ctx context.Context, tx *sql.Tx, id string, input eventInput) error {
	for i, step := range input.Agenda {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO event_agenda (id, event_id, position, time, title, detail)
			VALUES (?, ?, ?, ?, ?, ?)`,
			randomID("ag_"), id, i, step.Time, step.Title, step.Detail,
		); err != nil {
			return err
		}
	}
	for i, sponsor := range input.Sponsors {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO event_sponsors (id, event_id, position, name, tier, initials)
			VALUES (?, ?, ?, ?, ?, ?)`,
			randomID("sp_"), id, i, sponsor.Name, sponsor.Tier, sponsor.Initials,
		); err != nil {
			return err
		}
	}
	return nil
}
