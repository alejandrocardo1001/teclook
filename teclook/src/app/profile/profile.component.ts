import { Component, ElementRef, HostListener, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ImageCropComponent } from '../shared/image-crop/image-crop.component';
import { IconComponent } from '../shared/icon/icon.component';
import { IconName } from '../shared/icon/icons';
import { AuthService } from '../core/auth.service';
import { ProfileService, UserProfile } from '../core/profile.service';
import { EventItem, EventService } from '../core/event.service';

import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { EventCardComponent } from '../shared/event-card/event-card.component';

const TAB_PAGE_KEY = 'teclook_profile_page';
const COVER_KEY = 'teclook_profile_cover';
const AVATAR_KEY = 'teclook_profile_avatar';

interface SocialLink {
  name: string;
  url: string;
  icon: IconName;
}

interface PostComment {
  initials: string;
  name: string;
  time: string;
  text: string;
}

interface Post {
  id: number;
  title: string;
  content: string;
  date: string;
  kind: string;
  tags: string[];
  mediaIndex: number;
  likes: number;
  liked: boolean;
  comments: PostComment[];
  draft?: string;
}

interface ProfileView extends UserProfile {}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppNavComponent,
    AppSidebarComponent,
    ImageCropComponent,
    IconComponent,
    RouterLink,
    EventCardComponent,
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})
export class ProfileComponent implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly auth = inject(AuthService);
  private readonly eventService = inject(EventService);
  private readonly nav = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly myEvents = this.eventService.myEvents;
  readonly attendingEvents = this.eventService.attendingEvents;
  readonly allMyEvents = this.eventService.mine;

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'events' || tab === 'social' || tab === 'posts') {
      this.activeTab = tab;
    }
    void this.eventService.ensureLoaded();
  }

  coverImage = localStorage.getItem(COVER_KEY) ?? '';
  profileImage = localStorage.getItem(AVATAR_KEY) ?? '';

  @ViewChild('coverInput') private coverInput?: ElementRef<HTMLInputElement>;
  @ViewChild('avatarInput') private avatarInput?: ElementRef<HTMLInputElement>;

  get isOwnProfile(): boolean {
    return !!this.profileService.profile;
  }

  get followers(): number {
    return this.auth.user?.followers ?? 0;
  }

  get following(): number {
    return this.auth.user?.following ?? 0;
  }

  private readonly defaultBio =
    'Desarrollador y emprendedor apasionado por construir productos que conectan comunidades tech en toda Latinoamerica.';

  readonly defaultSocialLinks: SocialLink[] = [
    {
      name: 'LinkedIn',
      url: 'https://www.linkedin.com/company/teclook',
      icon: 'linkedin',
    },
    {
      name: 'X',
      url: 'https://x.com/teclook',
      icon: 'x',
    },
    {
      name: 'Instagram',
      url: 'https://www.instagram.com/teclook',
      icon: 'instagram',
    },
    {
      name: 'Facebook',
      url: 'https://www.facebook.com/teclook',
      icon: 'facebook',
    },
    {
      name: 'YouTube',
      url: 'https://www.youtube.com/@teclook',
      icon: 'youtube',
    },
    {
      name: 'GitHub',
      url: 'https://github.com/teclook',
      icon: 'github',
    },
    {
      name: 'TikTok',
      url: 'https://www.tiktok.com/@teclook',
      icon: 'tiktok',
    },
    {
      name: 'Website',
      url: 'https://teclook.com',
      icon: 'globe',
    },
  ];

  posts: Post[] = [
    {
      id: 1,
      title: 'Bienvenida a Teclook',
      content:
        'Comparto mi perfil y los proyectos en los que estoy trabajando esta temporada.',
      date: 'Hace 2 dias',
      kind: 'Actualizacion',
      tags: ['#bienvenida', '#comunidad'],
      mediaIndex: 1,
      likes: 42,
      liked: false,
      comments: [
        {
          initials: 'V',
          name: 'Valentina Rojas',
          time: 'Hace 1 dia',
          text: 'Excelente iniciativa, me encanta el enfoque comunitario.',
        },
        {
          initials: 'A',
          name: 'Andres Mendez',
          time: 'Hace 1 dia',
          text: 'Bienvenido, seguimos de cerca tus proyectos.',
        },
      ],
      draft: '',
    },
    {
      id: 2,
      title: 'Hacia una cultura de producto',
      content:
        'Ideas sobre tecnologia, equipo y como construir productos centrados en las personas.',
      date: 'Hace 5 dias',
      kind: 'Articulo',
      tags: ['#producto', '#emprendimiento'],
      mediaIndex: 2,
      likes: 67,
      liked: false,
      comments: [
        {
          initials: 'N',
          name: 'Nexo Capital',
          time: 'Hace 4 dias',
          text: 'Muy de acuerdo con el enfoque de experimentacion continua.',
        },
      ],
      draft: '',
    },
    {
      id: 3,
      title: 'Hito: 100 usuarios en la beta',
      content:
        'Superamos los primeros 100 usuarios activos con feedback muy positivo.',
      date: 'Hace 1 semana',
      kind: 'Logro',
      tags: ['#hito', '#producto'],
      mediaIndex: 0,
      likes: 91,
      liked: false,
      comments: [
        {
          initials: 'C',
          name: 'Camila Torres',
          time: 'Hace 6 dias',
          text: 'Felicitaciones al equipo, esto recien empieza.',
        },
        {
          initials: 'D',
          name: 'Diego Salazar',
          time: 'Hace 5 dias',
          text: 'Gran trabajo, sigamos creciendo.',
        },
      ],
      draft: '',
    },
    {
      id: 4,
      title: 'Resumen del meetup de fundadores',
      content:
        'Conclusiones del encuentro en Madrid con inversionistas y fundadores.',
      date: 'Hace 2 semanas',
      kind: 'Evento',
      tags: ['#eventos', '#networking'],
      mediaIndex: 2,
      likes: 54,
      liked: false,
      comments: [
        {
          initials: 'L',
          name: 'Lorena Velasco',
          time: 'Hace 2 semanas',
          text: 'Gran oportunidad para conectar con el ecosistema.',
        },
      ],
      draft: '',
    },
    {
      id: 5,
      title: 'Preparar tu primera ronda',
      content:
        'Cinco claves para ordenar metricas, discurso y expectativas antes de levantar capital.',
      date: 'Hace 3 semanas',
      kind: 'Consejo',
      tags: ['#capital', '#inversion'],
      mediaIndex: 1,
      likes: 38,
      liked: false,
      comments: [
        {
          initials: 'M',
          name: 'Maria Pineda',
          time: 'Hace 3 semanas',
          text: 'Justo lo que necesitaba leer, gracias.',
        },
      ],
      draft: '',
    },
    {
      id: 6,
      title: 'Buscamos talento de producto',
      content:
        'Ampliamos el equipo con perfiles de producto y diseno para el proximo trimestre.',
      date: 'Hace 1 mes',
      kind: 'Talento',
      tags: ['#talento', '#hiring'],
      mediaIndex: 0,
      likes: 73,
      liked: false,
      comments: [
        {
          initials: 'H',
          name: 'Hackathon Teclook',
          time: 'Hace 25 dias',
          text: 'Compartimos la busqueda con la comunidad.',
        },
      ],
      draft: '',
    },
    {
      id: 7,
      title: 'Workshop de Angular',
      content:
        'Sesion practica sobre componentes standalone y las novedades del framework.',
      date: 'Hace 1 mes',
      kind: 'Evento',
      tags: ['#angular', '#frontend'],
      mediaIndex: 1,
      likes: 61,
      liked: false,
      comments: [
        {
          initials: 'F',
          name: 'Frontend LATAM',
          time: 'Hace 28 dias',
          text: 'Nos encantaria participar en la proxima edicion.',
        },
      ],
      draft: '',
    },
    {
      id: 8,
      title: 'Metricas que importan en la beta',
      content:
        'Como elegimos las metricas correctas para medir el crecimiento temprano.',
      date: 'Hace 1 mes',
      kind: 'Articulo',
      tags: ['#metricas', '#producto'],
      mediaIndex: 2,
      likes: 45,
      liked: false,
      comments: [],
      draft: '',
    },
    {
      id: 9,
      title: 'Agradecimiento a la comunidad',
      content:
        'Gracias por el apoyo en cada etapa de este proyecto, esto es de todos.',
      date: 'Hace 2 meses',
      kind: 'Actualizacion',
      tags: ['#comunidad', '#gracias'],
      mediaIndex: 0,
      likes: 128,
      liked: false,
      comments: [
        {
          initials: 'P',
          name: 'Paula Restrepo',
          time: 'Hace 2 meses',
          text: 'Un placer acompañar el proceso.',
        },
      ],
      draft: '',
    },
    {
      id: 10,
      title: 'Roadmap del proximo trimestre',
      content:
        'Lo que viene: mejoras de rendimiento, movil y nuevas herramientas.',
      date: 'Hace 2 meses',
      kind: 'Consejo',
      tags: ['#roadmap', '#producto'],
      mediaIndex: 1,
      likes: 52,
      liked: false,
      comments: [],
      draft: '',
    },
    {
      id: 11,
      title: 'Entrevista en el podcast Tech LATAM',
      content:
        'Conversamos sobre construir productos y comunidades en la region.',
      date: 'Hace 2 meses',
      kind: 'Evento',
      tags: ['#podcast', '#tech'],
      mediaIndex: 2,
      likes: 88,
      liked: false,
      comments: [],
      draft: '',
    },
    {
      id: 12,
      title: 'Nuevo sistema de diseño',
      content:
        'Presentamos la libreria de componentes reutilizables del equipo.',
      date: 'Hace 3 meses',
      kind: 'Logro',
      tags: ['#diseno', '#ui'],
      mediaIndex: 0,
      likes: 76,
      liked: false,
      comments: [],
      draft: '',
    },
  ];

  activeTab: 'posts' | 'events' | 'social' = 'posts';

  readonly postsPerPage = 10;

  currentPage = this.loadPage();

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.posts.length / this.postsPerPage));
  }

  get pagedPosts(): Post[] {
    const start = (this.currentPage - 1) * this.postsPerPage;
    return this.posts.slice(start, start + this.postsPerPage);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  private lockedScroll: { y: number; anchorTop: number } | null = null;

  captureScroll(event: MouseEvent): void {
    event.preventDefault();
    const anchorTop = document.querySelector('.profile__panel')?.getBoundingClientRect().top ?? 0;
    this.lockedScroll = { y: window.scrollY, anchorTop };
  }

  setPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) {
      this.lockedScroll = null;
      return;
    }
    const lock = this.lockedScroll;
    this.currentPage = page;
    localStorage.setItem(TAB_PAGE_KEY, String(page));
    requestAnimationFrame(() => {
      if (lock) {
        const after = document.querySelector('.profile__panel')?.getBoundingClientRect().top ?? null;
        const target = after !== null ? lock.y + (after - lock.anchorTop) : lock.y;
        window.scrollTo({ top: Math.max(target, 0), behavior: 'auto' });
      } else {
        window.scrollTo({ top: window.scrollY, behavior: 'auto' });
      }
      this.lockedScroll = null;
    });
  }

  selectedPost: Post | null = null;

  openEvent(event: EventItem): void {
    void this.nav.navigate(['/events', event.id], {
      queryParams: { returnUrl: '/profile' },
    });
  }

  async toggleAttend(event: EventItem): Promise<void> {
    await this.eventService.toggleAttend(event.id);
  }

  pickCover(): void {
    this.coverInput?.nativeElement.click();
  }

  pickAvatar(): void {
    this.avatarInput?.nativeElement.click();
  }

  cropOpen = false;
  cropKind: 'cover' | 'avatar' = 'cover';
  cropFile: File | undefined = undefined;

  onImageChange(event: Event, kind: 'cover' | 'avatar'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.cropKind = kind;
    this.cropFile = file;
    this.cropOpen = true;
  }

  onCropped(dataUrl: string): void {
    if (this.cropKind === 'cover') {
      this.coverImage = dataUrl;
    } else {
      this.profileImage = dataUrl;
    }
    try {
      localStorage.setItem(this.cropKind === 'cover' ? COVER_KEY : AVATAR_KEY, dataUrl);
    } catch {
      // no hay espacio en localStorage; la imagen se mantiene en la sesion actual
    }
    this.closeCrop();
  }

  closeCrop(): void {
    this.cropOpen = false;
    this.cropFile = undefined;
  }

  isAttending(event: EventItem): boolean {
    return this.eventService.isAttending(event.id);
  }

  private readonly fallbackProfile: ProfileView = {
    role: 'founder',
    roleLabel: 'Founder & Developer',
    displayName: 'Tu perfil Teclook',
    sub: 'Completa tu perfil',
    initials: 'TP',
    headline: '',
    bio: '',
    location: '',
    company: '',
    website: '',
    skills: [],
    socials: [],
  };

  get profile(): ProfileView {
    return this.profileService.profile ?? this.fallbackProfile;
  }

  get bio(): string {
    const saved = this.profile.bio?.trim();
    return saved ? saved : this.defaultBio;
  }

  get socialLinks(): SocialLink[] {
    const socials = this.profile.socials ?? [];
    if (!socials.length) {
      return this.defaultSocialLinks;
    }
    const icons = new Map<string, IconName>(
      this.defaultSocialLinks.map((link) => [link.name.toLowerCase(), link.icon] as const),
    );
    const fallbackIcon: IconName = icons.get('website') ?? 'globe';
    return socials.map((social) => ({
      name: social.name,
      url: social.url,
      icon: icons.get(social.name.toLowerCase()) ?? fallbackIcon,
    }));
  }

  get skills(): string[] {
    return this.profile.skills ?? [];
  }

  setTab(tab: 'posts' | 'events' | 'social'): void {
    if (tab === this.activeTab) {
      return;
    }
    this.activeTab = tab;
    this.animatePanel();
  }

  animatePanel(): void {
    this.animating = false;
    requestAnimationFrame(() => {
      this.animating = true;
    });
  }

  animating = false;

  private loadPage(): number {
    const saved = Number(localStorage.getItem(TAB_PAGE_KEY));
    return Number.isInteger(saved) && saved >= 1 ? saved : 1;
  }

  openPost(post: Post): void {
    this.selectedPost = post;
  }

  closePost(): void {
    this.selectedPost = null;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closePost();
    this.closeCrop();
  }

  toggleLike(post: Post): void {
    post.liked = !post.liked;
    post.likes += post.liked ? 1 : -1;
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

  socialHandle(url: string): string {
    return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
}
