package main

import (
	"fmt"
	"strings"
	"time"
)

// Modelos públicos de eventos. Se usan tanto en el catálogo como en "Mis
// eventos" y en el detalle, para que las tres vistas compartan exactamente la
// misma información.
type EventAgendaStep struct {
	Time   string `json:"time"`
	Title  string `json:"title"`
	Detail string `json:"detail"`
}

type EventSponsor struct {
	Name     string `json:"name"`
	Tier     string `json:"tier"`
	Initials string `json:"initials"`
}

type EventParticipant struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Initials string `json:"initials"`
}

type Event struct {
	ID            string             `json:"id"`
	OwnerID       string             `json:"ownerId"`
	OwnerName     string             `json:"ownerName"`
	OwnerInitials string             `json:"ownerInitials"`
	Title         string             `json:"title"`
	Summary       string             `json:"summary"`
	Description   string             `json:"description"`
	StartsAt      int64              `json:"startsAt"`
	EndsAt        int64              `json:"endsAt"`
	Modality      string             `json:"modality"`
	Location      string             `json:"location"`
	Address       string             `json:"address"`
	Landmark      string             `json:"landmark"`
	Capacity      int                `json:"capacity"`
	AttendeeCount int                `json:"attendeeCount"`
	IsMine        bool               `json:"isMine"`
	IsAttending   bool               `json:"isAttending"`
	CoverIndex    int                `json:"coverIndex"`
	Status        string             `json:"status"`
	Agenda        []EventAgendaStep  `json:"agenda"`
	Sponsors      []EventSponsor     `json:"sponsors"`
	Participants  []EventParticipant `json:"participants"`
	CreatedAt     int64              `json:"createdAt"`
	UpdatedAt     int64              `json:"updatedAt"`
}

// eventInput es el contrato de escritura. Los campos calculados (owner,
// asistentes, fechas de auditoría) nunca se aceptan desde el cliente.
type eventInput struct {
	Title       string             `json:"title"`
	Summary     string             `json:"summary"`
	Description string             `json:"description"`
	StartsAt    int64              `json:"startsAt"`
	EndsAt      int64              `json:"endsAt"`
	Modality    string             `json:"modality"`
	Location    string             `json:"location"`
	Address     string             `json:"address"`
	Landmark    string             `json:"landmark"`
	Capacity    int                `json:"capacity"`
	CoverIndex  int                `json:"coverIndex"`
	Agenda      []EventAgendaStep  `json:"agenda"`
	Sponsors    []EventSponsor     `json:"sponsors"`
}

const (
	eventMaxAgenda  = 20
	eventMaxSponsor = 12
)

func normalizeModality(value string) (string, bool) {
	switch strings.TrimSpace(value) {
	case "Presencial", "Virtual", "Híbrido", "Hibrido":
		if strings.TrimSpace(value) == "Hibrido" {
			return "Híbrido", true
		}
		return strings.TrimSpace(value), true
	default:
		return "", false
	}
}

func normalizeSponsorTier(value string) (string, bool) {
	switch strings.TrimSpace(value) {
	case "Partner", "Patrocinador", "Colaborador":
		return strings.TrimSpace(value), true
	default:
		return "", false
	}
}

func validateEventInput(in *eventInput) error {
	in.Title = cleanText(in.Title, 120)
	in.Summary = cleanText(in.Summary, 260)
	in.Description = cleanText(in.Description, 5000)
	in.Location = cleanText(in.Location, 160)
	in.Address = cleanText(in.Address, 220)
	in.Landmark = cleanText(in.Landmark, 220)

	if len([]rune(in.Title)) < 3 {
		return fmt.Errorf("el título debe tener al menos 3 caracteres")
	}
	if in.Summary == "" {
		in.Summary = in.Title
	}
	if in.Description == "" {
		in.Description = in.Summary
	}

	modality, ok := normalizeModality(in.Modality)
	if !ok {
		return fmt.Errorf("selecciona una modalidad válida")
	}
	in.Modality = modality

	now := time.Now().UnixMilli()
	if in.StartsAt <= 0 || in.EndsAt <= 0 {
		return fmt.Errorf("selecciona la fecha y el horario del evento")
	}
	if in.EndsAt < in.StartsAt {
		return fmt.Errorf("la hora de fin debe ser posterior a la de inicio")
	}
	if in.StartsAt < now-365*24*time.Hour.Milliseconds() {
		return fmt.Errorf("la fecha del evento es demasiado antigua")
	}
	if in.StartsAt > now+365*24*time.Hour.Milliseconds() {
		return fmt.Errorf("la fecha del evento es demasiado lejana")
	}

	if in.Capacity < 0 {
		in.Capacity = 0
	}
	if in.CoverIndex < 0 || in.CoverIndex > 2 {
		in.CoverIndex = 0
	}

	if len(in.Agenda) > eventMaxAgenda {
		return fmt.Errorf("la agenda no puede tener más de %d pasos", eventMaxAgenda)
	}
	for i := range in.Agenda {
		in.Agenda[i].Time = cleanText(in.Agenda[i].Time, 40)
		in.Agenda[i].Title = cleanText(in.Agenda[i].Title, 120)
		in.Agenda[i].Detail = cleanText(in.Agenda[i].Detail, 300)
		if in.Agenda[i].Time == "" || in.Agenda[i].Title == "" {
			return fmt.Errorf("cada paso de la agenda necesita hora y título")
		}
	}

	if len(in.Sponsors) > eventMaxSponsor {
		return fmt.Errorf("no puedes añadir más de %d aliados", eventMaxSponsor)
	}
	for i := range in.Sponsors {
		in.Sponsors[i].Name = cleanText(in.Sponsors[i].Name, 120)
		in.Sponsors[i].Initials = cleanText(in.Sponsors[i].Initials, 6)
		tier, valid := normalizeSponsorTier(in.Sponsors[i].Tier)
		if !valid {
			return fmt.Errorf("el nivel de cada aliado no es válido")
		}
		in.Sponsors[i].Tier = tier
		if in.Sponsors[i].Name == "" {
			return fmt.Errorf("cada aliado necesita un nombre")
		}
		if in.Sponsors[i].Initials == "" {
			runes := []rune(in.Sponsors[i].Name)
			if len(runes) > 0 {
				in.Sponsors[i].Initials = strings.ToUpper(string(runes[0]))
			}
		}
	}

	return nil
}

func eventID() string {
	return randomID("evt_")
}
