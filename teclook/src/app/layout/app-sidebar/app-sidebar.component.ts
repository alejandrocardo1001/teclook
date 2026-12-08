import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { EventService } from '../../core/event.service';
import { MessagingService } from '../../core/messaging.service';
import { ProfileService, UserProfile } from '../../core/profile.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { IconName } from '../../shared/icon/icons';

const AVATAR_KEY = 'teclook_profile_avatar';

type SideBadge = 'events' | 'messages';

interface SideItem {
  label: string;
  badge?: string;
  badgeKey?: SideBadge;
  route?: string;
  icon: IconName;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './app-sidebar.component.html',
  styleUrl: './app-sidebar.component.css',
})
export class AppSidebarComponent {
  readonly mainItems: SideItem[] = [
    {
      label: 'Eventos',
      badgeKey: 'events',
      route: '/events',
      icon: 'calendar',
    },
    {
      label: 'Mensajes',
      badgeKey: 'messages',
      route: '/mensajes',
      icon: 'chat',
    },
    {
      label: 'Noticias',
      icon: 'news',
    },
    {
      label: 'Fundadores',
      icon: 'users',
    },
    {
      label: 'Portal de inversionistas',
      icon: 'chart-bars',
    },
    {
      label: 'Mini marketplace',
      icon: 'store',
    },
  ];

  readonly supportItems: SideItem[] = [
    {
      label: 'Configuraciones',
      icon: 'gear',
    },
    {
      label: 'Soporte técnico',
      icon: 'wrench',
    },
  ];

  constructor(
    private readonly profileService: ProfileService,
    private readonly messaging: MessagingService,
    private readonly eventService: EventService,
  ) {
    void this.messaging.refreshUnread();
    void this.eventService.ensureLoaded();
  }

  get unreadMessages(): number {
    return this.messaging.unread();
  }

  badgeFor(item: SideItem): string {
    switch (item.badgeKey) {
      case 'events':
        return this.formatBadge(this.eventService.upcomingCount());
      case 'messages':
        return this.formatBadge(this.unreadMessages);
      default:
        return item.badge ?? '';
    }
  }

  private formatBadge(value: number): string {
    if (value <= 0) {
      return '';
    }
    return value > 9 ? '9+' : String(value);
  }

  get profile(): UserProfile {
    const p = this.profileService.profile;
    if (p) {
      return p;
    }
    return { role: '', roleLabel: 'Explora la red', displayName: 'Invitado', sub: 'Teclook', initials: 'T' };
  }

  get avatar(): string {
    return localStorage.getItem(AVATAR_KEY) ?? '';
  }
}