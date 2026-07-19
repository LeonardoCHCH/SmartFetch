import { HttpError, NetworkError, SmartFetchError, TimeoutError } from "../src/errors";

describe("errores de SmartFetch", () => {
  it("TimeoutError describe la URL y el tiempo superado", () => {
    const error = new TimeoutError("https://api.test/users", 3000);

    expect(error).toBeInstanceOf(SmartFetchError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("TimeoutError");
    expect(error.url).toBe("https://api.test/users");
    expect(error.timeoutMs).toBe(3000);
    expect(error.message).toContain("https://api.test/users");
    expect(error.message).toContain("3000 ms");
  });

  it("HttpError expone el estado y el cuerpo de la respuesta fallida", () => {
    const response = new Response("{}", { status: 503, statusText: "Service Unavailable" });
    const error = new HttpError("https://api.test/users", response, { detail: "caído" });

    expect(error).toBeInstanceOf(SmartFetchError);
    expect(error.name).toBe("HttpError");
    expect(error.status).toBe(503);
    expect(error.statusText).toBe("Service Unavailable");
    expect(error.data).toEqual({ detail: "caído" });
    expect(error.response).toBe(response);
    expect(error.message).toContain("503");
  });

  it("NetworkError conserva el error original como causa", () => {
    const original = new TypeError("fetch failed");
    const error = new NetworkError("https://api.test", original);

    expect(error).toBeInstanceOf(SmartFetchError);
    expect(error.name).toBe("NetworkError");
    expect(error.url).toBe("https://api.test");
    expect(error.cause).toBe(original);
  });
});
