import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedRequest } from "../@types/auth.js";
import { onePerUser } from "./onePerUser.js";

const requestOf = (userId: string) => ({ user: { userId } }) as AuthenticatedRequest;
const responseSpy = () => {
  const response = { status: vi.fn(), json: vi.fn() };
  response.status.mockReturnValue(response);
  return response as unknown as Response & typeof response;
};

describe("one request at a time per user", () => {
  it("answers 429 to a parallel request of the same user and frees the slot afterwards", async () => {
    let finishFirst!: () => void;
    const handler = vi.fn(() => new Promise<void>((resolve) => (finishFirst = resolve)));
    const route = onePerUser(handler);

    const first = route(requestOf("user-a"), responseSpy());
    const second = responseSpy();
    await route(requestOf("user-a"), second);
    expect(second.status).toHaveBeenCalledWith(429);
    expect(handler).toHaveBeenCalledTimes(1);

    finishFirst();
    await first;

    const third = route(requestOf("user-a"), responseSpy());
    expect(handler).toHaveBeenCalledTimes(2);
    finishFirst();
    await third;
  });

  it("frees the slot when the handler throws", async () => {
    const route = onePerUser(vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValue(undefined));
    await expect(route(requestOf("user-c"), responseSpy())).rejects.toThrow("boom");
    const retry = responseSpy();
    await route(requestOf("user-c"), retry);
    expect(retry.status).not.toHaveBeenCalled();
  });
});
