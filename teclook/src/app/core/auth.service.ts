import { Injectable } from '@angular/core';

import { ProfileService, UserProfile } from './profile.service';

const API_BASE = '/api';

interface UserResponse {
  user: UserProfile;
}

interface UsersResponse {
  users: UserProfile[];
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: string;
  roleLabel: string;
  displayName: string;
  sub: string;
  headline?: string;
  bio?: string;
  location?: string;
  company?: string;
  website?: string;
}

/**
 * Sesión real contra la API en Go.
 *
 * La autenticación usa una cookie HttpOnly emitida por el backend. El servicio
 * mantiene además el perfil en `ProfileService` para que la interfaz existente
 * (nav, sidebar, perfil) siga funcionando sin cambios profundos.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private current: UserProfile | null = null;
  private loaded = false;
  private pending: Promise<UserProfile | null> | null = null;

  constructor(private readonly profileService: ProfileService) {}

  get user(): UserProfile | null {
    return this.current ?? this.profileService.profile;
  }

  /** Recupera la sesión actual (una sola vez salvo `force`). */
  me(force = false): Promise<UserProfile | null> {
    if (this.loaded && !force) {
      return Promise.resolve(this.current);
    }
    if (this.pending) {
      return this.pending;
    }
    this.pending = this.fetchMe().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const data = await this.request<UserResponse>('POST', '/auth/login', { email, password });
    this.setUser(data.user);
    return data.user;
  }

  async register(payload: RegisterPayload): Promise<UserProfile> {
    const data = await this.request<UserResponse>('POST', '/auth/register', payload);
    this.setUser(data.user);
    return data.user;
  }

  async logout(): Promise<void> {
    try {
      await this.request<void>('POST', '/auth/logout');
    } finally {
      this.setUser(null);
    }
  }

  async updateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
    const data = await this.request<UserResponse>('PUT', '/profile', patch);
    this.setUser(data.user);
    return data.user;
  }

  async listUsers(search = ''): Promise<UserProfile[]> {
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    const data = await this.request<UsersResponse>('GET', `/users${query}`);
    return data.users ?? [];
  }

  async follow(userId: string): Promise<void> {
    await this.request<{ following: boolean }>('POST', `/users/${encodeURIComponent(userId)}/follow`);
  }

  async unfollow(userId: string): Promise<void> {
    await this.request<{ following: boolean }>('DELETE', `/users/${encodeURIComponent(userId)}/follow`);
  }

  private async fetchMe(): Promise<UserProfile | null> {
    try {
      const response = await fetch(`${API_BASE}/auth/me`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (response.status === 401) {
        this.setUser(null);
        return null;
      }
      if (!response.ok) {
        this.setUser(null);
        return null;
      }
      const data = (await response.json()) as UserResponse;
      this.setUser(data.user ?? null);
      return data.user ?? null;
    } catch {
      // Sin conexión con la API: no hay sesión válida.
      this.setUser(null);
      return null;
    }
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
      throw new Error(await this.errorMessage(response));
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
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
    if (response.status === 401) {
      return 'Inicia sesión para continuar.';
    }
    return `La operación falló (${response.status}).`;
  }

  private setUser(user: UserProfile | null): void {
    this.current = user;
    this.loaded = true;
    if (user) {
      this.profileService.save({ ...user });
      return;
    }
    this.profileService.clear();
  }
}
