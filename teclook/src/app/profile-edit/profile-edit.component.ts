import { Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AppNavComponent } from '../layout/app-nav/app-nav.component';
import { AppSidebarComponent } from '../layout/app-sidebar/app-sidebar.component';
import { ImageCropComponent } from '../shared/image-crop/image-crop.component';
import { IconComponent } from '../shared/icon/icon.component';
import { AuthService } from '../core/auth.service';
import { ProfileSocial, ProfileService, UserProfile } from '../core/profile.service';

interface SocialField {
  key: SocialKey;
  label: string;
  placeholder: string;
}

type SocialKey =
  | 'linkedin'
  | 'x'
  | 'instagram'
  | 'facebook'
  | 'youtube'
  | 'github'
  | 'tiktok'
  | 'website';

const SOCIAL_LABELS: Record<SocialKey, string> = {
  linkedin: 'LinkedIn',
  x: 'X',
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  github: 'GitHub',
  tiktok: 'TikTok',
  website: 'Sitio web',
};

const BIO_MAX_LENGTH = 200;
const SKILLS_MAX = 12;

@Component({
  selector: 'app-profile-edit',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    AppNavComponent,
    AppSidebarComponent,
    ImageCropComponent,
    IconComponent,
  ],
  templateUrl: './profile-edit.component.html',
  styleUrl: './profile-edit.component.css',
})
export class ProfileEditComponent {
  private readonly fb = inject(FormBuilder);
  private readonly profileService = inject(ProfileService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly bioMaxLength = BIO_MAX_LENGTH;
  readonly skillsMax = SKILLS_MAX;

  readonly socialFields: SocialField[] = [
    { key: 'linkedin', label: SOCIAL_LABELS['linkedin'], placeholder: 'linkedin.com/in/usuario' },
    { key: 'x', label: SOCIAL_LABELS['x'], placeholder: 'x.com/usuario' },
    { key: 'instagram', label: SOCIAL_LABELS['instagram'], placeholder: 'instagram.com/usuario' },
    { key: 'facebook', label: SOCIAL_LABELS['facebook'], placeholder: 'facebook.com/usuario' },
    { key: 'youtube', label: SOCIAL_LABELS['youtube'], placeholder: 'youtube.com/@usuario' },
    { key: 'github', label: SOCIAL_LABELS['github'], placeholder: 'github.com/usuario' },
    { key: 'tiktok', label: SOCIAL_LABELS['tiktok'], placeholder: 'tiktok.com/@usuario' },
    { key: 'website', label: SOCIAL_LABELS['website'], placeholder: 'tuempresa.com' },
  ];

  readonly form: FormGroup<{
    displayName: FormControl<string>;
    headline: FormControl<string>;
    roleLabel: FormControl<string>;
    company: FormControl<string>;
    location: FormControl<string>;
    website: FormControl<string>;
    bio: FormControl<string>;
    linkedin: FormControl<string>;
    x: FormControl<string>;
    instagram: FormControl<string>;
    facebook: FormControl<string>;
    youtube: FormControl<string>;
    github: FormControl<string>;
    tiktok: FormControl<string>;
  }>;

  skills: string[] = [];
  skillDraft = '';
  submitted = false;
  saveError = '';
  saving = false;

  coverImage = this.profileService.cover;
  profileImage = this.profileService.avatar;

  @ViewChild('coverInput') private coverInput?: ElementRef<HTMLInputElement>;
  @ViewChild('avatarInput') private avatarInput?: ElementRef<HTMLInputElement>;

  constructor() {
    const current = this.profileService.profile;

    this.form = this.fb.nonNullable.group({
      displayName: [current?.displayName ?? '', [Validators.required, Validators.minLength(3)]],
      headline: [current?.headline ?? '', [Validators.maxLength(90)]],
      roleLabel: [current?.roleLabel ?? '', [Validators.maxLength(60)]],
      company: [current?.company ?? '', [Validators.maxLength(80)]],
      location: [current?.location ?? '', [Validators.maxLength(80)]],
      website: [current?.website ?? '', [Validators.maxLength(160), this.urlValidator]],
      bio: [current?.bio ?? '', [Validators.maxLength(BIO_MAX_LENGTH)]],
      linkedin: ['', [Validators.maxLength(160), this.urlValidator]],
      x: ['', [Validators.maxLength(160), this.urlValidator]],
      instagram: ['', [Validators.maxLength(160), this.urlValidator]],
      facebook: ['', [Validators.maxLength(160), this.urlValidator]],
      youtube: ['', [Validators.maxLength(160), this.urlValidator]],
      github: ['', [Validators.maxLength(160), this.urlValidator]],
      tiktok: ['', [Validators.maxLength(160), this.urlValidator]],
    });

    const socials = current?.socials ?? [];
    for (const social of socials) {
      const key = this.socialKeyFor(social.name);
      if (key) {
        this.form.controls[key].setValue(social.url);
      }
    }

    this.skills = [...(current?.skills ?? [])];
  }

  get f() {
    return this.form.controls;
  }

  get initials(): string {
    return this.profileService.profile?.initials ?? 'TP';
  }

  get displayName(): string {
    return this.form.controls.displayName.value || this.profileService.profile?.displayName || 'Tu perfil';
  }

  get bioLength(): number {
    return this.form.controls.bio.value.length;
  }

  invalid(controlName: keyof ProfileEditComponent['form']['controls']): boolean {
    const control = this.form.get(controlName);
    return !!control && control.invalid && (control.touched || this.submitted);
  }

  errorFor(controlName: keyof ProfileEditComponent['form']['controls']): string {
    const control = this.form.get(controlName);
    const key = control?.errors ? Object.keys(control.errors)[0] : '';
    if (key === 'required') {
      return 'Este campo es obligatorio';
    }
    if (key === 'minlength') {
      const min = control?.errors?.['minlength']?.requiredLength;
      return `Mínimo ${min} caracteres`;
    }
    if (key === 'maxlength') {
      const max = control?.errors?.['maxlength']?.requiredLength;
      return `Máximo ${max} caracteres`;
    }
    if (key === 'url') {
      return 'Introduce una URL válida (https://dominio.com)';
    }
    return 'Revisa este campo';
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
      this.profileService.setCover(dataUrl);
    } else {
      this.profileImage = dataUrl;
      this.profileService.setAvatar(dataUrl);
    }
    this.closeCrop();
  }

