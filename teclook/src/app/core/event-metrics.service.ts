import { Injectable, inject } from '@angular/core';

import { ProfileService } from './profile.service';

export type PeriodKey = 'trimestre' | 'semestre' | 'anio' | 'personalizado';

export interface DateRange {
  from: string;
  to: string;
}

export interface PeriodOption {
  key: PeriodKey;
  label: string;
  range: DateRange;
}

export interface RawEvent {
  id: string;
  title: string;
  date: string;
  isoDate: string;
  month: string;
  location: string;
  modality: 'Presencial' | 'Virtual' | 'Híbrido';
  registrations: number;
  attendees: number;
  capacity: number;
  checkins: number;
  tickets: number;
  sponsors: number;
  workshops: number;
  experiences: number;
  cost: number;
  nps: number;
  rating: number;
  leads: number;
  hours: number;
  custom?: boolean;
}

export interface EventMetricRow extends RawEvent {
  revenue: number;
  margin: number;
  marginPct: number;
  avgTicket: number;
  costPerAttendee: number;
  occupancy: number;
  showUpRate: number;
  revenuePerHour: number;
}

export interface MonthPoint {
  key: string;
  label: string;
  revenue: number;
  cost: number;
  attendees: number;
  registrations: number;
  target: number;
  tickets: number;
  leads: number;
  hours: number;
  nps: number;
}

export interface SourcePoint {
  key: string;
  label: string;
  amount: number;
  share: number;
}

export interface ChannelPoint {
  key: string;
  label: string;
  registrations: number;
  cost: number;
  cpa: number;
  share: number;
}

export interface FunnelStage {
  label: string;
  value: number;
  conversion: number;
}

export interface Totals {
  revenue: number;
  cost: number;
  margin: number;
  marginPct: number;
  attendees: number;
  registrations: number;
  capacity: number;
  occupancy: number;
  avgTicket: number;
  costPerAttendee: number;
  nps: number;
  rating: number;
  leads: number;
  hours: number;
  showUpRate: number;
  revenuePerHour: number;
  events: number;
}

export interface NewEventInput {
  title: string;
  isoDate: string;
  location: string;
  modality: 'Presencial' | 'Virtual' | 'Híbrido';
  attendees: number;
  capacity: number;
  registrations: number;
  tickets: number;
  sponsors: number;
  workshops: number;
  experiences: number;
  cost: number;
  nps: number;
  rating: number;
  leads: number;
}

const MONTH_LABELS: Record<string, string> = {
  '01': 'Ene',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Abr',
  '05': 'May',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Ago',
  '09': 'Sep',
  '10': 'Oct',
  '11': 'Nov',
  '12': 'Dic',
};

const MONTHS_IN_YEAR = [
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '07',
  '08',
  '09',
  '10',
  '11',
  '12',
];

