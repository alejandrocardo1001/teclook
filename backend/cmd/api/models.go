package main

import (
	"database/sql"
	"fmt"
	"strings"
	"time"
)

// ColorValue coincide con StoryColorValue del frontend.
type ColorValue struct {
	Hue        int `json:"hue"`
	Saturation int `json:"saturation"`
}

// User es la representación pública de una cuenta.
type User struct {
	ID          string `json:"id"`
	Email       string `json:"email,omitempty"`
	Role        string `json:"role"`
	RoleLabel   string `json:"roleLabel"`
	DisplayName string `json:"displayName"`
	Sub         string `json:"sub"`
	Initials    string `json:"initials"`
	Headline    string `json:"headline,omitempty"`
	Bio         string `json:"bio,omitempty"`
	Location    string `json:"location,omitempty"`
	Company     string `json:"company,omitempty"`
	Website     string `json:"website,omitempty"`
	Followers   int    `json:"followers"`
	Following   int    `json:"following"`
	IsFollowing bool   `json:"isFollowing"`
	CreatedAt   int64  `json:"createdAt"`
}

// Story coincide con el modelo Story del frontend. Los campos calculados
// (note, time, views, seen, own) se completan al leer para el usuario actual.
type Story struct {
	ID         string      `json:"id"`
	AuthorID   string      `json:"authorId"`
	Initials   string      `json:"initials"`
	Name       string      `json:"name"`
	Note       string      `json:"note"`
	Time       string      `json:"time"`
	Views      string      `json:"views"`
	Seen       bool        `json:"seen"`
	Own        bool        `json:"own"`
	Kind       string      `json:"kind"`
	Caption    string      `json:"caption"`
	MediaKind  string      `json:"mediaKind,omitempty"`
	MediaID    string      `json:"mediaId,omitempty"`
	MediaName  string      `json:"mediaName,omitempty"`
	MediaURL   string      `json:"mediaUrl,omitempty"`
	Background string      `json:"background,omitempty"`
	TextColor  string      `json:"textColor,omitempty"`
	ColorA     *ColorValue `json:"colorA,omitempty"`
	ColorB     *ColorValue `json:"colorB,omitempty"`
	TextValue  *ColorValue `json:"textValue,omitempty"`
	FontStyle  string      `json:"fontStyle,omitempty"`
	Link       string      `json:"link,omitempty"`
	Visibility string      `json:"visibility"`
	CreatedAt  int64       `json:"createdAt"`
	ExpiresAt  int64       `json:"expiresAt"`
	Following  bool        `json:"following"`
}

// storyInput es lo que envía el compositor (sin datos que decide el servidor).
type storyInput struct {
	Kind       string      `json:"kind"`
	Caption    string      `json:"caption"`
	Link       string      `json:"link"`
	Visibility string      `json:"visibility"`
	Background string      `json:"background"`
	TextColor  string      `json:"textColor"`
	ColorA     *ColorValue `json:"colorA"`
	ColorB     *ColorValue `json:"colorB"`
	TextValue  *ColorValue `json:"textValue"`
	FontStyle  string      `json:"fontStyle"`
}

func storyTimeLabel(createdAt int64) string {
	if createdAt <= 0 {
		return "Ahora"
	}
	minutes := int(time.Since(time.UnixMilli(createdAt)).Minutes())
	if minutes < 1 {
		return "Ahora"
	}
	if minutes < 60 {
		return fmt.Sprintf("Hace %d min", minutes)
	}
	hours := minutes / 60
	if hours < 24 {
		return fmt.Sprintf("Hace %d h", hours)
	}
	return "Ayer"
}

func storyNote(kind, caption, mediaKind string) string {
	if kind == "texto" {
		return truncate(caption, 36)
	}
	if caption != "" {
		return truncate(caption, 36)
	}
	if mediaKind == "video" {
		return "Video"
	}
	return "Foto"
}

func truncate(value string, max int) string {
	runes := []rune(strings.TrimSpace(value))
	if len(runes) <= max {
		return string(runes)
	}
	return strings.TrimSpace(string(runes[:max])) + "…"
}

func pluralViews(count int) string {
	if count == 1 {
		return "1 vista"
	}
	return fmt.Sprintf("%d vistas", count)
}

func initialsFor(name string) string {
	parts := strings.Fields(strings.TrimSpace(name))
	if len(parts) == 0 {
		return "T"
	}
	if len(parts) == 1 {
		runes := []rune(parts[0])
		if len(runes) >= 2 {
			return strings.ToUpper(string(runes[:2]))
		}
		return strings.ToUpper(string(runes))
	}
	return strings.ToUpper(string([]rune(parts[0])[:1]) + string([]rune(parts[1])[:1]))
}

// scanStories lee filas con el SELECT usado por listStories.
func scanStories(rows *sql.Rows, viewerID string) ([]Story, error) {
	defer rows.Close()

	stories := make([]Story, 0)
	for rows.Next() {
		var (
			item                             Story
			mediaID, mediaKind, mediaName    sql.NullString
			background, textColor, fontStyle string
			colorAHue, colorASat             sql.NullInt64
			colorBHue, colorBSat             sql.NullInt64
			textHue, textSat                 sql.NullInt64
			viewCount                        int
			seen                             bool
			following                        bool
		)
		if err := rows.Scan(
			&item.ID,
			&item.AuthorID,
			&item.Name,
			&item.Initials,
			&item.Kind,
			&item.Caption,
			&item.Link,
			&item.Visibility,
			&mediaID,
			&mediaKind,
			&mediaName,
			&background,
			&textColor,
			&colorAHue,
			&colorASat,
			&colorBHue,
			&colorBSat,
			&textHue,
			&textSat,
			&fontStyle,
			&item.CreatedAt,
			&item.ExpiresAt,
			&viewCount,
			&seen,
			&following,
		); err != nil {
			return nil, err
		}

		item.Own = viewerID != "" && item.AuthorID == viewerID
		item.Seen = seen || item.Own
		item.Following = following
		item.Views = pluralViews(viewCount)
		item.Time = storyTimeLabel(item.CreatedAt)
		item.Note = storyNote(item.Kind, item.Caption, mediaKind.String)
		item.Background = background
		item.TextColor = textColor
		item.FontStyle = fontStyle
		item.ColorA = nullableColor(colorAHue, colorASat)
		item.ColorB = nullableColor(colorBHue, colorBSat)
		item.TextValue = nullableColor(textHue, textSat)
		if mediaID.Valid && mediaID.String != "" {
			item.MediaID = mediaID.String
			item.MediaKind = mediaKind.String
			item.MediaName = mediaName.String
			item.MediaURL = "/api/media/" + mediaID.String
		}
		stories = append(stories, item)
	}
	return stories, rows.Err()
}

func nullableColor(hue, saturation sql.NullInt64) *ColorValue {
	if !hue.Valid || !saturation.Valid {
		return nil
	}
	return &ColorValue{Hue: int(hue.Int64), Saturation: int(saturation.Int64)}
}
