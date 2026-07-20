import { TimeoutError } from "../errors";
import { RequestExecutor } from "../types";

/**
 * Aspecto de timeout: limita el tiempo de espera del ejecutor recibido.
 * Al agotarse el tiempo, cancela la petición en curso mediante `AbortController`
 * y lanza un {@link TimeoutError} descriptivo.
 *
 * @param execute Ejecutor a envolver.
 * @param timeoutMs Tiempo máximo en milisegundos; si se omite, devuelve el ejecutor sin modificar.
 * @returns Ejecutor con control de timeout.
 */
export function withTimeout(execute: RequestExecutor, timeoutMs?: number): RequestExecutor {
  if (timeoutMs === undefined) {
    return execute;
  }
  return async (url, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await execute(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new TimeoutError(url, timeoutMs);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
}
