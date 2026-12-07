import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express from "express";
import request from "supertest";
import { MAX_CONCURRENT_IMPORTS, rawUpload, uploadedBytes } from "../src/modules/data-packages/atak/raw-upload.js";
import { errorHandler } from "../src/shared/errors/problem.js";

void describe("Import uploads", () => {
  void it("refuses imports beyond the concurrent limit and frees slots when they finish", async () => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let arrived = 0;
    const app = express();
    app.post("/import", rawUpload, async (incoming, response) => {
      arrived += 1;
      assert.equal(Buffer.from(uploadedBytes(incoming)).toString("utf8"), "<event/>");
      await gate;
      response.sendStatus(204);
    });
    app.use(errorHandler);
    const server = app.listen(0);
    const upload = () => request(server).post("/import").set("Content-Type", "application/xml").send("<event/>");

    try {
      const held = Array.from({ length: MAX_CONCURRENT_IMPORTS }, () => upload().then((response) => response));
      while (arrived < MAX_CONCURRENT_IMPORTS) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      const busy = await upload();
      assert.equal(busy.status, 503);
      assert.equal((busy.body as { code?: string }).code, "IMPORT_BUSY");
      assert.equal(busy.headers["retry-after"], "10");

      release();
      for (const response of await Promise.all(held)) {
        assert.equal(response.status, 204);
      }
      await upload().expect(204);
    } finally {
      server.close();
    }
  });
});
