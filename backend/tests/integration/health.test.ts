import request from "supertest";
import { describe, it, expect } from "@jest/globals";
import { createApp } from "../../src/app";

describe("GET /api/health", () => {
  const app = createApp();

  it("returns 200 and status ok", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: "Route not found" });
  });
});
