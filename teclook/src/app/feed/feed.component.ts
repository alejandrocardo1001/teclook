import { Component, ElementRef, HostListener, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { IconComponent } from '../shared/icon/icon.component';
import { AuthService } from '../core/auth.service';
import { ProfileService, UserProfile } from '../core/profile.service';
import { StoryRepositoryService } from '../core/story-repository.service';
import { StoryViewerComponent } from './story-viewer/story-viewer.component';
import {
  pickStoryVideoMime,
  STORY_MAX_IMAGE_BYTES,
  STORY_MAX_VIDEO_BYTES,
  STORY_MAX_VIDEO_SECONDS,
  STORY_VIDEO_BITRATE,
  Story,
  StoryColorValue,
  StoryDraft,
  StoryFont,
  StoryKind,
  StoryMedia,
  StoryMediaKind,
  StoryStep,
  storyTimeLabel,
} from './story.model';

interface CommentItem {
  initials: string;
  name: string;
  time: string;
  text: string;
}

interface Post {
  author: string;
  initials: string;
  kind: string;
  time?: string;
  text: string;
  tags?: string[];
  mediaIndex: number;
  likes: number;
  liked?: boolean;
  comments: CommentItem[];
  draft?: string;
}

const SEED: Post[] = [
  {
    author: 'Teclook',
    initials: 'T',
    kind: 'Plataforma',
    time: 'Hace 10 min',
    text: 'Bienvenido a tu red de aprendizaje y emprendimiento. Sigue a fundadores, encuentra capital y comparte tu progreso.',
    tags: ['#bienvenido', '#comunidad'],
    mediaIndex: 0,
    likes: 12,
    comments: [
      {
        initials: 'V',
        name: 'Valentina Rojas',
        time: 'Hace 8 min',
        text: '¡Excelente iniciativa! Ya seguí a varios fundadores.',
      },
      {
        initials: 'A',
        name: 'Andrés López',
        time: 'Hace 5 min',
        text: 'Me encanta el enfoque en comunidad.',
      },
    ],
    draft: '',
  },
  {
    author: 'Valentina Rojas',
    initials: 'V',
    kind: 'Emprendedora',
    time: 'Hace 2 h',
    text: 'Hoy lanzamos la preventa de nuestra primera colección. Buscamos aliados para crecer la distribución en toda la región.',
    tags: ['#emprendimiento', '#producto'],
    mediaIndex: 1,
    likes: 31,
    comments: [
      {
        initials: 'N',
        name: 'Nexo Capital',
        time: 'Hace 1 h',
        text: 'Nos interesa el proyecto, ¿puedes compartir la proyección?',
      },
    ],
    draft: '',
  },
  {
    author: 'Nexo Capital',
    initials: 'N',
    kind: 'Inversionista',
    time: 'Hace 5 h',
    text: 'Abrimos ventana de inversión para ideas en edtech y fintech. Proyectos con tracción inicial son bienvenidos.',
    tags: ['#capital', '#inversion'],
    mediaIndex: 2,
    likes: 18,
    comments: [
      {
        initials: 'C',
        name: 'Camila Torres',
        time: 'Hace 3 h',
        text: 'Cuenten con mi candidatura, voy a postular.',
      },
      {
        initials: 'D',
        name: 'Diego Salazar',
        time: 'Hace 2 h',
        text: '¿Hasta cuándo está abierta la convocatoria?',
      },
    ],
    draft: '',
  },
  {
    author: 'Andrés López',
    initials: 'A',
    kind: 'Profesional',
    time: 'Ayer',
    text: 'Comparto mi servicio de consultoría en operaciones. Puedes agendar una primera sesión sin costo.',
    tags: ['#servicios', '#marketplace'],
    mediaIndex: 0,
    likes: 9,
    comments: [
      {
        initials: 'L',
        name: 'Lorena Vásquez',
        time: 'Ayer',
        text: 'Agendé mi sesión, súper útil. Lo recomiendo.',
      },
    ],
    draft: '',
  },
  {
    author: 'Campus Teclook',
    initials: 'C',
    kind: 'Evento',
    time: 'Ayer',
    text: 'Próximo evento: ronda de pitches abierta para fundadores. Regístrate y presenta tu idea ante inversionistas.',
    tags: ['#eventos', '#pitches'],
    mediaIndex: 2,
    likes: 24,
    comments: [
      {
        initials: 'H',
        name: 'Hackathon Teclook',
        time: 'Ayer',
        text: '¡Ideas buenísimas el año pasado! Vamos de nuevo.',
      },
    ],
    draft: '',
  },
];

const POOL: Post[] = [
  {
    author: 'María Fernanda',
    initials: 'M',
    kind: 'Emprendedora',
    text: 'Abrimos ronda de pruebas piloto de nuestra app de delivery local. Buscamos comercios que quieran digitalizarse.',
    tags: ['#piloto', '#producto'],
    mediaIndex: 0,
    likes: 27,
    comments: [
      {
        initials: 'D',
        name: 'Diego Salazar',
        time: 'Hace 1 h',
        text: 'Me interesa, les escribo por interno.',
      },
    ],
    draft: '',
  },
  {
    author: 'Innova & Ventura',
    initials: 'I',
    kind: 'Inversionista',
    text: 'Estamos revisando startups en etapa semilla. Si tienes un MVP con usuarios reales, escríbenos.',
    tags: ['#inversion', '#semilla'],
    mediaIndex: 1,
    likes: 14,
    comments: [
      {
        initials: 'V',
        name: 'Valentina Rojas',
        time: 'Hace 2 h',
        text: 'Perfecto, enviamos nuestra aplicación hoy.',
      },
    ],
    draft: '',
  },
  {
    author: 'Camila Torres',
    initials: 'C',
    kind: 'Profesional',
    text: 'Nuevo curso de marketing digital para emprendedores: estrategia, contenido y métricas en cuatro semanas.',
    tags: ['#talento', '#formacion'],
    mediaIndex: 2,
    likes: 42,
    comments: [
      {
        initials: 'T',
        name: 'Teclook',
        time: 'Hace 4 h',
        text: 'Gran aporte para la comunidad.',
      },
    ],
    draft: '',
  },
  {
    author: 'Hackathon Teclook',
    initials: 'H',
    kind: 'Evento',
    text: 'Fecha confirmada para el hackathon de innovación abierta. Equipos de hasta cinco personas.',
    tags: ['#eventos', '#hackathon'],
    mediaIndex: 0,
    likes: 53,
    comments: [
      {
        initials: 'L',
        name: 'Lorena Vásquez',
        time: 'Hace 6 h',
        text: 'Ya armamos equipo, contamos conmigo.',
      },
    ],
    draft: '',
  },
  {
    author: 'Diego Salazar',
    initials: 'D',
    kind: 'Emprendedor',
    text: 'Comparto mi stack de herramientas gratuitas para gestionar un proyecto desde cero.',
    tags: ['#emprendimiento', '#herramientas'],
    mediaIndex: 1,
    likes: 36,
    comments: [
      {
        initials: 'A',
        name: 'Andrés López',
        time: 'Hace 8 h',
        text: 'Gracias por compartir, muy práctico.',
      },
    ],
    draft: '',
  },
  {
    author: 'Capital Semilla MX',
    initials: 'C',
    kind: 'Inversionista',
    text: 'Nueva línea de inversión enfocada en impacto social y sostenibilidad. Postulaciones abiertas.',
    tags: ['#capital', '#impacto'],
    mediaIndex: 2,
    likes: 21,
    comments: [
      {
        initials: 'M',
        name: 'María Fernanda',
        time: 'Hace 12 h',
        text: 'Justo lo que buscábamos para crecer.',
      },
    ],
    draft: '',
  },
  {
    author: 'Lorena Vásquez',
    initials: 'L',
    kind: 'Profesional',
    text: '¿Necesitas tu estructura jurídica en orden? Asesoría inicial gratuita para fundadores por tiempo limitado.',
    tags: ['#servicios', '#legal'],
    mediaIndex: 0,
    likes: 11,
    comments: [
      {
        initials: 'A',
        name: 'Academia de Ventas',
        time: 'Ayer',
        text: 'Servicio indispensable para cualquier startup.',
      },
    ],
    draft: '',
  },
  {
    author: 'Academia de Ventas',
    initials: 'A',
    kind: 'Plataforma',
    text: 'Webinar en vivo: cómo cerrar tu primera venta B2B. Regístrate y lleva tus preguntas.',
    tags: ['#webinar', '#ventas'],
    mediaIndex: 1,
    likes: 19,
    comments: [
      {
        initials: 'C',
        name: 'Camila Torres',
        time: 'Ayer',
        text: 'Me apunto, lo anoto en mi agenda.',
      },
    ],
    draft: '',
  },
];

const TIMES = ['Hace 15 min', 'Hace 40 min', 'Hace 1 h', 'Hace 3 h', 'Hace 6 h', 'Hace 8 h', 'Ayer', 'Hace 2 días'];

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [AppNavComponent, AppSidebarComponent, FormsModule, IconComponent, StoryViewerComponent],
  templateUrl: './feed.component.html',
  styleUrl: './feed.component.css',
})
export class FeedComponent implements OnInit, OnDestroy {
  stories: Story[] = [
    { initials: 'V', name: 'Valentina Rojas', note: 'Anuncio de ronda', time: 'hace 5 min', views: '128 vistas', seen: false },
    { initials: 'N', name: 'Nexo Capital', note: 'Nueva inversión', time: 'hace 1 h', views: '1.4k vistas', seen: false },
    { initials: 'A', name: 'Andrés López', note: 'Hito alcanzado', time: 'hace 3 h', views: '86 vistas', seen: true },
    { initials: 'C', name: 'Campus Teclook', note: 'Próximo evento', time: 'hace 6 h', views: '312 vistas', seen: true },
    { initials: 'M', name: 'María Fernanda', note: 'Lanzamiento', time: 'ayer', views: '2.1k vistas', seen: false },
    { initials: 'H', name: 'Hackathon Teclook', note: 'Convocatoria abierta', time: 'ayer', views: '574 vistas', seen: true },
  ];

