import { NetworkError } from "../errors";
import { RequestExecutor } from "../types";

/**
 * Aspecto de reintentos: repite la petición ante respuestas 5xx o errores de red.
 * `retries` indica los reintentos ADICIONALES: `0` = un solo intento (comportamiento
 * por defecto de la librería) y `2` = hasta 3 intentos en total. Las respuestas 4xx
 * y los errores de timeout no se reintentan.
 *
 * @param execute Ejecutor a envolver.
 * @param retries Número de reintentos adicionales.
 * @returns Ejecutor con reintentos automáticos.
 */
export function withRetry(execute: RequestExecutor, retries: number): RequestExecutor {
  if (retries <= 0) {
    return execute;
  }
  return async (url, init) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await execute(url, init);
        if (response.status < 500 || attempt === retries) {
          return response;
        }
      } catch (error) {
        if (!(error instanceof NetworkError) || attempt === retries) {
          throw error;
        }
      }
    }
  };
}
