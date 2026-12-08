import { Injectable } from '@angular/core';

import {
  HydratedStory,
  STORY_TTL_MS,
  Story,
  StoryMediaUpload,
  storyTimeLabel,
} from '../feed/story.model';

/**
 * Cliente de la API de historias (backend en Go).
 *
 * Contrato:
 * - GET    /api/stories
 *          200 { stories: [{ story: Story, createdAt, mediaUrl? }] }
 *          Devuelve las historias públicas, las propias y las de "mi red"
 *          (autores a los que el usuario sigue). El backend aplica el filtro.
 * - POST   /api/stories                     (crear)
 *   PUT    /api/stories/{storyId}           (editar)
 *          multipart/form-data con `story` (JSON) y `media` (opcional),
 *          o application/json cuando no hay archivo.
 * - DELETE /api/stories/{storyId}           204
 * - POST   /api/stories/{storyId}/view      204
 *
 * La sesión viaja en una cookie HttpOnly, por eso todas las peticiones usan
 * `credentials: 'include'`.
 */
export interface StoryApiConfig {
  enabled: boolean;
  /** Cadena vacía = mismo origen (recomendado detrás de un proxy o del servidor Go). */
  baseUrl: string;
  storiesPath: string;
  timeoutMs: number;
}

export const STORY_API_CONFIG: StoryApiConfig = {
  enabled: true,
  baseUrl: '',
  storiesPath: '/api/stories',
  timeoutMs: 30_000,
};

interface StoryApiItem {
  story: Story;
  createdAt?: number;
  mediaUrl?: string;
}

interface StoryListResponse {
  stories?: StoryApiItem[];
}

interface StorySaveResponse {
  story?: Story;
}

@Injectable({ providedIn: 'root' })
export class StoryApiService {
  private readonly config = STORY_API_CONFIG;

  get configured(): boolean {
    return this.config.enabled;
  }

  /**
   * Historias visibles para el usuario actual. El backend ya aplica la regla
   * de visibilidad, por lo que aquí no se vuelve a filtrar.
   */
  async feed(): Promise<Story[]> {
    this.assertConfigured();
    const response = await this.request<StoryListResponse>('GET', this.storiesUrl());
    const items = Array.isArray(response.stories) ? response.stories : [];
    const now = Date.now();
    const result: Story[] = [];

    for (const item of items) {
      const story = item?.story;
      if (!story || !story.id) {
        continue;
      }
      const createdAt = item.createdAt ?? story.createdAt ?? now;
      const expiresAt = story.expiresAt ?? createdAt + STORY_TTL_MS;
      if (expiresAt <= now) {
        continue;
      }
      const mediaUrl = item.mediaUrl ?? story.mediaUrl;
      result.push({
        ...story,
        own: story.own ?? false,
        seen: story.seen ?? false,
        following: story.following ?? false,
        createdAt,
        expiresAt,
        time: storyTimeLabel(createdAt, now),
        image: story.mediaKind === 'image' && mediaUrl ? this.absolute(mediaUrl) : undefined,
        video: story.mediaKind === 'video' && mediaUrl ? this.absolute(mediaUrl) : undefined,
      });
    }

    return result.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }

  /** Historias propias, usado por la fachada cuando el modo es backend. */
  async hydrate(): Promise<HydratedStory[]> {
    const stories = await this.feed();
    return stories
      .filter((story) => story.own)
      .map((story) => ({ story, media: null }));
  }

  async save(
    story: Story,
    media?: StoryMediaUpload | null,
  ): Promise<Story> {
    this.assertConfigured();

    const payload = {
      id: story.id ?? '',
      kind: story.kind ?? 'media',
      caption: story.caption ?? '',
      link: story.link ?? '',
      visibility: story.visibility ?? 'publico',
      background: story.background ?? '',
      textColor: story.textColor ?? '',
      colorA: story.colorA ?? null,
      colorB: story.colorB ?? null,
      textValue: story.textValue ?? null,
      fontStyle: story.fontStyle ?? 'display',
    };

    const method = story.id ? 'PUT' : 'POST';
    const url = story.id
      ? `${this.storiesUrl()}/${encodeURIComponent(story.id)}`
      : this.storiesUrl();

    let body: BodyInit;
    if (media) {
      const form = new FormData();
      form.append('story', JSON.stringify(payload));
      form.append('media', media.blob, media.name);
      body = form;
    } else {
      body = JSON.stringify(payload);
    }

    const response = await this.request<StorySaveResponse | Story>(
      method,
      url,
      body,
      !media,
    );
    const saved = this.unwrapStory(response) ?? story;
    const mediaUrl = saved.mediaUrl;
    return {
      ...story,
      ...saved,
      own: true,
      createdAt: saved.createdAt ?? story.createdAt ?? Date.now(),
      expiresAt: saved.expiresAt ?? story.expiresAt,
      image:
        saved.mediaKind === 'image' && mediaUrl
          ? this.absolute(mediaUrl)
          : saved.mediaKind === 'image'
            ? story.image
            : undefined,
      video:
        saved.mediaKind === 'video' && mediaUrl
          ? this.absolute(mediaUrl)
          : saved.mediaKind === 'video'
            ? story.video
            : undefined,
    };
  }

  async remove(story: Story): Promise<void> {
    this.assertConfigured();
    if (!story.id) {
      return;
    }
    await this.request<void>('DELETE', `${this.storiesUrl()}/${encodeURIComponent(story.id)}`);
  }

  /** Registra la vista (idempotente por usuario y historia). */
  async view(story: Story): Promise<void> {
    this.assertConfigured();
    if (!story.id) {
      return;
    }
    await this.request<void>(
      'POST',
      `${this.storiesUrl()}/${encodeURIComponent(story.id)}/view`,
    );
  }

  private unwrapStory(response: StorySaveResponse | Story): Story | null {
    if (response && typeof response === 'object' && 'story' in response) {
      return (response as StorySaveResponse).story ?? null;
    }
    return (response as Story) ?? null;
  }

  private storiesUrl(): string {
    return this.absolute(this.config.storiesPath);
  }

  private absolute(path: string): string {
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    const base = this.config.baseUrl.replace(/\/+$/, '');
    if (!base) {
      return path.startsWith('/') ? path : `/${path}`;
    }
    return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  private async request<T>(
    method: string,
    url: string,
    body?: BodyInit,
    json = false,
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), this.config.timeoutMs);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (json) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const response = await fetch(url, {
        method,
        body,
        headers,
        credentials: 'include',
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(await this.errorMessage(response));
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const text = await response.text();
      return (text ? JSON.parse(text) : undefined) as T;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('El servidor de historias tardó demasiado en responder.');
      }
      throw error instanceof Error ? error : new Error('No pudimos conectar con el servidor.');
    } finally {
      window.clearTimeout(timeout);
    }
  }

  private async errorMessage(response: Response): Promise<string> {
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) {
        return data.error;
      }
    } catch {
      // respuesta sin JSON
    }
    if (response.status === 401 || response.status === 403) {
      return 'Tu sesión no permite realizar esta acción. Inicia sesión de nuevo.';
    }
    if (response.status === 413) {
      return 'El archivo es demasiado grande para el servidor.';
    }
    return `El servidor rechazó la operación (${response.status}).`;
  }

  private assertConfigured(): void {
    if (!this.configured) {
      throw new Error('La API de historias no está configurada.');
    }
  }
}
