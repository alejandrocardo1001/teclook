import { Component, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { DatePickerComponent } from '../shared/date-picker/date-picker.component';
import { IconComponent } from '../shared/icon/icon.component';
import { IconName } from '../shared/icon/icons';
import {
  ChannelPoint,
  DateRange,
  EventMetricRow,
  EventMetricsService,
  FunnelStage,
  MonthPoint,
  PeriodKey,
  PeriodOption,
  SourcePoint,
  Totals,
} from '../core/event-metrics.service';

type SortKey = 'title' | 'revenue' | 'marginPct' | 'attendees' | 'occupancy' | 'nps';

interface Bar {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
  target: number;
  targetY: number;
}

interface KpiCard {
  label: string;
  value: string;
  delta: number | null;
  deltaUnit: '%' | 'pts';
  deltaLabel: string;
  hint: string;
  spark: number[];
  tone: 'up' | 'down' | 'neutral';
}

const CHART_WIDTH = 960;
const CHART_HEIGHT = 300;
const PAD_LEFT = 58;
const PAD_RIGHT = 20;
const PAD_TOP = 22;
const PAD_BOTTOM = 46;

@Component({
  selector: 'app-events-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    DatePickerComponent,
    IconComponent,
  ],
  templateUrl: './events-dashboard.component.html',
  styleUrl: './events-dashboard.component.css',
})
export class EventsDashboardComponent {
  private readonly metrics = inject(EventMetricsService);
  private readonly fb = inject(FormBuilder);

  readonly chartWidth = CHART_WIDTH;
  readonly chartHeight = CHART_HEIGHT;

  selectedKey: PeriodKey = 'trimestre';
  range: DateRange;
  draftFrom: string;
  draftTo: string;

  sortKey: SortKey = 'revenue';
  sortDir: 'asc' | 'desc' = 'desc';

  modalOpen = false;

