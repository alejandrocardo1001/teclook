import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  EventItem,
  EventService,
  formatEventDate,
  formatEventLongDate,
  formatEventSchedule,
  formatEventTime,
} from '../core/event.service';
import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { IconComponent } from '../shared/icon/icon.component';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    IconComponent,
  ],
  templateUrl: './event-detail.component.html',
  styleUrl: './event-detail.component.css',
})
export class EventDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventService = inject(EventService);

  readonly event = signal<EventItem | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly returnUrl = signal('/events');

  readonly isAttending = computed(() => this.event()?.isAttending ?? false);
  readonly isMine = computed(() => this.event()?.isMine ?? false);
  readonly isPast = computed(() => (this.event()?.startsAt ?? 0) < Date.now());
  readonly backLabel = computed(() => {
    switch (this.returnUrl()) {
      case '/events/mine':
        return 'Volver a mis eventos';
      case '/profile':
        return 'Volver a mis eventos del perfil';
      default:
        return 'Volver al catálogo';
    }
  });
  readonly backRoute = computed(() => [this.returnUrl()]);
  readonly backParams = computed(() => (this.returnUrl() === '/profile' ? { tab: 'events' } : {}));

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const back = params.get('returnUrl');
      if (back && back.startsWith('/')) {
        this.returnUrl.set(back);
      }
    });
    this.route.paramMap.subscribe((params) => {
      void this.load(params.get('id') ?? '');
    });
  }

  date(timestamp: number): string {
    return formatEventDate(timestamp);
  }

  longDate(timestamp: number): string {
    return formatEventLongDate(timestamp);
  }

  time(timestamp: number): string {
    return formatEventTime(timestamp);
  }

  schedule(start: number, end: number): string {
    return formatEventSchedule(start, end);
  }

  async toggleAttend(): Promise<void> {
    const event = this.event();
    if (!event || this.busy()) {
      return;
    }
    this.busy.set(true);
    const updated = await this.eventService.toggleAttend(event.id);
    if (updated) {
      this.event.set(updated);
    } else {
      this.error.set(this.eventService.error());
    }
    this.busy.set(false);
  }

  async removeEvent(): Promise<void> {
    const event = this.event();
    if (!event || !window.confirm(`¿Eliminar el evento «${event.title}»? Esta acción no se puede deshacer.`)) {
      return;
    }
    this.busy.set(true);
    await this.eventService.remove(event.id);
    this.busy.set(false);
    await this.router.navigate(['/events']);
  }

  goBack(): void {
    void this.router.navigate(this.backRoute(), { queryParams: this.backParams() });
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    const cached = this.eventService.getById(id);
    if (cached) {
      this.event.set(cached);
    }
    const event = await this.eventService.get(id);
    this.event.set(event);
    if (!event) {
      this.error.set('El evento que buscas no existe o fue eliminado.');
    }
    this.loading.set(false);
  }
}
