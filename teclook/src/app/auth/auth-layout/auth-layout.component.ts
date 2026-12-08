import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.css',
})
export class AuthLayoutComponent {
  readonly year = new Date().getFullYear();

  @Input() eyebrow = 'Bienvenido';
  @Input() headline = 'Aprende. Practica. Crece.';
  @Input() description =
    'Una sola cuenta para acceder a todos tus cursos, rutas y herramientas de Teclook.';
}
