import { Injectable } from '@angular/core';

export interface ProfileSocial {
  name: string;
  url: string;
}

export interface UserProfile {
  id?: string;
  email?: string;
  role: string;
  roleLabel: string;
  displayName: string;
  sub: string;
  initials: string;
  followers?: number;
  following?: number;
  isFollowing?: boolean;
  headline?: string;
  bio?: string;
  location?: string;
  company?: string;
  website?: string;
  skills?: string[];
  socials?: ProfileSocial[];
}

export const AVATAR_KEY = 'teclook_profile_avatar';
export const COVER_KEY = 'teclook_profile_cover';
export const DEFAULT_PROFILE_ID = 'demo';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly key = 'teclook_profile';

  get profile(): UserProfile | null {
    const raw = localStorage.getItem(this.key);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  get profileId(): string {
    return this.profile?.id?.trim() || DEFAULT_PROFILE_ID;
  }

  save(profile: UserProfile): void {
    const id = profile.id?.trim() || this.profile?.id?.trim() || DEFAULT_PROFILE_ID;
    localStorage.setItem(this.key, JSON.stringify({ ...profile, id }));
  }

  create(profile: UserProfile): UserProfile {
    const created: UserProfile = { ...profile, id: this.createId() };
    localStorage.setItem(this.key, JSON.stringify(created));
    return created;
  }

  createId(): string {
    return `p-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36).slice(-4)}`;
  }

  update(patch: Partial<UserProfile>): UserProfile | null {
    const current = this.profile;
    if (!current) {
      return null;
    }
    const merged: UserProfile = { ...current, ...patch };
    this.save(merged);
    return merged;
  }

  get avatar(): string {
    return localStorage.getItem(AVATAR_KEY) ?? '';
  }

  get cover(): string {
    return localStorage.getItem(COVER_KEY) ?? '';
  }

  setAvatar(dataUrl: string): void {
    this.writeImage(AVATAR_KEY, dataUrl);
  }

  setCover(dataUrl: string): void {
    this.writeImage(COVER_KEY, dataUrl);
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }

  private writeImage(key: string, dataUrl: string): void {
    try {
      localStorage.setItem(key, dataUrl);
    } catch {
      // no hay espacio en localStorage; la imagen se mantiene solo en la sesion actual
    }
  }
}
