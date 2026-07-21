/**
 * Error base de la librería. Permite capturar cualquier fallo de SmartFetch
 * con un solo `instanceof SmartFetchError`.
 */
export class SmartFetchError extends Error {
  /**
   * @param message Descripción del error.
   */
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Error lanzado cuando una petición se cancela por superar el tiempo máximo de espera. */
export class TimeoutError extends SmartFetchError {
  /** URL de la petición cancelada. */
  readonly url: string;
  /** Tiempo máximo configurado, en milisegundos. */
  readonly timeoutMs: number;

  /**
   * @param url URL de la petición cancelada.
   * @param timeoutMs Tiempo máximo que se superó, en milisegundos.
   */
  constructor(url: string, timeoutMs: number) {
    super(`La petición a "${url}" fue cancelada por superar el tiempo máximo de ${timeoutMs} ms`);
    this.url = url;
    this.timeoutMs = timeoutMs;
  }
}

/** Error lanzado cuando el servidor responde con un código de estado no exitoso. */
export class HttpError extends SmartFetchError {
  /** Código de estado HTTP recibido. */
  readonly status: number;
  /** Texto descriptivo del estado HTTP. */
  readonly statusText: string;
  /** Cuerpo de la respuesta de error, ya parseado. */
  readonly data: unknown;
  /** Objeto `Response` original de la respuesta fallida. */
  readonly response: Response;

  /**
   * @param url URL de la petición fallida.
   * @param response Respuesta recibida del servidor.
   * @param data Cuerpo de la respuesta, ya parseado.
   */
  constructor(url: string, response: Response, data: unknown) {
    super(`La petición a "${url}" falló con estado ${response.status} ${response.statusText}`);
    this.status = response.status;
    this.statusText = response.statusText;
    this.data = data;
    this.response = response;
  }
}

/** Error lanzado cuando la petición no logra comunicarse con el servidor. */
export class NetworkError extends SmartFetchError {
  /** URL con la que no se pudo conectar. */
  readonly url: string;
  /** Error original que provocó el fallo. */
  readonly cause?: unknown;

  /**
   * @param url URL de la petición fallida.
   * @param cause Error original lanzado por fetch.
   */
  constructor(url: string, cause?: unknown) {
    super(`Fallo de red al intentar comunicarse con "${url}"`);
    this.url = url;
    this.cause = cause;
  }
}
