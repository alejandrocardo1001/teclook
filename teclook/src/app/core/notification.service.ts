import { Injectable, inject } from '@angular/core';

import { EventService } from './event.service';
import { ProfileService } from './profile.service';
import { IconName } from '../shared/icon/icons';

export type NotificationCategory = 'comment' | 'like' | 'share' | 'follow' | 'system';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  icon: IconName;
  iconSize?: number;
  title: string;
  message: string;
  time: string;
  route?: string;
  read: boolean;
}

const TIME_SLOTS = ['Hace 4 min', 'Hace 18 min', 'Hace 1 h', 'Hace 3 h', 'Hace 6 h', 'Ayer', 'Hace 2 días'];

const PEOPLE = [
  'Valentina Rojas',
  'Andrés López',
  'Nexo Capital',
  'Camila Torres',
  'Diego Salazar',
  'Lorena Vásquez',
  'María Fernanda',
  'Campus Teclook',
  'Hackathon Teclook',
  'Innova & Ventura',
  'Capital Semilla MX',
  'Academia de Ventas',
];

const COMMENTS = [
  'Me encanta cómo enfocaste la propuesta, ¿podemos hablar esta semana?',
  'Muy buen aporte, justo lo que necesitaba leer hoy. Gracias por compartir.',
  'Totalmente de acuerdo. Sumaría una ronda de validación con la comunidad.',
  'Esto le puede interesar a mi red, lo comparto con mi equipo.',
  'Excelente perspectiva, ¿tienes algún material extra para profundizar?',
  'Gran avance. Se nota el trabajo detrás de cada detalle.',
  'Me identifico con lo que cuentas. ¿Cómo resolviste la parte de distribución?',
  'Felicidades por el lanzamiento, se ve muy sólido el proyecto.',
];

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly profileService = inject(ProfileService);
  private readonly eventService = inject(EventService);

  get hasOwnEvents(): boolean {
    return this.eventService.myEvents.length > 0;
  }

  get notifications(): AppNotification[] {
    const read = this.readIds();
    return this.build().map((notification) => ({ ...notification, read: read.has(notification.id) }));
  }

  get unreadCount(): number {
    return this.notifications.filter((notification) => !notification.read).length;
  }

  markRead(id: string): void {
    const ids = this.readIds();
    if (ids.has(id)) {
      return;
    }
    ids.add(id);
    this.writeRead(ids);
  }

  markAllRead(): void {
    const ids = this.readIds();
    for (const notification of this.notifications) {
      ids.add(notification.id);
    }
    this.writeRead(ids);
  }

  private build(): Omit<AppNotification, 'read'>[] {
    const profile = this.profileService.profile;
    if (!profile) {
      return [];
    }

    const profileId = this.profileService.profileId;
    const seed = hashString(profileId);
    const person = (offset: number): string => PEOPLE[(seed + offset) % PEOPLE.length];
    const comment = (offset: number): string => COMMENTS[(seed + offset) % COMMENTS.length];
    const count = (offset: number, min: number, max: number): number =>
      min + ((seed + offset * 37) % (max - min + 1));

    return [
      {
        id: `comment-${profileId}`,
        category: 'comment',
        icon: 'chat',
        title: `${person(0)} comentó tu publicación`,
        message: `“${comment(0)}”`,
        time: TIME_SLOTS[0],
        route: '/feed',
      },
      {
        id: `reply-${profileId}`,
        category: 'comment',
        icon: 'chat',
        title: `${person(1)} respondió a tu comentario`,
        message: `“${comment(1)}”`,
        time: TIME_SLOTS[1],
        route: '/feed',
      },
      {
        id: `like-${profileId}`,
        category: 'like',
        icon: 'like',
        title: `A ${count(2, 6, 48)} personas les gustó tu publicación`,
        message: 'Tu publicación está ganando tracción en la comunidad.',
        time: TIME_SLOTS[2],
        route: '/feed',
      },
      {
        id: `share-${profileId}`,
        category: 'share',
        icon: 'share',
        title: `${person(3)} compartió tu publicación`,
        message: '“Esto le puede interesar a mi red.”',
        time: TIME_SLOTS[3],
        route: '/feed',
      },
      {
        id: `follow-${profileId}`,
        category: 'follow',
        icon: 'users',
        title: `${person(4)} empezó a seguirte`,
        message: 'Visita su perfil y conecta con personas de tu sector.',
        time: TIME_SLOTS[4],
        route: '/profile',
      },
      {
        id: `mention-${profileId}`,
        category: 'comment',
        icon: 'at',
        iconSize: 20,
        title: 'Te mencionaron en un comentario',
        message: `${person(5)} te etiquetó en una conversación sobre ${profile.roleLabel.toLowerCase()}.`,
        time: TIME_SLOTS[5],
        route: '/feed',
      },
      {
        id: `welcome-${profileId}`,
        category: 'system',
        icon: 'bell',
        title: 'Bienvenido a Teclook',
        message: `Hola ${profile.displayName}, tu espacio como ${profile.roleLabel.toLowerCase()} está listo para conectar.`,
        time: TIME_SLOTS[6],
        route: '/profile',
      },
    ];
  }

  private readKey(): string {
    return `teclook_notifications_read_${this.profileService.profileId}`;
  }

  private readIds(): Set<string> {
    try {
      const raw = localStorage.getItem(this.readKey());
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  }

  private writeRead(ids: Set<string>): void {
    try {
      localStorage.setItem(this.readKey(), JSON.stringify([...ids]));
    } catch {
      // sin espacio en localStorage: el estado de lectura vive solo en esta sesión
    }
  }
}
