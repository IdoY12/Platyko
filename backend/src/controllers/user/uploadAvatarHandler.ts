/**
 * PUT /api/user/avatar/upload — accepts raw JPEG bytes, uploads them to S3 server-side, returns { publicUrl }.
 *
 * Responsibility: validate the bytes are really a whole JPEG of a sensible size (the Content-Type
 * header is client-controlled), store them without EXIF and other personal metadata under a random
 * key owned by the caller, hand back the URL the client then PATCHes, and delete earlier uploads
 * that were never used (L-4).
 * Layer: backend user HTTP handlers
 * Depends on: crypto, storage helpers, logger
 * Consumers: user router (raw body parser + dedicated rate limit)
 */

import { unexpectedErrorReply } from "../../utils/dbErrors.js";
import { randomUUID } from "crypto";
import type { Response } from "express";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { prisma } from "@project/db";
import { deleteAvatarObject, extractAvatarKeyFromUrl, getAvatarPublicUrl, listAvatarKeys, putAvatarObject, rewriteLocalS3UrlForClient } from "../../utils/storage.js";
import { inspectJpeg } from "../../utils/jpegImage.js";
import { logError, logInfo, logWarn } from "../../utils/logger.js";

/** The app sends a square photo of a few hundred pixels; anything far outside this is not an avatar. */
const AVATAR_MIN_SIDE = 32;
const AVATAR_MAX_SIDE = 4096;

/** Deletes the user's stored avatars other than the one just uploaded and the one in use: uploads never PATCHed. */
async function deleteUnusedUploads(userId: string, keepKey: string): Promise<void> {
  try {
    const current = await prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
    const currentKey = current?.avatarUrl ? extractAvatarKeyFromUrl(current.avatarUrl) : null;
    const unused = (await listAvatarKeys(`avatars/${userId}/`)).filter((key) => key !== keepKey && key !== currentKey);
    await Promise.all(unused.map((key) => deleteAvatarObject(key)));
  } catch (error) {
    logWarn("[USER]", "avatar:orphan-cleanup-failed", { userId, reason: error instanceof Error ? error.message : String(error) });
  }
}

export async function putAvatarDirectUpload(req: AuthenticatedRequest, res: Response) {
  const body = req.body as Buffer;

  if (!Buffer.isBuffer(body) || body.length === 0) {
    return res.status(400).json({ error: "Empty or invalid image body" });
  }
  const image = inspectJpeg(body);
  if (!image) {
    return res.status(415).json({ error: "Avatar must be a JPEG image" });
  }
  const sides = [image.width, image.height];
  if (sides.some((side) => side < AVATAR_MIN_SIDE || side > AVATAR_MAX_SIDE)) {
    return res.status(400).json({ error: "Empty or invalid image body" });
  }
  const key = `avatars/${req.user!.userId}/${randomUUID()}.jpg`;

  try {
    await putAvatarObject(key, image.stripped, "image/jpeg");
    await deleteUnusedUploads(req.user!.userId, key);
    const publicUrl = rewriteLocalS3UrlForClient(getAvatarPublicUrl(key), req.hostname);
    logInfo("[USER]", "avatar:upload-ok", { userId: req.user?.userId, bytes: body.length });

    return res.json({ publicUrl });
  } catch (error) {
    logError("[USER]", error, { phase: "avatar-direct-upload", userId: req.user?.userId });

    const reply = unexpectedErrorReply(error, "Upload failed");
    return res.status(reply.status).json(reply.body);
  }
}
