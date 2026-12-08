import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  EventItem,
  formatEventDate,
  formatEventSchedule,
  formatEventTime,
} from '../../core/event.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-event-card',
  standalone: true,
  imports: [RouterLink, IconComponent],
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
})
export class EventCardComponent {
  @Input({ required: true }) event!: EventItem;
  @Input() compact = false;
  @Input() returnUrl = '/events';

  @Output() readonly attend = new EventEmitter<EventItem>();

  get cover(): number {
    return this.event?.coverIndex ?? 0;
  }

  get isPast(): boolean {
    return !!this.event && this.event.startsAt < Date.now();
  }

  date(timestamp: number): string {
    return formatEventDate(timestamp);
  }

  time(timestamp: number): string {
    return formatEventTime(timestamp);
  }

  schedule(start: number, end: number): string {
    return formatEventSchedule(start, end);
  }
}
