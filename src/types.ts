/** Métodos HTTP soportados por SmartFetch. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Configuración global del cliente SmartFetch. Todas las opciones son opcionales. */
export interface SmartFetchConfig {
  /** URL base que se antepone a las rutas relativas de cada petición. */
  baseUrl?: string;
  /** Tiempo máximo de espera en milisegundos. Si se omite, no se aplica límite. */
  timeout?: number;
  /**
   * Reintentos ADICIONALES ante respuestas 5xx o errores de red.
   * `0` = un solo intento (valor por defecto); `2` = 2 reintentos adicionales,
   * es decir, hasta 3 intentos en total.
   */
  retries?: number;
  /** Cabeceras comunes que se envían en todas las peticiones. */
  headers?: Record<string, string>;
  /** Activa el registro por consola de cada petición. Desactivado por defecto. */
  logging?: boolean;
}

/** Opciones de una petición individual; sobrescriben la configuración global del cliente. */
export interface RequestOptions {
  /** Tiempo máximo de espera en milisegundos para esta petición. */
  timeout?: number;
  /**
   * Reintentos ADICIONALES para esta petición.
   * `0` = un solo intento; `2` = hasta 3 intentos en total.
   */
  retries?: number;
  /** Cabeceras propias de esta petición; se combinan con las globales. */
  headers?: Record<string, string>;
}

/** Respuesta procesada de una petición exitosa. */
export interface SmartFetchResponse<T = unknown> {
  /** Cuerpo parseado: objeto si era JSON, texto crudo si no, o `null` si venía vacío. */
  data: T;
  /** Código de estado HTTP de la respuesta. */
  status: number;
  /** Texto descriptivo del estado HTTP. */
  statusText: string;
  /** Cabeceras de la respuesta. */
  headers: Headers;
  /** Objeto `Response` original devuelto por fetch. */
  raw: Response;
}

/**
 * Función que ejecuta una petición HTTP. Los aspectos de la librería envuelven
 * funciones con esta firma para añadir comportamiento sin modificar el núcleo.
 */
export type RequestExecutor = (url: string, init: RequestInit) => Promise<Response>;
