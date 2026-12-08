package main

import (
	"context"
	"fmt"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type demoUser struct {
	Email       string
	Role        string
	RoleLabel   string
	DisplayName string
	Sub         string
}

var demoUsers = []demoUser{
	{
		Email:       "dev@teclook.com",
		Role:        "desarrollador",
		RoleLabel:   "Desarrollador",
		DisplayName: "Dev Teclook",
		Sub:         "Full Stack Developer",
	},
	{
		Email:       "valentina@teclook.com",
		Role:        "emprendedor",
		RoleLabel:   "Emprendedora",
		DisplayName: "Valentina Rojas",
		Sub:         "Fundadora de Luma",
	},
	{
		Email:       "nexo@teclook.com",
		Role:        "inversionista",
		RoleLabel:   "Inversionista",
		DisplayName: "Nexo Capital",
		Sub:         "Capital semilla",
	},
	{
		Email:       "andres@teclook.com",
		Role:        "profesional",
		RoleLabel:   "Profesional",
		DisplayName: "Andrés López",
		Sub:         "Consultor de operaciones",
	},
	{
		Email:       "campus@teclook.com",
		Role:        "comunidad",
		RoleLabel:   "Campus",
		DisplayName: "Campus Teclook",
		Sub:         "Comunidad y eventos",
	},
	{
		Email:       "maria@teclook.com",
		Role:        "emprendedor",
		RoleLabel:   "Emprendedora",
		DisplayName: "María Fernanda",
		Sub:         "Fundadora de Bloom",
	},
	{
		Email:       "hackathon@teclook.com",
		Role:        "comunidad",
		RoleLabel:   "Comunidad",
		DisplayName: "Hackathon Teclook",
		Sub:         "Retos y convocatorias",
	},
	{
		Email:       "ricardo@teclook.com",
		Role:        "empresario",
		RoleLabel:   "Empresario",
		DisplayName: "Ricardo Méndez",
		Sub:         "CEO de Grupo Andino",
	},
	{
		Email:       "sofia@teclook.com",
		Role:        "empresario",
		RoleLabel:   "Empresaria",
		DisplayName: "Sofía Herrera",
		Sub:         "Directora de Operaciones",
	},
	{
		Email:       "camila@teclook.com",
		Role:        "profesional",
		RoleLabel:   "Profesional",
		DisplayName: "Camila Torres",
		Sub:         "Marketing digital",
	},
	{
		Email:       "lorena@teclook.com",
		Role:        "profesional",
		RoleLabel:   "Profesional",
		DisplayName: "Lorena Vásquez",
		Sub:         "Asesoría legal",
	},
	{
		Email:       "diego@teclook.com",
		Role:        "emprendedor",
		RoleLabel:   "Emprendedor",
		DisplayName: "Diego Salazar",
		Sub:         "Fundador de Ruta",
	},
	{
		Email:       "innova@teclook.com",
		Role:        "inversionista",
		RoleLabel:   "Inversionista",
		DisplayName: "Innova & Ventura",
		Sub:         "Fondo semilla",
	},
	{
		Email:       "capital@teclook.com",
		Role:        "inversionista",
		RoleLabel:   "Inversionista",
		DisplayName: "Capital Semilla MX",
		Sub:         "Inversión de impacto",
	},
}

// demoConversation describe una conversación de demostración. Los mensajes se
// insertan de más antiguo a más reciente; `minutesAgo` crece hacia el pasado.
type demoConversation struct {
	members   [2]string
	unreadFor string
	messages  []demoMessage
}

type demoMessage struct {
	from       string
	body       string
	minutesAgo int
}

var demoConversations = []demoConversation{
	{
		members:   [2]string{"dev@teclook.com", "andres@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"andres@teclook.com", "Hola, gracias por escribir. Revisé tu operación y podemos empezar con un diagnóstico.", 180},
			{"dev@teclook.com", "Perfecto, ¿qué necesitas para arrancar?", 150},
			{"andres@teclook.com", "Con acceso a tus métricas de los últimos 3 meses es suficiente. Te comparto una agenda.", 25},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "camila@teclook.com"},
		messages: []demoMessage{
			{"camila@teclook.com", "Te comparto el temario del curso de marketing digital.", 1440},
			{"dev@teclook.com", "Gracias, lo reviso y te confirmo.", 1380},
		},
	},
	{
		members:   [2]string{"dev@teclook.com", "lorena@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"lorena@teclook.com", "Ya está lista la minuta de la asesoría legal. ¿La revisamos el jueves?", 60},
		},
	},
	{
		members:   [2]string{"dev@teclook.com", "valentina@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"valentina@teclook.com", "¡Hola! Vi tu publicación sobre la preventa, ¿cómo va la distribución?", 300},
			{"dev@teclook.com", "Vamos bien, estamos cerrando dos aliados regionales.", 280},
			{"valentina@teclook.com", "Excelente, me interesa conocer el detalle. ¿Hablamos esta semana?", 45},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "diego@teclook.com"},
		messages: []demoMessage{
			{"diego@teclook.com", "Te paso el stack de herramientas que usamos para el MVP.", 200},
			{"dev@teclook.com", "Gracias Diego, justo lo necesitaba.", 190},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "maria@teclook.com"},
		messages: []demoMessage{
			{"maria@teclook.com", "Buscamos comercios para el piloto de delivery. ¿Te sumas?", 90},
			{"dev@teclook.com", "Sí, tengo dos contactos que pueden servir. Te los comparto.", 80},
		},
	},
	{
		members:   [2]string{"dev@teclook.com", "nexo@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"nexo@teclook.com", "Revisamos tu deck y nos gustaría agendar una llamada.", 120},
			{"dev@teclook.com", "Claro, ¿qué día les funciona?", 100},
			{"nexo@teclook.com", "El martes a las 10:00 nos viene bien.", 30},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "innova@teclook.com"},
		messages: []demoMessage{
			{"dev@teclook.com", "Les comparto el avance de nuestro MVP con usuarios reales.", 500},
			{"innova@teclook.com", "Recibido. Lo revisamos y te damos feedback esta semana.", 480},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "capital@teclook.com"},
		messages: []demoMessage{
			{"capital@teclook.com", "Nueva convocatoria de impacto social. ¿Te interesa postular?", 700},
			{"dev@teclook.com", "Sí, envíame los requisitos por favor.", 690},
		},
	},
	{
		members: [2]string{"valentina@teclook.com", "nexo@teclook.com"},
		messages: []demoMessage{
			{"valentina@teclook.com", "Hola, te comparto la proyección de la ronda.", 400},
			{"nexo@teclook.com", "Gracias, la revisamos y te comentamos.", 380},
		},
	},
	{
		members: [2]string{"diego@teclook.com", "innova@teclook.com"},
		messages: []demoMessage{
			{"diego@teclook.com", "¿Sigue abierta la convocatoria semilla?", 350},
			{"innova@teclook.com", "Sí, puedes aplicar hasta fin de mes.", 340},
		},
	},
	{
		members: [2]string{"maria@teclook.com", "capital@teclook.com"},
		messages: []demoMessage{
			{"maria@teclook.com", "Nos interesa la línea de impacto para el piloto.", 250},
			{"capital@teclook.com", "Perfecto, te envío el formulario.", 240},
		},
	},
	{
		members:   [2]string{"dev@teclook.com", "ricardo@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"ricardo@teclook.com", "Vi tu propuesta y me interesa explorar una alianza con Grupo Andino.", 45},
			{"dev@teclook.com", "Perfecto, ¿qué día te queda bien para revisarla?", 30},
			{"ricardo@teclook.com", "El jueves a las 9:00 puedo. Te comparto la agenda.", 15},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "sofia@teclook.com"},
		messages: []demoMessage{
			{"sofia@teclook.com", "Te comparto el resumen de la operación para que lo revises.", 160},
			{"dev@teclook.com", "Gracias Sofía, lo reviso y te comento hoy mismo.", 140},
		},
	},
	{
		members:   [2]string{"dev@teclook.com", "campus@teclook.com"},
		unreadFor: "dev@teclook.com",
		messages: []demoMessage{
			{"campus@teclook.com", "Ya abrimos las inscripciones para el próximo encuentro de la comunidad.", 70},
			{"dev@teclook.com", "Excelente, ¿cómo me registro?", 55},
			{"campus@teclook.com", "Te comparto el enlace de registro y la agenda del día.", 35},
		},
	},
	{
		members: [2]string{"dev@teclook.com", "hackathon@teclook.com"},
		messages: []demoMessage{
			{"hackathon@teclook.com", "¿Te sumas al hackathon de este mes? Buscamos equipos con perfil técnico.", 220},
			{"dev@teclook.com", "Sí, me interesa. ¿Sigue abierta la convocatoria?", 200},
			{"hackathon@teclook.com", "Sí, cierra el viernes. Te paso las bases.", 180},
		},
	},
}

// demoStories son las historias que se muestran en el feed de demostración.
// Los tiempos se mantienen por debajo de storyTTL para que siempre estén
// vigentes al arrancar.
var demoStories = []struct {
	email      string
	caption    string
	visibility string
	background string
	minutesAgo int
}{
	{
		email:      "valentina@teclook.com",
		caption:    "Anuncio de ronda",
		visibility: "publico",
		background: "linear-gradient(155deg, hsl(24 78% 46%), hsl(18 82% 26%))",
		minutesAgo: 5,
	},
	{
		email:      "nexo@teclook.com",
		caption:    "Nueva inversión",
		visibility: "publico",
		background: "linear-gradient(155deg, hsl(280 60% 42%), hsl(255 65% 24%))",
		minutesAgo: 60,
	},
	{
		email:      "andres@teclook.com",
		caption:    "Hito alcanzado",
		visibility: "red",
		background: "linear-gradient(155deg, hsl(140 55% 38%), hsl(160 60% 22%))",
		minutesAgo: 180,
	},
	{
		email:      "campus@teclook.com",
		caption:    "Próximo evento",
		visibility: "publico",
		background: "linear-gradient(155deg, hsl(200 70% 42%), hsl(220 78% 24%))",
		minutesAgo: 360,
	},
	{
		email:      "maria@teclook.com",
		caption:    "Lanzamiento",
		visibility: "publico",
		background: "linear-gradient(155deg, hsl(330 62% 46%), hsl(350 68% 24%))",
		minutesAgo: 1320,
	},
	{
		email:      "hackathon@teclook.com",
		caption:    "Convocatoria abierta",
		visibility: "publico",
		background: "linear-gradient(155deg, hsl(45 80% 42%), hsl(30 82% 24%))",
		minutesAgo: 1200,
	},
}

// seedDemo crea cuentas y contenido de demostración de forma idempotente.
//
// Las cuentas demo se crean si faltan y las historias se reponen cuando ya no
// están vigentes, para que la sección de historias nunca aparezca incompleta
// en modo demostración. En producción se desactiva con TECLOOK_SEED_DEMO=false.
func (a *App) seedDemo(ctx context.Context) error {
	now := time.Now().UnixMilli()

	passwordHash, err := bcrypt.GenerateFromPassword([]byte("demo123456"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	ids := make(map[string]string, len(demoUsers))
	for _, demo := range demoUsers {
		if _, err := a.db.ExecContext(ctx, `
			INSERT INTO users (id, email, password_hash, role, role_label, display_name, sub,
				initials, created_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(email) DO NOTHING`,
			randomID("usr_"), demo.Email, string(passwordHash), demo.Role, demo.RoleLabel,
			demo.DisplayName, demo.Sub, initialsFor(demo.DisplayName), now,
		); err != nil {
			return fmt.Errorf("crear usuario demo %s: %w", demo.Email, err)
		}

		var id string
		if err := a.db.QueryRowContext(ctx,
			`SELECT id FROM users WHERE email = ?`, demo.Email).Scan(&id); err != nil {
			return fmt.Errorf("leer usuario demo %s: %w", demo.Email, err)
		}
		ids[demo.Email] = id
	}

	// El catálogo de eventos se siembra antes que el resto de contenidos para
	// que catálogo, "Mis eventos" y perfil compartan los mismos registros.
	if err := a.seedEvents(ctx, ids); err != nil {
		return fmt.Errorf("sembrar eventos demo: %w", err)
	}

	// La cuenta demo sigue a toda la red para que se vean también las
	// historias con visibilidad "red".
	devID := ids["dev@teclook.com"]
	for _, demo := range demoUsers {
		followeeID := ids[demo.Email]
		if devID == "" || followeeID == "" || followeeID == devID {
			continue
		}
		if _, err := a.db.ExecContext(ctx, `
			INSERT INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)
			ON CONFLICT(follower_id, followee_id) DO NOTHING`,
			devID, followeeID, now,
		); err != nil {
			return fmt.Errorf("crear seguimiento demo: %w", err)
		}
	}

	// Limpia las historias de la siembra anterior para no duplicar tarjetas.
	legacyCaptions := []string{
		"Arrancamos la preventa de nuestra primera colección 🚀",
		"Solo para mi red: buscamos 3 aliados para la distribución.",
		"Abrimos ventana de inversión para proyectos edtech y fintech.",
		"Hito interno que solo comparte mi red.",
	}
	for _, caption := range legacyCaptions {
		if _, err := a.db.ExecContext(ctx,
			`DELETE FROM stories WHERE caption = ?`, caption); err != nil {
			return fmt.Errorf("limpiar historia demo: %w", err)
		}
	}

	for _, item := range demoStories {
		userID := ids[item.email]
		if userID == "" {
			continue
		}

		var exists int
		if err := a.db.QueryRowContext(ctx, `
			SELECT COUNT(*) FROM stories
			WHERE user_id = ? AND caption = ? AND expires_at > ?`,
			userID, item.caption, now,
		).Scan(&exists); err != nil {
			return err
		}
		if exists > 0 {
			continue
		}

		createdAt := time.Now().Add(-time.Duration(item.minutesAgo) * time.Minute)
		if _, err := a.db.ExecContext(ctx, `
			INSERT INTO stories (id, user_id, kind, caption, visibility, background, text_color,
				color_a_hue, color_a_sat, color_b_hue, color_b_sat, font_style, created_at, expires_at)
			VALUES (?, ?, 'texto', ?, ?, ?, '#ffffff', 24, 78, 18, 82, 'display', ?, ?)`,
			randomID("story_"), userID, item.caption, item.visibility, item.background,
			createdAt.UnixMilli(), createdAt.Add(storyTTL).UnixMilli(),
		); err != nil {
			return fmt.Errorf("crear historia demo: %w", err)
		}
	}

	return a.seedConversations(ctx, ids)
}

// seedConversations crea conversaciones de ejemplo para que la sección de
// mensajería tenga chats en todas las categorías desde el primer arranque.
// Es idempotente: si la conversación entre las dos personas ya existe, no se
// vuelve a sembrar.
func (a *App) seedConversations(ctx context.Context, ids map[string]string) error {
	now := time.Now().UnixMilli()
	minute := time.Minute.Milliseconds()

	for _, conv := range demoConversations {
		firstID := ids[conv.members[0]]
		secondID := ids[conv.members[1]]
		if firstID == "" || secondID == "" {
			continue
		}

		existing, err := a.findConversation(ctx, firstID, secondID)
		if err != nil {
			return fmt.Errorf("buscar conversación demo: %w", err)
		}
		if existing != "" {
			continue
		}

		conversationID := randomID("conv_")
		updatedAt := now
		if len(conv.messages) > 0 {
			newest := conv.messages[len(conv.messages)-1].minutesAgo
			updatedAt = now - int64(newest)*minute
		}

		tx, err := a.db.BeginTx(ctx, nil)
		if err != nil {
			return fmt.Errorf("crear conversación demo: %w", err)
		}

		if _, err := tx.ExecContext(ctx, `
			INSERT INTO conversations (id, created_at, updated_at) VALUES (?, ?, ?)`,
			conversationID, updatedAt, updatedAt,
		); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("crear conversación demo: %w", err)
		}

		for _, email := range conv.members {
			userID := ids[email]
			if userID == "" {
				continue
			}
			lastRead := now
			if conv.unreadFor == email {
				lastRead = 0
			}
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO conversation_members (conversation_id, user_id, last_read_at)
				VALUES (?, ?, ?)`,
				conversationID, userID, lastRead,
			); err != nil {
				_ = tx.Rollback()
				return fmt.Errorf("crear miembro demo: %w", err)
			}
		}

		for _, msg := range conv.messages {
			senderID := ids[msg.from]
			if senderID == "" {
				continue
			}
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO messages (id, conversation_id, sender_id, body, created_at)
				VALUES (?, ?, ?, ?, ?)`,
				randomID("msg_"), conversationID, senderID, msg.body,
				now-int64(msg.minutesAgo)*minute,
			); err != nil {
				_ = tx.Rollback()
				return fmt.Errorf("crear mensaje demo: %w", err)
			}
		}

		if err := tx.Commit(); err != nil {
			return fmt.Errorf("guardar conversación demo: %w", err)
		}
	}
	return nil
}
