import express, { Application, Request, Response } from "express";

export function createApp(): Application {
  const app = express();

  app.use(express.json());

  app.get("/api/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok" });
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ message: "Route not found" });
  });

  return app;
}
