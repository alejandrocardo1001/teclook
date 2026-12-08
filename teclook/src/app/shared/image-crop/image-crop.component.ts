import { CommonModule } from '@angular/common';
import { IconComponent } from '../icon/icon.component';
import {
  AfterViewInit,
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  NgZone,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';

const ZOOM_STEP = 1.22;
const WHEEL_SENSITIVITY = 0.0018;
const STAGE_PADDING = 28;

@Component({
  selector: 'app-image-crop',
  standalone: true,
  imports: [CommonModule, IconComponent],
  templateUrl: './image-crop.component.html',
  styleUrl: './image-crop.component.css',
})
export class ImageCropComponent implements OnChanges, AfterViewInit, AfterViewChecked, OnDestroy {
  @Input({ required: true }) file: File | null = null;
  @Input() title = 'Ajustar imagen';
  @Input() aspect = 1;
  @Input() outputWidth = 720;
  @Input() round = false;
  @Output() cropped = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('stage', { static: true }) private stageRef?: ElementRef<HTMLDivElement>;

  private readonly zone = inject(NgZone);
  private img = new Image();
  objectUrl = '';

  imgW = 0;
  imgH = 0;
  loaded = false;

  cropW = 0;
  cropH = 0;

  scale = 1;
  minScale = 0.5;
  maxScale = 4;
  tx = 0;
  ty = 0;
  rotation = 0;

  private panStart: { x: number; y: number } | null = null;
  private pinchDist = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['file'] && this.file) {
      this.loadFile();
    }
  }

  ngOnDestroy(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
    }
    document.removeEventListener('wheel', this.wheelHandler);
    document.removeEventListener('touchmove', this.touchMoveHandler);
  }

  ngAfterViewInit(): void {
    document.addEventListener('wheel', this.wheelHandler, { passive: false });
    document.addEventListener('touchmove', this.touchMoveHandler, { passive: false });
  }

  ngAfterViewChecked(): void {
    if (this.loaded && !this.cropW && this.stageRef) {
      this.layout();
      this.scale = this.coverScale();
      this.tx = 0;
      this.ty = 0;
      this.rotation = 0;
    }
  }

  get imageStyle(): Record<string, string> {
    return {
      width: `${this.imgW}px`,
      height: `${this.imgH}px`,
      transform: `translate(-50%, -50%) translate(${this.tx}px, ${this.ty}px) rotate(${this.rotation}deg) scale(${this.scale})`,
    };
  }

  startPan(event: MouseEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.panStart = { x: event.clientX, y: event.clientY };
  }

  onTouchStart(event: TouchEvent): void {
    if (event.touches.length === 2) {
      this.panStart = null;
      this.pinchDist = this.touchDistance(event);
    } else if (event.touches.length === 1) {
      this.panStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
  }

  @HostListener('document:mousemove', ['$event'])
  onMove(event: MouseEvent): void {
    if (!this.panStart) {
      return;
    }
    this.tx += event.clientX - this.panStart.x;
    this.ty += event.clientY - this.panStart.y;
    this.panStart = { x: event.clientX, y: event.clientY };
  }

  @HostListener('document:mouseup')
  onUp(): void {
    this.panStart = null;
    this.pinchDist = 0;
  }

  private readonly wheelHandler = (event: WheelEvent) => this.onWheel(event);
  private readonly touchMoveHandler = (event: TouchEvent) => this.onTouchMove(event);

  onTouchMove(event: TouchEvent): void {
    if (!this.loaded) {
      return;
    }
    if (event.touches.length === 2 && this.pinchDist > 0) {
      event.preventDefault();
      const dist = this.touchDistance(event);
      const ratio = dist / this.pinchDist;
      const mid = this.touchMid(event);
      const rect = this.stageRect();
      const focusX = rect ? mid.x - (rect.left + rect.width / 2) : 0;
      const focusY = rect ? mid.y - (rect.top + rect.height / 2) : 0;
      this.applyZoom(this.scale * ratio, focusX, focusY);
      this.pinchDist = dist;
    } else if (event.touches.length === 1 && this.panStart) {
      event.preventDefault();
      this.tx += event.touches[0].clientX - this.panStart.x;
      this.ty += event.touches[0].clientY - this.panStart.y;
      this.panStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
  }

  onWheel(event: WheelEvent): void {
    if (!this.loaded) {
      return;
    }
    const rect = this.stageRect();
    if (
      !rect ||
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {
      return;
    }
    event.preventDefault();
    const focusX = event.clientX - (rect.left + rect.width / 2);
    const focusY = event.clientY - (rect.top + rect.height / 2);
    this.applyZoom(this.scale * Math.exp(-event.deltaY * WHEEL_SENSITIVITY), focusX, focusY);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!this.loaded) {
      return;
    }
    this.layout();
    this.clampScale();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cancelled.emit();
  }

  zoomIn(): void {
    this.applyZoom(this.scale * ZOOM_STEP);
  }

  zoomOut(): void {
    this.applyZoom(this.scale / ZOOM_STEP);
  }

  onSlider(value: string): void {
    this.applyZoom(Number(value));
  }

  rotate(): void {
    this.rotation = (this.rotation + 90) % 360;
    const cover = this.coverScale();
    if (this.scale < cover) {
      this.scale = cover;
    }
    this.clampScale();
  }

  reset(): void {
    this.rotation = 0;
    this.scale = this.coverScale();
    this.tx = 0;
    this.ty = 0;
    this.clampScale();
  }

  capture(): void {
    if (!this.cropW || !this.imgW) {
      this.cancelled.emit();
      return;
    }
    const canvas = document.createElement('canvas');
    const k = this.outputWidth / this.cropW;
    canvas.width = Math.round(this.cropW * k);
    canvas.height = Math.round(this.cropH * k);
    const ctx = canvas.getContext('2d');
    if (!ctx || !this.imgW) {
      this.cancelled.emit();
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(canvas.width / 2 + this.tx * k, canvas.height / 2 + this.ty * k);
    ctx.rotate((this.rotation * Math.PI) / 180);
    ctx.scale(this.scale * k, this.scale * k);
    ctx.drawImage(this.img, -this.imgW / 2, -this.imgH / 2, this.imgW, this.imgH);
    this.cropped.emit(canvas.toDataURL('image/jpeg', 0.92));
  }

  private loadFile(): void {
    this.loaded = false;
    this.cropW = 0;
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
    }
    this.objectUrl = URL.createObjectURL(this.file!);
    this.img = new Image();
    this.img.onload = () => {
      this.zone.run(() => {
        this.imgW = this.img.naturalWidth;
        this.imgH = this.img.naturalHeight;
        this.loaded = true;
        this.layout();
        this.scale = this.coverScale();
        this.tx = 0;
        this.ty = 0;
        this.rotation = 0;
      });
    };
    this.img.src = this.objectUrl;
  }

  private layout(): void {
    const stage = this.stageRef?.nativeElement;
    if (!stage || !this.imgW) {
      return;
    }
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    this.cropW = Math.min(sw - STAGE_PADDING * 2, (sh - STAGE_PADDING * 2) * this.aspect);
    this.cropH = this.cropW / this.aspect;
    const cover = this.coverScale();
    this.minScale = cover * 0.5;
    this.maxScale = cover * 6;
  }

  private coverScale(): number {
    if (!this.imgW || !this.cropW) {
      return 1;
    }
    const rotated = this.rotation % 180 !== 0;
    const w = rotated ? this.imgH : this.imgW;
    const h = rotated ? this.imgW : this.imgH;
    return Math.max(this.cropW / w, this.cropH / h);
  }

  private applyZoom(next: number, focusX = 0, focusY = 0): void {
    const clamped = Math.min(this.maxScale, Math.max(this.minScale, next));
    if (!clamped || !this.scale) {
      return;
    }
    const k = clamped / this.scale;
    this.tx = this.tx * k + focusX * (1 - k);
    this.ty = this.ty * k + focusY * (1 - k);
    this.scale = clamped;
  }

  private clampScale(): void {
    this.scale = Math.min(this.maxScale, Math.max(this.minScale, this.scale));
  }

  private stageRect(): DOMRect | null {
    return this.stageRef?.nativeElement.getBoundingClientRect() ?? null;
  }

  private touchDistance(event: TouchEvent): number {
    const dx = event.touches[0].clientX - event.touches[1].clientX;
    const dy = event.touches[0].clientY - event.touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  private touchMid(event: TouchEvent): { x: number; y: number } {
    return {
      x: (event.touches[0].clientX + event.touches[1].clientX) / 2,
      y: (event.touches[0].clientY + event.touches[1].clientY) / 2,
    };
  }
}
