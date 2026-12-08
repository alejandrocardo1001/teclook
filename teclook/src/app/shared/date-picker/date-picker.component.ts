import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';
import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  QueryList,
  SimpleChanges,
  ViewChild,
  ViewChildren,
} from '@angular/core';

interface CalendarDay {
  iso: string;
  day: number;
  currentMonth: boolean;
  disabled: boolean;
  today: boolean;
  selected: boolean;
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];
const CLOSE_DELAY = 150;
const PANEL_WIDTH = 268;
const PANEL_HEIGHT = 336;
const VIEWPORT_GAP = 12;

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './date-picker.component.html',
  styleUrl: './date-picker.component.css',
})
export class DatePickerComponent implements OnInit, OnChanges, AfterViewChecked, OnDestroy {
  @Input() value = '';
  @Input() label = '';
  @Input() min = '';
  @Input() max = '';
  @Input() placeholder = 'Elige una fecha';
  @Input() fluid = false;
  @Output() valueChange = new EventEmitter<string>();

  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;
  @ViewChild('trigger', { static: true }) trigger!: ElementRef<HTMLButtonElement>;
  @ViewChildren('dayBtn') dayBtns?: QueryList<ElementRef<HTMLButtonElement>>;

  readonly weekdays = WEEKDAYS;

  open = false;
  closing = false;
  entering = false;
  viewYear = 2026;
  viewMonth = 0;
  slide: 'next' | 'prev' | null = null;
  focusedIso = '';
  panelLeft = 0;
  panelTop = 0;

  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private slideTimer: ReturnType<typeof setTimeout> | null = null;
  private enterTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingFocus = false;

  private readonly onAnyScroll = (): void => {
    if (this.open) {
      this.close();
    }
  };

