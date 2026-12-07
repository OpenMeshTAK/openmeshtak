import express, { type RequestHandler } from "express";
import { ProblemError } from "../../../shared/errors/problem-error.js";
import { MAX_UPLOAD_BYTES } from "./data-package-archive.js";

/**
 * An import keeps the whole upload and its unpacked files in memory, up to a few hundred MB, in
 * the process that also runs the TAK server. Bounding concurrent imports keeps a few editors from
 * exhausting that memory for everyone.
 */
export const MAX_CONCURRENT_IMPORTS = 2;
let runningImports = 0;

function importBusy(): ProblemError {
  return new ProblemError({
    type: "urn:openmeshtak:problem:import-busy",
    title: "Import busy",
    status: 503,
    detail: "Other imports are running. Try again in a moment.",
    code: "IMPORT_BUSY",
  });
}

const parseUpload = express.raw({
  type: ["application/zip", "application/octet-stream", "application/xml", "text/xml"],
  limit: MAX_UPLOAD_BYTES,
});

/**
 * Takes an import slot until the response ends, then reads the upload as raw bytes (ZIP or CoT
 * XML); JSON bodies are parsed elsewhere and rejected. Runs after authentication, so only
 * authenticated callers can hold a slot.
 */
export const rawUpload: RequestHandler = (request, response, next) => {
  if (runningImports >= MAX_CONCURRENT_IMPORTS) {
    response.setHeader("Retry-After", "10");
    next(importBusy());
    return;
  }
  runningImports += 1;
  response.once("close", () => {
    runningImports -= 1;
  });
  parseUpload(request, response, next);
};

export function uploadedBytes(request: unknown): Uint8Array {
  const body = (request as { body?: unknown }).body;
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw new ProblemError({
      type: "urn:openmeshtak:problem:unsupported-media-type",
      title: "Unsupported upload",
      status: 415,
      detail: "Send the Data Package as application/zip or a CoT file as application/xml.",
      code: "UNSUPPORTED_MEDIA_TYPE",
    });
  }
  return new Uint8Array(body);
}
