import { RequestExecutor } from "../types";

/**
 * Aspecto de logging: registra por consola el inicio, el resultado y la
 * duración de cada petición ejecutada.
 *
 * @param execute Ejecutor a envolver.
 * @param enabled Si es `false`, devuelve el ejecutor sin modificar.
 * @returns Ejecutor con registro por consola.
 */
export function withLogging(execute: RequestExecutor, enabled: boolean): RequestExecutor {
  if (!enabled) {
    return execute;
  }
  return async (url, init) => {
    const method = init.method ?? "GET";
    const start = Date.now();
    console.log(`[SmartFetch] → ${method} ${url}`);
    try {
      const response = await execute(url, init);
      console.log(`[SmartFetch] ← ${method} ${url} ${response.status} (${Date.now() - start} ms)`);
      return response;
    } catch (error) {
      console.error(`[SmartFetch] ✖ ${method} ${url} falló tras ${Date.now() - start} ms`, error);
      throw error;
    }
  };
}
