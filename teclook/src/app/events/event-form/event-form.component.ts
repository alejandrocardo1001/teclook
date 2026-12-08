import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  EventModality,
  EventPayload,
  EventService,
  fromDateTimeInput,
  toDateTimeInput,
} from '../../core/event.service';
import { AppNavComponent } from '../../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../../layout/app-sidebar/app-sidebar.component';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    IconComponent,
  ],
  templateUrl: './event-form.component.html',
  styleUrl: './event-form.component.css',
})
export class EventFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventService = inject(EventService);

  readonly editingId = signal('');
  readonly saving = signal(false);
  readonly error = signal('');
  readonly returnUrl = signal('/events');
  readonly modalities: EventModality[] = ['Presencial', 'Virtual', 'Híbrido'];
  readonly tiers = ['Partner', 'Patrocinador', 'Colaborador'];
  readonly covers = [0, 1, 2];

  readonly form: FormGroup = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    summary: ['', [Validators.required, Validators.maxLength(260)]],
    description: ['', [Validators.required, Validators.maxLength(5000)]],
    startsAt: ['', Validators.required],
    endsAt: ['', Validators.required],
    modality: ['Presencial' as EventModality, Validators.required],
    location: ['', [Validators.required, Validators.maxLength(160)]],
    address: ['', Validators.maxLength(220)],
    landmark: ['', Validators.maxLength(220)],
    capacity: [0, [Validators.min(0)]],
    coverIndex: [0],
    agenda: this.fb.array([]),
    sponsors: this.fb.array([]),
  });

  get agenda(): FormArray {
    return this.form.get('agenda') as FormArray;
  }

  get sponsors(): FormArray {
    return this.form.get('sponsors') as FormArray;
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const back = params.get('returnUrl');
      if (back && back.startsWith('/')) {
        this.returnUrl.set(back);
      }
    });

    const id = this.route.snapshot.paramMap.get('id') ?? '';
    if (id) {
      this.editingId.set(id);
      void this.load(id);
      return;
    }
    this.setDefaults();
  }

  addAgenda(): void {
    this.agenda.push(this.fb.group({
      time: ['19:00', Validators.required],
      title: ['', [Validators.required, Validators.maxLength(120)]],
      detail: ['', Validators.maxLength(300)],
    }));
  }

  removeAgenda(index: number): void {
    this.agenda.removeAt(index);
  }

  addSponsor(): void {
    this.sponsors.push(this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(120)]],
      tier: ['Patrocinador', Validators.required],
      initials: ['', Validators.maxLength(6)],
    }));
  }

  removeSponsor(index: number): void {
    this.sponsors.removeAt(index);
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Revisa los campos marcados antes de continuar.');
      return;
    }

    const value = this.form.value;
    const startsAt = fromDateTimeInput(String(value.startsAt ?? ''));
    const endsAt = fromDateTimeInput(String(value.endsAt ?? ''));
    if (!startsAt || !endsAt || endsAt < startsAt) {
      this.error.set('La hora de fin debe ser posterior a la de inicio.');
      return;
    }

    const payload: EventPayload = {
      title: String(value.title ?? '').trim(),
      summary: String(value.summary ?? '').trim(),
      description: String(value.description ?? '').trim(),
      startsAt,
      endsAt,
      modality: value.modality as EventModality,
      location: String(value.location ?? '').trim(),
      address: String(value.address ?? '').trim(),
      landmark: String(value.landmark ?? '').trim(),
      capacity: Number(value.capacity ?? 0),
      coverIndex: Number(value.coverIndex ?? 0),
      agenda: (value.agenda ?? []).map((item: { time?: unknown; title?: unknown; detail?: unknown }) => ({
        time: String(item?.time ?? '').trim(),
        title: String(item?.title ?? '').trim(),
        detail: String(item?.detail ?? '').trim(),
      })),
      sponsors: (value.sponsors ?? []).map((item: { name?: unknown; tier?: unknown; initials?: unknown }) => ({
        name: String(item?.name ?? '').trim(),
        tier: String(item?.tier ?? 'Patrocinador') as 'Partner' | 'Patrocinador' | 'Colaborador',
        initials: String(item?.initials ?? '').trim(),
      })),
    };

    this.saving.set(true);
    this.error.set('');
    try {
      const saved = this.editingId()
        ? await this.eventService.update(this.editingId(), payload)
        : await this.eventService.create(payload);
      await this.router.navigate(['/events', saved.id], {
        queryParams: { returnUrl: this.returnUrl() },
      });
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos guardar el evento.');
    } finally {
      this.saving.set(false);
    }
  }

  private setDefaults(): void {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(18, 0, 0, 0);
    const end = new Date(tomorrow);
    end.setHours(21, 0, 0, 0);
    this.form.patchValue({
      startsAt: toDateTimeInput(tomorrow.getTime()),
      endsAt: toDateTimeInput(end.getTime()),
      modality: 'Presencial' as EventModality,
    });
    this.addAgenda();
  }

  private async load(id: string): Promise<void> {
    const event = await this.eventService.get(id);
    if (!event) {
      this.error.set('No encontramos este evento.');
      return;
    }
    if (!event.isMine) {
      await this.router.navigate(['/events', id]);
      return;
    }
    this.form.patchValue({
      title: event.title,
      summary: event.summary,
      description: event.description,
      startsAt: toDateTimeInput(event.startsAt),
      endsAt: toDateTimeInput(event.endsAt),
      modality: event.modality,
      location: event.location,
      address: event.address,
      landmark: event.landmark,
      capacity: event.capacity,
      coverIndex: event.coverIndex,
    });
    event.agenda.forEach((step) => {
      this.agenda.push(this.fb.group({
        time: [step.time, Validators.required],
        title: [step.title, Validators.required],
        detail: [step.detail],
      }));
    });
    event.sponsors.forEach((sponsor) => {
      this.sponsors.push(this.fb.group({
        name: [sponsor.name, Validators.required],
        tier: [sponsor.tier, Validators.required],
        initials: [sponsor.initials],
      }));
    });
    if (!this.agenda.length) {
      this.addAgenda();
    }
  }
}
