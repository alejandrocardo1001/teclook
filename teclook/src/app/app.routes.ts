import { Routes } from '@angular/router';

import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { authGuard, guestGuard } from './core/auth.guard';
import { FeedComponent } from './feed/feed.component';
import { ProfileComponent } from './profile/profile.component';
import { ProfileEditComponent } from './profile-edit/profile-edit.component';
import { EventDetailComponent } from './event-detail/event-detail.component';
import { EventsCatalogComponent } from './events/events-catalog/events-catalog.component';
import { MyEventsComponent } from './events/my-events/my-events.component';
import { EventFormComponent } from './events/event-form/event-form.component';
import { EventsDashboardComponent } from './events-dashboard/events-dashboard.component';
import { MessagingComponent } from './messaging/messaging.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: LoginComponent,
    title: 'Teclook | Iniciar sesión',
    canActivate: [guestGuard],
  },
  {
    path: 'auth/login',
    component: LoginComponent,
    title: 'Teclook | Iniciar sesión',
    canActivate: [guestGuard],
  },
  {
    path: 'auth/registro',
    component: RegisterComponent,
    title: 'Teclook | Crear cuenta',
    canActivate: [guestGuard],
  },
  {
    path: 'feed',
    component: FeedComponent,
    title: 'Teclook | Inicio',
    canActivate: [authGuard],
  },
  {
    path: 'profile',
    component: ProfileComponent,
    title: 'Teclook | Perfil',
    canActivate: [authGuard],
  },
  {
    path: 'profile/editar',
    component: ProfileEditComponent,
    title: 'Teclook | Editar perfil',
    canActivate: [authGuard],
  },
  {
    path: 'profile/events/:id',
    redirectTo: 'events/:id',
  },
  {
    path: 'events',
    component: EventsCatalogComponent,
    title: 'Teclook | Catálogo de eventos',
    canActivate: [authGuard],
  },
  {
    path: 'events/mine',
    component: MyEventsComponent,
    title: 'Teclook | Mis eventos',
    canActivate: [authGuard],
  },
  {
    path: 'events/nuevo',
    component: EventFormComponent,
    title: 'Teclook | Crear evento',
    canActivate: [authGuard],
  },
  {
    path: 'events/dashboard',
    component: EventsDashboardComponent,
    title: 'Teclook | Dashboard de eventos',
    canActivate: [authGuard],
  },
  {
    path: 'events/:id/editar',
    component: EventFormComponent,
    title: 'Teclook | Editar evento',
    canActivate: [authGuard],
  },
  {
    path: 'events/:id',
    component: EventDetailComponent,
    title: 'Teclook | Evento',
    canActivate: [authGuard],
  },
  {
    path: 'mensajes',
    component: MessagingComponent,
    title: 'Teclook | Mensajes',
    canActivate: [authGuard],
  },
  {
    path: '**',
    component: LoginComponent,
    title: 'Teclook | Iniciar sesión',
    canActivate: [guestGuard],
  },
];