  readonly eventForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    isoDate: ['', Validators.required],
    location: ['', [Validators.maxLength(60)]],
    modality: ['Presencial' as 'Presencial' | 'Virtual' | 'Híbrido'],
    attendees: [0, [Validators.min(0), Validators.max(100000)]],
    capacity: [0, [Validators.min(0), Validators.max(100000)]],
    registrations: [0, [Validators.min(0), Validators.max(100000)]],
    tickets: [0, [Validators.min(0)]],
    sponsors: [0, [Validators.min(0)]],
    workshops: [0, [Validators.min(0)]],
    experiences: [0, [Validators.min(0)]],
    cost: [0, [Validators.min(0)]],
    nps: [0, [Validators.min(-100), Validators.max(100)]],
    rating: [4.5, [Validators.min(0), Validators.max(5)]],
    leads: [0, [Validators.min(0)]],
  });

  constructor() {
    const stored = this.readStoredRange();
    if (stored) {
      this.range = stored;
      this.draftFrom = stored.from;
      this.draftTo = stored.to;
      const match = this.presets.find(
        (preset) => preset.range.from === stored.from && preset.range.to === stored.to,
      );
      this.selectedKey = match ? match.key : 'personalizado';
      return;
    }

    const preset = this.presets[0];
    this.range = { ...preset.range };
    this.draftFrom = this.range.from;
    this.draftTo = this.range.to;
  }

  get profileName(): string {
    return this.metrics.profileName;
  }

  get presets(): PeriodOption[] {
    return this.metrics.presets;
  }

  get months(): string[] {
    return this.metrics.monthsBetween(this.range.from, this.range.to);
  }

  get periodLabel(): string {
    if (this.selectedKey === 'personalizado') {
      return 'Rango personalizado';
    }
    return this.presets.find((preset) => preset.key === this.selectedKey)?.label ?? 'Periodo';
  }

  get totals(): Totals {
    return this.metrics.totals(this.months);
  }

  get previous(): Totals {
    return this.metrics.previousTotals(this.months);
  }

  get monthPoints(): MonthPoint[] {
    return this.metrics.monthly(this.months);
  }

  get rows(): EventMetricRow[] {
    const rows = this.metrics.rows(this.months);
    const dir = this.sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (this.sortKey === 'title') {
        return a.title.localeCompare(b.title) * dir;
      }
      return (a[this.sortKey] - b[this.sortKey]) * dir;
    });
  }

  get sources(): SourcePoint[] {
    return this.metrics.sources(this.months);
  }

  get channels(): ChannelPoint[] {
    return this.metrics.channels(this.months);
  }

  get funnel(): FunnelStage[] {
    return this.metrics.funnel(this.months);
  }

  get rangeLabel(): string {
    return `${this.readableDate(this.range.from)} – ${this.readableDate(this.range.to)}`;
  }

  get kpis(): KpiCard[] {
    const totals = this.totals;
    const previous = this.previous;
    const months = this.monthPoints;

    return [
      {
        label: 'Ingresos brutos',
        value: this.currency(totals.revenue),
        delta: this.delta(totals.revenue, previous.revenue),
        deltaUnit: '%',
        deltaLabel: 'vs. periodo anterior',
        hint: `Objetivo del periodo: ${this.currency(this.targetTotal())}`,
        spark: months.map((month) => month.revenue),
        tone: this.tone(totals.revenue, previous.revenue),
      },
      {
        label: 'Margen bruto',
        value: this.currency(totals.margin),
        delta: totals.marginPct - previous.marginPct,
        deltaUnit: 'pts',
        deltaLabel: 'de margen',
        hint: `${this.percent(totals.marginPct)} de margen sobre ${this.currency(totals.revenue)}`,
        spark: months.map((month) => month.revenue - month.cost),
        tone: this.tone(totals.marginPct, previous.marginPct),
      },
      {
        label: 'Asistentes',
        value: this.number(totals.attendees),
        delta: this.delta(totals.attendees, previous.attendees),
        deltaUnit: '%',
        deltaLabel: 'vs. periodo anterior',
        hint: `Ocupación media ${this.percent(totals.occupancy)} sobre ${this.number(totals.capacity)} plazas`,
        spark: months.map((month) => month.attendees),
        tone: this.tone(totals.attendees, previous.attendees),
      },
      {
        label: 'Ticket medio',
        value: this.currency(totals.avgTicket),
        delta: this.delta(totals.avgTicket, previous.avgTicket),
        deltaUnit: '%',
        deltaLabel: 'vs. periodo anterior',
        hint: `${this.currency(months.reduce((sum, month) => sum + month.tickets, 0))} en tickets emitidos`,
        spark: months.map((month) => (month.attendees ? month.tickets / month.attendees : 0)),
        tone: this.tone(totals.avgTicket, previous.avgTicket),
      },
      {
        label: 'Costo por asistente',
        value: this.currency(totals.costPerAttendee),
        delta: this.delta(totals.costPerAttendee, previous.costPerAttendee),
        deltaUnit: '%',
        deltaLabel: 'de costo (menos es mejor)',
        hint: `Costo total ${this.currency(totals.cost)} en ${totals.hours} horas de equipo`,
        spark: months.map((month) => (month.attendees ? month.cost / month.attendees : 0)),
        tone: this.tone(previous.costPerAttendee, totals.costPerAttendee),
      },
      {
        label: 'Tasa de asistencia',
        value: this.percent(totals.showUpRate),
        delta: totals.showUpRate - previous.showUpRate,
        deltaUnit: 'pts',
        deltaLabel: 'sobre el periodo anterior',
        hint: `${this.number(totals.registrations)} registros sobre ${this.number(this.funnel[0]?.value ?? 0)} visitas`,
        spark: months.map((month) => (month.registrations ? (month.attendees / month.registrations) * 100 : 0)),
        tone: this.tone(totals.showUpRate, previous.showUpRate),
      },
      {
        label: 'NPS',
        value: this.number(Math.round(totals.nps)),
        delta: totals.nps - previous.nps,
        deltaUnit: 'pts',
        deltaLabel: 'sobre el periodo anterior',
        hint: `Satisfacción media ${totals.rating.toFixed(1)} de 5`,
        spark: months.map((month) => month.nps),
        tone: this.tone(totals.nps, previous.nps),
      },
      {
        label: 'Leads generados',
        value: this.number(totals.leads),
        delta: this.delta(totals.leads, previous.leads),
        deltaUnit: '%',
        deltaLabel: 'vs. periodo anterior',
        hint: `${this.currency(totals.revenuePerHour)} de ingreso por hora de equipo`,
        spark: months.map((month) => month.leads),
        tone: this.tone(totals.leads, previous.leads),
      },
    ];
  }

  get bars(): Bar[] {
    const months = this.monthPoints;
    const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const maxRevenue = Math.max(...months.map((month) => Math.max(month.revenue, month.target)), 1);
    const slot = plotWidth / Math.max(months.length, 1);
    const barWidth = Math.min(46, slot * 0.52);

    return months.map((month, index) => {
      const height = (month.revenue / maxRevenue) * plotHeight;
      const targetHeight = (month.target / maxRevenue) * plotHeight;
      return {
        label: month.label,
        x: PAD_LEFT + slot * index + (slot - barWidth) / 2,
        y: PAD_TOP + plotHeight - height,
        w: barWidth,
        h: height,
        value: month.revenue,
        target: month.target,
        targetY: PAD_TOP + plotHeight - targetHeight,
      };
    });
  }

  get attendeePath(): string {
    const months = this.monthPoints;
    if (!months.length) {
      return '';
    }
    const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const max = Math.max(...months.map((month) => month.attendees), 1);
    const slot = plotWidth / months.length;
    return months
      .map((month, index) => {
        const x = PAD_LEFT + slot * index + slot / 2;
        const y = PAD_TOP + plotHeight - (month.attendees / max) * plotHeight;
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  get attendeePoints(): { x: number; y: number; value: number }[] {
    const months = this.monthPoints;
    if (!months.length) {
      return [];
    }
    const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const max = Math.max(...months.map((month) => month.attendees), 1);
    const slot = plotWidth / months.length;
    return months.map((month, index) => ({
      x: PAD_LEFT + slot * index + slot / 2,
      y: PAD_TOP + plotHeight - (month.attendees / max) * plotHeight,
      value: month.attendees,
    }));
  }

  get donutSegments(): { key: string; dash: string; offset: number; color: string }[] {
    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const sources = this.sources;
    let acc = 0;
    const colors = ['#db6923', '#e7a06a', '#8f4b1c', '#efecea'];
    return sources.map((source, index) => {
      const length = (source.share / 100) * circumference;
      const visible = Math.max(length - 2, 0);
      const segment = {
        key: source.key,
        dash: `${visible.toFixed(2)} ${(circumference - visible).toFixed(2)}`,
        offset: -acc,
        color: colors[index % colors.length],
      };
      acc += length;
      return segment;
    });
  }

  get targetProgress(): number {
    const target = this.targetTotal();
    return target ? Math.min((this.totals.revenue / target) * 100, 100) : 0;
  }

  get funnelMax(): number {
    return this.funnel[0]?.value || 1;
  }

  funnelWidth(value: number): number {
    const ratio = this.funnelMax ? value / this.funnelMax : 0;
    return Math.max(Math.pow(ratio, 0.35) * 100, 4);
  }

  get maxChannelRegistrations(): number {
    return Math.max(...this.channels.map((channel) => channel.registrations), 1);
  }

  get bestEvent(): EventMetricRow | null {
    const rows = this.rows;
    return rows.length ? rows.reduce((best, row) => (row.revenue > best.revenue ? row : best)) : null;
  }

  get canApplyRange(): boolean {
    return !!this.draftFrom && !!this.draftTo && this.draftFrom <= this.draftTo;
  }

  selectPreset(preset: PeriodOption): void {
    this.selectedKey = preset.key;
    this.range = { ...preset.range };
    this.draftFrom = this.range.from;
    this.draftTo = this.range.to;
    this.persistRange();
  }

  applyRange(): void {
    if (!this.canApplyRange) {
      return;
    }
    this.selectedKey = 'personalizado';
    this.range = { from: this.draftFrom, to: this.draftTo };
    this.persistRange();
  }

  resetRange(): void {
    const preset = this.presets[0];
    this.selectPreset(preset);
  }

  private rangeStorageKey(): string {
    return `teclook_metrics_range_${this.metrics.profileId}`;
  }

  private persistRange(): void {
    try {
      localStorage.setItem(this.rangeStorageKey(), JSON.stringify(this.range));
    } catch {
      // sin espacio en localStorage: el rango vive solo en esta sesión
    }
  }

  private readStoredRange(): DateRange | null {
    try {
      const raw = localStorage.getItem(this.rangeStorageKey());
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as DateRange;
      if (!parsed?.from || !parsed?.to || parsed.from > parsed.to) {
        return null;
      }
      return { from: parsed.from, to: parsed.to };
    } catch {
      return null;
    }
  }

  openModal(): void {
    this.eventForm.reset({
      title: '',
      isoDate: this.range.to,
      location: '',
      modality: 'Presencial',
      attendees: 0,
      capacity: 0,
      registrations: 0,
      tickets: 0,
      sponsors: 0,
      workshops: 0,
      experiences: 0,
      cost: 0,
      nps: 0,
      rating: 4.5,
      leads: 0,
    });
    this.modalOpen = true;
  }

  closeModal(): void {
    this.modalOpen = false;
  }

  saveEvent(): void {
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }
    this.metrics.addEvent(this.eventForm.getRawValue());
    this.modalOpen = false;

    const isoDate = this.eventForm.controls.isoDate.value;
    if (isoDate && (isoDate < this.range.from || isoDate > this.range.to)) {
      this.draftFrom = isoDate < this.range.from ? isoDate : this.range.from;
      this.draftTo = isoDate > this.range.to ? isoDate : this.range.to;
      this.range = { from: this.draftFrom, to: this.draftTo };
      this.selectedKey = 'personalizado';
    }
    this.persistRange();
  }

  onEventDate(iso: string): void {
    this.eventForm.controls.isoDate.setValue(iso);
    this.eventForm.controls.isoDate.markAsTouched();
  }

  removeEvent(row: EventMetricRow): void {
    this.metrics.removeEvent(row.id);
  }

  setPeriod(period: PeriodKey): void {
    this.selectedKey = period;
  }

  sortBy(key: SortKey): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
      return;
    }
    this.sortKey = key;
    this.sortDir = key === 'title' ? 'asc' : 'desc';
  }

  sortIcon(key: SortKey): IconName | null {
    if (this.sortKey !== key) {
      return null;
    }
    return this.sortDir === 'asc' ? 'chevron-up' : 'chevron-down';
  }

  sparkPath(values: number[]): string {
    if (values.length < 2) {
      return '';
    }
    const w = 104;
    const h = 30;
    const max = Math.max(...values);
    const min = Math.min(...values);
    const span = max - min || 1;
    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * w;
        const y = h - ((value - min) / span) * (h - 4) - 2;
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  targetTotal(): number {
    return this.monthPoints.reduce((sum, month) => sum + month.target, 0);
  }

  currency(value: number): string {
    return `€${Math.round(value).toLocaleString('es-ES')}`;
  }

  number(value: number): string {
    return Math.round(value).toLocaleString('es-ES');
  }

  percent(value: number): string {
    return `${value.toFixed(1)}%`;
  }

  readableDate(value: string): string {
    if (!value) {
      return '';
    }
    const [year, month, day] = value.split('-');
    const label = this.monthLabel(Number(month));
    return `${Number(day)} ${label} ${year}`;
  }

  private monthLabel(month: number): string {
    const labels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return labels[month - 1] ?? '';
  }

  delta(current: number, previous: number): number | null {
    if (!previous) {
      return null;
    }
    return ((current - previous) / previous) * 100;
  }

  private tone(current: number, previous: number): 'up' | 'down' | 'neutral' {
    const diff = current - previous;
    if (Math.abs(diff) < 0.0001) {
      return 'neutral';
    }
    return diff > 0 ? 'up' : 'down';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.modalOpen) {
      this.closeModal();
    }
  }
}
