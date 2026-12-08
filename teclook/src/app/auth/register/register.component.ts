import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthLayoutComponent } from '../auth-layout/auth-layout.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { IconName } from '../../shared/icon/icons';
import { AuthService } from '../../core/auth.service';
import { UserProfile } from '../../core/profile.service';

type FieldKey =
  | 'role'
  | 'name'
  | 'email'
  | 'password'
  | 'confirm'
  | 'terms'
  | 'projectName'
  | 'projectSector'
  | 'companyName'
  | 'companyEmployees'
  | 'profession'
  | 'experienceYears'
  | 'interest'
  | 'investmentRange'
  | 'investmentExperience';

interface AccountRole {
  value: string;
  label: string;
  hint: string;
  icon: IconName;
}

interface RoleField {
  key: FieldKey;
  label: string;
  type: 'text' | 'select';
  placeholder?: string;
  options?: string[];
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, AuthLayoutComponent, IconComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  readonly roles: AccountRole[] = [
    {
      value: 'emprendedor',
      label: 'Emprendedor',
      hint: 'Lanzo mi proyecto',
      icon: 'bulb',
    },
    {
      value: 'empresario',
      label: 'Empresario',
      hint: 'Gestiono mi empresa',
      icon: 'building',
    },
    {
      value: 'profesional',
      label: 'Profesional',
      hint: 'Ofrezco mis servicios',
      icon: 'briefcase',
    },
    {
      value: 'usuario',
      label: 'Usuario',
      hint: 'Quiero aprender',
      icon: 'user',
    },
    {
      value: 'inversionista',
      label: 'Inversionista',
      hint: 'Financio ideas',
      icon: 'chart',
    },
  ];

  readonly roleFields: Record<string, RoleField[]> = {
    emprendedor: [
      {
        key: 'projectName',
        label: 'Nombre de tu proyecto',
        type: 'text',
        placeholder: 'Escribe el nombre de tu proyecto',
      },
      {
        key: 'projectSector',
        label: '¿A qué se dedica tu negocio?',
        type: 'text',
        placeholder: 'Escribe el sector, por ejemplo: alimentos',
      },
    ],
    empresario: [
      {
        key: 'companyName',
        label: 'Nombre de tu empresa',
        type: 'text',
        placeholder: 'Escribe el nombre de tu empresa',
      },
      {
        key: 'companyEmployees',
        label: '¿Cuántas personas trabajan en tu empresa?',
        type: 'text',
        placeholder: 'Escribe el número, por ejemplo: 25',
      },
    ],
    profesional: [
      {
        key: 'profession',
        label: '¿Cuál es tu profesión o especialidad?',
        type: 'text',
        placeholder: 'Escribe tu profesión, por ejemplo: Diseñador UX',
      },
      {
        key: 'experienceYears',
        label: '¿Cuántos años de experiencia tienes?',
        type: 'text',
        placeholder: 'Escribe los años, por ejemplo: 4',
      },
    ],
    usuario: [
      {
        key: 'interest',
        label: '¿Qué te gustaría aprender?',
        type: 'text',
        placeholder: 'Escribe tu preferencia, por ejemplo: programación',
      },
    ],
    inversionista: [
      {
        key: 'investmentRange',
        label: '¿En qué sector te interesa invertir?',
        type: 'text',
        placeholder: 'Escribe el sector, por ejemplo: tecnología',
      },
      {
        key: 'investmentExperience',
        label: '¿Qué tipo de emprendimientos buscas?',
        type: 'text',
        placeholder: 'Escribe tu preferencia, por ejemplo: startups',
      },
    ],
  };

  private readonly allRoleKeys: FieldKey[] = Object.values(this.roleFields)
    .flat()
    .map((f) => f.key);

  readonly form: FormGroup<{
    role: FormControl<string>;
    name: FormControl<string>;
    email: FormControl<string>;
    password: FormControl<string>;
    confirm: FormControl<string>;
    terms: FormControl<boolean>;
    projectName: FormControl<string>;
    projectSector: FormControl<string>;
    companyName: FormControl<string>;
    companyEmployees: FormControl<string>;
    profession: FormControl<string>;
    experienceYears: FormControl<string>;
    interest: FormControl<string>;
    investmentRange: FormControl<string>;
    investmentExperience: FormControl<string>;
  }>;

  hidePassword = true;
  hideConfirm = true;
  loading = false;
  submitted = false;
  notice: { type: 'success' | 'error'; title: string; text: string; cta?: string } | null =
    null;

