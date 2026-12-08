import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  EventItem,
  EventModality,
  EventService,
} from '../../core/event.service';
import { AppNavComponent } from '../../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../../layout/app-sidebar/app-sidebar.component';
import { EventCardComponent } from '../../shared/event-card/event-card.component';
import { IconComponent } from '../../shared/icon/icon.component';

type WhenFilter = 'all' | 'upcoming' | 'past';
type SortFilter = 'date' | 'popular';

@Component({
  selector: 'app-events-catalog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    EventCardComponent,
    IconComponent,
  ],
  templateUrl: './events-catalog.component.html',
  styleUrl: './events-catalog.component.css',
})
export class EventsCatalogComponent implements OnInit {
  private readonly eventService = inject(EventService);
  private readonly route = inject(ActivatedRoute);

  readonly query = signal('');
  readonly modality = signal<EventModality | ''>('');
  readonly when = signal<WhenFilter>('all');
  readonly sort = signal<SortFilter>('date');
  readonly busyId = signal('');

  readonly modalities: EventModality[] = ['Presencial', 'Virtual', 'Híbrido'];
  readonly whenOptions: { key: WhenFilter; label: string }[] = [
    { key: 'all', label: 'Todos' },
    { key: 'upcoming', label: 'Próximos' },
    { key: 'past', label: 'Finalizados' },
  ];

  readonly allEvents = this.eventService.events;
  readonly loading = this.eventService.loading;
  readonly error = this.eventService.error;

  readonly filteredEvents = computed<EventItem[]>(() => {
    const term = this.query().trim().toLocaleLowerCase('es');
    const modality = this.modality();
    const when = this.when();
    const now = Date.now();

    const items = this.allEvents().filter((event) => {
      if (modality && event.modality !== modality) {
        return false;
      }
      if (when === 'upcoming' && event.startsAt < now) {
        return false;
      }
      if (when === 'past' && event.startsAt >= now) {
        return false;
      }
      if (!term) {
        return true;
      }
      const haystack = [
        event.title,
        event.summary,
        event.location,
        event.ownerName,
        ...event.sponsors.map((sponsor) => sponsor.name),
      ]
        .join(' ')
        .toLocaleLowerCase('es');
      return haystack.includes(term);
    });

    const sorted = [...items];
    if (this.sort() === 'popular') {
      sorted.sort((a, b) => b.attendeeCount - a.attendeeCount || a.startsAt - b.startsAt);
    } else {
      sorted.sort((a, b) => a.startsAt - b.startsAt);
    }
    return sorted;
  });


  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.query.set(params.get('q') ?? '');
    });
    void this.eventService.ensureLoaded();
  }

  setWhen(value: WhenFilter): void {
    this.when.set(value);
  }

  clearFilters(): void {
    this.query.set('');
    this.modality.set('');
    this.when.set('all');
    this.sort.set('date');
  }

  async toggleAttend(event: EventItem): Promise<void> {
    this.busyId.set(event.id);
    await this.eventService.toggleAttend(event.id);
    this.busyId.set('');
  }

  retry(): void {
    void this.eventService.ensureLoaded(true);
  }
}
