package main

import (
	"context"
	"fmt"
	"strings"
	"time"
)

// seedEvent describe un evento del catálogo de demostración. Los IDs son
// estables y coinciden con los que ya usaba el dashboard de métricas, para que
// catálogo, perfil y analítica hablen del mismo evento.
type seedEvent struct {
	ID          string
	Title       string
	Date        string
	OwnerEmail  string
	Location    string
	Address     string
	Landmark    string
	Modality    string
	Summary     string
	Description string
	Attendees   int
	Capacity    int
	Cover       int
	Partners    []string
	AttendeesBy []string
}

var seedEventsCatalog = []seedEvent{
	{
		ID: "tech-meetup-q1", Title: "Tech Meetup Q1", Date: "2026-01-22",
		OwnerEmail: "dev@teclook.com", Location: "Remoto", Address: "Transmisión en vivo para la comunidad",
		Landmark: "Acceso con tu cuenta Teclook", Modality: "Virtual",
		Summary: "Arranque del año con charlas técnicas y espacio para conocer a la comunidad.",
		Description: "Una jornada virtual para intercambiar aprendizajes sobre producto, arquitectura y crecimiento. Incluye charlas relámpago, preguntas en vivo y salas de networking por tema.",
		Attendees: 96, Capacity: 250, Cover: 2,
		Partners: []string{"Nova Cloud", "CodeHub", "DataWave"},
		AttendeesBy: []string{"valentina@teclook.com", "andres@teclook.com", "camila@teclook.com"},
	},
	{
		ID: "demo-night-1", Title: "Demo Night Vol. 1", Date: "2026-02-19",
		OwnerEmail: "campus@teclook.com", Location: "Madrid", Address: "Calle Fuencarral 120, Madrid",
		Landmark: "Campus Teclook, sala principal", Modality: "Presencial",
		Summary: "Primer numero de nuestra serie de demos en vivo con proyectos de la comunidad.",
		Description: "Equipos de la comunidad presentan sus productos en cinco minutos, reciben feedback del publico y abren conversaciones para colaborar. Hay una sesion de networking al final.",
		Attendees: 118, Capacity: 200, Cover: 0,
		Partners: []string{"Maker Studio", "Nova Cloud", "CodeHub"},
		AttendeesBy: []string{"dev@teclook.com", "diego@teclook.com", "maria@teclook.com"},
	},
	{
		ID: "ai-builders-week", Title: "AI Builders Week", Date: "2026-03-12",
		OwnerEmail: "hackathon@teclook.com", Location: "Remoto", Address: "Salas virtuales por track",
		Landmark: "Agenda enviada por correo", Modality: "Virtual",
		Summary: "Una semana de talleres para construir productos con inteligencia artificial.",
		Description: "Cinco dias de sesiones practicas: prompts, retrieval, agentes, evaluacion y lanzamiento. Cada taller termina con un reto que puedes resolver en tu propio proyecto.",
		Attendees: 142, Capacity: 400, Cover: 1,
		Partners: []string{"DataWave", "Nova Cloud", "SeedLab"},
		AttendeesBy: []string{"dev@teclook.com", "valentina@teclook.com", "lorena@teclook.com"},
	},
	{
		ID: "growth-workshop", Title: "Growth Workshop", Date: "2026-04-23",
		OwnerEmail: "campus@teclook.com", Location: "Bogotá", Address: "Carrera 11 # 85-32, Bogotá",
		Landmark: "Sala de capacitacion del campus", Modality: "Presencial",
		Summary: "Taller practico para disenar experimentos de crecimiento medibles.",
		Description: "Trabajamos en cohortes pequenas para definir metricas norte, construir un backlog de experimentos y priorizar las acciones con mayor impacto para el siguiente trimestre.",
		Attendees: 104, Capacity: 150, Cover: 0,
		Partners: []string{"MentorCo", "Maker Studio", "CodeHub"},
		AttendeesBy: []string{"camila@teclook.com", "maria@teclook.com"},
	},
	{
		ID: "growth-summit", Title: "Growth Summit", Date: "2026-05-21",
		OwnerEmail: "nexo@teclook.com", Location: "Madrid", Address: "Passeig de Gracia 85, Madrid",
		Landmark: "Auditorio principal, piso 12", Modality: "Presencial",
		Summary: "Cumbre de crecimiento con casos reales de escalamiento para equipos LATAM.",
		Description: "Fundadores y operadores comparten como escalaron sus negocios sin perder foco. Hay bloques de adquisicion, retencion y operaciones, ademas de una mesa de preguntas abierta.",
		Attendees: 186, Capacity: 200, Cover: 1,
		Partners: []string{"Capital Boost", "SeedLab", "MentorCo"},
		AttendeesBy: []string{"dev@teclook.com", "valentina@teclook.com", "ricardo@teclook.com"},
	},
	{
		ID: "founder-breakfast", Title: "Founder Breakfast", Date: "2026-06-18",
		OwnerEmail: "valentina@teclook.com", Location: "Barcelona", Address: "Carrer de Mallorca 275, Barcelona",
		Landmark: "Sala privada del restaurante", Modality: "Presencial",
		Summary: "Desayuno cerrado para fundadores que estan validando su siguiente etapa.",
		Description: "Un espacio pequeno para hablar de problemas reales: contratacion, runway y primeros clientes. Cada fundador comparte un reto y el grupo trabaja en alternativas concretas.",
		Attendees: 214, Capacity: 240, Cover: 2,
		Partners: []string{"SeedLab", "Innova & Ventura", "MentorCo"},
		AttendeesBy: []string{"dev@teclook.com", "diego@teclook.com", "sofia@teclook.com"},
	},
	{
		ID: "demo-night-2", Title: "Demo Night Vol. 2", Date: "2026-07-24",
		OwnerEmail: "campus@teclook.com", Location: "Madrid", Address: "Calle Fuencarral 120, Madrid",
		Landmark: "Campus Teclook, sala principal", Modality: "Presencial",
		Summary: "Segunda edicion de demos en vivo con productos en etapa temprana.",
		Description: "Seis equipos presentan avances reales frente a la comunidad. Cada demo incluye contexto del problema, decisiones clave y una peticion concreta de ayuda.",
		Attendees: 132, Capacity: 220, Cover: 0,
		Partners: []string{"Maker Studio", "CodeHub", "Nova Cloud"},
		AttendeesBy: []string{"andres@teclook.com", "camila@teclook.com"},
	},
	{
		ID: "demo-night-4", Title: "Demo Night Vol. 4", Date: "2026-08-21",
		OwnerEmail: "dev@teclook.com", Location: "Madrid", Address: "Calle Fuencarral 120, Madrid",
		Landmark: "Campus Teclook, sala principal", Modality: "Presencial",
		Summary: "Noche de demos con foco en inteligencia artificial y productividad.",
		Description: "La cuarta edicion reune proyectos que resuelven tareas repetitivas con tecnologia. Ademas de las demos, hay una sesion abierta sobre aprendizajes y errores comunes.",
		Attendees: 205, Capacity: 240, Cover: 1,
		Partners: []string{"DataWave", "Nova Cloud", "Maker Studio"},
		AttendeesBy: []string{"valentina@teclook.com", "diego@teclook.com", "lorena@teclook.com"},
	},
	{
		ID: "tech-summit-latam", Title: "Tech Summit LATAM", Date: "2026-09-12",
		OwnerEmail: "ricardo@teclook.com", Location: "Ciudad de México", Address: "Av. Insurgentes Sur 1602, CDMX",
		Landmark: "Centro de convenciones, sala Magna", Modality: "Presencial",
		Summary: "El encuentro regional de tecnologia, producto y capital de Teclook.",
		Description: "Una cumbre con ponencias magistrales, paneles de fundadores y una zona de demos. El cierre es una sesion de matchmaking entre equipos, mentores e inversionistas.",
		Attendees: 248, Capacity: 300, Cover: 2,
		Partners: []string{"Capital Boost", "Nova Cloud", "DataWave"},
		AttendeesBy: []string{"dev@teclook.com", "nexo@teclook.com", "innova@teclook.com", "sofia@teclook.com"},
	},
	{
		ID: "capital-matchmaking", Title: "Capital & Matchmaking", Date: "2026-10-15",
		OwnerEmail: "capital@teclook.com", Location: "Madrid", Address: "Paseo de la Castellana 79, Madrid",
		Landmark: "Sala de reuniones, planta 6", Modality: "Presencial",
		Summary: "Rondas de presentacion entre startups y fondos de la red Teclook.",
		Description: "Cada startup tiene una reunion breve con tres fondos y recibe feedback accionable. Antes de las rondas hay una charla sobre como preparar un data room que realmente convenza.",
		Attendees: 128, Capacity: 180, Cover: 0,
		Partners: []string{"Capital Semilla MX", "Innova & Ventura", "SeedLab"},
		AttendeesBy: []string{"dev@teclook.com", "valentina@teclook.com", "diego@teclook.com"},
	},
	{
		ID: "teclook-meetup", Title: "Teclook Meetup", Date: "2026-11-15",
		OwnerEmail: "dev@teclook.com", Location: "Campus Innovación, Madrid", Address: "Calle Fuencarral 120, 28010 Madrid, España",
		Landmark: "Frente a la estación de metro Tribunal, entrada por la calle Fuencarral", Modality: "Presencial",
		Summary: "Encuentro de la comunidad para conectar fundadores, desarrolladores y creadores.",
		Description: "Charlas cortas, espacios de networking y una demo abierta de los proyectos mas recientes construidos sobre la plataforma. Cerramos con un pitch abierto donde cualquier asistente puede presentar su idea en tres minutos.",
		Attendees: 184, Capacity: 250, Cover: 1,
		Partners: []string{"Nova Cloud", "CodeHub", "DataWave", "Maker Studio"},
		AttendeesBy: []string{"valentina@teclook.com", "andres@teclook.com", "camila@teclook.com", "diego@teclook.com"},
	},
	{
		ID: "startup-pitch", Title: "Startup Pitch", Date: "2026-11-28",
		OwnerEmail: "dev@teclook.com", Location: "Teclook Hub, Barcelona", Address: "Passeig de Gràcia 85, 08008 Barcelona, España",
		Landmark: "Edificio moderno junto a la Diagonal, piso 12", Modality: "Virtual",
		Summary: "Ronda virtual de pitch para startups en etapa seed con inversionistas de la red.",
		Description: "Las startups seleccionadas tienen cinco minutos para presentar su propuesta y tres minutos de preguntas. Despues de las rondas se abren salas virtuales para seguir la conversacion con mentores e inversionistas.",
		Attendees: 96, Capacity: 150, Cover: 2,
		Partners: []string{"Capital Boost", "SeedLab", "MentorCo"},
		AttendeesBy: []string{"nexo@teclook.com", "innova@teclook.com", "capital@teclook.com", "sofia@teclook.com"},
	},
	{
		ID: "demo-night-5", Title: "Demo Night Vol. 5", Date: "2026-12-16",
		OwnerEmail: "campus@teclook.com", Location: "Madrid", Address: "Calle Fuencarral 120, Madrid",
		Landmark: "Campus Teclook, sala principal", Modality: "Presencial",
		Summary: "Ultima demo del ano: herramientas, comunidades y aprendizajes reales.",
		Description: "Cerramos el ciclo de demos con proyectos que ya tienen usuarios activos. Ademas de las presentaciones, compartimos lecciones de los ultimos doce meses y abrimos inscripciones para la proxima edicion.",
		Attendees: 156, Capacity: 220, Cover: 0,
		Partners: []string{"Maker Studio", "CodeHub", "DataWave"},
		AttendeesBy: []string{"dev@teclook.com", "maria@teclook.com", "lorena@teclook.com"},
	},
	{
		ID: "cierre-anio", Title: "Cierre de Año Teclook", Date: "2026-12-18",
		OwnerEmail: "sofia@teclook.com", Location: "Madrid", Address: "Calle Alcalá 45, Madrid",
		Landmark: "Salon de eventos, planta baja", Modality: "Presencial",
		Summary: "Celebracion de fin de ano de la comunidad con premiaciones y networking.",
		Description: "Un cierre para celebrar los proyectos, personas y aprendizajes del ano. Hay premiaciones de la comunidad, musica en vivo y una cena libre para seguir conectando.",
		Attendees: 172, Capacity: 260, Cover: 1,
		Partners: []string{"Nova Cloud", "Capital Boost", "Maker Studio", "MentorCo"},
		AttendeesBy: []string{"dev@teclook.com", "valentina@teclook.com", "ricardo@teclook.com", "camila@teclook.com"},
	},
}

