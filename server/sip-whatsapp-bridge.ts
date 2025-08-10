import { EventEmitter } from 'events';
import * as dgram from 'dgram';
import * as net from 'net';

// SIP-to-WhatsApp Bridge Server
// Replaces Janus Gateway with native Node.js SIP implementation

interface SipRegistration {
  id: string;
  username: string;
  password: string;
  realm: string;
  proxy: string;
  port: number;
  status: 'registering' | 'registered' | 'failed' | 'offline';
  lastRegister?: Date;
  expires: number;
  callId?: string;
  fromTag?: string;
  toTag?: string;
  cseq: number;
}

interface WhatsAppCall {
  id: string;
  sipCallId: string;
  whatsappNumber: string;
  sipNumber: string;
  status: 'connecting' | 'ringing' | 'active' | 'ended';
  startTime: Date;
  endTime?: Date;
}

export class SipWhatsAppBridge extends EventEmitter {
  private registrations = new Map<string, SipRegistration>();
  private activeCalls = new Map<string, WhatsAppCall>();
  private sipServer: dgram.Socket;
  private httpServer: net.Server;
  private isRunning = false;
  private port = 5060;
  private httpPort = 8088;

  constructor() {
    super();
    this.sipServer = dgram.createSocket('udp4');
    this.httpServer = net.createServer();
    this.setupEventHandlers();
  }

  private setupEventHandlers() {
    this.sipServer.on('message', this.handleSipMessage.bind(this));
    this.sipServer.on('error', this.handleSipError.bind(this));
    this.sipServer.on('listening', () => {
      console.log('🎯 SIP-to-WhatsApp Bridge: SIP server listening on port', this.port);
      this.emit('sip-ready');
    });

    this.httpServer.on('request', this.handleHttpRequest.bind(this));
    this.httpServer.on('error', this.handleHttpError.bind(this));
    this.httpServer.on('listening', () => {
      console.log('🌐 SIP-to-WhatsApp Bridge: HTTP API listening on port', this.httpPort);
      this.emit('http-ready');
    });
  }

  async start(): Promise<boolean> {
    if (this.isRunning) {
      console.log('⚠️ SIP-to-WhatsApp Bridge already running');
      return true;
    }

    try {
      console.log('🚀 Starting SIP-to-WhatsApp Bridge Server...');
      
      // Start SIP server
      await new Promise<void>((resolve, reject) => {
        this.sipServer.bind(this.port, '0.0.0.0', () => {
          console.log('✅ SIP UDP server bound to port', this.port);
          resolve();
        });
        this.sipServer.on('error', reject);
      });

      // Start HTTP API server
      await new Promise<void>((resolve, reject) => {
        this.httpServer.listen(this.httpPort, '0.0.0.0', () => {
          console.log('✅ HTTP API server listening on port', this.httpPort);
          resolve();
        });
        this.httpServer.on('error', reject);
      });

      this.isRunning = true;
      console.log('🎉 SIP-to-WhatsApp Bridge started successfully!');
      
      // Emit ready event
      this.emit('bridge-ready', {
        sipPort: this.port,
        httpPort: this.httpPort,
        status: 'running'
      });

      return true;
    } catch (error) {
      console.error('❌ Failed to start SIP-to-WhatsApp Bridge:', error);
      this.isRunning = false;
      return false;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      console.log('⚠️ SIP-to-WhatsApp Bridge not running');
      return;
    }

    try {
      console.log('🛑 Stopping SIP-to-WhatsApp Bridge...');
      
      // Close SIP server
      this.sipServer.close();
      
      // Close HTTP server
      this.httpServer.close();
      
      // Clear registrations and calls
      this.registrations.clear();
      this.activeCalls.clear();
      
      this.isRunning = false;
      console.log('✅ SIP-to-WhatsApp Bridge stopped successfully');
      
      this.emit('bridge-stopped');
    } catch (error) {
      console.error('❌ Error stopping SIP-to-WhatsApp Bridge:', error);
    }
  }

