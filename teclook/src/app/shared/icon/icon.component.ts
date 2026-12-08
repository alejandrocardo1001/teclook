import { Component, inject, Input, OnChanges } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { ICONS, IconName } from './icons';

@Component({
  selector: 'app-icon',
  standalone: true,
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.css',
})
export class IconComponent implements OnChanges {
  @Input({ required: true }) name!: IconName;
  @Input() size = 18;

  content: SafeHtml = '';
  fill: string | null = 'none';
  stroke: string | null = 'currentColor';
  strokeWidth: number | null = 1.6;
  isStroke = false;

  private readonly sanitizer = inject(DomSanitizer);

  ngOnChanges(): void {
    const def = ICONS[this.name];
    if (!def) {
      return;
    }

    this.content = this.sanitizer.bypassSecurityTrustHtml(def.content);
    this.fill = def.mode === 'stroke' ? 'none' : def.mode === 'fill' ? 'currentColor' : null;
    this.stroke = def.mode === 'stroke' ? 'currentColor' : null;
    this.strokeWidth = def.mode === 'stroke' ? def.strokeWidth : null;
    this.isStroke = def.mode === 'stroke';
  }
}
