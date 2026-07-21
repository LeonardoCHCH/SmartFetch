# Guía de defensa — SmartFetch

Material de estudio para la defensa del proyecto. Léanla completa los dos; cualquiera puede recibir cualquier pregunta.

---

## 1. Qué hace la librería y su arquitectura general

**SmartFetch** es un paquete NPM escrito en TypeScript que envuelve la API nativa `fetch` para darle capacidades que trae axios pero sin sus dependencias (y por tanto sin su superficie de vulnerabilidades):

- Timeout configurable con **cancelación real** de la petición.
- **Reintentos automáticos** ante errores del servidor (5xx) y de red.
- Los cinco métodos HTTP principales con una interfaz limpia y tipada.
- Errores controlados y tipados en lugar de fallos crípticos.

**Arquitectura en una frase**: un núcleo mínimo que ejecuta `fetch`, envuelto por una cadena de "aspectos" (funciones decoradoras) que agregan las preocupaciones transversales, y una fachada (`SmartFetch`) que expone la API pública.

```
api.get("/users")
   └── request()  (núcleo privado: resuelve config, arma la petición)
        └── withLogging(            ← registra inicio/fin/duración
              withRetry(            ← repite ante 5xx / errores de red
                withTimeout(        ← cancela con AbortController
                  coreExecutor)))   ← fetch() + conversión a NetworkError
        └── parseBody() + HttpError si el estado no es exitoso
```

## 2. Estructura del código

| Archivo | Responsabilidad |
|---|---|
| `src/index.ts` | Punto de entrada: reexporta la clase, los errores y los tipos públicos. |
| `src/smartFetch.ts` | La clase `SmartFetch`: métodos `get/post/put/patch/delete`, el núcleo privado `request()`, el ejecutor base `coreExecutor`, `buildUrl()` y `parseBody()`. |
| `src/types.ts` | Tipos públicos: `SmartFetchConfig` (config global), `RequestOptions` (opciones por petición), `SmartFetchResponse<T>` (respuesta procesada), `RequestExecutor` (la firma que envuelven los aspectos). |
| `src/errors.ts` | Jerarquía de errores: `SmartFetchError` (base) → `TimeoutError`, `HttpError`, `NetworkError`. |
| `src/aspects/withTimeout.ts` | Aspecto de timeout. |
| `src/aspects/withRetry.ts` | Aspecto de reintentos. |
| `src/aspects/withLogging.ts` | Aspecto de logging. |
| `tests/*.test.ts` | Pruebas unitarias con Jest (34 pruebas): una suite por módulo. |
| `example.ts` | Ejemplo ejecutable contra JSONPlaceholder. |

**Flujo de una petición** (`src/smartFetch.ts`, método `request()`):
1. Resuelve la URL final (`buildUrl`: antepone `baseUrl` a rutas relativas).
2. Calcula la configuración efectiva: opción por petición → si no, config global → si no, valor por defecto (`retries` = 0).
3. Arma el `RequestInit`: método, cabeceras combinadas, cuerpo serializado a JSON (con `Content-Type: application/json` si el usuario no puso otro).
4. Compone los aspectos sobre el ejecutor base y ejecuta.
5. Parsea el cuerpo (`parseBody`): `null` si vacío, objeto si es JSON, texto crudo si no.
6. Si `response.ok` es falso, lanza `HttpError` con estado y cuerpo; si no, devuelve `SmartFetchResponse<T>`.

## 3. Patrones de diseño y AOP

### Decorator (patrón principal)
Cada aspecto es una **función de orden superior** que recibe un `RequestExecutor` (`(url, init) => Promise<Response>`) y devuelve otro con la **misma firma**, añadiendo un comportamiento. Como comparten firma, se componen en cadena en cualquier orden y son intercambiables. Eso es exactamente el patrón Decorator (versión funcional, sin clases): añadir responsabilidades a un objeto sin modificarlo.

### Facade
La clase `SmartFetch` es una fachada: el usuario llama `api.get("/users")` y no ve la composición de aspectos, el `AbortController`, la serialización ni el parseo. Cinco métodos simples sobre un subsistema más complejo.

### Options Object
La configuración entra como un objeto (`SmartFetchConfig`, `RequestOptions`) con todos los campos opcionales y valores por defecto, en lugar de constructores con muchos parámetros posicionales.

**Por qué no más patrones**: no hay estado global que justifique un Singleton, ni familias de algoritmos que justifiquen Strategy, ni construcción compleja que justifique Builder. Agregar patrones sin necesidad es sobre-ingeniería; se eligió lo mínimo que resuelve el problema.

