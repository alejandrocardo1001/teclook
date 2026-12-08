import { Injectable } from '@angular/core';

import {
  HydratedStory,
  STORY_TTL_MS,
  Story,
  StoryMediaKind,
  StoryMediaUpload,
  storyTimeLabel,
} from '../feed/story.model';

/** Nombre y version del almacenamiento local de historias. */
const DB_NAME = 'teclook-stories';
const DB_VERSION = 1;
const STORY_STORE = 'stories';
const MEDIA_STORE = 'media';

type StoredStoryData = Omit<
  Story,
  | 'id'
  | 'image'
  | 'video'
  | 'seen'
  | 'own'
  | 'time'
  | 'createdAt'
  | 'expiresAt'
  | 'mediaId'
  | 'mediaName'
>;

interface StoredStoryRecord {
  id: string;
  createdAt: number;
  expiresAt: number;
  mediaId?: string;
  mediaName?: string;
  story: StoredStoryData;
}

interface StoredMediaRecord {
  id: string;
  blob: Blob;
  kind: StoryMediaKind;
  name: string;
  createdAt: number;
}

/**
 * Persistencia local de las historias propias mientras no hay backend.
 *
 * Guarda metadatos en `stories` y blobs en `media` (separados para no
 * duplicar archivos grandes en cada actualizacion de texto). Al abrir la app
 * purga historias con mas de 24 h y blobs huerfanos.
 *
 * El feed nunca usa esta clase directamente: habla con `StoryRepositoryService`,
 * que decide entre este almacenamiento y la API remota.
 */
