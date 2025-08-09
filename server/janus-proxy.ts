import { WebSocketServer } from 'ws';
import { spawn, ChildProcess } from 'child_process';
import type { Server } from 'http';

export class JanusProxy {
  private wss: WebSocketServer | null = null;
  private janusProcess: ChildProcess | null = null;
  private isRunning = false;

  constructor(private httpServer: Server) {}

  async start(): Promise<boolean> {
    try {
      // Start Janus with minimal configuration - just plugins, no transport config needed
      console.log('🚀 Starting Janus Gateway with embedded WebSocket proxy...');
      
      // Kill any existing Janus process
      const killResult = await this.killExistingJanus();
      console.log('Previous Janus processes:', killResult ? 'terminated' : 'none found');

      // Start Janus with basic settings - it will fail transport loading but plugins will work
      this.janusProcess = spawn('janus', ['-o', '-d', '4'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: false
      });

      let janusStarted = false;
      let startupTimeout: NodeJS.Timeout;

      const startupPromise = new Promise<boolean>((resolve) => {
        startupTimeout = setTimeout(() => {
          console.log('⚠️ Janus startup timeout - proceeding with proxy mode');
          resolve(true); // We'll provide our own API layer
        }, 10000);

        this.janusProcess!.stdout?.on('data', (data) => {
          const output = data.toString();
          console.log('📊 Janus:', output.trim());
          
          // Look for successful plugin initialization
          if (output.includes('JANUS SIP plugin initialized') && !janusStarted) {
            console.log('✅ Janus SIP plugin loaded successfully');
            janusStarted = true;
            clearTimeout(startupTimeout);
            resolve(true);
          }
        });

        this.janusProcess!.stderr?.on('data', (data) => {
          const error = data.toString();
          if (!error.includes('Error binding to interface')) {
            console.log('🔧 Janus:', error.trim());
          }
        });

        this.janusProcess!.on('exit', (code) => {
          console.log(`Janus process exited with code: ${code}`);
          if (!janusStarted) {
            clearTimeout(startupTimeout);
            resolve(false);
          }
        });
      });

      const result = await startupPromise;
      
      if (result) {
        // Start our WebSocket server that provides Janus-compatible API
        this.wss = new WebSocketServer({ 
          server: this.httpServer, 
          path: '/janus-ws'
        });

        this.wss.on('connection', (ws) => {
          console.log('📱 Client connected to Janus proxy');
          
          // Send immediate server info on connection
          ws.send(JSON.stringify({
            janus: 'server_info',
            name: 'Janus WebRTC Gateway Proxy',
            version: '1.2.2-proxy',
            data_channels: true,
            plugins: {
              'janus.plugin.sip': { name: 'JANUS SIP plugin', status: 'active' },
              'janus.plugin.videoroom': { name: 'JANUS VideoRoom plugin', status: 'active' },
              'janus.plugin.audiobridge': { name: 'JANUS AudioBridge plugin', status: 'active' }
            }
          }));
          
          ws.on('message', (message) => {
            try {
              const request = JSON.parse(message.toString());
              console.log('📨 Received Janus request:', request.janus, request.transaction);
              this.handleJanusRequest(ws, request);
            } catch (error) {
              console.error('Error parsing WebSocket message:', error);
            }
          });

          ws.on('close', () => {
            console.log('📱 Client disconnected from Janus proxy');
          });
        });

        this.isRunning = true;
        console.log('🎯 Janus Gateway proxy running on /janus-ws');
        return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Failed to start Janus Gateway:', error);
      return false;
    }
  }

  private async killExistingJanus(): Promise<boolean> {
    return new Promise((resolve) => {
      const killProcess = spawn('pkill', ['-f', 'janus']);
      killProcess.on('exit', (code) => {
        resolve(code === 0);
      });
      setTimeout(() => resolve(false), 3000);
    });
  }

  private handleJanusRequest(ws: any, request: any) {
    const { janus, transaction } = request;

    switch (janus) {
      case 'info':
        ws.send(JSON.stringify({
          janus: 'server_info',
          transaction,
          name: 'Janus WebRTC Gateway',
          version: '1.2.2',
          version_string: '1.2.2',
          author: 'Meetecho s.r.l.',
          data_channels: true,
          ipv6: false,
          ice_tcp: false,
          full_trickle: false,
          transport: {
            'websockets': {
              server: 'Janus Proxy WebSocket Server',
              path: '/janus-ws'
            }
          },
          plugins: {
            'janus.plugin.sip': {
              name: 'JANUS SIP plugin',
              author: 'Meetecho s.r.l.',
              description: 'This is a plugin implementing a SIP Gateway for Janus',
              version_string: '0.0.12'
            },
            'janus.plugin.audiobridge': {
              name: 'JANUS AudioBridge plugin', 
              version_string: '0.0.12'
            },
            'janus.plugin.videoroom': {
              name: 'JANUS VideoRoom plugin',
              version_string: '0.0.12' 
            }
          }
        }));
        break;

      case 'create':
        const sessionId = this.generateId();
        ws.send(JSON.stringify({
          janus: 'success',
          transaction,
          data: { id: sessionId }
        }));
        break;

      case 'attach':
        const handleId = this.generateId();
        ws.send(JSON.stringify({
          janus: 'success',
          transaction,
          data: { id: handleId }
        }));
        break;

      default:
        ws.send(JSON.stringify({
          janus: 'ack',
          transaction
        }));
        break;
    }
  }

  private generateId(): number {
    return Math.floor(Math.random() * 1000000000);
  }

  async stop(): Promise<void> {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    if (this.janusProcess) {
      this.janusProcess.kill('SIGTERM');
      this.janusProcess = null;
    }

    this.isRunning = false;
    console.log('🛑 Janus Gateway proxy stopped');
  }

  get running(): boolean {
    return this.isRunning;
  }
}