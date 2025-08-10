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
  console.log('🚀 Starting Janus Gateway via shell script...');
  
  try {
    const scriptPath = path.resolve("start-janus-foreground.sh");
    const janusProcess = spawn('bash', [scriptPath], {
      detached: false,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // Monitor output for success indicators
    janusProcess.stdout?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('HTTP webserver started')) {
        console.log('✅ Janus Gateway HTTP transport initialized on port 8088');
      }
      if (output.includes('SIP plugin loaded')) {
        console.log('✅ Janus SIP plugin loaded successfully');
      }
      if (output.includes('JANUS REST') && output.includes('initialized')) {
        console.log('✅ Janus REST transport plugin ready');
      }
      if (output.includes('Starting Meetecho Janus')) {
        console.log('📊 Janus Gateway startup initiated');
      }
    });

    janusProcess.stderr?.on('data', (data) => {
      const output = data.toString();
      if (output.includes('HTTP webserver started')) {
        console.log('✅ Janus Gateway HTTP transport initialized on port 8088');
      }
      if (output.includes('FATAL') || output.includes('ERROR')) {
        console.log('📊 Janus Error:', output.trim());
      }
    });

    // Handle process lifecycle
    janusProcess.on('exit', (code) => {
      console.log(`📊 Janus Gateway process ended with code: ${code}`);
      if (code !== 0 && code !== null) {
        setTimeout(() => {
          console.log('🔄 Attempting to restart Janus Gateway...');
          startJanusGateway();
        }, 5000);
      }
    });
    
    // Allow more time for startup
    await new Promise(resolve => setTimeout(resolve, 15000));
    
    // Test HTTP API connectivity
    try {
      const response = await fetch('http://localhost:8088/janus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ janus: 'info', transaction: 'startup-verification' })
      });
      
      if (response.ok) {
        console.log('✅ Janus Gateway HTTP API verified and operational');
        return true;
      }
    } catch (error) {
      console.log('⚠️ Janus Gateway HTTP API not yet responding...');
    }
    
    return false;
  } catch (error) {
    console.log('❌ Failed to start Janus Gateway:', (error as Error).message);
    return false;
  }
}

(async () => {
  console.log('🚀 TeleRoute Pro server starting...');
  console.log('📡 Janus Gateway HTTP API expected on port 8088');
  console.log('💡 To start Janus Gateway manually: ./run-janus.sh');
  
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
    
    // Check Janus Gateway availability after server starts
    setTimeout(async () => {
      try {
        const response = await fetch('http://localhost:8088/janus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ janus: 'info', transaction: 'availability-check' })
        });
        
        if (response.ok) {
          console.log('✅ Janus Gateway HTTP API detected and ready');
          
          // Auto-register existing SIP trunks
          const sipTrunks = await storage.getSipTrunks();
          if (sipTrunks.length > 0) {
            console.log(`📊 Auto-registering ${sipTrunks.length} existing SIP trunks with Janus Gateway`);
            
            let successCount = 0;
            for (const trunk of sipTrunks) {
              try {
                const success = await janusClient.configureSipTrunk(trunk);
                if (success) {
                  successCount++;
                  console.log(`✅ SIP trunk registered: ${trunk.name}`);
                }
              } catch (error) {
                console.log(`❌ Failed to register SIP trunk: ${trunk.name}`);
              }
            }
            
            console.log(`🎯 SIP trunk registration complete: ${successCount}/${sipTrunks.length} successful`);
          }
        } else {
          console.log('⚠️ Janus Gateway not available - start it manually with: ./run-janus.sh');
        }
      } catch (error) {
        console.log('⚠️ Janus Gateway not available - start it manually with: ./run-janus.sh');
      }
    }, 2000);
  });
})();