  closeCrop(): void {
    this.cropOpen = false;
    this.cropFile = undefined;
  }

  addSkill(): void {
    const value = this.skillDraft.trim();
    if (!value) {
      return;
    }
    const exists = this.skills.some((s) => s.toLowerCase() === value.toLowerCase());
    if (!exists && this.skills.length < SKILLS_MAX) {
      this.skills = [...this.skills, value];
    }
    this.skillDraft = '';
  }

  removeSkill(skill: string): void {
    this.skills = this.skills.filter((s) => s !== skill);
  }

  onSkillKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addSkill();
    }
  }

  cancel(): void {
    this.router.navigate(['/profile']);
  }

  async save(): Promise<void> {
    this.submitted = true;
    this.saveError = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const current = this.profileService.profile;
    const socials: ProfileSocial[] = [];
    for (const field of this.socialFields) {
      const url = this.normalizeUrl(this.form.controls[field.key].value);
      if (url) {
        socials.push({ name: field.label, url });
      }
    }
    const website = this.normalizeUrl(this.form.controls.website.value);

    const displayName = this.form.controls.displayName.value.trim();
    const payload: UserProfile = {
      role: current?.role ?? 'usuario',
      roleLabel: this.form.controls.roleLabel.value.trim() || current?.roleLabel || 'Miembro',
      displayName,
      sub: current?.sub ?? 'Miembro',
      initials: this.buildInitials(displayName),
      headline: this.form.controls.headline.value.trim(),
      bio: this.form.controls.bio.value.trim(),
      location: this.form.controls.location.value.trim(),
      company: this.form.controls.company.value.trim(),
      website,
      skills: [...this.skills],
      socials,
    };

    this.profileService.save(payload);
    this.router.navigate(['/profile']);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeCrop();
  }

  private socialKeyFor(name: string): SocialKey | null {
    const entry = (Object.keys(SOCIAL_LABELS) as SocialKey[]).find(
      (key) => SOCIAL_LABELS[key].toLowerCase() === name.trim().toLowerCase(),
    );
    return entry ?? null;
  }

  private normalizeUrl(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
      return '';
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return `https://${trimmed}`;
  }

  private urlValidator(control: AbstractControl): ValidationErrors | null {
    const value = (control.value ?? '').toString().trim();
    if (!value) {
      return null;
    }
    if (!/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(value)) {
      return { url: true };
    }
    return null;
  }

  private buildInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
}
