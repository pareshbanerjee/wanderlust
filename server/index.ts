import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { createProxyMiddleware } from "http-proxy-middleware";
import { spawn, execSync } from "child_process";
import path from "node:path";
import fs from "node:fs";

function resolveDir(): string {
  try {
    return __dirname;
  } catch {
    return process.cwd();
  }
}

const ROOT_DIR = resolveDir();

function findPython(): string {
  for (const cmd of ["python3", "python"]) {
    try {
      execSync(`${cmd} --version`, { stdio: "pipe" });
      return cmd;
    } catch {}
  }
  return "python3";
}

function startPythonBackend(): ReturnType<typeof spawn> {
  const pythonCmd = findPython();
  const pythonPort = process.env.PYTHON_PORT || "8000";
  console.log(`Starting Python backend with: ${pythonCmd} on port ${pythonPort}`);
  const proc = spawn(pythonCmd, ["-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", pythonPort], {
    stdio: "inherit",
    env: { ...process.env, PYTHON_PORT: pythonPort },
  });
  proc.on("error", (err) => {
    console.error(`Failed to start Python backend: ${err.message}`);
    setTimeout(startPythonBackend, 3000);
  });
  proc.on("exit", (code) => {
    if (code !== null) {
      console.log(`Python backend exited with code ${code}, restarting...`);
      setTimeout(startPythonBackend, 2000);
    }
  });
  return proc;
}

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

const distPath = path.resolve(ROOT_DIR, "public");
const indexPath = path.resolve(distPath, "index.html");
const isProduction = process.env.NODE_ENV === "production";
const hasBuiltAssets = isProduction && fs.existsSync(indexPath);

app.get("/health", (_req, res) => {
  res.status(200).send("ok");
});

if (hasBuiltAssets) {
  app.use(express.static(distPath, { index: "index.html" }));
}

let pythonReady = false;

async function waitForPython(maxWaitMs = 60000): Promise<boolean> {
  if (pythonReady) return true;
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const resp = await fetch("http://127.0.0.1:8000/api/health");
      if (resp.ok) {
        pythonReady = true;
        console.log("[proxy] Python backend is ready");
        return true;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
}

const apiProxy = createProxyMiddleware({
  target: "http://127.0.0.1:8000",
  changeOrigin: true,
  pathFilter: "/api",
  timeout: 120000,
  proxyTimeout: 120000,
  on: {
    error: (err: any, req: any, res: any) => {
      console.error(`[proxy] Error proxying ${req?.method} ${req?.url}: ${err.message}`);
      if (res && !res.headersSent) {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: "Backend not ready", detail: err.message }));
      }
    },
    proxyRes: (proxyRes: any, req: any) => {
      if (proxyRes.statusCode >= 400) {
        console.error(`[proxy] ${req.method} ${req.url} -> ${proxyRes.statusCode}`);
      }
    },
  },
});

app.use("/api", async (req, res, next) => {
  if (!pythonReady) {
    console.log(`[proxy] Waiting for Python backend before handling ${req.method} ${req.url}`);
    const ready = await waitForPython();
    if (!ready) {
      console.error("[proxy] Python backend not ready after waiting");
      res.status(502).json({ message: "Backend is starting up, please try again in a moment" });
      return;
    }
  }
  next();
});

app.use(apiProxy);

app.use(express.json({
  verify: (req, _res, buf) => { req.rawBody = buf; },
}));

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const reqPath = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;
  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (reqPath.startsWith("/api")) {
      let logLine = `${req.method} ${reqPath} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      log(logLine);
    }
  });
  next();
});

app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  const status = err.status || err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  console.error("Internal Server Error:", err);
  if (res.headersSent) return next(err);
  return res.status(status).json({ message });
});

if (hasBuiltAssets) {
  app.use((_req, res) => {
    res.status(200).sendFile(indexPath);
  });
} else {
  (async () => {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  })();
}

const port = parseInt(process.env.PORT || "5000", 10);
httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
  log(`serving on port ${port}`);
  startPythonBackend();
});
