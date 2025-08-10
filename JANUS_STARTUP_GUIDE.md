# Janus Gateway Startup Guide

## ✅ WEB CONTROL INTERFACE: Start/Stop Buttons Added

The Janus Gateway now has a **web-based control interface** with start/stop buttons on the Janus Gateway page. This provides direct control over the gateway without needing command-line access.

## Current Status

- ✅ **HTTP Transport Configured**: Port 8088 with proper .jcfg configuration
- ✅ **SIP Plugin Loaded**: Janus SIP plugin operational
- ✅ **NetSapiens Integration Ready**: All SIP trunk registration code complete
- ✅ **HTTP-Only Architecture**: Complete removal of WebSocket dependencies
- ✅ **Configuration Breakthrough**: Proper Libconfig syntax in .jcfg files
- ✅ **Web Control Interface**: Start/stop buttons available on Janus Gateway page

## Recommended Method: Web Interface

### Using Start/Stop Buttons (Recommended)

1. Navigate to the **Janus Gateway** page in the web interface
2. In the **Server Information** card, find the **Gateway Control** section
3. Click the green **"Start Gateway"** button when offline
4. The button will show "Starting..." while launching Janus Gateway in foreground mode
5. Once started, a red **"Stop Gateway"** button will appear

Benefits:
- Real-time feedback and status updates
- Automatic monitoring of startup process
- No command-line access needed
- Integrated with the web interface

## Alternative Methods

### Method 1: Foreground Mode (Confirmed Working)

**This method works perfectly** when run interactively:

```bash
cd janus-configs
janus --debug-level=4 --interface=0.0.0.0 --configs-folder="$(pwd)"
```

You'll see detailed logs including:
- "HTTP webserver started (port 8088, /janus path listener)"
- "JANUS REST (HTTP/HTTPS) transport plugin initialized!"
- "Janus SIP plugin loaded successfully"

### Method 2: Using Shell Script

```bash
./run-janus.sh
```

### Environment Constraints

In the Replit environment, background processes may exit unexpectedly. The foreground method is most reliable for testing and verification.

## Testing HTTP API

Once Janus is running in foreground mode, test with:

```bash
curl -X POST -H "Content-Type: application/json" \
  -d '{"janus":"info","transaction":"test"}' \
  http://localhost:8088/janus
```

Expected response:
```json
{
  "janus": "server_info",
  "transaction": "test",
  "name": "Janus WebRTC Server",
  "version": 1202,
  // ... additional server info
}
```

## Production Deployment

For production deployment outside Replit:

1. Use systemd service configuration
2. Configure SSL/TLS certificates  
3. Set up proper firewall rules for ports 8088 and UDP range 20000-20100
4. Monitor process health and auto-restart

## Architecture Confirmed

**TeleRoute Pro → Janus Gateway HTTP API (port 8088) → NetSapiens SIP Registration (154.72.8.194:5060)**

- HTTP transport works perfectly
- SIP plugin loads successfully
- NetSapiens registration code ready
- All configuration files validated

## Next Steps

1. Start Janus Gateway in foreground mode for testing
2. Verify HTTP API responses
3. Test SIP trunk registration with NetSapiens
4. Configure production deployment with proper process management