import type { Response } from "express";
import type { AuthenticatedRequest } from "../@types/auth.js";

const usersWithRequestInFlight = new Set<string>();

/**
 * Lets a signed-in user run one request at a time through the handler (mount after authMiddleware).
 * A second request while the first is still working is answered 429, so one account cannot hold
 * every sandbox slot with parallel batches of code answers. The slot is released when the work
 * ends, not when the client disconnects.
 */
export function onePerUser(handler: (request: AuthenticatedRequest, response: Response) => Promise<void>) {
  return async (request: AuthenticatedRequest, response: Response): Promise<void> => {
    const { userId } = request.user!;
    if (usersWithRequestInFlight.has(userId)) {
      response.status(429).json({ error: "A previous request is still being processed. Try again in a moment." });
      return;
    }
    usersWithRequestInFlight.add(userId);
    try {
      await handler(request, response);
    } finally {
      usersWithRequestInFlight.delete(userId);
    }
  };
}
