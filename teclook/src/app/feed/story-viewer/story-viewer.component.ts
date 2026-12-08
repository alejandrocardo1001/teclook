import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';

import { IconComponent } from '../../shared/icon/icon.component';
import { STORY_MAX_VIDEO_SECONDS, STORY_STILL_DURATION_MS, Story } from '../story.model';

/**
 * Visor de historias a pantalla completa.
 *
 * - Avance automatico: 5 s para texto/imagen, duracion real para video.
 * - Barras de progreso por historia, navegacion anterior/siguiente y teclado.
 * - Videos reales con audio opcional (arrancan silenciados para permitir autoplay).
 * - Acciones de editar y eliminar solo para historias propias.
 *
 * El componente no crea ni revoca object URLs: las historias llegan con `src`
 * ya gestionado por el feed.
 */
@Component({
  selector: 'app-story-viewer',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './story-viewer.component.html',
  styleUrl: './story-viewer.component.css',
})
export class StoryViewerComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) stories: Story[] = [];
  @Input() startIndex = 0;

  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly edit = new EventEmitter<Story>();
  @Output() readonly remove = new EventEmitter<Story>();
  @Output() readonly viewed = new EventEmitter<Story>();
  @Output() readonly follow = new EventEmitter<Story>();

  index = 0;
  progress = 0;
  paused = false;
  muted = true;
  mediaFailed = false;
  confirmDelete = false;

  private timer: number | null = null;
  private mediaTimeout: number | null = null;
  private lastTick = 0;
  private holdPaused = false;
  private mediaElement: HTMLVideoElement | null = null;
  private previousBodyOverflow: string | null = null;

  @ViewChild('storyMedia')
  set storyMediaRef(ref: ElementRef<HTMLVideoElement> | undefined) {
    this.mediaElement = ref?.nativeElement ?? null;
    if (this.mediaElement) {
      this.applyMediaState();
    }
  }

  get story(): Story | null {
    return this.stories[this.index] ?? null;
  }

  get hasMedia(): boolean {
    const story = this.story;
    if (!story) {
      return false;
    }
    return story.mediaKind === 'video' ? !!story.video : !!story.image;
  }

  get isVideo(): boolean {
    return this.story?.mediaKind === 'video' && !!this.story.video;
  }

  get storyLink(): string | null {
    const link = this.story?.link?.trim();
    return link && /^https?:\/\//i.test(link) ? link : null;
  }

  ngOnInit(): void {
    this.index = this.clampIndex(this.startIndex);
    this.lockBodyScroll();
    this.enterCurrent();
    this.lastTick = performance.now();
    this.timer = window.setInterval(() => this.tick(), 50);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['stories'] || changes['stories'].firstChange) {
      return;
    }
    if (!this.stories.length) {
      this.close();
      return;
    }
    this.index = this.clampIndex(this.index);
    this.enterCurrent();
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.unlockBodyScroll();
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.confirmDelete) {
        this.cancelDelete();
      } else {
        this.close();
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.next();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prev();
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      this.togglePause();
    }
  }

  goTo(index: number): void {
    if (!this.stories.length) {
      this.close();
      return;
    }
    this.index = this.clampIndex(index);
    this.enterCurrent();
  }

  next(): void {
    if (this.index >= this.stories.length - 1) {
      this.close();
      return;
    }
    this.goTo(this.index + 1);
  }

  prev(): void {
    if (this.index <= 0) {
      this.restartCurrent();
      return;
    }
    this.goTo(this.index - 1);
  }

  close(): void {
    this.clearTimers();
    this.closed.emit();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.mediaElement) {
      this.mediaElement.muted = this.muted;
      if (!this.paused) {
        void this.playMedia();
      }
    }
  }

  togglePause(): void {
    if (this.mediaFailed || this.confirmDelete) {
      return;
    }
    this.paused = !this.paused;
    this.lastTick = performance.now();
    if (this.paused) {
      this.mediaElement?.pause();
    } else {
      void this.playMedia();
    }
  }

  onHoldStart(event: PointerEvent): void {
    if (event.button !== 0 || this.paused || this.mediaFailed || this.confirmDelete) {
      return;
    }
    this.holdPaused = true;
    this.paused = true;
    this.mediaElement?.pause();
  }

  onHoldEnd(): void {
    if (!this.holdPaused) {
      return;
    }
    this.holdPaused = false;
    if (this.mediaFailed || this.confirmDelete) {
      return;
    }
    this.paused = false;
    this.lastTick = performance.now();
    void this.playMedia();
  }

  onMediaLoaded(): void {
    this.clearMediaTimeout();
    this.lastTick = performance.now();
    if (!this.paused) {
      void this.playMedia();
    }
  }

  onMediaError(): void {
    this.clearMediaTimeout();
    this.mediaFailed = true;
    this.paused = true;
  }

  retryMedia(): void {
    this.mediaFailed = false;
    this.paused = false;
    this.holdPaused = false;
    this.progress = 0;
    this.lastTick = performance.now();
    const video = this.mediaElement;
    if (!video) {
      return;
    }
    try {
      video.load();
      video.currentTime = 0;
    } catch {
      // el navegador no permite reiniciar el elemento
    }
    this.applyMediaState();
  }

  requestFollow(): void {
    const story = this.story;
    if (!story || story.own) {
      return;
    }
    this.follow.emit(story);
  }

  requestEdit(): void {
    const story = this.story;
    if (!story?.own) {
      return;
    }
    this.paused = true;
    this.mediaElement?.pause();
    this.edit.emit(story);
  }

  requestDelete(): void {
    if (!this.story?.own) {
      return;
    }
    this.confirmDelete = true;
    this.paused = true;
    this.mediaElement?.pause();
  }

  cancelDelete(): void {
    this.confirmDelete = false;
    if (this.holdPaused) {
      return;
    }
    this.paused = false;
    this.lastTick = performance.now();
    void this.playMedia();
  }

  confirmRemove(): void {
    const story = this.story;
    if (!story?.own) {
      return;
    }
    this.confirmDelete = false;
    this.paused = false;
    this.lastTick = performance.now();
    this.remove.emit(story);
  }

  private tick(): void {
    const now = performance.now();
    const delta = now - this.lastTick;
    this.lastTick = now;

    if (this.paused || this.confirmDelete || this.mediaFailed) {
      return;
    }
    const story = this.story;
    if (!story) {
      return;
    }

    if (this.isVideo) {
      const video = this.mediaElement;
      if (!video || video.readyState < 1) {
        return;
      }
      const duration =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : STORY_MAX_VIDEO_SECONDS;
      this.progress = Math.min(1, video.currentTime / duration);
      if (video.ended || this.progress >= 0.999) {
        this.next();
      }
      return;
    }

    this.progress = Math.min(1, this.progress + delta / STORY_STILL_DURATION_MS);
    if (this.progress >= 1) {
      this.next();
    }
  }

  private enterCurrent(): void {
    this.progress = 0;
    this.paused = false;
    this.holdPaused = false;
    this.confirmDelete = false;
    this.mediaFailed = false;
    this.lastTick = performance.now();
    this.clearMediaTimeout();

    // El video se monta o cambia de `src` despues del ciclo actual.
    window.setTimeout(() => {
      this.applyMediaState();
      this.startMediaTimeout();
    }, 0);

    const story = this.story;
    if (story) {
      // Se emite fuera del ciclo actual para no alterar `seen` mientras el feed
      // todavia esta siendo evaluado.
      window.setTimeout(() => {
        if (this.stories.includes(story)) {
          this.viewed.emit(story);
        }
      }, 0);
    }
  }

  private restartCurrent(): void {
    this.enterCurrent();
  }

  private applyMediaState(): void {
    const video = this.mediaElement;
    if (!video) {
      return;
    }
    video.muted = this.muted;
    video.playsInline = true;
    try {
      video.currentTime = 0;
    } catch {
      // metadata aun no disponible
    }
    if (!this.paused && !this.mediaFailed) {
      void this.playMedia();
    }
  }

  private playMedia(): Promise<void> {
    const video = this.mediaElement;
    if (!video) {
      return Promise.resolve();
    }
    try {
      const played = video.play();
      return played && typeof played.catch === 'function'
        ? played.catch(() => undefined)
        : Promise.resolve();
    } catch {
      return Promise.resolve();
    }
  }

  private startMediaTimeout(): void {
    this.clearMediaTimeout();
    if (!this.isVideo) {
      return;
    }
    this.mediaTimeout = window.setTimeout(() => {
      const video = this.mediaElement;
      if (this.isVideo && video && video.readyState < 1) {
        this.mediaFailed = true;
        this.paused = true;
      }
    }, 4_000);
  }

  private clearMediaTimeout(): void {
    if (this.mediaTimeout !== null) {
      window.clearTimeout(this.mediaTimeout);
      this.mediaTimeout = null;
    }
  }

  private clearTimers(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.clearMediaTimeout();
  }

  private clampIndex(index: number): number {
    const max = Math.max(0, this.stories.length - 1);
    return Math.min(max, Math.max(0, index));
  }

  private lockBodyScroll(): void {
    if (typeof document === 'undefined') {
      return;
    }
    this.previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }

  private unlockBodyScroll(): void {
    if (typeof document === 'undefined' || this.previousBodyOverflow === null) {
      return;
    }
    document.body.style.overflow = this.previousBodyOverflow;
    this.previousBodyOverflow = null;
  }
}
