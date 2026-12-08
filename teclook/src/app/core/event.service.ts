import { computed, Injectable, signal } from '@angular/core';

export type EventModality = 'Presencial' | 'Virtual' | 'Híbrido';
export type EventScope = 'all' | 'created' | 'attending';

export interface AgendaStep {
  time: string;
  title: string;
  detail: string;
}

export interface Sponsor {
  name: string;
  tier: 'Partner' | 'Patrocinador' | 'Colaborador';
  initials: string;
}

export interface EventParticipant {
  id: string;
  name: string;
  initials: string;
}

export interface EventItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerInitials: string;
  title: string;
  summary: string;
  description: string;
  startsAt: number;
  endsAt: number;
  modality: EventModality;
  location: string;
  address: string;
  landmark: string;
  capacity: number;
  attendeeCount: number;
  isMine: boolean;
  isAttending: boolean;
  coverIndex: number;
  status: string;
  agenda: AgendaStep[];
  sponsors: Sponsor[];
  participants: EventParticipant[];
  createdAt: number;
  updatedAt: number;
}

export interface EventPayload {
  title: string;
  summary: string;
  description: string;
  startsAt: number;
  endsAt: number;
  modality: EventModality;
  location: string;
  address: string;
  landmark: string;
  capacity: number;
  coverIndex: number;
  agenda: AgendaStep[];
  sponsors: Sponsor[];
}

export interface EventQuery {
  q?: string;
  modality?: EventModality | '';
  when?: 'all' | 'upcoming' | 'past';
  sort?: 'date' | 'popular';
}

interface EventListResponse {
  items: EventItem[];
  total: number;
  page: number;
  pageSize: number;
}

interface EventResponse {
  event: EventItem;
}

const API_BASE = '/api';
const DEFAULT_PAGE_SIZE = 60;

function dateFormatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('es-ES', options);
}

export function formatEventDate(timestamp: number): string {
  const formatted = dateFormatter({ day: 'numeric', month: 'short', year: 'numeric' }).format(timestamp);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatEventLongDate(timestamp: number): string {
  const formatted = dateFormatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(timestamp);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatEventTime(timestamp: number): string {
  return dateFormatter({ hour: '2-digit', minute: '2-digit' }).format(timestamp);
}

export function formatEventSchedule(start: number, end: number): string {
  return `${formatEventTime(start)} – ${formatEventTime(end)}`;
}

export function toDateTimeInput(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDateTimeInput(value: string): number {
  if (!value) {
    return 0;
  }
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

/**
 * Fachada reactiva de eventos. Toda la aplicación (catálogo, "Mis eventos",
 * perfil, detalle y barra lateral) consume este único conjunto de datos, que
 * viene de la API y se actualiza después de cada operación.
 */
@Injectable({ providedIn: 'root' })
export class EventService {
  readonly events = signal<EventItem[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly myEvents = computed(() => this.events().filter((event) => event.isMine));
  readonly attendingEvents = computed(() => this.events().filter((event) => event.isAttending));
  readonly mine = computed(() => this.events().filter((event) => event.isMine || event.isAttending));
  readonly upcoming = computed(() => this.events().filter((event) => event.startsAt >= Date.now()));
  readonly upcomingCount = computed(() => this.upcoming().length);
  readonly createdCount = computed(() => this.myEvents().length);

  private loaded = false;
  private pending: Promise<void> | null = null;

  /** Carga el catálogo completo una sola vez, salvo que se fuerce. */
  ensureLoaded(force = false): Promise<void> {
    if (this.loaded && !force) {
      return Promise.resolve();
    }
    if (this.pending) {
      return this.pending;
    }
    this.pending = this.loadCatalog()
      .then((response) => {
        this.events.set(response.items);
        this.total.set(response.total);
        this.loaded = true;
        this.error.set('');
      })
      .catch((error: unknown) => {
        this.error.set(this.errorMessage(error));
        this.events.set([]);
        this.total.set(0);
      })
      .finally(() => {
        this.pending = null;
      });
    return this.pending;
  }

  async list(query: EventQuery = {}): Promise<EventListResponse> {
    const params = new URLSearchParams({ pageSize: String(DEFAULT_PAGE_SIZE) });
    if (query.q?.trim()) {
      params.set('q', query.q.trim());
    }
    if (query.modality) {
      params.set('modality', query.modality);
    }
    if (query.when && query.when !== 'all') {
      params.set('when', query.when);
    }
    if (query.sort && query.sort !== 'date') {
      params.set('sort', query.sort);
    }
    return this.request<EventListResponse>('GET', `/events?${params.toString()}`);
  }

  async listMine(scope: EventScope = 'all'): Promise<EventItem[]> {
    const params = new URLSearchParams({ pageSize: String(DEFAULT_PAGE_SIZE) });
    if (scope !== 'all') {
      params.set('scope', scope);
    }
    const response = await this.request<EventListResponse>('GET', `/events/mine?${params.toString()}`);
    return response.items;
  }

  async get(id: string): Promise<EventItem | null> {
    try {
      const response = await this.request<EventResponse>('GET', `/events/${encodeURIComponent(id)}`);
      this.patch(response.event);
      return response.event;
    } catch {
      return null;
    }
  }

  async create(payload: EventPayload): Promise<EventItem> {
    const response = await this.request<EventResponse>('POST', '/events', payload);
    await this.ensureLoaded(true);
    return response.event;
  }

  async update(id: string, payload: EventPayload): Promise<EventItem> {
    const response = await this.request<EventResponse>('PUT', `/events/${encodeURIComponent(id)}`, payload);
    await this.ensureLoaded(true);
    return response.event;
  }

  async remove(id: string): Promise<void> {
    await this.request<{ deleted: boolean }>('DELETE', `/events/${encodeURIComponent(id)}`);
    await this.ensureLoaded(true);
  }

  async toggleAttend(id: string): Promise<EventItem | null> {
    const event = this.events().find((item) => item.id === id);
    const method = event?.isAttending ? 'DELETE' : 'POST';
    try {
      const response = await this.request<EventResponse>(method, `/events/${encodeURIComponent(id)}/attend`);
      this.patch(response.event);
      return response.event;
    } catch (error) {
      this.error.set(this.errorMessage(error));
      return null;
    }
  }

  getById(id: string): EventItem | undefined {
    return this.events().find((event) => event.id === id);
  }

  isMine(id: string): boolean {
    return this.getById(id)?.isMine ?? false;
  }

  isAttending(id: string): boolean {
    return this.getById(id)?.isAttending ?? false;
  }

  private loadCatalog(): Promise<EventListResponse> {
    this.loading.set(true);
    return this.list({ when: 'all' })
      .finally(() => this.loading.set(false));
  }

  private patch(updated: EventItem): void {
    this.events.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined
        ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(await this.readError(response));
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  private async readError(response: Response): Promise<string> {
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) {
        return data.error;
      }
    } catch {
      // respuesta sin JSON
    }
    if (response.status === 401) {
      return 'Inicia sesión para gestionar eventos.';
    }
    return `No pudimos completar la operación (${response.status}).`;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'No pudimos conectar con el servidor de eventos.';
  }
}
