/**
 * Punto de entrada de SmartFetch: expone el cliente, los errores controlados
 * y los tipos públicos de la librería.
 */
export { SmartFetch } from "./smartFetch";
export { SmartFetchError, TimeoutError, HttpError, NetworkError } from "./errors";
export type {
  HttpMethod,
  SmartFetchConfig,
  RequestOptions,
  SmartFetchResponse,
  RequestExecutor,
} from "./types";
