import { HttpError, SmartFetch, TimeoutError } from "../src/index";

const fetchMock = jest.fn();
const realFetch = globalThis.fetch;

/** Construye una respuesta JSON para el mock de fetch. */
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeAll(() => {
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = realFetch;
});

beforeEach(() => {
  fetchMock.mockReset();
});

describe("SmartFetch: métodos HTTP", () => {
  it.each(["GET", "DELETE"] as const)("%s envía el método correcto y sin cuerpo", async (method) => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    const api = new SmartFetch();

    const verb = method.toLowerCase() as "get" | "delete";
    const response = await api[verb]("https://api.test/users/1");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/users/1");
    expect(init.method).toBe(method);
    expect(init.body).toBeUndefined();
    expect(response.data).toEqual({ ok: true });
  });

  it.each(["POST", "PUT", "PATCH"] as const)(
    "%s serializa el cuerpo como JSON y fija Content-Type",
    async (method) => {
      fetchMock.mockResolvedValue(jsonResponse({ id: 7 }, 201));
      const api = new SmartFetch();

      const verb = method.toLowerCase() as "post" | "put" | "patch";
      const response = await api[verb]("https://api.test/users", { name: "Ana" });

      const [, init] = fetchMock.mock.calls[0];
      expect(init.method).toBe(method);
      expect(init.body).toBe(JSON.stringify({ name: "Ana" }));
      expect(init.headers["Content-Type"]).toBe("application/json");
      expect(response.status).toBe(201);
      expect(response.data).toEqual({ id: 7 });
    },
  );

  it("no sobrescribe un Content-Type definido por el usuario", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    const api = new SmartFetch();

    await api.post("https://api.test/upload", "<xml/>", {
      headers: { "content-type": "application/xml" },
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers["content-type"]).toBe("application/xml");
    expect(init.headers["Content-Type"]).toBeUndefined();
  });
});

describe("SmartFetch: configuración", () => {
  it("antepone baseUrl a las rutas relativas y combina cabeceras globales y locales", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const api = new SmartFetch({
      baseUrl: "https://api.test/v1/",
      headers: { Authorization: "Bearer token", "X-App": "global" },
    });

    await api.get("/users", { headers: { "X-App": "local" } });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/v1/users");
    expect(init.headers).toEqual({ Authorization: "Bearer token", "X-App": "local" });
  });

  it("respeta las URL absolutas aunque haya baseUrl", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const api = new SmartFetch({ baseUrl: "https://api.test" });

    await api.get("https://otra.api/health");

    expect(fetchMock.mock.calls[0][0]).toBe("https://otra.api/health");
  });
});

describe("SmartFetch: procesamiento de respuestas", () => {
  it("devuelve data null ante respuestas sin cuerpo (204 No Content)", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const api = new SmartFetch();

    const response = await api.delete("https://api.test/users/1");

    expect(response.status).toBe(204);
    expect(response.data).toBeNull();
  });

  it("devuelve el texto crudo cuando la respuesta no es JSON", async () => {
    fetchMock.mockResolvedValue(
      new Response("hola mundo", { status: 200, headers: { "Content-Type": "text/plain" } }),
    );
    const api = new SmartFetch();

    const response = await api.get("https://api.test/saludo");

    expect(response.data).toBe("hola mundo");
  });

  it("lanza HttpError con estado y cuerpo ante respuestas de error", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "no existe" }, 404));
    const api = new SmartFetch();

    const promise = api.get("https://api.test/users/999");

    await expect(promise).rejects.toBeInstanceOf(HttpError);
    await expect(promise).rejects.toMatchObject({ status: 404, data: { error: "no existe" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("SmartFetch: timeout y reintentos integrados", () => {
  it("cancela la petición y lanza TimeoutError al superar el tiempo configurado", async () => {
    fetchMock.mockImplementation(
      (url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("The operation was aborted", "AbortError")),
          );
        }),
    );
    const api = new SmartFetch({ timeout: 30 });

    const promise = api.get("https://api.test/lenta");

    await expect(promise).rejects.toBeInstanceOf(TimeoutError);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal?.aborted).toBe(true);
  });

  it("reintenta ante 5xx según la opción retries y termina exitosamente", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({}, 502))
      .mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    const api = new SmartFetch({ retries: 2 });

    const response = await api.get("https://api.test/inestable");

    expect(response.data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("por defecto realiza un solo intento y lanza HttpError ante 5xx", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    const api = new SmartFetch();

    await expect(api.get("https://api.test/caida")).rejects.toBeInstanceOf(HttpError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("las opciones por petición sobrescriben la configuración global", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    const api = new SmartFetch({ retries: 0 });

    await expect(api.get("https://api.test/caida", { retries: 2 })).rejects.toBeInstanceOf(HttpError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("SmartFetch: estilos de consumo", () => {
  it("funciona con .then()/.catch() además de async/await", () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 1 }));
    const api = new SmartFetch();

    return api
      .get<{ id: number }>("https://api.test/users/1")
      .then((response) => {
        expect(response.data.id).toBe(1);
      });
  });

  it("propaga los errores por .catch()", () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    const api = new SmartFetch();

    return api
      .get("https://api.test/caida")
      .then(() => {
        throw new Error("no debería resolverse");
      })
      .catch((error) => {
        expect(error).toBeInstanceOf(HttpError);
      });
  });
});
