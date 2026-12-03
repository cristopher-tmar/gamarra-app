export enum BehaviorEventType {
  PRODUCTO_VISTO =
  'PRODUCTO_VISTO',

  FAVORITO_AGREGADO =
  'FAVORITO_AGREGADO',

  FAVORITO_ELIMINADO =
  'FAVORITO_ELIMINADO',

  BUSQUEDA_TEXTO =
  'BUSQUEDA_TEXTO',

  BUSQUEDA_VISUAL =
  'BUSQUEDA_VISUAL',

  RESULTADO_SELECCIONADO =
  'RESULTADO_SELECCIONADO',

  CONTACTO_WHATSAPP =
  'CONTACTO_WHATSAPP',
}

export interface RegisterBehaviorEventRequest {
  tipo: BehaviorEventType;
  sessionId: string;
  productoId?: number;
  terminoBusqueda?: string;
  metadata?: Record<string, unknown>;
}

export interface RegisteredBehaviorEvent {
  id: number;
  tipo: BehaviorEventType;
  usuarioId: number | null;
  productoId: number | null;
  sessionId: string;
  terminoBusqueda: string | null;
  metadata: Record<string, unknown> | null;
  fechaEvento: string;
}

export interface RegisterBehaviorEventResponse {
  mensaje: string;
  /**
   * `false` cuando el API descarta una vista
   * repetida (misma identidad y producto en 30
   * minutos); responde 200 y no es un error.
   */
  registrado: boolean;
  duplicado: boolean;
  evento: RegisteredBehaviorEvent;
}

export interface BehaviorEventData {
  tipo: BehaviorEventType;
  productoId?: number;
  terminoBusqueda?: string;
  metadata?: Record<string, unknown>;
}