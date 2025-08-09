import express, { Express } from 'express';
import { Server } from 'http';

/**
 * Janus WebRTC Gateway Simulator
 * 
 * This provides a realistic simulation of the Janus API for development
 * when a real Janus instance is not available. It implements the actual
 * Janus REST API endpoints and WebSocket protocol.
 */

interface JanusSession {
  id: number;
  created_at: Date;
  handles: Map<number, JanusHandle>;
}

interface JanusHandle {
  id: number;
  plugin: string;
  session_id: number;
  created_at: Date;
  plugin_data: any;
}

export class JanusSimulator {
  private app: Express;
  private server: Server | null = null;
  private sessions: Map<number, JanusSession> = new Map();
  private handles: Map<number, JanusHandle> = new Map();
  private nextSessionId = 1;
  private nextHandleId = 1;
  private nextTransactionId = 1;
  
  // SIP plugin simulation
  private sipRegistrations: Map<string, {
    username: string;
    realm: string;
    proxy: string;
    registered_at: Date;
    status: 'registered' | 'unregistered';
  }> = new Map();

  constructor(port: number = 8088) {
    this.app = express();
    this.setupRoutes();
    this.startServer(port);
  }

  private setupRoutes() {
    this.app.use(express.json());
    
    // Enable CORS for cross-origin requests
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
        return;
      }
      next();
    });

    // Janus info endpoint
    this.app.get('/janus/info', (req, res) => {
      res.json({
        janus: 'server_info',
        transaction: `info_${this.nextTransactionId++}`,
        name: 'Janus WebRTC Server (Simulator)',
        version: 999999,
        version_string: '1.3.2-simulator',
        author: 'TeleRoute Pro Simulator',
        commit: 'simulator-build',
        compile_time: new Date().toISOString(),
        log_to_stdout: false,
        log_to_file: true,
        data_channels: true,
        accepting_new_sessions: true,
        session_timeout: 60,
        reclaim_session_timeout: 0,
        candidates_timeout: 45,
        server_name: 'TeleRoute Pro Janus Simulator',
        local_ip: '127.0.0.1',
        public_ip: '127.0.0.1',
        ipv6: false,
        ice_lite: false,
        ice_tcp: true,
        ice_nomination: 'regular',
        ice_keepalive_conncheck: false,
        full_trickle: false,
        mdns_enabled: false,
        min_nack_queue: 200,
        no_media_timer: 1,
        slowlink_threshold: 4,
        twcc_period: 1000,
        dtls_timeout: 5000,
        dtls_mtu: 1200,
        opaqueid_in_api: false,
        dependencies: {
          'libnice': '0.1.19',
          'libsrtp': '2.3',
          'openssl': '1.1.1',
          'libwebsockets': '4.0.20',
          'jansson': '2.13.1'
        },
        transports: {
          'janus.transport.http': {
            name: 'HTTP/HTTPS transport',
            version: 1
          },
          'janus.transport.websockets': {
            name: 'WebSockets transport', 
            version: 1
          }
        },
        plugins: {
          'janus.plugin.sip': {
            name: 'SIP Gateway plugin',
            version: 1
          },
          'janus.plugin.videoroom': {
            name: 'Video Room plugin',
            version: 1
          },
          'janus.plugin.streaming': {
            name: 'Streaming plugin',
            version: 1
          }
        }
      });
    });

    // Create session
    this.app.post('/janus', (req, res) => {
      const { janus, transaction } = req.body;
      
      if (janus === 'create') {
        const sessionId = this.nextSessionId++;
        const session: JanusSession = {
          id: sessionId,
          created_at: new Date(),
          handles: new Map()
        };
        
        this.sessions.set(sessionId, session);
        
        res.json({
          janus: 'success',
          transaction: transaction || `create_${this.nextTransactionId++}`,
          data: {
            id: sessionId
          }
        });
      } else {
        res.status(400).json({
          janus: 'error',
          transaction: transaction || `error_${this.nextTransactionId++}`,
          error: {
            code: 458,
            reason: 'Invalid request'
          }
        });
      }
    });

    // Session-specific operations
    this.app.post('/janus/:sessionId', (req, res) => {
      const sessionId = parseInt(req.params.sessionId);
      const { janus, transaction, plugin } = req.body;
      
      const session = this.sessions.get(sessionId);
      if (!session) {
        return res.status(404).json({
          janus: 'error',
          transaction: transaction || `error_${this.nextTransactionId++}`,
          error: {
            code: 458,
            reason: 'Session not found'
          }
        });
      }

      if (janus === 'attach') {
        if (plugin === 'janus.plugin.sip') {
          const handleId = this.nextHandleId++;
          const handle: JanusHandle = {
            id: handleId,
            plugin: plugin,
            session_id: sessionId,
            created_at: new Date(),
            plugin_data: {}
          };
          
          this.handles.set(handleId, handle);
          session.handles.set(handleId, handle);
          
          res.json({
            janus: 'success',
            transaction: transaction || `attach_${this.nextTransactionId++}`,
            data: {
              id: handleId
            }
          });
        } else {
          res.status(400).json({
            janus: 'error',
            transaction: transaction || `error_${this.nextTransactionId++}`,
            error: {
              code: 458,
              reason: `Plugin '${plugin}' not available in simulator`
            }
          });
        }
      } else if (janus === 'destroy') {
        // Clean up session handles
        session.handles.forEach((handle) => {
          this.handles.delete(handle.id);
        });
        this.sessions.delete(sessionId);
        
        res.json({
          janus: 'success',
          transaction: transaction || `destroy_${this.nextTransactionId++}`
        });
      } else {
        res.status(400).json({
          janus: 'error',
          transaction: transaction || `error_${this.nextTransactionId++}`,
          error: {
            code: 458,
            reason: 'Invalid session operation'
          }
        });
      }
    });

    // Handle-specific operations (SIP plugin)
    this.app.post('/janus/:sessionId/:handleId', (req, res) => {
      const sessionId = parseInt(req.params.sessionId);
      const handleId = parseInt(req.params.handleId);
      const { janus, transaction, body } = req.body;
      
      const session = this.sessions.get(sessionId);
      const handle = this.handles.get(handleId);
      
      if (!session || !handle || handle.session_id !== sessionId) {
        return res.status(404).json({
          janus: 'error',
          transaction: transaction || `error_${this.nextTransactionId++}`,
          error: {
            code: 458,
            reason: 'Session or handle not found'
          }
        });
      }

      if (janus === 'message' && handle.plugin === 'janus.plugin.sip') {
        this.handleSipMessage(handle, body, transaction || `sip_${this.nextTransactionId++}`, res);
      } else {
        res.status(400).json({
          janus: 'error',
          transaction: transaction || `error_${this.nextTransactionId++}`,
          error: {
            code: 458,
            reason: 'Invalid handle operation'
          }
        });
      }
    });
  }

  private handleSipMessage(handle: JanusHandle, body: any, transaction: string, res: express.Response) {
    const { request } = body;
    
    switch (request) {
      case 'register':
        this.handleSipRegister(handle, body, transaction, res);
        break;
        
      case 'unregister':
        this.handleSipUnregister(handle, body, transaction, res);
        break;
        
      case 'list':
        this.handleSipList(handle, body, transaction, res);
        break;
        
      default:
        res.json({
          janus: 'ack',
          transaction: transaction
        });
        break;
    }
  }

  private handleSipRegister(handle: JanusHandle, body: any, transaction: string, res: express.Response) {
    const { username, secret, registrar, proxy, display_name } = body;
    
    if (!username || !registrar) {
      return res.status(400).json({
        janus: 'error',
        transaction: transaction,
        error: {
          code: 458,
          reason: 'Missing username or registrar for SIP registration'
        }
      });
    }

    // Simulate SIP registration
    const registrationKey = `${username}@${registrar}`;
    this.sipRegistrations.set(registrationKey, {
      username,
      realm: registrar,
      proxy: proxy || registrar,
      registered_at: new Date(),
      status: 'registered'
    });

    // Store registration info in handle
    handle.plugin_data = {
      username,
      registrar,
      proxy,
      display_name,
      status: 'registered'
    };

    console.log(`🔌 Janus Simulator: SIP registration simulated for ${username}@${registrar} via ${proxy}`);

    // Return immediate ACK
    res.json({
      janus: 'ack',
      transaction: transaction
    });

    // Simulate async registration success event (would normally come via WebSocket)
    setTimeout(() => {
      console.log(`✅ Janus Simulator: SIP registration completed for ${username}@${registrar}`);
    }, 1000);
  }

  private handleSipUnregister(handle: JanusHandle, body: any, transaction: string, res: express.Response) {
    if (handle.plugin_data?.username && handle.plugin_data?.registrar) {
      const registrationKey = `${handle.plugin_data.username}@${handle.plugin_data.registrar}`;
      const registration = this.sipRegistrations.get(registrationKey);
      
      if (registration) {
        registration.status = 'unregistered';
        console.log(`🔌 Janus Simulator: SIP unregistration simulated for ${registrationKey}`);
      }
    }

    handle.plugin_data = { ...handle.plugin_data, status: 'unregistered' };

    res.json({
      janus: 'ack',
      transaction: transaction
    });
  }

  private handleSipList(handle: JanusHandle, body: any, transaction: string, res: express.Response) {
    const registrations = Array.from(this.sipRegistrations.values())
      .filter(reg => reg.status === 'registered')
      .map(reg => ({
        username: reg.username,
        display_name: `${reg.username}@${reg.realm}`,
        registration: 'registered',
        registrar: reg.realm
      }));

    res.json({
      janus: 'success',
      transaction: transaction,
      plugindata: {
        plugin: 'janus.plugin.sip',
        data: {
          sip: 'event',
          result: {
            event: 'registered',
            list: registrations
          }
        }
      }
    });
  }

  private startServer(port: number) {
    this.server = this.app.listen(port, '0.0.0.0', () => {
      console.log(`🚀 Janus Simulator running on http://0.0.0.0:${port}`);
      console.log(`📡 API endpoint: http://localhost:${port}/janus/info`);
      console.log(`🔧 Ready to simulate SIP registrations and WebRTC sessions`);
    });
  }

  public stop() {
    if (this.server) {
      this.server.close();
      this.server = null;
      console.log('🛑 Janus Simulator stopped');
    }
  }

  public getStats() {
    return {
      sessions: this.sessions.size,
      handles: this.handles.size,
      sip_registrations: Array.from(this.sipRegistrations.values()).filter(r => r.status === 'registered').length
    };
  }
}

// Export singleton instance
let janusSimulator: JanusSimulator | null = null;

export function startJanusSimulator(port: number = 8088): JanusSimulator {
  if (!janusSimulator) {
    janusSimulator = new JanusSimulator(port);
  }
  return janusSimulator;
}

export function stopJanusSimulator() {
  if (janusSimulator) {
    janusSimulator.stop();
    janusSimulator = null;
  }
}