  posts: Post[] = [];
  isLoading = false;
  hasMore = true;

  get storyWheelCss(): string {
    const lightness = this.storyColorTarget === 'text' ? 84 : this.storyColorTarget === 'b' ? 26 : 46;
    const cached = this.storyWheelCache.get(lightness);
    if (cached) {
      return cached;
    }

    // Stops every 6° para que el degradado de tono sea continuo y no se vean
    // los radios o "líneas" que aparecían al interpolar solo 6 sectores.
    const stops: string[] = [];
    for (let hue = 0; hue <= 360; hue += 6) {
      stops.push(`hsl(${hue} 90% ${lightness}%)`);
    }

    const css = [
      'radial-gradient(circle at 50% 50%, rgba(255,255,255,.97) 0%, rgba(255,255,255,.93) 9%, rgba(255,255,255,.74) 24%, rgba(255,255,255,.46) 42%, rgba(255,255,255,.22) 60%, rgba(255,255,255,.07) 76%, rgba(255,255,255,0) 88%)',
      `conic-gradient(from 0deg, ${stops.join(', ')})`,
    ].join(', ');
    this.storyWheelCache.set(lightness, css);
    return css;
  }

  storyComposerOpen = false;
  storyStep: StoryStep = 'choose';
  storyDraft: StoryDraft = this.emptyStoryDraft();
  storyColorTarget: 'a' | 'b' | 'text' = 'a';
  storyWheelDragging = false;
  storyMedia: StoryMedia | null = null;
  storyError = '';
  editingStory: Story | null = null;
  storyPublishing = false;
  storyToast = '';

  storyViewerOpen = false;
  storyViewerIndex = 0;