@Injectable({ providedIn: 'root' })
export class StoryStoreService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  get available(): boolean {
    return typeof indexedDB !== 'undefined';
  }

  /**
   * Recupera las historias vigentes, de mas reciente a mas antigua.
   * Tambien elimina las caducadas y los medios que ya nadie referencia.
   */
  async hydrate(): Promise<HydratedStory[]> {
    const [records, mediaRecords] = await Promise.all([
      this.readAll<StoredStoryRecord>(STORY_STORE),
      this.readAll<StoredMediaRecord>(MEDIA_STORE),
    ]);

    const now = Date.now();
    const mediaById = new Map(mediaRecords.map((media) => [media.id, media]));
    const expiredIds: string[] = [];
    const brokenIds: string[] = [];
    const hydrated: HydratedStory[] = [];

    for (const record of records) {
      if (!record.id || !record.story) {
        brokenIds.push(record.id);
        continue;
      }
      if (record.expiresAt <= now) {
        expiredIds.push(record.id);
        continue;
      }
      const media = record.mediaId ? mediaById.get(record.mediaId) : undefined;
      if (record.mediaId && !media) {
        // La historia apunta a un blob que ya no existe: no se puede mostrar.
        brokenIds.push(record.id);
        continue;
      }

      hydrated.push({
        story: {
          ...record.story,
          id: record.id,
          time: storyTimeLabel(record.createdAt, now),
          seen: true,
          own: true,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          mediaId: record.mediaId,
          mediaName: record.mediaName,
        },
        media: media ? { blob: media.blob, kind: media.kind, name: media.name } : null,
      });
    }

    const usedMediaIds = new Set(
      hydrated.map(({ story }) => story.mediaId).filter((id): id is string => !!id),
    );
    const orphanMediaIds = mediaRecords
      .map((media) => media.id)
      .filter((id) => !usedMediaIds.has(id));

    if (expiredIds.length || brokenIds.length || orphanMediaIds.length) {
      await this.runWrite((tx) => {
        const stories = tx.objectStore(STORY_STORE);
        const media = tx.objectStore(MEDIA_STORE);
        for (const id of expiredIds) {
          stories.delete(id);
        }
        for (const id of brokenIds) {
          if (id) {
            stories.delete(id);
          }
        }
        for (const id of orphanMediaIds) {
          media.delete(id);
        }
      });
    }

    return hydrated.sort((a, b) => (b.story.createdAt ?? 0) - (a.story.createdAt ?? 0));
  }

  /**
   * Crea o actualiza una historia. Si `media` viene informado se guarda un blob
   * nuevo y se elimina el anterior (`previousMediaId`) en la misma transaccion.
   */
  async save(
    story: Story,
    media?: StoryMediaUpload | null,
    previousMediaId?: string,
  ): Promise<Story> {
    const createdAt = story.createdAt ?? Date.now();
    const id = story.id ?? this.createId('story');
    const mediaId = media ? this.createId('media') : story.mediaId;
    const mediaName = media ? media.name : story.mediaName;

    const record: StoredStoryRecord = {
      id,
      createdAt,
      expiresAt: createdAt + STORY_TTL_MS,
      mediaId,
      mediaName,
      story: {
        initials: story.initials,
        name: story.name,
        note: story.note,
        views: story.views,
        kind: story.kind,
        caption: story.caption,
        mediaKind: story.mediaKind,
        background: story.background,
        textColor: story.textColor,
        colorA: story.colorA,
        colorB: story.colorB,
        textValue: story.textValue,
        fontStyle: story.fontStyle,
        link: story.link,
        visibility: story.visibility,
      },
    };

    if (media) {
      const mediaRecord: StoredMediaRecord = {
        id: mediaId as string,
        blob: media.blob,
        kind: media.kind,
        name: media.name,
        createdAt: Date.now(),
      };
      await this.runWrite((tx) => {
        tx.objectStore(STORY_STORE).put(record);
        tx.objectStore(MEDIA_STORE).put(mediaRecord);
        if (previousMediaId && previousMediaId !== mediaId) {
          tx.objectStore(MEDIA_STORE).delete(previousMediaId);
        }
      });
    } else {
      await this.runWrite((tx) => {
        tx.objectStore(STORY_STORE).put(record);
        if (previousMediaId && previousMediaId !== mediaId) {
          tx.objectStore(MEDIA_STORE).delete(previousMediaId);
        }
      });
    }

    return {
      ...story,
      id,
      createdAt,
      expiresAt: record.expiresAt,
      mediaId,
      mediaName,
      time: storyTimeLabel(createdAt),
    };
  }

  /** Elimina una historia y su blob. */
  async remove(story: Story): Promise<void> {
    const id = story.id;
    if (!id) {
      return;
    }
    const mediaId = story.mediaId;
    await this.runWrite((tx) => {
      tx.objectStore(STORY_STORE).delete(id);
      if (mediaId) {
        tx.objectStore(MEDIA_STORE).delete(mediaId);
      }
    });
  }

  /** Borra todo el contenido local (util para pruebas y cierre de sesion). */
  async clear(): Promise<void> {
    await this.runWrite((tx) => {
      tx.objectStore(STORY_STORE).clear();
      tx.objectStore(MEDIA_STORE).clear();
    });
  }

  private createId(prefix: string): string {
    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }

  private async readAll<T>(storeName: string): Promise<T[]> {
    const db = await this.openDb();
    return new Promise<T[]>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(storeName, 'readonly');
      } catch (error) {
        reject(this.toError(error));
        return;
      }
      const request = tx.objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () =>
        reject(request.error ?? new Error('No pudimos leer las historias guardadas.'));
    });
  }

  private async runWrite(run: (tx: IDBTransaction) => void): Promise<void> {
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction([STORY_STORE, MEDIA_STORE], 'readwrite');
      } catch (error) {
        reject(this.toError(error));
        return;
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('No pudimos guardar los cambios.'));
      tx.onabort = () => reject(tx.error ?? new Error('La operacion de guardado se cancelo.'));
      try {
        run(tx);
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // la transaccion ya estaba cerrada
        }
        reject(this.toError(error));
      }
    });
  }

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) {
      return this.dbPromise;
    }

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Este navegador no permite guardar historias en el dispositivo.'));
        return;
      }

      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        reject(this.toError(error));
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORY_STORE)) {
          const stories = db.createObjectStore(STORY_STORE, { keyPath: 'id' });
          stories.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(MEDIA_STORE)) {
          db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error ?? new Error('No pudimos abrir el almacenamiento local.'));
      };

      request.onblocked = () => {
        reject(new Error('Cierra otras pestanas de Teclook para guardar las historias.'));
      };
    });

    // Si la apertura falla permitimos reintentar en la proxima operacion.
    this.dbPromise.catch(() => {
      this.dbPromise = null;
    });

    return this.dbPromise;
  }

  private toError(error: unknown): Error {
    return error instanceof Error ? error : new Error('Ocurrio un error de almacenamiento.');
  }
}
