import { withRetry } from "../src/aspects/withRetry";
import { NetworkError, TimeoutError } from "../src/errors";
import { RequestExecutor } from "../src/types";

/** Crea un ejecutor falso a partir de una secuencia de respuestas o errores. */
function executorFromSequence(sequence: Array<number | Error>): jest.Mock {
  const execute = jest.fn();
  for (const step of sequence) {
    if (typeof step === "number") {
      execute.mockImplementationOnce(async () => new Response("cuerpo", { status: step }));
    } else {
      execute.mockRejectedValueOnce(step);
    }
  }
  return execute;
}

describe("withRetry", () => {
  it("devuelve el ejecutor sin modificar cuando retries es 0 (un solo intento)", () => {
    const execute = jest.fn();
    expect(withRetry(execute as unknown as RequestExecutor, 0)).toBe(execute);
  });

  it("reintenta ante respuestas 5xx hasta obtener una exitosa", async () => {
    const execute = executorFromSequence([500, 503, 200]);
    const response = await withRetry(execute, 2)("https://api.test", {});

    expect(response.status).toBe(200);
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("devuelve la última respuesta 5xx al agotar los reintentos", async () => {
    const execute = executorFromSequence([500, 502]);
    const response = await withRetry(execute, 1)("https://api.test", {});

    expect(response.status).toBe(502);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("reintenta ante errores de red y puede recuperarse", async () => {
    const execute = executorFromSequence([new NetworkError("https://api.test"), 200]);
    const response = await withRetry(execute, 1)("https://api.test", {});

    expect(response.status).toBe(200);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("lanza el error de red al agotar los reintentos", async () => {
    const execute = executorFromSequence([
      new NetworkError("https://api.test"),
      new NetworkError("https://api.test"),
    ]);

    await expect(withRetry(execute, 1)("https://api.test", {})).rejects.toBeInstanceOf(NetworkError);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("no reintenta respuestas 4xx", async () => {
    const execute = executorFromSequence([404]);
    const response = await withRetry(execute, 3)("https://api.test", {});

    expect(response.status).toBe(404);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("no reintenta los errores de timeout", async () => {
    const execute = executorFromSequence([new TimeoutError("https://api.test", 100)]);

    await expect(withRetry(execute, 3)("https://api.test", {})).rejects.toBeInstanceOf(TimeoutError);
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