const CURATED_EVENTS: RawEvent[] = [
  {
    id: 'tech-meetup-q1',
    title: 'Tech Meetup Q1',
    date: '22 Ene 2026',
    isoDate: '2026-01-22',
    month: '2026-01',
    location: 'Remoto',
    modality: 'Virtual',
    registrations: 310,
    attendees: 96,
    capacity: 250,
    checkins: 89,
    tickets: 2880,
    sponsors: 1500,
    workshops: 900,
    experiences: 1220,
    cost: 1900,
    nps: 54,
    rating: 4.3,
    leads: 41,
    hours: 46,
  },
  {
    id: 'demo-night-1',
    title: 'Demo Night Vol. 1',
    date: '19 Feb 2026',
    isoDate: '2026-02-19',
    month: '2026-02',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 260,
    attendees: 118,
    capacity: 200,
    checkins: 112,
    tickets: 3540,
    sponsors: 2200,
    workshops: 900,
    experiences: 0,
    cost: 4600,
    nps: 61,
    rating: 4.5,
    leads: 55,
    hours: 62,
  },
  {
    id: 'ai-builders-week',
    title: 'AI Builders Week',
    date: '12 Mar 2026',
    isoDate: '2026-03-12',
    month: '2026-03',
    location: 'Remoto',
    modality: 'Virtual',
    registrations: 520,
    attendees: 142,
    capacity: 400,
    checkins: 132,
    tickets: 2698,
    sponsors: 3100,
    workshops: 1900,
    experiences: 2102,
    cost: 3400,
    nps: 61,
    rating: 4.4,
    leads: 73,
    hours: 38,
  },
  {
    id: 'growth-workshop',
    title: 'Growth Workshop',
    date: '23 Abr 2026',
    isoDate: '2026-04-23',
    month: '2026-04',
    location: 'Bogotá',
    modality: 'Presencial',
    registrations: 240,
    attendees: 104,
    capacity: 150,
    checkins: 98,
    tickets: 3120,
    sponsors: 1800,
    workshops: 1200,
    experiences: 0,
    cost: 3900,
    nps: 58,
    rating: 4.2,
    leads: 47,
    hours: 54,
  },
  {
    id: 'growth-summit',
    title: 'Growth Summit',
    date: '21 May 2026',
    isoDate: '2026-05-21',
    month: '2026-05',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 340,
    attendees: 186,
    capacity: 200,
    checkins: 179,
    tickets: 8370,
    sponsors: 6200,
    workshops: 3400,
    experiences: 0,
    cost: 8600,
    nps: 57,
    rating: 4.1,
    leads: 88,
    hours: 96,
  },
  {
    id: 'founder-breakfast',
    title: 'Founder Breakfast',
    date: '18 Jun 2026',
    isoDate: '2026-06-18',
    month: '2026-06',
    location: 'Barcelona',
    modality: 'Presencial',
    registrations: 390,
    attendees: 214,
    capacity: 240,
    checkins: 201,
    tickets: 6848,
    sponsors: 5800,
    workshops: 2100,
    experiences: 452,
    cost: 7400,
    nps: 66,
    rating: 4.6,
    leads: 96,
    hours: 78,
  },
  {
    id: 'demo-night-2',
    title: 'Demo Night Vol. 2',
    date: '24 Jul 2026',
    isoDate: '2026-07-24',
    month: '2026-07',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 285,
    attendees: 132,
    capacity: 220,
    checkins: 126,
    tickets: 3960,
    sponsors: 2600,
    workshops: 1200,
    experiences: 0,
    cost: 5100,
    nps: 62,
    rating: 4.4,
    leads: 58,
    hours: 60,
  },
  {
    id: 'demo-night-4',
    title: 'Demo Night Vol. 4',
    date: '21 Ago 2026',
    isoDate: '2026-08-21',
    month: '2026-08',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 410,
    attendees: 205,
    capacity: 240,
    checkins: 194,
    tickets: 5740,
    sponsors: 4400,
    workshops: 2600,
    experiences: 1360,
    cost: 6300,
    nps: 69,
    rating: 4.7,
    leads: 92,
    hours: 66,
  },
  {
    id: 'tech-summit-latam',
    title: 'Tech Summit LATAM',
    date: '12 Sep 2026',
    isoDate: '2026-09-12',
    month: '2026-09',
    location: 'Ciudad de México',
    modality: 'Presencial',
    registrations: 520,
    attendees: 248,
    capacity: 300,
    checkins: 231,
    tickets: 14384,
    sponsors: 9200,
    workshops: 6800,
    experiences: 0,
    cost: 14800,
    nps: 58,
    rating: 4.5,
    leads: 118,
    hours: 132,
  },
  {
    id: 'capital-matchmaking',
    title: 'Capital & Matchmaking',
    date: '15 Oct 2026',
    isoDate: '2026-10-15',
    month: '2026-10',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 300,
    attendees: 128,
    capacity: 180,
    checkins: 121,
    tickets: 4480,
    sponsors: 4200,
    workshops: 1600,
    experiences: 0,
    cost: 6000,
    nps: 63,
    rating: 4.4,
    leads: 84,
    hours: 72,
  },
  {
    id: 'teclook-meetup',
    title: 'Teclook Meetup',
    date: '15 Nov 2026',
    isoDate: '2026-11-15',
    month: '2026-11',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 390,
    attendees: 184,
    capacity: 250,
    checkins: 171,
    tickets: 7440,
    sponsors: 7600,
    workshops: 3360,
    experiences: 0,
    cost: 9400,
    nps: 64,
    rating: 4.6,
    leads: 79,
    hours: 88,
  },
  {
    id: 'startup-pitch',
    title: 'Startup Pitch',
    date: '28 Nov 2026',
    isoDate: '2026-11-28',
    month: '2026-11',
    location: 'Barcelona',
    modality: 'Virtual',
    registrations: 240,
    attendees: 96,
    capacity: 150,
    checkins: 89,
    tickets: 2112,
    sponsors: 2750,
    workshops: 1500,
    experiences: 1538,
    cost: 2600,
    nps: 71,
    rating: 4.8,
    leads: 63,
    hours: 44,
  },
  {
    id: 'demo-night-5',
    title: 'Demo Night Vol. 5',
    date: '16 Dic 2026',
    isoDate: '2026-12-16',
    month: '2026-12',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 350,
    attendees: 156,
    capacity: 220,
    checkins: 148,
    tickets: 4680,
    sponsors: 3400,
    workshops: 1400,
    experiences: 0,
    cost: 5700,
    nps: 67,
    rating: 4.5,
    leads: 66,
    hours: 58,
  },
  {
    id: 'cierre-anio',
    title: 'Cierre de Año Teclook',
    date: '18 Dic 2026',
    isoDate: '2026-12-18',
    month: '2026-12',
    location: 'Madrid',
    modality: 'Presencial',
    registrations: 420,
    attendees: 172,
    capacity: 260,
    checkins: 165,
    tickets: 6880,
    sponsors: 5400,
    workshops: 2100,
    experiences: 0,
    cost: 7200,
    nps: 72,
    rating: 4.7,
    leads: 91,
    hours: 84,
  },
];