### Dónde está la AOP y cómo funciona
Las **preocupaciones transversales** (timeout, reintentos, logging) son lógica que no pertenece al "qué" de una petición HTTP sino al "cómo" resiliente de ejecutarla. En SmartFetch:

- Cada una vive **aislada en su propio archivo** bajo `src/aspects/` — el núcleo no sabe que existen.
- Se "tejen" (weaving) en `request()` al componer: `withLogging(withRetry(withTimeout(coreExecutor)))`.
- Quitar o añadir un aspecto es una línea; ninguno conoce a los demás.

**Orden de la cadena (pregunta probable)**: el retry envuelve al timeout para que **cada intento tenga su propio timeout completo**; si fuera al revés, un timeout global se agotaría a mitad de los reintentos. El logging va afuera para registrar la operación completa una sola vez.

## 4. Cumplimiento de cada requisito del enunciado

| Requisito | Dónde / cómo |
|---|---|
| Timeout configurable con cancelación automática y error controlado | `src/aspects/withTimeout.ts`: `AbortController` + `setTimeout`; al abortar lanza `TimeoutError` (definido en `src/errors.ts`). Configurable global (`SmartFetchConfig.timeout`) y por petición (`RequestOptions.timeout`). |
| Reintentos automáticos ante 5xx/red, N veces, por defecto un solo intento | `src/aspects/withRetry.ts`. `retries` = reintentos adicionales; por defecto `0` (un solo intento) resuelto en `request()` (`options.retries ?? config.retries ?? 0`). |
| Métodos GET, POST, PUT, PATCH, DELETE | `src/smartFetch.ts`: cinco métodos públicos que delegan en `request()`. |
| async/await y promesas | Todos los métodos devuelven `Promise` nativa; ambos estilos probados en `tests/smartFetch.test.ts` ("estilos de consumo") y demostrados en `example.ts`. |
| TypeScript en todo | Todo `src/`, `tests/` y `example.ts` es TypeScript con `strict: true`. |
| Pruebas con Jest | 34 pruebas unitarias en `tests/`. Sin dependencias de runtime → solo unitarias (lo que pide el enunciado). Se mockea `fetch` para que sean deterministas. |
| GitFlow + GitHub | Ramas `main`, `develop`, cuatro `feature/*` y `release/1.0.0`. Todo integrado en `main`. |
| JSDoc en cada función/método | Todos los métodos (públicos y privados) y funciones llevan JSDoc breve con `@param`/`@returns`. |
| README.md completo | Instalación por NPM, integración, todas las llamadas, manejo de errores. |
| example.ts | En la raíz, ejecutable contra JSONPlaceholder. |
| Paquete NPM listo | `package.json` con `main`, `types`, `files: ["dist"]`, `npm run build` genera JS + `.d.ts`. |
| Patrones y AOP | Sección 3 de esta guía. |
| Cero dependencias de runtime | `package.json` no tiene `dependencies`, solo `devDependencies` (TypeScript y Jest, que no viajan con el paquete instalado). |

## 5. Decisiones técnicas clave (y cómo defenderlas)

**¿Por qué `AbortController` y no `Promise.race`?**
`Promise.race` solo "abandona" la promesa: la petición HTTP seguiría viva consumiendo el socket y el servidor seguiría procesándola. `AbortController` cancela la petición de verdad a nivel de red. El enunciado pide que la petición "se cancele automáticamente" — solo `AbortController` cumple eso literalmente.

**¿Por qué `retries` significa reintentos adicionales?**
El enunciado dice "por defecto, la librería solo realizará un solo intento". Con `retries: 0` por defecto se cumple literalmente: 0 reintentos adicionales = 1 intento. `retries: 2` = 3 intentos en total. Está documentado igual en el JSDoc y el README para que no haya ambigüedad.

**¿Por qué no se reintentan los 4xx ni los timeouts?**
Un 4xx es un error del cliente: la misma petición repetida dará el mismo resultado. El timeout es una cancelación que pidió el propio usuario con su configuración; reintentarla duplicaría el tiempo de espera que él quiso limitar. Los 5xx y errores de red sí son transitorios y por eso se reintentan (es además lo que enumera el enunciado).

**¿Por qué cero dependencias?**
Es la motivación del proyecto: axios arrastra dependencias transitivas que son superficie de vulnerabilidades. SmartFetch usa solo `fetch` nativo (Node ≥ 18 y navegadores). Las `devDependencies` (TypeScript, Jest) no cuentan: solo existen en desarrollo, el paquete publicado (`files: ["dist"]`) es JavaScript plano sin dependencias.