func (a *App) seedEvents(ctx context.Context, ids map[string]string) error {
	for _, item := range seedEventsCatalog {
		ownerID := ids[item.OwnerEmail]
		if ownerID == "" {
			continue
		}

		date, err := time.Parse("2006-01-02", item.Date)
		if err != nil {
			return fmt.Errorf("fecha de evento %s: %w", item.ID, err)
		}
		startsAt := time.Date(date.Year(), date.Month(), date.Day(), 18, 0, 0, 0, time.Local)
		endsAt := startsAt.Add(3 * time.Hour)
		now := time.Now().UnixMilli()

		modality, ok := normalizeModality(item.Modality)
		if !ok {
			modality = "Presencial"
		}

		_, err = a.db.ExecContext(ctx, `
			INSERT INTO events (id, owner_id, title, summary, description, starts_at, ends_at,
				modality, location, address, landmark, capacity, attendees_base, cover_index,
				status, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'activo', ?, ?)
			ON CONFLICT(id) DO NOTHING`,
			item.ID, ownerID, item.Title, item.Summary, item.Description, startsAt.UnixMilli(),
			endsAt.UnixMilli(), modality, item.Location, item.Address, item.Landmark,
			item.Capacity, item.Attendees, item.Cover, now, now,
		)
		if err != nil {
			return fmt.Errorf("crear evento demo %s: %w", item.ID, err)
		}

		for i, step := range seedAgenda(item) {
			if _, err := a.db.ExecContext(ctx, `
				INSERT INTO event_agenda (id, event_id, position, time, title, detail)
				VALUES (?, ?, ?, ?, ?, ?)
				ON CONFLICT(id) DO NOTHING`,
				fmt.Sprintf("ag_%s_%02d", item.ID, i), item.ID, i, step.Time, step.Title, step.Detail,
			); err != nil {
				return fmt.Errorf("crear agenda demo %s: %w", item.ID, err)
			}
		}
		for i, name := range item.Partners {
			tier := "Patrocinador"
			if i == 0 {
				tier = "Partner"
			}
			if i > 2 {
				tier = "Colaborador"
			}
			if _, err := a.db.ExecContext(ctx, `
				INSERT INTO event_sponsors (id, event_id, position, name, tier, initials)
				VALUES (?, ?, ?, ?, ?, ?)
				ON CONFLICT(id) DO NOTHING`,
				fmt.Sprintf("sp_%s_%02d", item.ID, i), item.ID, i, name, tier, initialsFor(name),
			); err != nil {
				return fmt.Errorf("crear aliado demo %s: %w", item.ID, err)
			}
		}
		for _, email := range item.AttendeesBy {
			userID := ids[email]
			if userID == "" || userID == ownerID {
				continue
			}
			if _, err := a.db.ExecContext(ctx, `
				INSERT INTO event_participants (event_id, user_id, created_at) VALUES (?, ?, ?)
				ON CONFLICT(event_id, user_id) DO NOTHING`, item.ID, userID, now,
			); err != nil {
				return fmt.Errorf("crear asistente demo %s: %w", item.ID, err)
			}
		}
	}
	return nil
}

func seedAgenda(item seedEvent) []EventAgendaStep {
	remote := strings.EqualFold(item.Modality, "Virtual")
	first := "Registro y bienvenida"
	if remote {
		first = "Bienvenida virtual"
	}
	return []EventAgendaStep{
		{Time: "18:00", Title: first, Detail: "Acceso, presentacion del equipo y panorama de la jornada."},
		{Time: "18:30", Title: "Keynote: " + item.Title, Detail: "Contexto, aprendizajes y anuncios relacionados con " + strings.ToLower(item.Title) + "."},
		{Time: "19:15", Title: "Bloque de charlas y demos", Detail: "Sesiones cortas de la comunidad con espacio para preguntas en vivo."},
		{Time: "20:00", Title: "Networking", Detail: "Conversaciones abiertas para conectar con asistentes, aliados y organizadores."},
		{Time: "20:40", Title: "Preguntas y cierre", Detail: "Conclusiones, proximas fechas y foto grupal."},
	}
}