const GENERATED_TITLES = [
  'Founder Meetup',
  'Growth Lab',
  'Product Night',
  'Investors Brunch',
  'Design Systems Day',
  'Open Source Day',
  'Sales Bootcamp',
  'Community Townhall',
  'Data & AI Forum',
  'Startup Bootcamp',
  'Scale-up Sessions',
  'Women in Tech',
  'Builders Breakfast',
  'Year in Review',
];

const CITIES = [
  'Madrid',
  'Barcelona',
  'Valencia',
  'Sevilla',
  'Bilbao',
  'Bogotá',
  'Ciudad de México',
  'Remoto',
];

const CHANNEL_BASE = [
  { key: 'linkedin', label: 'LinkedIn', registrations: 1180, cost: 7900 },
  { key: 'referidos', label: 'Referidos y comunidad', registrations: 1042, cost: 2150 },
  { key: 'crm', label: 'Email y CRM', registrations: 814, cost: 1120 },
  { key: 'instagram', label: 'Instagram', registrations: 762, cost: 4680 },
  { key: 'organico', label: 'Buscadores y orgánico', registrations: 596, cost: 980 },
  { key: 'x', label: 'X (Twitter)', registrations: 386, cost: 2240 },
  { key: 'tiktok', label: 'TikTok', registrations: 195, cost: 2530 },
];

