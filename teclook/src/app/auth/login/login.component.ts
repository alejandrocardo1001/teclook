import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { AuthService } from '../../core/auth.service';

const DEMO_EMAIL = 'dev@teclook.com';
const DEMO_PASSWORD = 'demo123456';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthLayoutComponent, IconComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  readonly form: FormGroup<{
    email: FormControl<string>;
    password: FormControl<string>;
    remember: FormControl<boolean>;
  }>;

  hidePassword = true;
  loading = false;
  submitted = false;
  readonly demoEmail = DEMO_EMAIL;
  readonly demoPassword = DEMO_PASSWORD;
  notice: { type: 'success' | 'error'; title: string; text: string } | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly auth: AuthService,
  ) {
    this.form = this.fb.nonNullable.group({
      email: [DEMO_EMAIL, [Validators.required, Validators.email]],
      password: [DEMO_PASSWORD, [Validators.required, Validators.minLength(6)]],
      remember: [true],
    });
  }

  get f() {
    return this.form.controls;
  }

  invalid(controlName: 'email' | 'password'): boolean {
    const control = this.form.get(controlName);
    return !!control && control.invalid && (control.touched || this.submitted);
  }

  async submit(): Promise<void> {
    this.notice = null;
    this.submitted = true;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = (this.form.controls.email.value ?? '').trim().toLowerCase();
    const password = this.form.controls.password.value;
    await this.login(email, password);
  }

  async demoDeveloper(): Promise<void> {
    this.notice = null;
    this.form.patchValue({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    await this.login(DEMO_EMAIL, DEMO_PASSWORD);
  }

  private async login(email: string, password: string): Promise<void> {
    this.loading = true;
    try {
      await this.auth.login(email, password);
      await this.router.navigate(['/feed']);
    } catch (error) {
      this.notice = {
        type: 'error',
        title: 'No pudimos iniciar sesión',
        text: error instanceof Error ? error.message : 'Intenta de nuevo.',
      };
    } finally {
      this.loading = false;
    }
  }
}
