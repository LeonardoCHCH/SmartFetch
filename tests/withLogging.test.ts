import { withLogging } from "../src/aspects/withLogging";
import { NetworkError } from "../src/errors";
import { RequestExecutor } from "../src/types";

describe("withLogging", () => {
  let logSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    logSpy = jest.spyOn(console, "log").mockImplementation();
    errorSpy = jest.spyOn(console, "error").mockImplementation();
  });

  afterEach(() => {
    logSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("devuelve el ejecutor sin modificar cuando está desactivado", () => {
    const execute = jest.fn();
    expect(withLogging(execute as unknown as RequestExecutor, false)).toBe(execute);
    expect(logSpy).not.toHaveBeenCalled();
  });

  it("registra el inicio y el resultado de una petición exitosa", async () => {
    const execute: RequestExecutor = async () => new Response("ok", { status: 200 });
    await withLogging(execute, true)("https://api.test/users", { method: "GET" });

    expect(logSpy).toHaveBeenCalledTimes(2);
    expect(logSpy.mock.calls[0][0]).toContain("GET https://api.test/users");
    expect(logSpy.mock.calls[1][0]).toContain("200");
  });

  it("registra el fallo y relanza el error original", async () => {
    const original = new NetworkError("https://api.test");
    const execute: RequestExecutor = async () => {
      throw original;
    };

    await expect(withLogging(execute, true)("https://api.test", { method: "POST" })).rejects.toBe(original);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0][0]).toContain("POST https://api.test");
  });
});
