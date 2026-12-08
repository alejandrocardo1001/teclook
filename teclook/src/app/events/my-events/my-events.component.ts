import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { EventItem, EventService } from '../../core/event.service';
import { AppNavComponent } from '../../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../../layout/app-sidebar/app-sidebar.component';
import { EventCardComponent } from '../../shared/event-card/event-card.component';
import { IconComponent } from '../../shared/icon/icon.component';

type MyTab = 'all' | 'created' | 'attending';
type WhenFilter = 'all' | 'upcoming' | 'past';

@Component({
  selector: 'app-my-events',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    EventCardComponent,
    IconComponent,
  ],
  templateUrl: './my-events.component.html',
  styleUrl: './my-events.component.css',
})
export class MyEventsComponent implements OnInit {
  private readonly eventService = inject(EventService);

  readonly tab = signal<MyTab>('all');
  readonly when = signal<WhenFilter>('all');

  readonly tabs: { key: MyTab; label: string }[] = [
    { key: 'all', label: 'Todos los míos' },
    { key: 'created', label: 'Organizo' },
    { key: 'attending', label: 'Asistiré' },
  ];

  readonly whenOptions: { key: WhenFilter; label: string }[] = [
    { key: 'all', label: 'Todas las fechas' },
    { key: 'upcoming', label: 'Próximos' },
    { key: 'past', label: 'Finalizados' },
  ];

  readonly loading = this.eventService.loading;
  readonly error = this.eventService.error;
  readonly created = this.eventService.myEvents;
  readonly attending = this.eventService.attendingEvents;
  readonly mine = this.eventService.mine;

  readonly upcoming = computed(() => this.mine().filter((event) => event.startsAt >= Date.now()).length);
  readonly attendeeTotal = computed(() => this.created().reduce((sum, event) => sum + event.attendeeCount, 0));

  readonly visibleEvents = computed<EventItem[]>(() => {
    const now = Date.now();
    let items: EventItem[];
    switch (this.tab()) {
      case 'created':
        items = this.created();
        break;
      case 'attending':
        items = this.attending();
        break;
      default:
        items = this.mine();
    }
    if (this.when() === 'upcoming') {
      items = items.filter((event) => event.startsAt >= now);
    } else if (this.when() === 'past') {
      items = items.filter((event) => event.startsAt < now);
    }
    return [...items].sort((a, b) => a.startsAt - b.startsAt);
  });

  ngOnInit(): void {
    void this.eventService.ensureLoaded();
  }

  setTab(value: MyTab): void {
    this.tab.set(value);
  }

  tabSeleccionado(value: MyTab): boolean {
    return this.tab() === value;
  }

  setWhen(value: WhenFilter): void {
    this.when.set(value);
  }

  whenSeleccionado(value: WhenFilter): boolean {
    return this.when() === value;
  }

  async toggleAttend(event: EventItem): Promise<void> {
    await this.eventService.toggleAttend(event.id);
  }

  retry(): void {
    void this.eventService.ensureLoaded(true);
  }
}