  storyCameraActive = false;
  storyCameraError = '';
  storyCameraNotice = '';
  storyCameraMode: 'photo' | 'video' = 'photo';
  storyRecording = false;
  storyRecordingSeconds = 0;
  storyMediaLoading = false;
  private storyCameraStream: MediaStream | null = null;
  private storyCameraVideoEl: HTMLVideoElement | null = null;
  private cameraRequestId = 0;
  private storyRecorder: MediaRecorder | null = null;
  private storyRecordingChunks: Blob[] = [];
  private storyRecordingTimer: number | null = null;
  private storyRecordingStartedAt = 0;
  private storyRecordingSession = 0;
  private mediaLoadId = 0;
  private readonly mediaUrls = new Set<string>();
  private draftMediaUrl: string | null = null;

  private counter = 0;
  private readonly storyWheelCache = new Map<number, string>();
  private storyToastTimer: number | null = null;

  private pendingStoryRefresh = false;

  constructor(
    private readonly profileService: ProfileService,
    private readonly storyRepository: StoryRepositoryService,
    private readonly auth: AuthService,
    private readonly zone: NgZone,
  ) {}

  @ViewChild('storyCameraVideo')
  set storyCameraVideoRef(ref: ElementRef<HTMLVideoElement> | undefined) {
    this.storyCameraVideoEl = ref?.nativeElement ?? null;
    const stream = this.storyCameraStream;
    if (!ref || !stream) {
      return;
    }
    this.attachStoryCameraStream(stream);
  }

  ngOnInit(): void {
    this.posts = [...SEED];
    this.counter = SEED.length;
    void this.loadStories();
  }

  ngOnDestroy(): void {
    this.cameraRequestId += 1;
    this.cancelStoryRecording();
    this.stopStoryCamera();
    this.clearStoryToast();
    this.mediaUrls.forEach((url) => URL.revokeObjectURL(url));
    this.mediaUrls.clear();
    this.draftMediaUrl = null;
  }

  /**
   * Carga las historias visibles. Con backend, la API decide qué se muestra
   * según la visibilidad (público / mi red) y la relación de seguimiento.
   */
  private async loadStories(): Promise<void> {
    if (this.storyRepository.mode !== 'backend') {
      await this.loadStoredStories();
      return;
    }

    try {
      const stories = await this.storyRepository.feed();
      this.zone.run(() => {
        this.stories = stories;
      });
    } catch (error) {
      this.zone.run(() => {
        this.showStoryToast(
          error instanceof Error
            ? error.message
            : 'No pudimos cargar las historias.',
        );
      });
    }
  }

  /**
   * Recupera las historias propias guardadas en el dispositivo (o en la API
   * cuando este configurada) y reconstruye sus object URLs.
   */
  private async loadStoredStories(): Promise<void> {
    if (!this.storyRepository.persistent) {
      return;
    }
    try {
      const stored = await this.storyRepository.hydrate();
      if (!stored.length) {
        return;
      }

      this.zone.run(() => {
        const restored: Story[] = [];
        for (const { story, media } of stored) {
          const restoredStory: Story = {
            ...story,
            own: true,
            seen: true,
            time: storyTimeLabel(story.createdAt),
          };
          if (media) {
            const url = this.createMediaUrl(media.blob);
            if (media.kind === 'video') {
              restoredStory.video = url;
              restoredStory.image = undefined;
            } else {
              restoredStory.image = url;
              restoredStory.video = undefined;
            }
          }
          restored.push(restoredStory);
        }

        const restoredIds = new Set(restored.map((story) => story.id));
        this.stories = [
          ...restored,
          ...this.stories.filter((story) => !story.id || !restoredIds.has(story.id)),
        ];
      });
    } catch {
      // Sin IndexedDB la app sigue funcionando con las historias de la sesion.
    }
  }

  private showStoryToast(message: string): void {
    this.clearStoryToast();
    this.storyToast = message;
    this.storyToastTimer = window.setTimeout(() => {
      this.zone.run(() => {
        this.storyToast = '';
        this.storyToastTimer = null;
      });
    }, 5_000);
  }

  private clearStoryToast(): void {
    if (this.storyToastTimer !== null) {
      window.clearTimeout(this.storyToastTimer);
      this.storyToastTimer = null;
    }
    this.storyToast = '';
  }

  get profile(): UserProfile {
    const p = this.profileService.profile;
    if (p) {
      return p;
    }
    return { role: '', roleLabel: 'Explora la red', displayName: 'Invitado', sub: 'Teclook', initials: 'T' };
  }

  get profileAvatar(): string {
    return this.profileService.avatar;
  }

  get canPublishStory(): boolean {
    if (this.storyRecording || this.storyMediaLoading || this.storyPublishing) {
      return false;
    }
    if (this.storyStep === 'texto') {
      return this.storyDraft.caption.trim().length > 0;
    }
    return this.storyStep === 'media' && !!this.storyMedia;
  }

  get storyVisibilityLabel(): string {
    return this.storyDraft.visibility === 'red' ? 'Mi red' : 'Público';
  }

  get storyColorTargetLabel(): string {
    if (this.storyColorTarget === 'text') {
      return 'Color del texto';
    }
    return this.storyColorTarget === 'b' ? 'Color secundario' : 'Color principal';
  }

  get storyColorA(): string {
    return this.storyColorCss(this.storyDraft.colorA, 46);
  }

  get storyColorB(): string {
    return this.storyColorCss(this.storyDraft.colorB, 26);
  }

  get storyTextColor(): string {
    return this.storyDraft.text ? this.storyColorCss(this.storyDraft.text, 84) : '#ffffff';
  }

  get storyBackgroundCss(): string {
    return `linear-gradient(155deg, ${this.storyColorA}, ${this.storyColorB})`;
  }

  get storyColorMarkers(): {
    key: 'a' | 'b' | 'text';
    label: string;
    color: string;
    left: number;
    top: number;
    light: boolean;
  }[] {
    const markers: {
      key: 'a' | 'b' | 'text';
      label: string;
      value: StoryColorValue;
      baseLightness: number;
      color: string;
    }[] = [
      { key: 'a', label: 'A', value: this.storyDraft.colorA, baseLightness: 46, color: this.storyColorA },
      { key: 'b', label: 'B', value: this.storyDraft.colorB, baseLightness: 26, color: this.storyColorB },
    ];
    if (this.storyDraft.text) {
      markers.push({
        key: 'text',
        label: 'T',
        value: this.storyDraft.text,
        baseLightness: 84,
        color: this.storyTextColor,
      });
    }
    return markers.map(({ key, label, value, baseLightness, color }) => {
      const radians = (value.hue * Math.PI) / 180;
      const radius = (this.clampSaturation(value.saturation) / 100) * 42;
      return {
        key,
        label,
        color,
        left: 50 + radius * Math.sin(radians),
        top: 50 - radius * Math.cos(radians),
        light: this.storyColorLightness(value, baseLightness) > 64,
      };
    });
  }

