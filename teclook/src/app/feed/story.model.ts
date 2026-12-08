/**
 * Modelo compartido de historias.
 *
 * Lo usan el feed (creacion/edicion), el almacenamiento local (IndexedDB) y el
 * visor a pantalla completa. Mantener aqui los tipos y limites evita que cada
 * pieza tenga su propia copia de las reglas de negocio.
 */

export type StoryKind = 'texto' | 'media';
export type StoryStep = 'choose' | StoryKind;
export type StoryFont = 'display' | 'body';
export type StoryMediaKind = 'image' | 'video';
export type StoryVisibility = 'publico' | 'red';

/** Limites de subida alineados con lo que valida el compositor. */
export const STORY_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const STORY_MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const STORY_MAX_VIDEO_SECONDS = 60;
export const STORY_VIDEO_BITRATE = 4_000_000;

/** Las historias desaparecen a las 24 horas. */
export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

/** Duracion de una historia que no es video (texto o imagen). */
export const STORY_STILL_DURATION_MS = 5_000;

export interface StoryColorValue {
  hue: number;
  saturation: number;
}

export interface Story {
  id?: string;
  /** Identificador de la cuenta que publicó la historia. */
  authorId?: string;
  initials: string;
  name: string;
  note: string;
  time: string;
  views: string;
  seen: boolean;
  own?: boolean;
  kind?: StoryKind;
  caption?: string;
  image?: string;
  video?: string;
  mediaKind?: StoryMediaKind;
  /** Duracion real del video en ms (grabaciones y archivos subidos). */
  durationMs?: number;
  /** Clave del blob en el almacenamiento local o remoto. */
  mediaId?: string;
  /** URL del medio servida por el backend (absoluta o relativa). */
  mediaUrl?: string;
  /** Nombre original del archivo, util para descargas y depuracion. */
  mediaName?: string;
  background?: string;
  textColor?: string;
  colorA?: StoryColorValue;
  colorB?: StoryColorValue;
  textValue?: StoryColorValue;
  fontStyle?: StoryFont;
  link?: string;
  visibility?: StoryVisibility;
  /** Indica si el usuario actual sigue al autor de la historia. */
  following?: boolean;
  /** Marca de creacion (ms). Se usa para la etiqueta de tiempo y la caducidad. */
  createdAt?: number;
  /** Marca de caducidad (ms). Si falta se calcula con createdAt + 24 h. */
  expiresAt?: number;
}

export interface StoryDraft {
  caption: string;
  link: string;
  visibility: StoryVisibility;
  colorA: StoryColorValue;
  colorB: StoryColorValue;
  text: StoryColorValue | null;
  fontStyle: StoryFont;
}

export interface StoryMedia {
  src: string;
  kind: StoryMediaKind;
  name: string;
  durationMs?: number;
  /** Solo existe para archivos recien elegidos/grabados, aun no publicados. */
  blob?: Blob;
}

/** Medio listo para guardar junto a una historia. */
export interface StoryMediaUpload {
  blob: Blob;
  kind: StoryMediaKind;
  name: string;
}

/** Historia recuperada del almacenamiento, con su blob si tiene medio. */
export interface HydratedStory {
  story: Story;
  media: { blob: Blob; kind: StoryMediaKind; name: string } | null;
}

/** Etiqueta relativa ("Ahora", "Hace 5 min", ...) para una historia. */
export function storyTimeLabel(createdAt: number | undefined, now = Date.now()): string {
  if (!createdAt) {
    return 'Ahora';
  }
  const diffMinutes = Math.max(0, Math.floor((now - createdAt) / 60_000));
  if (diffMinutes < 1) {
    return 'Ahora';
  }
  if (diffMinutes < 60) {
    return `Hace ${diffMinutes} min`;
  }
  const hours = Math.floor(diffMinutes / 60);
  if (hours < 24) {
    return `Hace ${hours} h`;
  }
  return 'Ayer';
}

/** Indica si una historia ya supero sus 24 horas de vida. */
export function isStoryExpired(story: Story, now = Date.now()): boolean {
  if (!story.createdAt) {
    return false;
  }
  const expiresAt = story.expiresAt ?? story.createdAt + STORY_TTL_MS;
  return expiresAt <= now;
}

/** Mime de grabacion preferido segun lo que soporte el navegador. */
export function pickStoryVideoMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}
