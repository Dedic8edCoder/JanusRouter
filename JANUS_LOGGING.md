# Janus Gateway SIP Logging Guide

## **IMPORTANT: Current Setup Uses Simulator**

**What you just experienced:**
- ✅ Registration was **simulated** by Janus Gateway Simulator
- ❌ **NO actual SIP packets** were sent to NetSapiens (154.72.8.194:5060)
- ❌ **NO real network traffic** occurred
- The logs show what **WOULD** be sent to NetSapiens with real Janus Gateway

**To send real SIP registration to NetSapiens:**
1. Install production Janus Gateway: `./scripts/install-janus.sh`
2. Replace simulator with real gateway
3. Ensure network connectivity to 154.72.8.194:5060
4. Configure firewall rules for SIP traffic

## Application-Level Logging

Your TeleRoute Pro application already provides detailed SIP registration logging in the console:

### Console Logs (Current Session)
- SIP registration attempts are logged with full NetSapiens connection details
- Registration success/failure status is tracked
- Proxy IP addresses and authentication details are shown

Example log output when you click "Register":
```
📡 Sending SIP registration to Janus for IOTEL WhatsApp Calling: {
  username: "your_username",
  realm: "your_realm", 
  proxy: "154.72.8.194",
  hasPassword: true
}
✅ SIP trunk registered with Janus Gateway: IOTEL WhatsApp Calling (username@realm)
```

## Janus Gateway System Logs

### 1. Main Log Locations
```bash
# Primary Janus log file
/var/log/janus/janus.log

# Alternative installation paths
/opt/janus/var/log/janus.log
/usr/local/var/log/janus.log
```

### 2. Enable Maximum Verbosity

Edit `/opt/janus/etc/janus/janus.jcfg`:
```json
{
  "general": {
    "log_level": 7,
    "log_timestamps": true,
    "log_colors": true,
    "log_to_file": "/var/log/janus/janus.log"
  }
}
```

### 3. SIP Plugin Specific Logging

Edit `/opt/janus/etc/janus/janus.plugin.sip.jcfg`:
```json
{
  "general": {
    "log_level": 7,
    "sip_trace": true,
    "log_to_file": "/var/log/janus/sip-plugin.log"
  }
}
```

### 4. Real-time Monitoring Commands

```bash
# Monitor all Janus activity
sudo tail -f /var/log/janus/janus.log

# Filter for SIP registration events
sudo tail -f /var/log/janus/janus.log | grep -E "(REGISTER|register|SIP|sip)"

# Monitor SIP plugin specifically
sudo tail -f /var/log/janus/sip-plugin.log

# Watch for NetSapiens-specific traffic
sudo tail -f /var/log/janus/janus.log | grep -E "(154\.72\.8\.194|netsapiens|IOTEL)"
```

### 5. SIP Registration Event Types

Look for these log entries when you click "Register":

1. **Session Creation**: `Created new session...`
2. **Plugin Attachment**: `Attached plugin janus.plugin.sip...`
3. **Registration Request**: `SIP REGISTER request to 154.72.8.194:5060`
4. **Authentication**: `SIP authentication challenge/response`
5. **Registration Success**: `SIP registration successful for user@realm`
6. **Registration Failure**: `SIP registration failed: reason`

### 6. Troubleshooting Common Issues

**If logs show authentication failures:**
- Check NetSapiens username/password in database
- Verify proxy IP address (should be 154.72.8.194)
- Confirm realm matches NetSapiens configuration

**If no SIP traffic appears:**
- Verify Janus SIP plugin is loaded
- Check network connectivity to NetSapiens proxy
- Ensure firewall allows SIP traffic (port 5060)

### 7. Log Rotation

Janus logs can grow large. Set up log rotation:
```bash
sudo nano /etc/logrotate.d/janus

# Add:
/var/log/janus/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 0644 janus janus
    postrotate
        systemctl reload janus
    endscript
}
```

## Quick Test

1. Click "Register" button for "IOTEL WhatsApp Calling" trunk
2. Check console logs in your Replit application
3. Monitor Janus logs with: `sudo tail -f /var/log/janus/janus.log | grep -i register`
4. Look for SIP REGISTER packets to 154.72.8.194:5060

This will show you exactly what Janus is sending to NetSapiens and any response codes received.