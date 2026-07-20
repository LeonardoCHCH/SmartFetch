import { withTimeout } from "../src/aspects/withTimeout";
import { NetworkError, TimeoutError } from "../src/errors";
import { RequestExecutor } from "../src/types";

/** Ejecutor que nunca responde, pero rechaza cuando su señal se aborta (como fetch real). */
const hangingExecutor: RequestExecutor = (url, init) =>
  new Promise((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(new NetworkError(url, new Error("abortada"))));
  });

describe("withTimeout", () => {
  it("devuelve el ejecutor sin modificar cuando no se configura timeout", () => {
    const execute = jest.fn();
    expect(withTimeout(execute as unknown as RequestExecutor)).toBe(execute);
  });

  it("resuelve normalmente si el ejecutor responde antes del límite", async () => {
    const execute: RequestExecutor = async () => new Response("ok", { status: 200 });
    const response = await withTimeout(execute, 1000)("https://api.test", {});
    expect(response.status).toBe(200);
  });

  it("cancela la petición y lanza TimeoutError al agotarse el tiempo", async () => {
    let capturedSignal: AbortSignal | undefined;
    const execute: RequestExecutor = (url, init) => {
      capturedSignal = init.signal ?? undefined;
      return hangingExecutor(url, init);
    };

    const promise = withTimeout(execute, 30)("https://api.test/lenta", {});

    await expect(promise).rejects.toBeInstanceOf(TimeoutError);
    await expect(promise).rejects.toThrow("30 ms");
    expect(capturedSignal?.aborted).toBe(true);
  });

  it("deja pasar sin alterar los errores ajenos al timeout", async () => {
    const original = new NetworkError("https://api.test");
    const execute: RequestExecutor = async () => {
      throw original;
    };
    await expect(withTimeout(execute, 1000)("https://api.test", {})).rejects.toBe(original);
  });
});
