#!/usr/bin/env node

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Mock Janus Gateway API responses
app.get('/janus/info', (req, res) => {
  res.json({
    janus: "server_info",
    name: "Janus WebRTC Server (Mock)",
    version: 1202,
    version_string: "1.2.2",
    author: "Meetecho s.r.l.",
    commit: "mock-for-development",
    compile_time: "Mock Gateway for Development",
    log_to_stdout: false,
    log_to_file: false,
    data_channels: true,
    ice_tcp: true,
    ice_lite: false,
    ice_nomination: "regular",
    full_trickle: false,
    mdns_enabled: false,
    min_nack_queue: 200,
    twcc_period: 200,
    dtls_mtu: 1200,
    static_event_loops: 0,
    api_secret: false,
    auth_token: false,
    session_timeout: 60,
    reclaim_session_timeout: 0,
    candidates_timeout: 45,
    server_name: "Mock Janus Gateway",
    local_ip: "127.0.0.1",
    ipv6_enabled: false,
    ipv6_linklocal: false,
    libnice_debug: false,
    ice_enforce_list: false,
    ice_ignore_list: false,
    server_key: "mock-key",
    plugins: {
      "janus.plugin.sip": {
        name: "JANUS SIP plugin",
        author: "Meetecho s.r.l.",
        description: "SIP plugin for Janus Gateway",
        version: 1,
        version_string: "0.0.1"
      }
    },
    transports: {
      "janus.transport.http": {
        name: "JANUS REST (HTTP/HTTPS) transport plugin",
        author: "Meetecho s.r.l.",
        description: "HTTP/HTTPS transport for Janus Gateway",
        version: 1,
        version_string: "0.0.1"
      }
    }
  });
});

// Mock session creation
app.post('/janus', (req, res) => {
  const sessionId = Math.floor(Math.random() * 1000000000);
  res.json({
    janus: "success",
    transaction: req.body.transaction || "mock_transaction",
    data: {
      id: sessionId
    }
  });
});

// Mock plugin attach
app.post('/janus/:sessionId', (req, res) => {
  const handleId = Math.floor(Math.random() * 1000000000);
  res.json({
    janus: "success",
    session_id: parseInt(req.params.sessionId),
    transaction: req.body.transaction || "mock_transaction",
    data: {
      id: handleId
    }
  });
});

// Mock SIP plugin requests
app.post('/janus/:sessionId/:handleId', (req, res) => {
  const { body } = req;
  
  if (body.message && body.message.request === "register") {
    // Mock SIP registration response
    res.json({
      janus: "ack",
      session_id: parseInt(req.params.sessionId),
      transaction: body.transaction || "mock_transaction"
    });
    
    // Send asynchronous event
    setTimeout(() => {
      console.log(`Mock SIP registration successful for: ${body.message.username}@${body.message.proxy}`);
    }, 100);
  } else {
    res.json({
      janus: "success",
      session_id: parseInt(req.params.sessionId),
      transaction: body.transaction || "mock_transaction",
      plugindata: {
        plugin: "janus.plugin.sip",
        data: {
          result: "ok"
        }
      }
    });
  }
});

const PORT = 8088;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🎭 Mock Janus Gateway running on port ${PORT}`);
  console.log(`📋 Serving API at: http://localhost:${PORT}/janus`);
  console.log(`⚠️  This is a mock server for development purposes`);
});