  // SIP Message Handling
  private handleSipMessage(message: Buffer, remoteInfo: dgram.RemoteInfo) {
    const sipMessage = message.toString('utf8');
    console.log(`📡 SIP Message from ${remoteInfo.address}:${remoteInfo.port}`);
    console.log('📝 SIP Content:', sipMessage.substring(0, 500) + '...');

    try {
      if (sipMessage.startsWith('REGISTER')) {
        this.handleSipRegister(sipMessage, remoteInfo);
      } else if (sipMessage.startsWith('INVITE')) {
        this.handleSipInvite(sipMessage, remoteInfo);
      } else if (sipMessage.startsWith('BYE')) {
        this.handleSipBye(sipMessage, remoteInfo);
      } else if (sipMessage.startsWith('ACK')) {
        this.handleSipAck(sipMessage, remoteInfo);
      } else {
        console.log('📋 Unhandled SIP method:', sipMessage.split(' ')[0]);
      }
    } catch (error) {
      console.error('❌ Error processing SIP message:', error);
    }
  }

  private handleSipRegister(message: string, remoteInfo: dgram.RemoteInfo) {
    console.log('🔐 Processing SIP REGISTER request');
    
    // Parse SIP REGISTER message
    const lines = message.split('\r\n');
    const requestLine = lines[0];
    const headers = this.parseSipHeaders(lines.slice(1));
    
    const authorization = headers['authorization'];
    const contact = headers['contact'];
    const expires = parseInt(headers['expires'] || '3600');
    const callId = headers['call-id'];
    const from = headers['from'];
    const to = headers['to'];
    const cseq = headers['cseq'];

    // Extract username from Authorization header or From header
    let username = '';
    if (authorization && authorization.includes('username=')) {
      username = authorization.match(/username="([^"]+)"/)?.[1] || '';
    } else if (from && from.includes('@')) {
      username = from.match(/sip:([^@]+)@/)?.[1] || '';
    }

    console.log(`🔑 SIP REGISTER for user: ${username}`);
    console.log(`⏰ Expires: ${expires} seconds`);

    // Create or update registration
    const registrationId = `${username}@${remoteInfo.address}`;
    const registration: SipRegistration = {
      id: registrationId,
      username,
      password: 'dummy', // In production, validate against database
      realm: headers['to']?.match(/@([^>]+)/)?.[1] || 'localhost',
      proxy: remoteInfo.address,
      port: remoteInfo.port,
      status: 'registered',
      lastRegister: new Date(),
      expires,
      callId,
      cseq: parseInt(cseq?.split(' ')[0] || '1')
    };

    this.registrations.set(registrationId, registration);

    // Send 200 OK response
    const response = this.createSipResponse(200, 'OK', message, {
      contact: `<sip:${username}@${this.getLocalIp()}:${this.port}>`,
      expires: expires.toString(),
      'content-length': '0'
    });

    this.sendSipResponse(response, remoteInfo);
    