  get storySubmitLabel(): string {
    return this.editingStory ? 'Guardar cambios' : 'Publicar historia';
  }

  get storyStorageLabel(): string {
    return this.storyRepository.storageLabel;
  }

  get storyStepTitle(): string {
    return this.storyStep === 'texto' ? 'Historia de texto' : 'Historia de foto o video';
  }

  get storyStepSubtitle(): string {
    return this.storyStep === 'texto'
      ? 'Escribe una idea y elige el fondo, el color y el estilo.'
      : 'Sube una foto o un video y añade un mensaje.';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.storyViewerOpen) {
      this.closeStoryViewer();
      return;
    }
    if (this.storyComposerOpen) {
      this.closeStoryComposer();
    }
  }

  openStoryComposer(): void {
    this.resetStoryDraft();
    this.editingStory = null;
    this.storyStep = 'choose';
    this.storyComposerOpen = true;
  }

  closeStoryComposer(): void {
    this.closeStoryCamera();
    this.storyComposerOpen = false;
    this.editingStory = null;
    this.storyStep = 'choose';
    this.resetStoryDraft();
  }

  chooseStoryKind(kind: StoryKind): void {
    this.closeStoryCamera();
    this.storyStep = kind;
    this.storyError = '';
  }

  backToStoryKinds(): void {
    this.closeStoryCamera();
    this.storyStep = 'choose';
    this.storyError = '';
  }

  selectStoryColorTarget(target: 'a' | 'b' | 'text'): void {
    this.storyColorTarget = target;
  }

  resetStoryTextColor(): void {
    this.storyDraft.text = null;
  }

  onStoryWheelDown(event: PointerEvent): void {
    const el = event.currentTarget as HTMLElement;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // sin captura de puntero disponible
    }
    this.storyWheelDragging = true;
    this.applyStoryWheelColor(event, el);
    this.storyError = '';
  }

  onStoryWheelMove(event: PointerEvent): void {
    if (!this.storyWheelDragging) {
      return;
    }
    this.applyStoryWheelColor(event, event.currentTarget as HTMLElement);
  }

  onStoryWheelUp(event?: PointerEvent): void {
    this.storyWheelDragging = false;
    const el = event?.currentTarget as HTMLElement | null;
    if (el && event) {
      try {
        if (el.hasPointerCapture(event.pointerId)) {
          el.releasePointerCapture(event.pointerId);
        }
      } catch {
        // sin captura activa
      }
    }
  }

  selectStoryFont(fontStyle: StoryFont): void {
    this.storyDraft.fontStyle = fontStyle;
  }

  private applyStoryWheelColor(event: PointerEvent, el: HTMLElement): void {
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const maxRadius = rect.width * 0.42;
    const distance = Math.min(Math.hypot(x, y), maxRadius);
    const hue = Math.round((((Math.atan2(x, -y) * 180) / Math.PI) + 360) % 360);
    const saturation = Math.round((distance / maxRadius) * 100);
    const color: StoryColorValue = { hue, saturation };

    if (this.storyColorTarget === 'text') {
      this.storyDraft.text = color;
    } else if (this.storyColorTarget === 'b') {
      this.storyDraft.colorB = color;
    } else {
      this.storyDraft.colorA = color;
    }
  }

  private clampSaturation(saturation: number): number {
    return Math.min(100, Math.max(0, saturation));
  }

  private storyColorLightness(color: StoryColorValue, baseLightness: number): number {
    const saturation = this.clampSaturation(color.saturation);
    return baseLightness + ((100 - baseLightness) * (100 - saturation)) / 100;
  }

  private storyColorCss(color: StoryColorValue, baseLightness: number): string {
    const saturation = this.clampSaturation(color.saturation);
    const lightness = this.storyColorLightness(color, baseLightness);
    return `hsl(${Math.round(color.hue)} ${Math.round(saturation)}% ${Math.round(lightness)}%)`;
  }

  async onStoryMedia(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';

    this.storyError = '';
    this.storyCameraError = '';
    this.storyCameraNotice = '';

    if (!file) {
      return;
    }

    const isImage =
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name);
    const isVideo =
      file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov|ogv|ogg)$/i.test(file.name);

    if (!isImage && !isVideo) {
      this.storyError = 'Selecciona una foto o un video válido (JPG, PNG, WebP, MP4 o WebM).';
      return;
    }

    if (file.size === 0) {
      this.storyError = 'El archivo está vacío. Elige otro.';
      return;
    }

    const maxBytes = isVideo ? STORY_MAX_VIDEO_BYTES : STORY_MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      this.storyError = isVideo
        ? 'El video debe pesar menos de 50 MB.'
        : 'La imagen debe pesar menos de 8 MB.';
      return;
    }

    const requestId = ++this.mediaLoadId;
    this.storyMediaLoading = true;
    const url = this.createMediaUrl(file);

    try {
      if (isVideo) {
        const info = await this.probeStoryVideo(url);
        if (requestId !== this.mediaLoadId) {
          this.revokeMediaUrl(url);
          return;
        }
        if (info.duration > STORY_MAX_VIDEO_SECONDS + 0.5) {
          this.revokeMediaUrl(url);
          this.storyError = 'El video debe durar 60 segundos o menos.';
          return;
        }
        this.setStoryMedia(url, 'video', file.name, true, file, info.duration * 1000);
      } else {
        const info = await this.probeStoryImage(url);
        if (requestId !== this.mediaLoadId) {
          this.revokeMediaUrl(url);
          return;
        }
        if (!info.width || !info.height) {
          throw new Error('imagen sin dimensiones');
        }
        this.setStoryMedia(url, 'image', file.name, true, file);
      }
    } catch {
      this.revokeMediaUrl(url);
      if (requestId === this.mediaLoadId) {
        this.storyError = isVideo
          ? 'No pudimos leer este video. Prueba con un MP4 o WebM.'
          : 'No pudimos leer esta imagen. Prueba con JPG, PNG o WebP.';
      }
    } finally {
      if (requestId === this.mediaLoadId) {
        this.storyMediaLoading = false;
      }
    }
  }

  removeStoryMedia(): void {
    this.storyMedia = null;
    this.releaseDraftMediaUrl();
    this.storyError = '';
  }

  private setStoryMedia(
    url: string,
    kind: StoryMediaKind,
    name: string,
    draft = true,
    blob?: Blob,
    durationMs?: number,
  ): void {
    this.releaseDraftMediaUrl();
    this.storyMedia = {
      src: url,
      kind,
      name,
      blob,
      durationMs: durationMs && Number.isFinite(durationMs) ? Math.round(durationMs) : undefined,
    };
    this.draftMediaUrl = draft ? url : null;
  }

  private createMediaUrl(blob: Blob): string {
    const url = URL.createObjectURL(blob);
    this.mediaUrls.add(url);
    return url;
  }

  private revokeMediaUrl(url: string | null | undefined): void {
    if (!url || !this.mediaUrls.delete(url)) {
      return;
    }
    URL.revokeObjectURL(url);
  }

  private isMediaUrlReferenced(url: string): boolean {
    if (this.draftMediaUrl === url) {
      return true;
    }
    if (this.editingStory && (this.editingStory.image === url || this.editingStory.video === url)) {
      return true;
    }
    return this.stories.some((story) => story.image === url || story.video === url);
  }

  private releaseMediaUrlIfUnused(url: string | null | undefined): void {
    if (!url || !this.mediaUrls.has(url) || this.isMediaUrlReferenced(url)) {
      return;
    }
    this.revokeMediaUrl(url);
  }

  private releaseDraftMediaUrl(): void {
    const url = this.draftMediaUrl;
    this.draftMediaUrl = null;
    this.releaseMediaUrlIfUnused(url);
  }

  private probeStoryImage(url: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => reject(new Error('imagen no válida'));
      image.src = url;
    });
  }

  private probeStoryVideo(url: string): Promise<{ duration: number; width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      const cleanup = () => {
        video.onloadedmetadata = null;
        video.onerror = null;
        video.removeAttribute('src');
        video.load();
      };
      video.onloadedmetadata = () => {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const size = { duration, width: video.videoWidth, height: video.videoHeight };
        cleanup();
        resolve(size);
      };
      video.onerror = () => {
        cleanup();
        reject(new Error('video no válido'));
      };
      video.src = url;
    });
  }

  /**
   * MediaRecorder suele generar WebM sin duracion en los metadatos. Se lee el
   * blob una vez para que el visor pueda calcular el progreso desde el inicio.
   */
  private async attachStoryVideoDuration(url: string): Promise<void> {
    try {
      const info = await this.probeStoryVideo(url);
      if (!Number.isFinite(info.duration) || info.duration <= 0) {
        return;
      }
      this.zone.run(() => {
        if (this.storyMedia?.src === url) {
          this.storyMedia.durationMs = Math.round(info.duration * 1000);
        }
      });
    } catch {
      // el visor usara la duracion que reporte el elemento de video
    }
  }

  get storyRecordingLabel(): string {
    const total = Math.max(0, Math.min(STORY_MAX_VIDEO_SECONDS, this.storyRecordingSeconds));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  get canRecordStoryVideo(): boolean {
    return this.storyCameraActive && !!this.storyCameraStream && !this.storyRecording;
  }

  setStoryCameraMode(mode: 'photo' | 'video'): void {
    if (this.storyCameraMode === mode) {
      return;
    }
    if (this.storyRecording) {
      this.cancelStoryRecording();
    }
    this.storyCameraMode = mode;
    this.storyCameraError = '';
    this.storyCameraNotice = '';
    if (mode === 'video' && this.storyCameraActive) {
      void this.upgradeCameraAudio();
    }
  }

  private async upgradeCameraAudio(): Promise<void> {
    const current = this.storyCameraStream;
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!current || current.getAudioTracks().length > 0 || !media?.getUserMedia) {
      return;
    }

    const requestId = this.cameraRequestId;
    try {
      const stream = await media.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (
        requestId !== this.cameraRequestId ||
        !this.storyCameraActive ||
        this.storyCameraStream !== current ||
        this.storyRecording
      ) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.storyCameraStream = stream;
      this.attachStoryCameraStream(stream);
      current.getTracks().forEach((track) => track.stop());
    } catch {
      if (requestId === this.cameraRequestId) {
        this.storyCameraNotice = 'Grabarás sin audio: el micrófono no está disponible.';
      }
    }
  }

  private cameraErrorMessage(error: unknown): string {
    const name = (error as { name?: string } | null)?.name ?? '';
    switch (name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'Permiso de cámara denegado. Habilítalo en el navegador o sube un archivo.';
      case 'NotFoundError':
      case 'OverconstrainedError':
        return 'No encontramos una cámara disponible. Sube una foto o un video.';
      case 'NotReadableError':
        return 'La cámara está en uso por otra aplicación. Ciérrala e intenta de nuevo.';
      case 'AbortError':
        return 'La cámara se cerró antes de empezar. Intenta de nuevo.';
      default:
        return 'No pudimos abrir la cámara. Revisa los permisos o sube un archivo.';
    }
  }

  private attachStoryCameraStream(stream: MediaStream): void {
    const video = this.storyCameraVideoEl;
    if (!video) {
      return;
    }
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    const played = video.play();
    if (played && typeof played.catch === 'function') {
      played.catch(() => undefined);
    }
  }

  async openStoryCamera(): Promise<void> {
    this.storyError = '';
    this.storyCameraError = '';
    this.storyCameraNotice = '';

    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!media?.getUserMedia) {
      this.storyCameraError = 'Tu navegador no permite abrir la cámara. Sube una foto o un video.';
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      this.storyCameraError = 'La cámara requiere una conexión segura (HTTPS). Sube un archivo.';
      return;
    }
    if (this.storyCameraActive || this.storyRecording) {
      return;
    }

    const requestId = ++this.cameraRequestId;
    this.storyCameraMode = 'photo';
    this.storyRecordingSeconds = 0;
    this.stopStoryCameraStream();

    try {
      const stream = await media.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: false,
      });
      if (requestId !== this.cameraRequestId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.storyCameraStream = stream;
      this.storyCameraActive = true;
      this.attachStoryCameraStream(stream);
    } catch (error) {
      if (requestId !== this.cameraRequestId) {
        return;
      }
      this.storyCameraActive = false;
      this.storyCameraError = this.cameraErrorMessage(error);
    }
  }

  closeStoryCamera(): void {
    this.cameraRequestId += 1;
    this.cancelStoryRecording();
    this.stopStoryCamera();
    this.storyCameraActive = false;
    this.storyCameraError = '';
    this.storyCameraNotice = '';
    this.storyCameraMode = 'photo';
    this.storyRecordingSeconds = 0;
  }

  captureStoryPhoto(): void {
    if (this.storyRecording) {
      return;
    }
    const video = this.storyCameraVideoEl;
    if (!video || !video.videoWidth || !video.videoHeight) {
      this.storyCameraError = 'La cámara todavía se está preparando. Intenta de nuevo.';
      return;
    }

    const aspect = 9 / 16;
    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    let sx = 0;
    let sy = 0;
    let sw = sourceWidth;
    let sh = sourceHeight;

    if (sourceWidth / sourceHeight > aspect) {
      sw = Math.round(sourceHeight * aspect);
      sx = Math.round((sourceWidth - sw) / 2);
    } else {
      sh = Math.round(sourceWidth / aspect);
      sy = Math.round((sourceHeight - sh) / 2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.storyCameraError = 'No pudimos capturar la foto. Intenta de nuevo.';
      return;
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const requestId = this.cameraRequestId;
    canvas.toBlob(
      (blob) => {
        this.zone.run(() => {
          if (requestId !== this.cameraRequestId) {
            return;
          }
          if (!blob) {
            this.storyCameraError = 'No pudimos capturar la foto. Intenta de nuevo.';
            return;
          }
          const url = this.createMediaUrl(blob);
          this.setStoryMedia(url, 'image', 'Foto de cámara', true, blob);
          this.storyError = '';
          this.storyCameraError = '';
          this.storyCameraNotice = '';
          this.closeStoryCamera();
        });
      },
      'image/jpeg',
      0.92,
    );
  }

  startStoryVideo(): void {
    if (this.storyRecording || !this.storyCameraActive) {
      return;
    }
    const stream = this.storyCameraStream;
    if (!stream) {
      this.storyCameraError = 'La cámara todavía se está preparando. Intenta de nuevo.';
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      this.storyCameraError =
        'Tu navegador no permite grabar video. Sube un video desde el dispositivo.';
      return;
    }
    if (this.storyCameraMode !== 'video') {
      this.setStoryCameraMode('video');
    }

    const mimeType = pickStoryVideoMime();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: STORY_VIDEO_BITRATE })
        : new MediaRecorder(stream, { videoBitsPerSecond: STORY_VIDEO_BITRATE });
    } catch {
      try {
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      } catch {
        this.storyCameraError = 'No pudimos iniciar la grabación. Prueba a subir un video.';
        return;
      }
    }

    const session = ++this.storyRecordingSession;
    this.storyRecordingChunks = [];
    this.storyRecorder = recorder;
    recorder.ondataavailable = (chunk) => {
      if (session === this.storyRecordingSession && chunk.data && chunk.data.size > 0) {
        this.storyRecordingChunks.push(chunk.data);
      }
    };
    recorder.onerror = () => {
      this.zone.run(() => {
        if (session === this.storyRecordingSession) {
          this.cancelStoryRecording('La grabación se interrumpió. Intenta de nuevo.');
        }
      });
    };
    recorder.onstop = () => {
      this.zone.run(() => this.finishStoryRecording(session, recorder));
    };

    try {
      recorder.start(1000);
    } catch {
      this.storyRecorder = null;
      this.storyRecordingChunks = [];
      this.storyCameraError = 'No pudimos iniciar la grabación. Prueba a subir un video.';
      return;
    }

    this.storyCameraError = '';
    this.storyCameraNotice = '';
    this.storyRecording = true;
    this.storyRecordingSeconds = 0;
    this.storyRecordingStartedAt = Date.now();
    this.clearStoryRecordingTimer();
    this.storyRecordingTimer = window.setInterval(() => {
      this.zone.run(() => {
        if (!this.storyRecording) {
          return;
        }
        this.storyRecordingSeconds = Math.min(
          STORY_MAX_VIDEO_SECONDS,
          Math.floor((Date.now() - this.storyRecordingStartedAt) / 1000),
        );
        if (this.storyRecordingSeconds >= STORY_MAX_VIDEO_SECONDS) {
          this.stopStoryVideo();
        }
      });
    }, 250);
  }

  stopStoryVideo(): void {
    this.clearStoryRecordingTimer();
    const recorder = this.storyRecorder;
    if (!recorder) {
      this.storyRecording = false;
      return;
    }
    if (recorder.state === 'inactive') {
      return;
    }
    try {
      recorder.stop();
    } catch {
      this.cancelStoryRecording('No pudimos detener la grabación. Cierra la cámara e intenta de nuevo.');
    }
  }

  private finishStoryRecording(session: number, recorder: MediaRecorder): void {
    if (session !== this.storyRecordingSession) {
      return;
    }

    this.clearStoryRecordingTimer();
    this.storyRecorder = null;

    const chunks = this.storyRecordingChunks;
    this.storyRecordingChunks = [];
    const elapsedMs = this.storyRecordingStartedAt ? Date.now() - this.storyRecordingStartedAt : 0;
    this.storyRecordingStartedAt = 0;
    this.storyRecording = false;
    this.storyRecordingSeconds = 0;

    if (!chunks.length || elapsedMs < 800) {
      this.storyCameraError = 'La grabación quedó demasiado corta. Graba al menos un segundo.';
      return;
    }

    const type = recorder.mimeType || chunks[0]?.type || 'video/webm';
    const blob = new Blob(chunks, { type });
    if (!blob.size) {
      this.storyCameraError = 'La grabación quedó vacía. Intenta de nuevo.';
      return;
    }

    const url = this.createMediaUrl(blob);
    this.setStoryMedia(url, 'video', 'Video de cámara', true, blob);
    void this.attachStoryVideoDuration(url);
    this.storyError = '';
    this.storyCameraError = '';
    this.storyCameraNotice = '';
    this.closeStoryCamera();
  }

  private cancelStoryRecording(message = ''): void {
    this.clearStoryRecordingTimer();
    this.storyRecordingSeconds = 0;
    this.storyRecordingStartedAt = 0;
    this.storyRecording = false;
    this.storyRecordingSession += 1;

    const recorder = this.storyRecorder;
    this.storyRecorder = null;
    this.storyRecordingChunks = [];

    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // la grabación ya estaba detenida
      }
    }

    if (message) {
      this.storyCameraError = message;
    }
  }

  private clearStoryRecordingTimer(): void {
    if (this.storyRecordingTimer !== null) {
      window.clearInterval(this.storyRecordingTimer);
      this.storyRecordingTimer = null;
    }
  }

  private stopStoryCamera(): void {
    this.stopStoryCameraStream();
  }

  private stopStoryCameraStream(): void {
    const video = this.storyCameraVideoEl;
    if (video) {
      try {
        video.pause();
      } catch {
        // el elemento ya no está montado
      }
      video.srcObject = null;
    }
    const stream = this.storyCameraStream;
    this.storyCameraStream = null;
    stream?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // la pista ya estaba detenida
      }
    });
  }

  async publishStory(): Promise<void> {
    const caption = this.storyDraft.caption.trim();
    const isText = this.storyStep === 'texto';

    if (this.storyPublishing) {
      return;
    }
    if (this.storyRecording) {
      this.storyError = 'Detén la grabación antes de publicar.';
      return;
    }
    if (this.storyMediaLoading) {
      this.storyError = 'Espera a que termine de cargar el archivo.';
      return;
    }
    if (isText && !caption) {
      this.storyError = 'Escribe el texto de tu historia.';
      return;
    }
    if (!isText && !this.storyMedia) {
      this.storyError = 'Sube una foto o un video para continuar.';
      return;
    }

    const p = this.profile;
    const note = isText
      ? caption.length > 36
        ? `${caption.slice(0, 36).trimEnd()}…`
        : caption
      : caption || (this.storyMedia?.kind === 'video' ? 'Video' : 'Foto');

    const wasEditing = !!this.editingStory;
    const previousMediaId = this.editingStory?.mediaId;
    const mediaUpload =
      !isText && this.storyMedia?.blob
        ? { blob: this.storyMedia.blob, kind: this.storyMedia.kind, name: this.storyMedia.name }
        : null;

    const story: Story = {
      id: this.editingStory?.id ?? `story-${Date.now()}`,
      initials: p.initials,
      name: p.displayName,
      note,
      time: this.editingStory?.time ?? 'Ahora',
      views: this.editingStory?.views ?? '0 vistas',
      seen: this.editingStory?.seen ?? false,
      own: true,
      kind: isText ? 'texto' : 'media',
      caption,
      image: !isText && this.storyMedia?.kind === 'image' ? this.storyMedia.src : undefined,
      video: !isText && this.storyMedia?.kind === 'video' ? this.storyMedia.src : undefined,
      mediaKind: isText ? undefined : this.storyMedia?.kind,
      durationMs: !isText
        ? this.storyMedia?.durationMs ?? this.editingStory?.durationMs
        : undefined,
      mediaId: this.editingStory?.mediaId,
      mediaName: this.editingStory?.mediaName,
      background: isText ? this.storyBackgroundCss : undefined,
      textColor: isText ? this.storyTextColor : undefined,
      colorA: isText ? this.storyDraft.colorA : undefined,
      colorB: isText ? this.storyDraft.colorB : undefined,
      textValue: isText ? this.storyDraft.text ?? undefined : undefined,
      fontStyle: isText ? this.storyDraft.fontStyle : undefined,
      link: isText ? undefined : this.storyDraft.link.trim() || undefined,
      visibility: this.storyDraft.visibility,
      createdAt: this.editingStory?.createdAt ?? Date.now(),
      expiresAt: this.editingStory?.expiresAt,
    };

    this.storyPublishing = true;
    this.storyError = '';

    const backend = this.storyRepository.mode === 'backend';
    let saved: Story | null = null;
    try {
      saved = await this.storyRepository.save(
        story,
        mediaUpload,
        mediaUpload ? previousMediaId : undefined,
      );
      story.id = saved.id ?? story.id;
      story.createdAt = saved.createdAt ?? story.createdAt;
      story.expiresAt = saved.expiresAt ?? story.expiresAt;
      story.mediaId = saved.mediaId ?? story.mediaId;
      story.mediaName = saved.mediaName ?? story.mediaName;
      story.time = storyTimeLabel(story.createdAt);
    } catch (error) {
      if (backend) {
        this.zone.run(() => {
          this.storyPublishing = false;
          this.storyError =
            error instanceof Error ? error.message : 'No pudimos publicar la historia.';
        });
        return;
      }
      saved = null;
    }

    if (backend) {
      const refreshed = await this.storyRepository.feed().catch(() => null);
      this.zone.run(() => {
        if (refreshed) {
          this.stories = refreshed;
        }
        this.storyPublishing = false;
        this.closeStoryCamera();
        this.storyComposerOpen = false;
        this.editingStory = null;
        this.storyStep = 'choose';
        this.resetStoryDraft();
        this.showStoryToast(wasEditing ? 'Historia actualizada' : 'Historia publicada');
      });
      return;
    }

    this.zone.run(() => {
      if (this.editingStory) {
        const previousImage = this.editingStory.image;
        const previousVideo = this.editingStory.video;
        Object.assign(this.editingStory, story);
        this.draftMediaUrl = null;
        this.releaseMediaUrlIfUnused(previousImage);
        this.releaseMediaUrlIfUnused(previousVideo);
      } else {
        this.draftMediaUrl = null;
        this.stories = [story, ...this.stories];
      }

      this.storyPublishing = false;
      this.closeStoryCamera();
      this.storyComposerOpen = false;
      this.editingStory = null;
      this.storyStep = 'choose';
      this.resetStoryDraft();

      if (saved) {
        this.showStoryToast(wasEditing ? 'Historia actualizada' : 'Historia publicada');
      } else {
        this.showStoryToast(
          'La historia quedó solo en esta sesión: no pudimos guardarla en el dispositivo.',
        );
      }
    });
  }

  editStory(story: Story): void {
    const kind: StoryKind = story.kind ?? (story.image || story.video ? 'media' : 'texto');

    this.storyDraft = {
      caption: story.caption ?? '',
      link: story.link ?? '',
      visibility: story.visibility ?? 'publico',
      colorA: story.colorA ?? { hue: 24, saturation: 78 },
      colorB: story.colorB ?? { hue: 18, saturation: 82 },
      text: story.textValue ?? null,
      fontStyle: story.fontStyle ?? 'display',
    };
    this.storyColorTarget = 'a';
    this.storyWheelDragging = false;
    this.closeStoryCamera();
    this.releaseDraftMediaUrl();
    this.storyMedia = null;
    if (story.video) {
      this.setStoryMedia(story.video, 'video', story.mediaName ?? 'Video', false);
    } else if (story.image) {
      this.setStoryMedia(story.image, 'image', story.mediaName ?? 'Imagen', false);
    }
    this.editingStory = story;
    this.storyStep = kind;
    this.storyError = '';
    this.storyPublishing = false;
    this.storyComposerOpen = true;
  }

  private emptyStoryDraft(): StoryDraft {
    return {
      caption: '',
      link: '',
      visibility: 'publico',
      colorA: { hue: 24, saturation: 78 },
      colorB: { hue: 18, saturation: 82 },
      text: null,
      fontStyle: 'display',
    };
  }

  private resetStoryDraft(): void {
    this.releaseDraftMediaUrl();
    this.storyDraft = this.emptyStoryDraft();
    this.storyColorTarget = 'a';
    this.storyWheelDragging = false;
    this.storyMedia = null;
    this.storyError = '';
    this.storyMediaLoading = false;
    this.storyCameraNotice = '';
  }

  @HostListener('window:scroll', ['$event'])
  onScroll(): void {
    const threshold = 400;
    const nearBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - threshold;
    if (nearBottom) {
      this.loadMore();
    }
  }

  loadMore(): void {
    if (this.isLoading || !this.hasMore) {
      return;
    }
    this.isLoading = true;
    const batchSize = 4;
    const start = this.counter;
    this.counter += batchSize;
    window.setTimeout(() => {
      const next = [...this.posts];
      for (let i = 0; i < batchSize; i++) {
        const base = POOL[(start + i) % POOL.length];
        next.push({
          ...base,
          time: TIMES[(start + i) % TIMES.length],
          comments: [...base.comments],
          draft: '',
        });
      }
      this.posts = next;
      this.isLoading = false;
    }, 650);
  }

  addComment(post: Post): void {
    const text = (post.draft ?? '').trim();
    if (!text) {
      return;
    }
    const p = this.profile;
    post.comments = [
      ...post.comments,
      { initials: p.initials, name: p.displayName, time: 'Ahora', text },
    ];
    post.draft = '';
  }

  toggleLike(post: Post): void {
    post.liked = !(post.liked ?? false);
    post.likes += post.liked ? 1 : -1;
  }

  openStory(story: Story): void {
    const index = this.stories.indexOf(story);
    if (index < 0) {
      return;
    }
    this.storyViewerIndex = index;
    this.storyViewerOpen = true;
  }

  closeStoryViewer(): void {
    this.storyViewerOpen = false;
    if (this.pendingStoryRefresh) {
      this.pendingStoryRefresh = false;
      void this.loadStories();
    }
  }

  onStoryViewed(story: Story): void {
    story.seen = true;
    if (!story.own && this.storyRepository.mode === 'backend') {
      void this.storyRepository.view(story).catch(() => undefined);
    }
  }

  /**
   * Sigue o deja de seguir al autor desde el visor. Al cerrar, el feed se
   * recarga para incluir o quitar sus historias de "Mi red".
   */
  async toggleStoryFollow(story: Story): Promise<void> {
    if (!story.authorId || story.own) {
      return;
    }
    const following = !story.following;
    try {
      if (following) {
        await this.auth.follow(story.authorId);
      } else {
        await this.auth.unfollow(story.authorId);
      }
      this.zone.run(() => {
        for (const item of this.stories) {
          if (item.authorId === story.authorId) {
            item.following = following;
          }
        }
        story.following = following;
        this.pendingStoryRefresh = true;
        this.showStoryToast(
          following ? `Ahora sigues a ${story.name}` : `Dejaste de seguir a ${story.name}`,
        );
      });
    } catch (error) {
      this.zone.run(() => {
        this.showStoryToast(
          error instanceof Error ? error.message : 'No pudimos actualizar el seguimiento.',
        );
      });
    }
  }

  editStoryFromViewer(story: Story): void {
    this.storyViewerOpen = false;
    this.editStory(story);
  }

  async removeStoryFromViewer(story: Story): Promise<void> {
    if (!story.own) {
      return;
    }

    try {
      await this.storyRepository.remove(story);
    } catch {
      this.zone.run(() =>
        this.showStoryToast('No pudimos eliminar la historia. Intenta de nuevo.'),
      );
      return;
    }

    this.zone.run(() => {
      const previousImage = story.image;
      const previousVideo = story.video;
      this.stories = this.stories.filter((item) => item !== story);
      this.releaseMediaUrlIfUnused(previousImage);
      this.releaseMediaUrlIfUnused(previousVideo);
      this.showStoryToast('Historia eliminada');
      if (!this.stories.length) {
        this.storyViewerOpen = false;
      }
    });
  }
}