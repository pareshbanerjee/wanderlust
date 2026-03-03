import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { createProxyMiddleware } from "http-proxy-middleware";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const apiProxy = createProxyMiddleware({
    target: "http://127.0.0.1:8000",
    changeOrigin: true,
    pathFilter: "/api",
  });

  app.use(apiProxy);

  return httpServer;
}
