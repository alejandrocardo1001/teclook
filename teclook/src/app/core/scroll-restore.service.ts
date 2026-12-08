import { Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

const SCROLL_KEY = 'teclook_scroll_positions';
const MAX_RESTORE_MS = 4000;

/**
 * Conserva la posición de scroll al recargar la página.
 *
 * El navegador solo restaura el scroll si el documento ya tiene su altura
 * final, algo que aquí no ocurre porque las vistas cargan datos por API.
 * Guardamos la posición por ruta en `sessionStorage` y la aplicamos en cuanto
 * el documento alcanza la altura necesaria.
 */
@Injectable({ providedIn: 'root' })
export class ScrollRestoreService {
  private positions: Record<string, number> = {};
  private currentKey = '';
  private saveTimer: number | null = null;
  private restoring = false;

  constructor(private readonly router: Router) {}

  init(): void {
    if (typeof window === 'undefined') {
      return;
    }

    this.currentKey = this.keyFor(location.pathname, location.search);
    this.positions = this.read();

    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }

    window.addEventListener('scroll', () => this.scheduleSave(), { passive: true });
    window.addEventListener('pagehide', () => this.saveNow());
    window.addEventListener('beforeunload', () => this.saveNow());

    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        const url = new URL(event.urlAfterRedirects, location.origin);
        this.currentKey = this.keyFor(url.pathname, url.search);
        this.saveNow();
      }
    });

    this.restore(this.positions[this.currentKey] ?? 0);
  }

  private keyFor(pathname: string, search: string): string {
    return `${pathname}${search}`;
  }

  private read(): Record<string, number> {
    try {
      const raw = sessionStorage.getItem(SCROLL_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer !== null) {
      return;
    }
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 150);
  }

  private saveNow(): void {
    if (this.restoring) {
      return;
    }
    this.positions[this.currentKey] = window.scrollY;
    try {
      sessionStorage.setItem(SCROLL_KEY, JSON.stringify(this.positions));
    } catch {
      // sessionStorage puede estar bloqueado; no es crítico.
    }
  }

  private restore(target: number): void {
    if (target <= 0) {
      return;
    }

    const started = performance.now();
    this.restoring = true;

    const cancel = () => {
      this.restoring = false;
    };
    window.addEventListener('wheel', cancel, { once: true, passive: true });
    window.addEventListener('touchstart', cancel, { once: true, passive: true });
    window.addEventListener('keydown', cancel, { once: true });

    const attempt = () => {
      if (!this.restoring) {
        return;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max >= target - 2) {
        window.scrollTo(0, Math.min(target, max));
        this.restoring = false;
        return;
      }
      if (performance.now() - started >= MAX_RESTORE_MS) {
        window.scrollTo(0, Math.max(0, Math.min(target, max)));
        this.restoring = false;
        return;
      }
      requestAnimationFrame(attempt);
    };

    requestAnimationFrame(attempt);
  }
}
