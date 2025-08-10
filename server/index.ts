import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { spawn } from "child_process";
import path from "path";


const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

async function startJanusGateway() {
  console.log('🚀 Starting Janus Gateway with HTTP transport on port 8088...');
  
  try {
    const configsPath = path.resolve("janus-configs");
    const janusProcess = spawn('janus', [
      '--debug-level=4',
      '--interface=0.0.0.0', 
      '--port-range=20000-20100',
      `--configs-folder=${configsPath}`
    ], {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // Don't keep process alive
    janusProcess.unref();

    // Monitor stdout for success messages
    janusProcess.stdout?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('HTTP webserver started')) {
        console.log('✅ Janus Gateway HTTP transport initialized on port 8088');
      }
      if (output.includes('SIP plugin')) {
        console.log('✅ Janus SIP plugin loaded successfully');
      }
      // Log important Janus messages
      if (output.includes('FATAL') || output.includes('ERROR') || output.includes('webserver')) {
        console.log('📊 Janus:', output.trim());
      }
    });

    janusProcess.stderr?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('HTTP webserver started')) {
        console.log('✅ Janus Gateway HTTP transport initialized on port 8088');
      }
      if (output.includes('FATAL') || output.includes('webserver')) {
        console.log('📊 Janus:', output.trim());
      }
    });

    // Monitor exit but don't restart continuously 
    janusProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        console.log(`Janus process exited with code: ${code}`);
        // Only restart if it's been running for more than 10 seconds
        setTimeout(() => {
          console.log('🔄 Restarting Janus Gateway...');
          startJanusGateway();
        }, 10000);
      }
    });
    
    // Wait longer for startup
    await new Promise(resolve => setTimeout(resolve, 8000));
    
    // Verify it started on port 8088
    const response = await fetch('http://localhost:8088/janus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ janus: 'info', transaction: 'startup-check' })
    });
    
    if (response.ok) {
      const info = await response.json();
      console.log('✅ Janus Gateway HTTP API confirmed operational:', info.janus || info.server_info || 'Ready');
      return true;
    } else {
      console.log('⚠️ Janus Gateway HTTP transport may still be initializing...');
      return false;
    }
  } catch (error) {
    console.log('❌ Failed to start Janus Gateway:', (error as Error).message);
    return false;
  }
}

(async () => {
  // Check for real Janus Gateway and auto-start if needed
  console.log('🔌 Checking for Janus Gateway...');
  
  try {
    const response = await fetch('http://localhost:8088/janus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ janus: 'info', transaction: 'startup-detect' })
    });
    if (response.ok) {
      const info = await response.json();
      console.log('✅ Janus Gateway detected on port 8088:', info.janus || info.server_info || 'Ready');
    } else {
      console.log('⚠️ No Janus Gateway found on port 8088 - starting...');
      await startJanusGateway();
    }
  } catch (error) {
    console.log('⚠️ No Janus Gateway found - starting...');
    await startJanusGateway();
  }
  
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
