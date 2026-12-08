import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { NotificationService, AppNotification } from '../../core/notification.service';
import { AuthService } from '../../core/auth.service';
import { ProfileService, UserProfile } from '../../core/profile.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { IconName } from '../../shared/icon/icons';

interface NavItem {
  label: string;
  route?: string;
  icon: IconName;
  tooltip: string;
}

const AVATAR_KEY = 'teclook_profile_avatar';

@Component({
  selector: 'app-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './app-nav.component.html',
  styleUrl: './app-nav.component.css',
})
export class AppNavComponent {
  private readonly profileService = inject(ProfileService);
  private readonly auth = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  menuOpen = false;
  notificationsOpen = false;
  notifications: AppNotification[] = [];
  unreadCount = 0;
  hasOwnEvents = false;

  constructor() {
    this.refreshNotifications();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const inside = this.host.nativeElement.contains(event.target as Node);
    if (!inside) {
      this.menuOpen = false;
      this.notificationsOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menuOpen = false;
    this.notificationsOpen = false;
  }

  get profile(): UserProfile | null {
    return this.profileService.profile;
  }

  get avatar(): string {
    return localStorage.getItem(AVATAR_KEY) ?? '';
  }

  searchEvents(event: Event): void {
    const term = (event.target as HTMLInputElement).value.trim();
    void this.router.navigate(['/events'], {
      queryParams: term ? { q: term } : {},
    });
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) {
      this.notificationsOpen = false;
    }
  }

  closeMenu(): void {
    this.menuOpen = false;
  }

  toggleNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;
    this.menuOpen = false;
    if (this.notificationsOpen) {
      this.refreshNotifications();
    }
  }

  closeNotifications(): void {
    this.notificationsOpen = false;
  }

  markAllRead(): void {
    this.notificationService.markAllRead();
    this.refreshNotifications();
  }

  openNotification(notification: AppNotification): void {
    this.notificationService.markRead(notification.id);
    this.notificationsOpen = false;
    this.refreshNotifications();
    if (notification.route) {
      this.router.navigate([notification.route]);
    }
  }

  private refreshNotifications(): void {
    this.notifications = this.notificationService.notifications;
    this.unreadCount = this.notifications.filter((notification) => !notification.read).length;
    this.hasOwnEvents = this.notificationService.hasOwnEvents;
  }

  async logout(): Promise<void> {
    this.menuOpen = false;
    try {
      await this.auth.logout();
    } finally {
      this.profileService.clear();
      await this.router.navigate(['/auth/login']);
    }
  }

  readonly items: NavItem[] = [
    {
      label: 'Inicio',
      route: '/feed',
      icon: 'home',
      tooltip: 'Inicio',
    },
    {
      label: 'Notificaciones',
      icon: 'bell',
      tooltip: 'Notificaciones',
    },
    {
      label: 'Capital financiero',
      icon: 'money',
      tooltip: 'Capital financiero',
    },
    {
      label: 'Talento',
      icon: 'users',
      tooltip: 'Talento',
    },
  ];
}