**¿Por qué los errores tienen jerarquía?**
`SmartFetchError` como base permite al consumidor un solo `instanceof` para atrapar todo lo de la librería, o discriminar por tipo (`TimeoutError` vs `HttpError` vs `NetworkError`) para reaccionar distinto. Cada error lleva contexto útil (URL, estado, cuerpo, causa).

**¿Por qué las respuestas vacías devuelven `null`?**
Un `DELETE` que responde `204 No Content` no tiene cuerpo; llamar `response.json()` a ciegas reventaría. `parseBody()` lee primero como texto: vacío → `null`; JSON → objeto; otro contenido → texto crudo. Probado en `tests/smartFetch.test.ts`.

**¿Cómo se probó el timeout sin depender de la red?**
Se mockea `fetch` con una promesa que nunca resuelve pero escucha el evento `abort` de su señal (igual que el fetch real). La prueba verifica dos cosas: que se lanza `TimeoutError` y que `signal.aborted === true` — es decir, que la cancelación fue real.

## 6. Posibles preguntas del profesor

**"¿Qué es un `RequestExecutor`?"**
El tipo función `(url, init) => Promise<Response>` (en `src/types.ts`). Es el contrato común que comparten el núcleo y todos los aspectos; gracias a esa firma común los aspectos son componibles.

**"¿Dónde está el patrón Decorator si no hay clases?"**
El patrón no exige clases: su esencia es envolver un componente con otro del mismo contrato añadiendo comportamiento. Aquí el contrato es `RequestExecutor` y cada `withX` devuelve un ejecutor decorado. Es la forma idiomática del patrón en TypeScript funcional.

**"¿Qué pasa si configuro `timeout` y `retries` a la vez?"**
Cada intento tiene su propio timeout (retry envuelve a timeout). Un timeout agotado no se reintenta; un 5xx o error de red sí, y el nuevo intento parte con el reloj en cero.

**"¿Qué devuelve la librería exactamente?"**
Un `SmartFetchResponse<T>`: `data` (cuerpo parseado y tipado por el genérico), `status`, `statusText`, `headers` y `raw` (el `Response` original por si el usuario necesita algo más).

**"¿Por qué lanzan error en 4xx/5xx si fetch no lo hace?"**
Decisión de diseño estilo axios: para el consumidor, un 404 casi siempre es un caso excepcional y es más seguro que explote un error tipado (`HttpError` con `status` y `data`) a que se le olvide chequear `response.ok`. fetch nativo obliga a ese chequeo manual; la librería lo automatiza — eso es parte de ser un "wrapper avanzado".

**"¿Cómo garantizan que el paquete instala limpio?"**
`npm install smartfetch` descarga solo lo listado en `files` (`dist/`): JavaScript ES2020 + declaraciones `.d.ts`. `main` y `types` apuntan ahí. Sin `dependencies`, `npm ls` del consumidor no arrastra nada.

**"¿Cómo aplicaron GitFlow?"**
`main` solo recibe releases; `develop` integra el trabajo; cada bloque funcional se hizo en una rama `feature/*` que nació de `develop` y se mergeó a `develop` con `--no-ff` (para conservar el contexto de la rama en el historial); al final una rama `release/1.0.0` pasó todo a `main` con su tag `v1.0.0`. Se puede mostrar con `git log --oneline --graph --all`.

**"¿Qué pruebas harían si hubiera dependencias?"**
Pruebas de integración además de las unitarias (lo dice el enunciado). Como no hay dependencias, las unitarias con `fetch` mockeado cubren todo el comportamiento propio de la librería.

**"Muéstrenme el timeout funcionando en vivo"**
Ejecutar `npx ts-node example.ts` (la sección `ejemploDeErrores` fuerza un timeout de 1 ms) o correr `npm test` y señalar `tests/withTimeout.test.ts`.

## 7. Chuleta rápida

- **Stack**: TypeScript 5 (strict), Jest + ts-jest, Node ≥ 18. Cero dependencias de runtime.
- **34 pruebas** unitarias, 5 suites, todas en verde. `npm test` / `npm run build`.
- **Patrones**: Decorator (aspectos), Facade (clase SmartFetch), Options Object (config).
- **AOP**: `src/aspects/` = timeout, retry, logging; se tejen en `request()`; el núcleo no los conoce.
- **Defaults**: sin timeout, `retries: 0` (un intento), logging apagado.
- **Cadena**: logging → retry → timeout → fetch. Cada intento con timeout propio.