  private readonly messages: Record<string, string> = {
    required: 'Este campo es obligatorio',
    email: 'Ingresa un correo válido',
    minlength: 'Mínimo 8 caracteres',
    terms: 'Debes aceptar los términos y la política de privacidad',
    mismatch: 'Las contraseñas no coinciden',
    role: 'Selecciona cómo quieres registrarte',
  };

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
  ) {
    const extraKeys = this.allRoleKeys as Array<Exclude<FieldKey, 'name' | 'email' | 'password' | 'confirm' | 'terms' | 'role'>>;
    const extra = {} as Record<(typeof extraKeys)[number], FormControl<string>>;
    for (const key of extraKeys) {
      extra[key] = this.fb.nonNullable.control('');
    }

    this.form = this.fb.nonNullable.group({
      role: ['', [Validators.required]],
      name: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', [Validators.required, this.matchPasswords]],
      terms: [false, [Validators.requiredTrue]],
      ...extra,
    }) as RegisterComponent['form'];

    this.form.controls.role.valueChanges.subscribe(() => this.syncRoleFields());
    this.form.controls.password.valueChanges.subscribe(() => {
      this.form.controls.confirm.updateValueAndValidity();
    });
  }

  get f() {
    return this.form.controls;
  }

  get activeRole(): string {
    return this.form.controls.role.value ?? '';
  }

  get activeRoleLabel(): string {
    return this.roles.find((r) => r.value === this.activeRole)?.label ?? '';
  }

  get activeRoleFields(): RoleField[] {
    return this.roleFields[this.activeRole] ?? [];
  }

  invalid(controlName: FieldKey): boolean {
    const control = this.form.get(controlName);
    return !!control && control.invalid && (control.touched || this.submitted);
  }

  errorFor(controlName: FieldKey): string {
    const control = this.form.get(controlName);
    const key = control?.errors ? Object.keys(control.errors)[0] : '';
    if (controlName === 'role' && key === 'required') {
      return this.messages['role'];
    }
    if (controlName === 'confirm' && key === 'required') {
      return 'Confirma tu contraseña';
    }
    if (key === 'minlength') {
      const min = control?.errors?.['minlength']?.requiredLength;
      return `Mínimo ${min} caracteres`;
    }
    if (key === 'required' && this.isRoleField(controlName)) {
      return 'Completa este dato';
    }
    return (key && this.messages[key]) || 'Revisa este campo';
  }

  get strength(): number {
    const p = this.form.controls.password.value || '';
    if (!p) {
      return 0;
    }
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[a-záéíóúñ]/.test(p) && /[A-ZÁÉÍÓÚÑ]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^\w\s]/.test(p)) score++;
    return Math.min(score, 4);
  }

  get strengthLabel(): string {
    return ['Muy débil', 'Débil', 'Media', 'Media', 'Fuerte'][this.strength];
  }

  get strengthTone(): 'weak' | 'medium' | 'strong' {
    if (this.strength >= 4) return 'strong';
    if (this.strength >= 2) return 'medium';
    return 'weak';
  }

  get filledBars(): number {
    return this.strength === 0 ? 0 : Math.ceil((this.strength * 3) / 4);
  }

  async submit(): Promise<void> {
    this.notice = null;
    this.submitted = true;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    const profile = this.buildProfile();
    const email = (this.form.controls.email.value ?? '').trim().toLowerCase();
    const password = this.form.controls.password.value;

    try {
      await this.auth.register({
        email,
        password,
        role: profile.role,
        roleLabel: profile.roleLabel,
        displayName: profile.displayName,
        sub: profile.sub,
      });
      this.notice = {
        type: 'success',
        title: 'Cuenta creada',
        text: `Tu registro como ${this.activeRoleLabel} está listo. Ya iniciaste sesión.`,
        cta: 'Ir a mi feed',
      };
      this.form.reset();
      this.submitted = false;
    } catch (error) {
      this.notice = {
        type: 'error',
        title: 'No pudimos crear tu cuenta',
        text: error instanceof Error ? error.message : 'Intenta de nuevo.',
      };
    } finally {
      this.loading = false;
    }
  }

  private buildProfile(): UserProfile {
    const role = this.form.controls.role.value;
    const value = (key: FieldKey): string =>
      (this.form.get(key)?.value ?? '').toString().trim();

    let displayName = value('name');
    let sub = 'Miembro';
    switch (role) {
      case 'emprendedor':
        displayName = value('projectName') || displayName;
        sub = 'Emprendedor';
        break;
      case 'empresario':
        displayName = value('companyName') || displayName;
        sub = 'Empresa';
        break;
      case 'profesional':
        sub = value('profession') || 'Profesional';
        break;
      case 'usuario':
        sub = 'Aprendiz';
        break;
      case 'inversionista':
        sub = 'Inversionista';
        break;
    }
    if (!displayName) {
      displayName = sub;
    }

    return {
      role,
      roleLabel: this.activeRoleLabel,
      displayName,
      sub,
      initials: this.buildInitials(displayName),
    };
  }

  private buildInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  private isRoleField(key: FieldKey): boolean {
    return this.allRoleKeys.includes(key);
  }

  private syncRoleFields(): void {
    const activeKeys = this.activeRoleFields.map((f) => f.key);
    for (const key of this.allRoleKeys) {
      const control = this.form.get(key);
      if (!control) {
        continue;
      }
      if (activeKeys.includes(key)) {
        control.setValidators(Validators.required);
      } else {
        control.reset('');
        control.setValidators(null);
      }
      control.updateValueAndValidity();
    }
  }

  private matchPasswords(control: AbstractControl): ValidationErrors | null {
    const parent = control.parent;
    if (!parent) {
      return null;
    }
    return control.value === parent.get('password')?.value ? null : { mismatch: true };
  }
}