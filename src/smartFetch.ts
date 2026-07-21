import { withLogging } from "./aspects/withLogging";
import { withRetry } from "./aspects/withRetry";
import { withTimeout } from "./aspects/withTimeout";
import { HttpError, NetworkError } from "./errors";
import {
  HttpMethod,
  RequestExecutor,
  RequestOptions,
  SmartFetchConfig,
  SmartFetchResponse,
} from "./types";

/**
 * Cliente HTTP construido sobre `fetch`, con timeout, reintentos y logging
 * configurables. Todos los métodos devuelven promesas nativas, por lo que la
 * librería puede usarse tanto con `async/await` como con `.then()/.catch()`.
 */
export class SmartFetch {
  private readonly config: SmartFetchConfig;

  /**
   * @param config Configuración global del cliente; todas las opciones son opcionales.
   */
  constructor(config: SmartFetchConfig = {}) {
    this.config = config;
  }

  /**
   * Realiza una petición GET.
   * @param url Ruta relativa a `baseUrl` o URL absoluta.
   * @param options Opciones que sobrescriben la configuración global.
   * @returns Promesa con la respuesta procesada.
   */
  get<T = unknown>(url: string, options?: RequestOptions): Promise<SmartFetchResponse<T>> {
    return this.request<T>("GET", url, undefined, options);
  }

  /**
   * Realiza una petición POST con cuerpo JSON.
   * @param url Ruta relativa a `baseUrl` o URL absoluta.
   * @param body Cuerpo de la petición; se serializa como JSON.
   * @param options Opciones que sobrescriben la configuración global.
   * @returns Promesa con la respuesta procesada.
   */
  post<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<SmartFetchResponse<T>> {
    return this.request<T>("POST", url, body, options);
  }

  /**
   * Realiza una petición PUT con cuerpo JSON.
   * @param url Ruta relativa a `baseUrl` o URL absoluta.
   * @param body Cuerpo de la petición; se serializa como JSON.
   * @param options Opciones que sobrescriben la configuración global.
   * @returns Promesa con la respuesta procesada.
   */
  put<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<SmartFetchResponse<T>> {
    return this.request<T>("PUT", url, body, options);
  }

  /**
   * Realiza una petición PATCH con cuerpo JSON.
   * @param url Ruta relativa a `baseUrl` o URL absoluta.
   * @param body Cuerpo de la petición; se serializa como JSON.
   * @param options Opciones que sobrescriben la configuración global.
   * @returns Promesa con la respuesta procesada.
   */
  patch<T = unknown>(url: string, body?: unknown, options?: RequestOptions): Promise<SmartFetchResponse<T>> {
    return this.request<T>("PATCH", url, body, options);
  }

  /**
   * Realiza una petición DELETE.
   * @param url Ruta relativa a `baseUrl` o URL absoluta.
   * @param options Opciones que sobrescriben la configuración global.
   * @returns Promesa con la respuesta procesada.
   */
  delete<T = unknown>(url: string, options?: RequestOptions): Promise<SmartFetchResponse<T>> {
    return this.request<T>("DELETE", url, undefined, options);
  }

  /**
   * Núcleo de las peticiones: resuelve la configuración efectiva, compone los
   * aspectos (timeout, reintentos, logging), ejecuta la petición y procesa la
   * respuesta. Lanza {@link HttpError} ante estados no exitosos.
   * @param method Método HTTP a utilizar.
   * @param url Ruta relativa o URL absoluta.
   * @param body Cuerpo opcional; se serializa como JSON.
   * @param options Opciones de la petición.
   * @returns Promesa con la respuesta procesada.
   */
  private async request<T>(
    method: HttpMethod,
    url: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<SmartFetchResponse<T>> {
    const fullUrl = this.buildUrl(url);
    const timeout = options.timeout ?? this.config.timeout;
    const retries = options.retries ?? this.config.retries ?? 0;
    const headers: Record<string, string> = { ...this.config.headers, ...options.headers };

    const init: RequestInit = { method, headers };
    if (body !== undefined) {
      const hasContentType = Object.keys(headers).some((key) => key.toLowerCase() === "content-type");
      if (!hasContentType) {
        headers["Content-Type"] = "application/json";
      }
      init.body = JSON.stringify(body);
    }

    const execute = withLogging(
      withRetry(withTimeout(this.coreExecutor, timeout), retries),
      this.config.logging ?? false,
    );

    const response = await execute(fullUrl, init);
    const data = await this.parseBody(response);
    if (!response.ok) {
      throw new HttpError(fullUrl, response, data);
    }
    return {
      data: data as T,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      raw: response,
    };
  }

  /**
   * Ejecutor base sin preocupaciones transversales: invoca `fetch` y convierte
   * sus fallos de conexión en {@link NetworkError}.
   * @param url URL absoluta de la petición.
   * @param init Opciones nativas de fetch.
   * @returns Promesa con la respuesta cruda.
   */
  private readonly coreExecutor: RequestExecutor = async (url, init) => {
    try {
      return await fetch(url, init);
    } catch (error) {
      throw new NetworkError(url, error);
    }
  };

  /**
   * Resuelve la URL final de una petición anteponiendo `baseUrl` a las rutas relativas.
   * @param url Ruta relativa o URL absoluta.
   * @returns URL final de la petición.
   */
  private buildUrl(url: string): string {
    if (!this.config.baseUrl || /^https?:\/\//i.test(url)) {
      return url;
    }
    return `${this.config.baseUrl.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
  }

  /**
   * Convierte el cuerpo de una respuesta en un valor coherente: `null` si viene
   * vacío (por ejemplo, 204 No Content), objeto si es JSON válido y texto crudo
   * en cualquier otro caso.
   * @param response Respuesta de fetch a procesar.
   * @returns Cuerpo parseado.
   */
  private async parseBody(response: Response): Promise<unknown> {
    const text = await response.text();
    if (text === "") {
      return null;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    }
    return text;
  }
}