const DEMO_PROFILE_ID = 'demo';

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${Number(day)} ${MONTH_LABELS[month]} ${year}`;
}

function lastDayOf(month: string): string {
  const [year, monthNumber] = month.split('-');
  const last = new Date(Number(year), Number(monthNumber), 0).getDate();
  return `${year}-${monthNumber}-${String(last).padStart(2, '0')}`;
}

function firstDayOf(month: string): string {
  return `${month}-01`;
}

@Injectable({ providedIn: 'root' })
export class EventMetricsService {
  private readonly profileService = inject(ProfileService);

  readonly sourceLabels: { key: string; label: string }[] = [
    { key: 'tickets', label: 'Tickets' },
    { key: 'sponsors', label: 'Patrocinios' },
    { key: 'workshops', label: 'Talleres y workshops' },
    { key: 'experiences', label: 'Experiencias y streaming' },
  ];

  private seedCacheId = '';
  private seedCache: RawEvent[] = [];
  private customCacheId = '';
  private customCache: RawEvent[] = [];

  get profileId(): string {
    return this.profileService.profileId;
  }

  get profileName(): string {
    return this.profileService.profile?.displayName ?? 'Tu perfil Teclook';
  }

  get events(): RawEvent[] {
    return [...this.seedEvents, ...this.customEvents].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }

  get seedEvents(): RawEvent[] {
    if (this.seedCacheId !== this.profileId) {
      this.seedCacheId = this.profileId;
      this.seedCache = this.buildSeedEvents();
    }
    return this.seedCache;
  }

  get customEvents(): RawEvent[] {
    if (this.customCacheId !== this.profileId) {
      this.customCacheId = this.profileId;
      this.customCache = this.loadCustomEvents();
    }
    return this.customCache;
  }

  get dataRange(): DateRange {
    const events = this.events;
    if (!events.length) {
      const today = new Date();
      const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      return { from: firstDayOf(month), to: lastDayOf(month) };
    }
    const months = events.map((e) => e.month).sort();
    return { from: firstDayOf(months[0]), to: lastDayOf(months[months.length - 1]) };
  }

  get presets(): PeriodOption[] {
    const range = this.dataRange;
    const months = this.monthsBetween(range.from, range.to);
    const last = months[months.length - 1] ?? range.to.slice(0, 7);
    const year = last.slice(0, 4);

    const quarter = this.monthsBetween(this.shiftMonth(last, -2), last);
    const half = this.monthsBetween(this.shiftMonth(last, -5), last);

    return [
      {
        key: 'trimestre',
        label: 'Último trimestre',
        range: { from: firstDayOf(quarter[0]), to: lastDayOf(quarter[quarter.length - 1]) },
      },
      {
        key: 'semestre',
        label: 'Últimos 6 meses',
        range: { from: firstDayOf(half[0]), to: lastDayOf(half[half.length - 1]) },
      },
      {
        key: 'anio',
        label: `Año ${year}`,
        range: { from: firstDayOf(months[0]), to: lastDayOf(months[months.length - 1]) },
      },
    ];
  }

  monthsBetween(from: string, to: string): string[] {
    const start = from.slice(0, 7);
    const end = to.slice(0, 7);
    const months: string[] = [];
    let year = Number(start.slice(0, 4));
    let month = Number(start.slice(5, 7));
    const endYear = Number(end.slice(0, 4));
    const endMonth = Number(end.slice(5, 7));

    while (year < endYear || (year === endYear && month <= endMonth)) {
      months.push(`${year}-${String(month).padStart(2, '0')}`);
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
      if (months.length >= 240) {
        break;
      }
    }
    return months;
  }

  previousWindow(months: string[]): string[] {
    if (!months.length) {
      return [];
    }
    const first = months[0];
    return this.monthsBetween(this.shiftMonth(first, -months.length), this.shiftMonth(first, -1));
  }

  eventsIn(months: string[]): RawEvent[] {
    return this.events.filter((event) => months.includes(event.month));
  }

  rows(months: string[]): EventMetricRow[] {
    return this.eventsIn(months).map((event) => this.toRow(event));
  }

  monthly(months: string[]): MonthPoint[] {
    return months.map((key) => {
      const events = this.eventsIn([key]);
      const revenue = events.reduce((sum, event) => sum + this.revenue(event), 0);
      const cost = events.reduce((sum, event) => sum + event.cost, 0);
      const attendees = events.reduce((sum, event) => sum + event.attendees, 0);
      const registrations = events.reduce((sum, event) => sum + event.registrations, 0);
      const tickets = events.reduce((sum, event) => sum + event.tickets, 0);
      const leads = events.reduce((sum, event) => sum + event.leads, 0);
      const hours = events.reduce((sum, event) => sum + event.hours, 0);
      const target = Math.max(6000, Math.round((revenue || 8000) * 1.12));
      return {
        key,
        label: MONTH_LABELS[key.slice(5, 7)] ?? key,
        revenue,
        cost,
        attendees,
        registrations,
        target,
        tickets,
        leads,
        hours,
        nps: this.weightedAverage(events, (event) => event.nps),
      };
    });
  }

  totals(months: string[]): Totals {
    const events = this.eventsIn(months);
    const revenue = events.reduce((sum, event) => sum + this.revenue(event), 0);
    const cost = events.reduce((sum, event) => sum + event.cost, 0);
    const attendees = events.reduce((sum, event) => sum + event.attendees, 0);
    const registrations = events.reduce((sum, event) => sum + event.registrations, 0);
    const capacity = events.reduce((sum, event) => sum + event.capacity, 0);
    const leads = events.reduce((sum, event) => sum + event.leads, 0);
    const hours = events.reduce((sum, event) => sum + event.hours, 0);
    const tickets = events.reduce((sum, event) => sum + event.tickets, 0);
    const margin = revenue - cost;

    return {
      revenue,
      cost,
      margin,
      marginPct: revenue ? (margin / revenue) * 100 : 0,
      attendees,
      registrations,
      capacity,
      occupancy: capacity ? (attendees / capacity) * 100 : 0,
      avgTicket: attendees ? tickets / attendees : 0,
      costPerAttendee: attendees ? cost / attendees : 0,
      nps: this.weightedAverage(events, (event) => event.nps),
      rating: this.weightedAverage(events, (event) => event.rating),
      leads,
      hours,
      showUpRate: registrations ? (attendees / registrations) * 100 : 0,
      revenuePerHour: hours ? revenue / hours : 0,
      events: events.length,
    };
  }

  previousTotals(months: string[]): Totals {
    const previousMonths = this.previousWindow(months);
    if (this.eventsIn(previousMonths).length) {
      return this.totals(previousMonths);
    }
    return this.snapshot(months.length);
  }

  sources(months: string[]): SourcePoint[] {
    const events = this.eventsIn(months);
    const amounts = this.sourceLabels.map((source) => ({
      key: source.key,
      label: source.label,
      amount: events.reduce((sum, event) => sum + this.sourceAmount(event, source.key), 0),
      share: 0,
    }));
    const total = amounts.reduce((sum, source) => sum + source.amount, 0);
    return amounts.map((source) => ({ ...source, share: total ? (source.amount / total) * 100 : 0 }));
  }

  channels(months: string[]): ChannelPoint[] {
    const events = this.eventsIn(months);
    const totalRegistrations = events.reduce((sum, event) => sum + event.registrations, 0);
    const mix = this.channelMix();
    const scale = totalRegistrations / mix.registrations;

    return mix.channels
      .map((channel) => {
        const registrations = Math.round(channel.registrations * scale);
        const cost = Math.round(channel.cost * scale);
        return {
          key: channel.key,
          label: channel.label,
          registrations,
          cost,
          cpa: registrations ? cost / registrations : 0,
          share: totalRegistrations ? (registrations / totalRegistrations) * 100 : 0,
        };
      })
      .sort((a, b) => b.registrations - a.registrations);
  }

  funnel(months: string[]): FunnelStage[] {
    const totals = this.totals(months);
    const visits = Math.round(totals.registrations * this.visitFactor);
    const registrations = totals.registrations;
    const confirmed = Math.round(registrations * 0.847);
    const attendees = totals.attendees;
    const networking = Math.round(attendees * 0.6);

    const stages = [
      { label: 'Visitas a la landing', value: visits },
      { label: 'Registros', value: registrations },
      { label: 'Confirmaciones', value: confirmed },
      { label: 'Asistencias', value: attendees },
      { label: 'Conexiones de networking', value: networking },
    ];

    return stages.map((stage, index) => ({
      label: stage.label,
      value: stage.value,
      conversion: index === 0 ? 100 : stages[index - 1].value ? (stage.value / stages[index - 1].value) * 100 : 0,
    }));
  }

  addEvent(input: NewEventInput): RawEvent {
    const month = input.isoDate.slice(0, 7);
    const attendees = Math.max(0, Math.round(input.attendees));
    const event: RawEvent = {
      id: `custom-${this.profileId}-${Date.now()}`,
      title: input.title.trim(),
      date: formatDate(input.isoDate),
      isoDate: input.isoDate,
      month,
      location: input.location.trim() || 'Sin ciudad',
      modality: input.modality,
      registrations: Math.max(0, Math.round(input.registrations)),
      attendees,
      capacity: Math.max(0, Math.round(input.capacity)),
      checkins: Math.round(attendees * 0.93),
      tickets: Math.max(0, Math.round(input.tickets)),
      sponsors: Math.max(0, Math.round(input.sponsors)),
      workshops: Math.max(0, Math.round(input.workshops)),
      experiences: Math.max(0, Math.round(input.experiences)),
      cost: Math.max(0, Math.round(input.cost)),
      nps: Math.max(-100, Math.min(100, Math.round(input.nps))),
      rating: Math.max(0, Math.min(5, input.rating)),
      leads: Math.max(0, Math.round(input.leads)),
      hours: Math.max(1, Math.round(attendees / 4)),
      custom: true,
    };

    this.customCache = [...this.customCache, event];
    this.persistCustomEvents();
    return event;
  }

  removeEvent(id: string): void {
    this.customCache = this.customCache.filter((event) => event.id !== id);
    this.persistCustomEvents();
  }

  revenue(event: RawEvent): number {
    return event.tickets + event.sponsors + event.workshops + event.experiences;
  }

  private sourceAmount(event: RawEvent, key: string): number {
    switch (key) {
      case 'tickets':
        return event.tickets;
      case 'sponsors':
        return event.sponsors;
      case 'workshops':
        return event.workshops;
      default:
        return event.experiences;
    }
  }

  private toRow(event: RawEvent): EventMetricRow {
    const revenue = this.revenue(event);
    const margin = revenue - event.cost;
    return {
      ...event,
      revenue,
      margin,
      marginPct: revenue ? (margin / revenue) * 100 : 0,
      avgTicket: event.attendees ? event.tickets / event.attendees : 0,
      costPerAttendee: event.attendees ? event.cost / event.attendees : 0,
      occupancy: event.capacity ? (event.attendees / event.capacity) * 100 : 0,
      showUpRate: event.registrations ? (event.attendees / event.registrations) * 100 : 0,
      revenuePerHour: event.hours ? revenue / event.hours : 0,
    };
  }

  private weightedAverage(events: RawEvent[], pick: (event: RawEvent) => number): number {
    const total = events.reduce((sum, event) => sum + event.attendees, 0);
    if (!total) {
      return 0;
    }
    return events.reduce((sum, event) => sum + pick(event) * event.attendees, 0) / total;
  }

  private shiftMonth(month: string, delta: number): string {
    let year = Number(month.slice(0, 4));
    let index = Number(month.slice(5, 7)) - 1 + delta;
    while (index < 0) {
      index += 12;
      year -= 1;
    }
    while (index > 11) {
      index -= 12;
      year += 1;
    }
    return `${year}-${String(index + 1).padStart(2, '0')}`;
  }

  private rngFor(tag: string): () => number {
    return mulberry32(hashString(`${this.profileId}|${tag}`));
  }

  private buildSeedEvents(): RawEvent[] {
    if (this.profileId === DEMO_PROFILE_ID) {
      return CURATED_EVENTS.map((event) => ({ ...event }));
    }

    const random = this.rngFor('seed');
    const scale = 0.45 + random() * 1.55;
    const months = [...MONTHS_IN_YEAR];
    const plan = [
      months[0],
      months[1],
      months[2],
      months[3],
      months[4],
      months[5],
      months[6],
      months[7],
      months[8],
      months[9],
      months[10],
      months[10],
      months[11],
      months[11],
    ];

    return plan.map((month, index) => {
      const base = CURATED_EVENTS[index];
      const factor = (0.55 + random() * 1.1) * scale;
      const attendees = Math.max(12, Math.round(base.attendees * factor));
      const capacity = Math.max(attendees, Math.round(base.capacity * factor));
      const registrations = Math.max(attendees, Math.round(base.registrations * factor));
      const day = 3 + Math.floor(random() * 24);
      const isoDate = `2026-${month}-${String(day).padStart(2, '0')}`;
      const location = CITIES[Math.floor(random() * CITIES.length)];
      const modality: RawEvent['modality'] =
        location === 'Remoto' ? 'Virtual' : random() > 0.82 ? 'Híbrido' : 'Presencial';

      return {
        id: `event-${this.profileId}-${index}`,
        title: GENERATED_TITLES[index % GENERATED_TITLES.length],
        date: formatDate(isoDate),
        isoDate,
        month: `2026-${month}`,
        location,
        modality,
        registrations,
        attendees,
        capacity,
        checkins: Math.round(attendees * (0.82 + random() * 0.14)),
        tickets: Math.round(base.tickets * factor),
        sponsors: Math.round(base.sponsors * factor),
        workshops: Math.round(base.workshops * factor),
        experiences: Math.round(base.experiences * factor),
        cost: Math.round(base.cost * factor),
        nps: Math.max(5, Math.min(95, Math.round(base.nps + (random() * 14 - 5)))),
        rating: Math.max(3, Math.min(5, Number((base.rating + (random() * 0.6 - 0.25)).toFixed(1)))),
        leads: Math.max(1, Math.round(base.leads * factor)),
        hours: Math.max(4, Math.round(base.hours * factor)),
      };
    });
  }

  private snapshot(monthCount: number): Totals {
    const seed = this.totals(this.monthsBetween(this.dataRange.from, this.dataRange.to));
    const random = this.rngFor('snapshot');
    const factor = (0.72 + random() * 0.3) * (monthCount / 12);
    const revenue = seed.revenue * factor;
    const cost = seed.cost * factor;
    const margin = revenue - cost;

    return {
      revenue,
      cost,
      margin,
      marginPct: revenue ? (margin / revenue) * 100 : 0,
      attendees: seed.attendees * factor,
      registrations: seed.registrations * factor,
      capacity: seed.capacity * factor,
      occupancy: seed.occupancy,
      avgTicket: seed.avgTicket * (0.95 + random() * 0.12),
      costPerAttendee: seed.costPerAttendee * (0.95 + random() * 0.15),
      nps: Math.max(0, seed.nps - 4 + random() * 8),
      rating: Math.max(1, seed.rating - 0.2 + random() * 0.4),
      leads: seed.leads * factor,
      hours: seed.hours * factor,
      showUpRate: Math.max(0, seed.showUpRate - 2 + random() * 6),
      revenuePerHour: seed.revenuePerHour * (0.94 + random() * 0.14),
      events: seed.events,
    };
  }

  private channelMix(): { registrations: number; channels: typeof CHANNEL_BASE } {
    const random = this.rngFor('channels');
    const channels = CHANNEL_BASE.map((channel) => {
      const factor = 0.65 + random() * 0.8;
      return {
        ...channel,
        registrations: Math.round(channel.registrations * factor),
        cost: Math.round(channel.cost * (0.75 + random() * 0.6)),
      };
    });
    return {
      registrations: channels.reduce((sum, channel) => sum + channel.registrations, 0),
      channels,
    };
  }

  private get visitFactor(): number {
    const random = this.rngFor('visits');
    if (this.profileId === DEMO_PROFILE_ID) {
      return 8.6;
    }
    return 5.5 + random() * 6.5;
  }

  private storageKey(): string {
    return `teclook_metrics_events_${this.profileId}`;
  }

  private loadCustomEvents(): RawEvent[] {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as RawEvent[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private persistCustomEvents(): void {
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(this.customCache));
    } catch {
      // sin espacio en localStorage: los eventos añadidos viven solo en esta sesión
    }
  }
}
