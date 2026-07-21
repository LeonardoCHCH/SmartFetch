# SmartFetch

Wrapper avanzado sobre `fetch` para TypeScript y JavaScript: timeout con cancelación real, reintentos automáticos ante fallos del servidor o de red, y una interfaz limpia al estilo axios — **sin ninguna dependencia de runtime**. Internamente solo usa la API nativa `fetch`.

## Características

- ⏱️ **Timeout configurable** con cancelación real de la petición (`AbortController`) y error controlado (`TimeoutError`).
- 🔁 **Reintentos automáticos** ante respuestas 5xx y errores de red, configurables por cliente o por petición.
- 🧰 **Métodos HTTP**: `get`, `post`, `put`, `patch` y `delete`, con serialización JSON automática del cuerpo.
- 🤝 **Promesas nativas**: usable con `async/await` o con `.then()/.catch()`.
- 🚨 **Errores controlados y tipados**: `TimeoutError`, `HttpError`, `NetworkError`, todos derivados de `SmartFetchError`.
- 📦 **Cero dependencias de runtime** y tipado completo (`.d.ts` incluidos).

Requiere Node.js 18 o superior (donde `fetch` es nativo) o cualquier navegador moderno.

## Instalación

```bash
npm install smartfetch
```

> Si la librería aún no está publicada en el registro de NPM, puedes instalarla directamente desde el repositorio:
>
> ```bash
> npm install git+https://github.com/<usuario>/<repositorio>.git
> ```

## Integración en un proyecto

Importa el cliente y créalo con la configuración global que necesites. Todas las opciones son opcionales:

```ts
import { SmartFetch } from "smartfetch";

const api = new SmartFetch({
  baseUrl: "https://api.miservicio.com/v1", // se antepone a las rutas relativas
  timeout: 5000,                            // ms; sin límite si se omite
  retries: 2,                               // reintentos ADICIONALES (ver abajo)
  headers: { Authorization: "Bearer <token>" },
  logging: true,                            // registra cada petición por consola
});
```

En JavaScript (CommonJS) también funciona:

```js
const { SmartFetch } = require("smartfetch");
```

### Semántica de `retries`

`retries` cuenta **reintentos adicionales**, no intentos totales:

| Valor | Comportamiento |
|---|---|
| `retries: 0` (por defecto) | Un solo intento, sin reintentos |
| `retries: 2` | 2 reintentos adicionales = hasta **3 intentos en total** |

Solo se reintenta ante respuestas `5xx` y errores de red. Las respuestas `4xx` y los timeouts no se reintentan.

## Cómo hacer las distintas llamadas

Todos los métodos devuelven `Promise<SmartFetchResponse<T>>`, donde `data` es el cuerpo ya parseado (JSON como objeto, texto crudo si no es JSON, o `null` si la respuesta viene vacía, como en un `204 No Content`).

### GET

```ts
interface User {
  id: number;
  name: string;
}

const { data, status } = await api.get<User[]>("/users");
console.log(status, data[0].name);
```

### POST, PUT y PATCH

El cuerpo se serializa automáticamente como JSON y se envía con `Content-Type: application/json` (a menos que definas otro):

```ts
const created = await api.post<User>("/users", { name: "Ana" });
await api.put<User>(`/users/${created.data.id}`, { name: "Ana María" });
await api.patch<User>(`/users/${created.data.id}`, { name: "Ana M." });
```

### DELETE

```ts
const response = await api.delete("/users/1");
console.log(response.status); // 204, con data === null
```

### Opciones por petición

Cualquier petición puede sobrescribir la configuración global:

```ts
await api.get("/reporte-lento", { timeout: 30000, retries: 3 });
await api.post("/upload", "<xml/>", { headers: { "Content-Type": "application/xml" } });
```

### Con promesas (`.then()/.catch()`)

```ts
api.get<User[]>("/users")
  .then((response) => console.log(response.data))
  .catch((error) => console.error(error.message));
```

## Manejo de errores

Todos los fallos se lanzan como errores tipados que descienden de `SmartFetchError`:

```ts
import { HttpError, NetworkError, TimeoutError, SmartFetchError } from "smartfetch";

try {
  const { data } = await api.get("/users/999");
} catch (error) {
  if (error instanceof TimeoutError) {
    console.error(`Timeout de ${error.timeoutMs} ms en ${error.url}`);
  } else if (error instanceof HttpError) {
    console.error(`El servidor respondió ${error.status}`, error.data);
  } else if (error instanceof NetworkError) {
    console.error(`Sin conexión con ${error.url}`);
  }
}
```

| Error | Cuándo se lanza | Propiedades útiles |
|---|---|---|
| `TimeoutError` | La petición superó el tiempo máximo y fue cancelada | `url`, `timeoutMs` |
| `HttpError` | El servidor respondió con un estado no exitoso (4xx/5xx) | `status`, `statusText`, `data`, `response` |
| `NetworkError` | No se pudo establecer comunicación con el servidor | `url`, `cause` |

## Ejemplo completo

Consulta [`example.ts`](./example.ts) para ver un ejemplo ejecutable con todos los métodos y ambos estilos de consumo.

## Desarrollo

```bash
npm install     # instala las dependencias de desarrollo
npm test        # ejecuta las pruebas unitarias (Jest)
npm run build   # compila TypeScript a dist/ con declaraciones .d.ts
```

## Licencia

MIT