  ngOnInit(): void {
    document.addEventListener('scroll', this.onAnyScroll, true);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] && !this.open) {
      this.syncViewToValue();
    }
  }

  ngAfterViewChecked(): void {
    if (!this.pendingFocus) {
      return;
    }
    const target = this.dayBtns?.find((ref) => ref.nativeElement.dataset['iso'] === this.focusedIso);
    if (target) {
      this.pendingFocus = false;
      target.nativeElement.focus();
    }
  }

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.onAnyScroll, true);
    this.clearCloseTimer();
    this.clearEnterTimer();
    if (this.slideTimer) {
      clearTimeout(this.slideTimer);
      this.slideTimer = null;
    }
  }

  get monthTitle(): string {
    return `${MONTHS[this.viewMonth]} ${this.viewYear}`;
  }

  get displayValue(): string {
    if (!this.value) {
      return '';
    }
    const [year, month, day] = this.value.split('-');
    return `${Number(day)} ${MONTHS[Number(month) - 1]?.slice(0, 3)} ${year}`;
  }

  get days(): CalendarDay[] {
    const first = new Date(this.viewYear, this.viewMonth, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(this.viewYear, this.viewMonth, 1 - offset);
    const today = this.todayIso();
    const cells: CalendarDay[] = [];

    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const iso = this.toIso(date.getFullYear(), date.getMonth(), date.getDate());
      cells.push({
        iso,
        day: date.getDate(),
        currentMonth: date.getMonth() === this.viewMonth && date.getFullYear() === this.viewYear,
        disabled: (!!this.min && iso < this.min) || (!!this.max && iso > this.max),
        today: iso === today,
        selected: iso === this.value,
      });
    }

    return cells;
  }

  get canGoPrev(): boolean {
    if (!this.min) {
      return true;
    }
    const lastDay = new Date(this.viewYear, this.viewMonth + 1, 0).getDate();
    return this.toIso(this.viewYear, this.viewMonth, lastDay) >= this.min;
  }

  get canGoNext(): boolean {
    if (!this.max) {
      return true;
    }
    const firstDay = new Date(this.viewYear, this.viewMonth, 1);
    return this.toIso(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate()) <= this.max;
  }

  toggle(): void {
    if (this.open) {
      this.close();
      return;
    }
    this.openPanel();
  }

  openPanel(): void {
    this.clearCloseTimer();
    this.clearEnterTimer();
    this.closing = false;
    this.syncViewToValue();
    this.focusedIso = this.value || this.todayIso();
    this.placePanel();
    this.open = true;
    this.entering = true;
    this.pendingFocus = true;
    this.enterTimer = setTimeout(() => {
      this.entering = false;
      this.enterTimer = null;
    }, 320);
  }

  close(): void {
    if (!this.open || this.closing) {
      return;
    }
    this.closing = true;
    this.clearCloseTimer();
    this.closeTimer = setTimeout(() => {
      this.open = false;
      this.closing = false;
      this.closeTimer = null;
    }, CLOSE_DELAY);
  }

  shiftMonth(direction: 1 | -1): void {
    const date = new Date(this.viewYear, this.viewMonth + direction, 1);
    this.viewYear = date.getFullYear();
    this.viewMonth = date.getMonth();
    this.slide = direction === 1 ? 'next' : 'prev';
    this.focusedIso = this.toIso(this.viewYear, this.viewMonth, 1);
    this.pendingFocus = true;
    this.restartSlide();
  }

  pick(day: CalendarDay): void {
    if (day.disabled) {
      return;
    }
    if (!day.currentMonth) {
      const [year, month] = day.iso.split('-').map((part) => Number(part));
      const previousMonth = this.viewMonth;
      this.viewYear = year;
      this.viewMonth = month - 1;
      this.slide = this.viewMonth > previousMonth ? 'next' : 'prev';
    }
    this.valueChange.emit(day.iso);
    this.focusedIso = day.iso;
    this.close();
  }

  pickToday(): void {
    const today = this.todayIso();
    const [year, month] = today.split('-').map((part) => Number(part));
    this.viewYear = year;
    this.viewMonth = month - 1;
    this.valueChange.emit(today);
    this.focusedIso = today;
    this.close();
  }

  onKeydown(event: KeyboardEvent): void {
    const step = this.keyStep(event.key);
    if (!step) {
      return;
    }
    event.preventDefault();
    this.moveFocus(step);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.root.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.close();
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.open) {
      this.close();
    }
  }

  private keyStep(key: string): number | null {
    switch (key) {
      case 'ArrowLeft':
        return -1;
      case 'ArrowRight':
        return 1;
      case 'ArrowUp':
        return -7;
      case 'ArrowDown':
        return 7;
      default:
        return null;
    }
  }

  private moveFocus(step: number): void {
    const base = this.focusedIso ? this.fromIso(this.focusedIso) : null;
    if (!base) {
      return;
    }
    const date = new Date(base.year, base.month, base.day + step);
    const iso = this.toIso(date.getFullYear(), date.getMonth(), date.getDate());
    const cell = this.days.find((day) => day.iso === iso);
    if (!cell || cell.disabled) {
      return;
    }
    if (!cell.currentMonth) {
      const previousMonth = this.viewMonth;
      this.viewYear = date.getFullYear();
      this.viewMonth = date.getMonth();
      this.slide = this.viewMonth > previousMonth ? 'next' : 'prev';
    }
    this.focusedIso = iso;
    this.pendingFocus = true;
  }

  private placePanel(): void {
    const rect = this.trigger.nativeElement.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const fitsBelow = spaceBelow >= PANEL_HEIGHT + VIEWPORT_GAP;
    const maxLeft = Math.max(VIEWPORT_GAP, window.innerWidth - PANEL_WIDTH - VIEWPORT_GAP);

    this.panelLeft = Math.min(Math.max(rect.left, VIEWPORT_GAP), maxLeft);
    this.panelTop = fitsBelow
      ? rect.bottom + 8
      : Math.max(VIEWPORT_GAP, rect.top - PANEL_HEIGHT - 8);
  }

  private syncViewToValue(): void {
    const iso = this.value || this.todayIso();
    const parts = this.fromIso(iso);
    this.viewYear = parts.year;
    this.viewMonth = parts.month;
  }

  private todayIso(): string {
    const now = new Date();
    return this.toIso(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private toIso(year: number, month: number, day: number): string {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  private fromIso(iso: string): { year: number; month: number; day: number } {
    const [year, month, day] = iso.split('-').map((part) => Number(part));
    return { year, month: month - 1, day };
  }

  private clearCloseTimer(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private clearEnterTimer(): void {
    if (this.enterTimer) {
      clearTimeout(this.enterTimer);
      this.enterTimer = null;
    }
  }

  private restartSlide(): void {
    if (this.slideTimer) {
      clearTimeout(this.slideTimer);
    }
    this.slideTimer = setTimeout(() => {
      this.slide = null;
      this.slideTimer = null;
    }, 220);
  }
}
