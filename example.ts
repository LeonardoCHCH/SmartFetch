/**
 * Ejemplo de uso de SmartFetch contra la API pública JSONPlaceholder.
 * Ejecutar con: npx ts-node example.ts (o compilar y ejecutar con node).
 */
import { HttpError, SmartFetch, TimeoutError } from "./src/index";

const api = new SmartFetch({
  baseUrl: "https://jsonplaceholder.typicode.com",
  timeout: 5000,
  retries: 2, // 2 reintentos adicionales = hasta 3 intentos en total
  logging: true,
});

interface Post {
  id: number;
  title: string;
  body: string;
  userId: number;
}

/**
 * Recorre los cinco métodos HTTP de la librería usando async/await.
 */
async function ejemploAsyncAwait(): Promise<void> {
  // GET con tipado genérico de la respuesta
  const lista = await api.get<Post[]>("/posts");
  console.log(`GET: se obtuvieron ${lista.data.length} posts (estado ${lista.status})`);

  // POST con cuerpo JSON automático
  const creado = await api.post<Post>("/posts", {
    title: "SmartFetch",
    body: "Wrapper sobre fetch sin dependencias",
    userId: 1,
  });
  console.log(`POST: post creado con id ${creado.data.id}`);

  // PUT y PATCH para actualizar
  const reemplazado = await api.put<Post>("/posts/1", {
    title: "Título nuevo",
    body: "Cuerpo nuevo",
    userId: 1,
  });
  console.log(`PUT: título ahora es "${reemplazado.data.title}"`);

  const parcheado = await api.patch<Post>("/posts/1", { title: "Solo el título" });
  console.log(`PATCH: título ahora es "${parcheado.data.title}"`);

  // DELETE; si la API devuelve un cuerpo vacío, data será null
  const eliminado = await api.delete("/posts/1");
  console.log(`DELETE: estado ${eliminado.status}, data =`, eliminado.data);
}

/**
 * Muestra el mismo consumo pero con promesas encadenadas (.then/.catch).
 */
function ejemploConPromesas(): Promise<void> {
  return api
    .get<Post>("/posts/2")
    .then((respuesta) => {
      console.log(`then(): post "${respuesta.data.title}"`);
    })
    .catch((error) => {
      console.error("catch():", error.message);
    });
}

/**
 * Demuestra los errores controlados: timeout agotado y estado HTTP de error.
 */
async function ejemploDeErrores(): Promise<void> {
  try {
    // Timeout imposible de cumplir para forzar la cancelación
    await api.get("/posts", { timeout: 1 });
  } catch (error) {
    if (error instanceof TimeoutError) {
      console.log(`TimeoutError capturado: ${error.message}`);
    }
  }

  try {
    // Recurso inexistente para forzar un 404
    await api.get("/posts/999999", { retries: 0 });
  } catch (error) {
    if (error instanceof HttpError) {
      console.log(`HttpError capturado: estado ${error.status}`);
    }
  }
}

/**
 * Punto de entrada del ejemplo: ejecuta las tres demostraciones en orden.
 */
async function main(): Promise<void> {
  await ejemploAsyncAwait();
  await ejemploConPromesas();
  await ejemploDeErrores();
}

main().catch((error) => console.error("Error inesperado:", error));