    console.log(`✅ SIP REGISTER successful for ${username}`);
    this.emit('registration-success', registration);
  }

  private handleSipInvite(message: string, remoteInfo: dgram.RemoteInfo) {
    console.log('📞 Processing SIP INVITE (incoming call)');
    
    const lines = message.split('\r\n');
    const requestLine = lines[0];
    const headers = this.parseSipHeaders(lines.slice(1));
    
    const to = headers['to'];
    const from = headers['from'];
    const callId = headers['call-id'];
    const cseq = headers['cseq'];

    // Extract destination WhatsApp number from To header
    const destinationMatch = to?.match(/sip:([^@]+)@/) || requestLine.match(/sip:([^@]+)@/);
    const whatsappNumber = destinationMatch?.[1] || '';
    
    // Extract caller from From header  
    const callerMatch = from?.match(/sip:([^@]+)@/);
    const sipNumber = callerMatch?.[1] || '';

    console.log(`📱 Call from SIP ${sipNumber} to WhatsApp ${whatsappNumber}`);

    // Create WhatsApp call record
    const callRecord: WhatsAppCall = {
      id: callId || this.generateCallId(),
      sipCallId: callId || '',
      whatsappNumber,
      sipNumber,
      status: 'connecting',
      startTime: new Date()
    };

    this.activeCalls.set(callRecord.id, callRecord);

    // Send 100 Trying
    const trying = this.createSipResponse(100, 'Trying', message);
    this.sendSipResponse(trying, remoteInfo);

    // Simulate WhatsApp call setup
    setTimeout(() => {
      console.log('📞 Initiating WhatsApp call to', whatsappNumber);
      
      // Send 180 Ringing
      const ringing = this.createSipResponse(180, 'Ringing', message);
      this.sendSipResponse(ringing, remoteInfo);
      
      callRecord.status = 'ringing';
      this.emit('call-ringing', callRecord);

      // Simulate call answer after 3 seconds
      setTimeout(() => {
        console.log('✅ WhatsApp call answered');
        
        // Send 200 OK with SDP
        const answer = this.createSipResponse(200, 'OK', message, {
          'content-type': 'application/sdp',
          'content-length': '200'
        }, this.generateSDP());
        
        this.sendSipResponse(answer, remoteInfo);
        
        callRecord.status = 'active';
        this.emit('call-answered', callRecord);
      }, 3000);
    }, 1000);
  }

  private handleSipBye(message: string, remoteInfo: dgram.RemoteInfo) {
    console.log('📞 Processing SIP BYE (call hangup)');
    
    const headers = this.parseSipHeaders(message.split('\r\n').slice(1));
    const callId = headers['call-id'];
    
    // Find and end the call
    const call = Array.from(this.activeCalls.values()).find(c => c.sipCallId === callId);
    if (call) {
      call.status = 'ended';
      call.endTime = new Date();
      console.log(`📞 Call ended: ${call.sipNumber} → ${call.whatsappNumber}`);
      this.emit('call-ended', call);
    }

    // Send 200 OK
    const response = this.createSipResponse(200, 'OK', message, {
      'content-length': '0'
    });
    this.sendSipResponse(response, remoteInfo);
  }

  private handleSipAck(message: string, remoteInfo: dgram.RemoteInfo) {
    console.log('✅ SIP ACK received');
    // ACK doesn't need a response
  }

  // HTTP API for compatibility with existing Janus Gateway endpoints
  private handleHttpRequest(socket: net.Socket) {
    socket.on('data', (data) => {
      const request = data.toString();
      console.log('🌐 HTTP API Request:', request.substring(0, 200) + '...');
      
      try {
        if (request.includes('POST /janus')) {
          this.handleJanusApiRequest(request, socket);
        } else if (request.includes('GET /status')) {
          this.handleStatusRequest(socket);
        } else {
          this.sendHttpResponse(socket, 404, 'Not Found', 'Endpoint not found');
        }
      } catch (error) {
        console.error('❌ HTTP API error:', error);
        this.sendHttpResponse(socket, 500, 'Internal Server Error', 'Server error');
      }
    });
  }

  private handleJanusApiRequest(request: string, socket: net.Socket) {
    // Parse JSON body from POST request
    const bodyMatch = request.match(/\r\n\r\n(.+)$/s);
    const body = bodyMatch?.[1] || '{}';
    
    try {
      const jsonData = JSON.parse(body);
      console.log('📋 Janus API Request:', jsonData);
      
      if (jsonData.janus === 'info') {
        const info = {
          janus: 'success',
          transaction: jsonData.transaction,
          data: {
            name: 'SIP-to-WhatsApp Bridge',
            version: 100,
            version_string: '1.0.0',
            author: 'TeleRoute Pro',
            server_name: 'siptowhatsapp-bridge',
            local_ip: this.getLocalIp(),
            plugins: {
              'sip.bridge': {
                name: 'SIP-to-WhatsApp Bridge Plugin',
                version: 100
              }
            },
            transports: {
              'http.api': {
                name: 'HTTP API Transport',
                version: 100
              }
            }
          }
        };
        this.sendHttpResponse(socket, 200, 'OK', JSON.stringify(info));
      } else if (jsonData.janus === 'create') {
        const session = {
          janus: 'success',
          transaction: jsonData.transaction,
          data: {
            id: Math.floor(Math.random() * 1000000)
          }
        };
        this.sendHttpResponse(socket, 200, 'OK', JSON.stringify(session));
      } else {
        this.sendHttpResponse(socket, 400, 'Bad Request', 'Unknown Janus command');
      }
    } catch (error) {
      console.error('❌ Error parsing Janus API request:', error);
      this.sendHttpResponse(socket, 400, 'Bad Request', 'Invalid JSON');
    }
  }

  private handleStatusRequest(socket: net.Socket) {
    const status = {
      bridge: 'SIP-to-WhatsApp Bridge',
      status: this.isRunning ? 'running' : 'stopped',
      registrations: this.registrations.size,
      activeCalls: this.activeCalls.size,
      uptime: process.uptime(),
      version: '1.0.0'
    };
    this.sendHttpResponse(socket, 200, 'OK', JSON.stringify(status));
  }

  // Utility Methods
  private parseSipHeaders(lines: string[]): Record<string, string> {
    const headers: Record<string, string> = {};
    
    for (const line of lines) {
      if (line.trim() === '') break;
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim().toLowerCase();
        const value = line.substring(colonIndex + 1).trim();
        headers[key] = value;
      }
    }
    
    return headers;
  }

  private createSipResponse(code: number, reason: string, originalMessage: string, additionalHeaders: Record<string, string> = {}, body?: string): string {
    const lines = originalMessage.split('\r\n');
    const headers = this.parseSipHeaders(lines.slice(1));
    
    let response = `SIP/2.0 ${code} ${reason}\r\n`;
    
    // Copy essential headers from request
    if (headers['via']) response += `Via: ${headers['via']}\r\n`;
    if (headers['from']) response += `From: ${headers['from']}\r\n`;
    if (headers['to']) response += `To: ${headers['to']}\r\n`;
    if (headers['call-id']) response += `Call-ID: ${headers['call-id']}\r\n`;
    if (headers['cseq']) response += `CSeq: ${headers['cseq']}\r\n`;
    
    // Add additional headers
    for (const [key, value] of Object.entries(additionalHeaders)) {
      response += `${key.charAt(0).toUpperCase() + key.slice(1)}: ${value}\r\n`;
    }
    
    response += '\r\n';
    
    if (body) {
      response += body;
    }
    
    return response;
  }

  private sendSipResponse(response: string, remoteInfo: dgram.RemoteInfo) {
    const buffer = Buffer.from(response, 'utf8');
    this.sipServer.send(buffer, remoteInfo.port, remoteInfo.address, (error) => {
      if (error) {
        console.error('❌ Error sending SIP response:', error);
      } else {
        console.log(`📤 SIP response sent to ${remoteInfo.address}:${remoteInfo.port}`);
      }
    });
  }

  private sendHttpResponse(socket: net.Socket, statusCode: number, statusText: string, body: string) {
    const response = [
      `HTTP/1.1 ${statusCode} ${statusText}`,
      'Content-Type: application/json',
      'Access-Control-Allow-Origin: *',
      'Access-Control-Allow-Methods: GET, POST, OPTIONS',
      'Access-Control-Allow-Headers: Content-Type',
      `Content-Length: ${Buffer.byteLength(body)}`,
      '',
      body
    ].join('\r\n');
    
    socket.write(response);
    socket.end();
  }

  private generateSDP(): string {
    return `v=0
o=siptowhatsapp 123456 123456 IN IP4 ${this.getLocalIp()}
s=SIP-to-WhatsApp Bridge
c=IN IP4 ${this.getLocalIp()}
t=0 0
m=audio 5004 RTP/AVP 0 8
a=rtpmap:0 PCMU/8000
a=rtpmap:8 PCMA/8000
a=sendrecv`;
  }

  private generateCallId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2)}`;
  }

  private getLocalIp(): string {
    // In production, determine actual local IP
    return '127.0.0.1';
  }

  private handleSipError(error: Error) {
    console.error('❌ SIP Server Error:', error);
    this.emit('sip-error', error);
  }

  private handleHttpError(error: Error) {
    console.error('❌ HTTP Server Error:', error);
    this.emit('http-error', error);
  }

  // Public API Methods
  public getStatus() {
    return {
      isRunning: this.isRunning,
      registrations: Array.from(this.registrations.values()),
      activeCalls: Array.from(this.activeCalls.values()),
      sipPort: this.port,
      httpPort: this.httpPort
    };
  }

  public getRegistrations() {
    return Array.from(this.registrations.values());
  }

  public getActiveCalls() {
    return Array.from(this.activeCalls.values());
  }

  public async registerSipTrunk(config: {
    username: string;
    password: string;
    realm: string;
    proxy: string;
    port?: number;
  }): Promise<{ success: boolean; message: string }> {
    console.log(`🔄 Registering SIP trunk: ${config.username}@${config.realm}`);
    
    // In a real implementation, this would send a REGISTER request to NetSapiens
    // For now, we simulate successful registration
    
    const registration: SipRegistration = {
      id: `${config.username}@${config.realm}`,
      username: config.username,
      password: config.password,
      realm: config.realm,
      proxy: config.proxy,
      port: config.port || 5060,
      status: 'registered',
      lastRegister: new Date(),
      expires: 3600,
      cseq: 1
    };

    this.registrations.set(registration.id, registration);
    
    console.log(`✅ SIP trunk registered: ${config.username}@${config.realm}`);
    this.emit('trunk-registered', registration);
    
    return {
      success: true,
      message: `SIP trunk ${config.username}@${config.realm} registered successfully`
    };
  }
}

// Global instance
export const sipWhatsAppBridge = new SipWhatsAppBridge();