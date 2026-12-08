import { Injectable } from '@angular/core';

import { HydratedStory, Story, StoryMediaUpload } from '../feed/story.model';
import { StoryApiService } from './story-api.service';
import { StoryStoreService } from './story-store.service';

export type StoryRepositoryMode = 'local' | 'backend';

/**
 * Punto unico de acceso a las historias propias.
 *
 * Hoy usa IndexedDB (`StoryStoreService`). Cuando `STORY_API_CONFIG` se active,
 * conmuta a la API HTTP sin tocar el feed. El visor y el compositor solo
 * conocen esta fachada.
 */
@Injectable({ providedIn: 'root' })
export class StoryRepositoryService {
  constructor(
    private readonly local: StoryStoreService,
    private readonly api: StoryApiService,
  ) {}

  get mode(): StoryRepositoryMode {
    return this.api.configured ? 'backend' : 'local';
  }

  /** Indica si los cambios sobreviviran a una recarga de la pagina. */
  get persistent(): boolean {
    return this.mode === 'backend' || this.local.available;
  }

  get storageLabel(): string {
    return this.mode === 'backend' ? 'Guardado en la nube' : 'Guardado en este dispositivo';
  }

  hydrate(): Promise<HydratedStory[]> {
    return this.api.configured ? this.api.hydrate() : this.local.hydrate();
  }

  /**
   * Historias visibles en el feed. En modo backend incluye las públicas, las
   * propias y las de los autores que el usuario sigue. En modo local las
   * historias propias llegan por `hydrate`.
   */
  feed(): Promise<Story[]> {
    return this.api.configured ? this.api.feed() : Promise.resolve([]);
  }

  /** Registra la vista de una historia en el backend (no-op en local). */
  view(story: Story): Promise<void> {
    return this.api.configured ? this.api.view(story) : Promise.resolve();
  }

  save(
    story: Story,
    media?: StoryMediaUpload | null,
    previousMediaId?: string,
  ): Promise<Story> {
    return this.api.configured
      ? this.api.save(story, media)
      : this.local.save(story, media, previousMediaId);
  }

  remove(story: Story): Promise<void> {
    return this.api.configured ? this.api.remove(story) : this.local.remove(story);
  }
}
