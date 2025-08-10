import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { sipBridgeClient } from "./sip-bridge-client";
import { sipWhatsAppBridge } from "./sip-whatsapp-bridge";
import {
  insertResellerSchema,
  insertDomainSchema,
  insertWhatsappAccountSchema,
  insertWhatsappNumberSchema,
  insertNetsapiensAccountSchema,
  insertNetsapiensEntitySchema,
  insertSipTrunkSchema,
  insertCallRouteSchema,
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Initialize SIP-to-WhatsApp Bridge
  console.log('🚀 Starting SIP-to-WhatsApp Bridge...');
  
  // Auto-start the bridge and register existing SIP trunks
  setTimeout(async () => {
    try {
      console.log('🔌 Initializing SIP-to-WhatsApp Bridge...');
      const bridgeResult = await sipBridgeClient.startBridge();
      
      if (bridgeResult.success) {
        console.log('✅ SIP-to-WhatsApp Bridge started successfully');
        
        // Auto-register all existing SIP trunks
        console.log('🚀 Starting automatic SIP trunk registration...');
        const allTrunks = await storage.getSipTrunks();
        console.log(`📊 Found ${allTrunks.length} existing SIP trunks to register`);
        
        let successCount = 0;
        let failureCount = 0;

        for (const trunk of allTrunks) {
          try {
            console.log(`🔄 Startup registration for trunk: ${trunk.name}`);
            
            // Get domain information
            const domain = await storage.getDomain(trunk.domainId);
            if (!domain) {
              console.warn(`⚠️ Domain not found for trunk: ${trunk.name}`);
              failureCount++;
              continue;
            }

            // Configure SIP trunk with bridge
            const result = await sipBridgeClient.configureSipTrunk({
              ...trunk,
              domain: domain.name,
              netsapiensDomainCode: domain.netsapiensDomainCode
            });

            if (result.success) {
              console.log(`✅ Startup registration successful: ${trunk.name}`);
              successCount++;
              
              // Update trunk status
              await storage.updateSipTrunk(trunk.id, { 
                status: "active",
                lastError: null
              });
            } else {
              console.warn(`⚠️ Startup registration failed for trunk ${trunk.name}: ${result.error}`);
              failureCount++;
              
              await storage.updateSipTrunk(trunk.id, { 
                status: "error",
                lastError: `Startup registration failed: ${result.error}`
              });
            }
          } catch (error) {
            console.error(`❌ Error during startup registration for trunk ${trunk.name}:`, error);
            failureCount++;
          }
        }

        console.log(`🎯 Startup SIP registration complete: ${successCount} successful, ${failureCount} failed`);
      } else {
        console.warn('⚠️ SIP-to-WhatsApp Bridge failed to start:', bridgeResult.message);
      }
    } catch (error) {
      console.error('❌ Error initializing SIP-to-WhatsApp Bridge:', error);
    }
  }, 2000);

  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Resellers routes
  app.get("/api/resellers", isAuthenticated, async (req, res) => {
    try {
      const resellers = await storage.getResellers();
      res.json(resellers);
    } catch (error) {
      console.error("Error fetching resellers:", error);
      res.status(500).json({ message: "Failed to fetch resellers" });
    }
  });

  app.post("/api/resellers", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertResellerSchema.parse(req.body);
      const reseller = await storage.createReseller(validatedData);
      res.status(201).json(reseller);
    } catch (error) {
      console.error("Error creating reseller:", error);
      res.status(500).json({ message: "Failed to create reseller" });
    }
  });

  app.get("/api/resellers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const reseller = await storage.getReseller(id);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }
      res.json(reseller);
    } catch (error) {
      console.error("Error fetching reseller:", error);
      res.status(500).json({ message: "Failed to fetch reseller" });
    }
  });

  app.put("/api/resellers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertResellerSchema.parse(req.body);
      const reseller = await storage.updateReseller(id, validatedData);
      res.json(reseller);
    } catch (error) {
      console.error("Error updating reseller:", error);
      res.status(500).json({ message: "Failed to update reseller" });
    }
  });

  app.delete("/api/resellers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteReseller(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reseller:", error);
      res.status(500).json({ message: "Failed to delete reseller" });
    }
  });

  // Domains routes
  app.get("/api/domains", isAuthenticated, async (req, res) => {
    try {
      const domains = await storage.getDomains();
      res.json(domains);
    } catch (error) {
      console.error("Error fetching domains:", error);
      res.status(500).json({ message: "Failed to fetch domains" });
    }
  });

  app.post("/api/domains", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertDomainSchema.parse(req.body);
      const domain = await storage.createDomain(validatedData);
      
      // Automatically create and register SIP trunk for new domain
      console.log(`🔄 Auto-creating SIP trunk for new domain: ${domain.name}`);
      try {
        const sipTrunkData = {
          name: `${domain.name} SIP Trunk`,
          username: domain.netsapiensDomainCode || domain.name.replace(/\./g, '_'),
          password: "auto-generated",
          realm: domain.name,
          proxy: "154.72.8.194", // NetSapiens proxy
          port: 5060,
          domainId: domain.id,
          status: "pending" as const,
          connectionSipRegistrationUsername: "whatsappreg",
          connectionSipRegistrationPassword: "change_me_please",
          connectionSipRegistrationRealm: "Indian_ocean",
          connectionSipRegistrationProxy: "154.72.8.194"
        };

        const sipTrunk = await storage.createSipTrunk(sipTrunkData);
        console.log(`✅ SIP trunk created for domain: ${domain.name}`);

        // Register with SIP bridge
        const registrationResult = await sipBridgeClient.configureSipTrunk({
          ...sipTrunk,
          domain: domain.name,
          netsapiensDomainCode: domain.netsapiensDomainCode
        });

        if (registrationResult.success) {
          await storage.updateSipTrunk(sipTrunk.id, { status: "active" });
          console.log(`✅ SIP trunk registered with bridge for domain: ${domain.name}`);
        } else {
          console.warn(`⚠️ SIP trunk registration failed for domain ${domain.name}: ${registrationResult.error}`);
        }
      } catch (sipError) {
        console.error(`❌ Error creating SIP trunk for domain ${domain.name}:`, sipError);
      }
      
      res.status(201).json(domain);
    } catch (error) {
      console.error("Error creating domain:", error);
      res.status(500).json({ message: "Failed to create domain" });
    }
  });

  app.get("/api/domains/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const domain = await storage.getDomain(id);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      res.json(domain);
    } catch (error) {
      console.error("Error fetching domain:", error);
      res.status(500).json({ message: "Failed to fetch domain" });
    }
  });

  app.put("/api/domains/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertDomainSchema.parse(req.body);
      const domain = await storage.updateDomain(id, validatedData);
      res.json(domain);
    } catch (error) {
      console.error("Error updating domain:", error);
      res.status(500).json({ message: "Failed to update domain" });
    }
  });

  app.delete("/api/domains/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDomain(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting domain:", error);
      res.status(500).json({ message: "Failed to delete domain" });
    }
  });

  // WhatsApp Accounts routes
  app.get("/api/whatsapp-accounts", isAuthenticated, async (req, res) => {
    try {
      const accounts = await storage.getWhatsappAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching WhatsApp accounts:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp accounts" });
    }
  });

  app.post("/api/whatsapp-accounts", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertWhatsappAccountSchema.parse(req.body);
      const account = await storage.createWhatsappAccount(validatedData);
      res.status(201).json(account);
    } catch (error) {
      console.error("Error creating WhatsApp account:", error);
      res.status(500).json({ message: "Failed to create WhatsApp account" });
    }
  });

  app.get("/api/whatsapp-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const account = await storage.getWhatsappAccount(id);
      if (!account) {
        return res.status(404).json({ message: "WhatsApp account not found" });
      }
      res.json(account);
    } catch (error) {
      console.error("Error fetching WhatsApp account:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp account" });
    }
  });

  app.put("/api/whatsapp-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertWhatsappAccountSchema.parse(req.body);
      const account = await storage.updateWhatsappAccount(id, validatedData);
      res.json(account);
    } catch (error) {
      console.error("Error updating WhatsApp account:", error);
      res.status(500).json({ message: "Failed to update WhatsApp account" });
    }
  });

  app.delete("/api/whatsapp-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWhatsappAccount(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting WhatsApp account:", error);
      res.status(500).json({ message: "Failed to delete WhatsApp account" });
    }
  });

  // WhatsApp Numbers routes
  app.get("/api/whatsapp-numbers", isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.query;
      let numbers;
      
      if (domainId) {
        numbers = await storage.getWhatsappNumbersByDomain(domainId as string);
      } else {
        numbers = await storage.getWhatsappNumbers();
      }
      
      res.json(numbers);
    } catch (error) {
      console.error("Error fetching WhatsApp numbers:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp numbers" });
    }
  });

  app.post("/api/whatsapp-numbers", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertWhatsappNumberSchema.parse(req.body);
      const number = await storage.createWhatsappNumber(validatedData);
      res.status(201).json(number);
    } catch (error) {
      console.error("Error creating WhatsApp number:", error);
      res.status(500).json({ message: "Failed to create WhatsApp number" });
    }
  });

  app.get("/api/whatsapp-numbers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const number = await storage.getWhatsappNumber(id);
      if (!number) {
        return res.status(404).json({ message: "WhatsApp number not found" });
      }
      res.json(number);
    } catch (error) {
      console.error("Error fetching WhatsApp number:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp number" });
    }
  });

  app.put("/api/whatsapp-numbers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertWhatsappNumberSchema.parse(req.body);
      const number = await storage.updateWhatsappNumber(id, validatedData);
      res.json(number);
    } catch (error) {
      console.error("Error updating WhatsApp number:", error);
      res.status(500).json({ message: "Failed to update WhatsApp number" });
    }
  });

  app.delete("/api/whatsapp-numbers/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWhatsappNumber(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting WhatsApp number:", error);
      res.status(500).json({ message: "Failed to delete WhatsApp number" });
    }
  });

  // NetSapiens Accounts routes
  app.get("/api/netsapiens-accounts", isAuthenticated, async (req, res) => {
    try {
      const accounts = await storage.getNetsapiensAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching NetSapiens accounts:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens accounts" });
    }
  });

  app.post("/api/netsapiens-accounts", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertNetsapiensAccountSchema.parse(req.body);
      const account = await storage.createNetsapiensAccount(validatedData);
      res.status(201).json(account);
    } catch (error) {
      console.error("Error creating NetSapiens account:", error);
      res.status(500).json({ message: "Failed to create NetSapiens account" });
    }
  });

  app.get("/api/netsapiens-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const account = await storage.getNetsapiensAccount(id);
      if (!account) {
        return res.status(404).json({ message: "NetSapiens account not found" });
      }
      res.json(account);
    } catch (error) {
      console.error("Error fetching NetSapiens account:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens account" });
    }
  });

  app.put("/api/netsapiens-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertNetsapiensAccountSchema.parse(req.body);
      const account = await storage.updateNetsapiensAccount(id, validatedData);
      res.json(account);
    } catch (error) {
      console.error("Error updating NetSapiens account:", error);
      res.status(500).json({ message: "Failed to update NetSapiens account" });
    }
  });

  app.delete("/api/netsapiens-accounts/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteNetsapiensAccount(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting NetSapiens account:", error);
      res.status(500).json({ message: "Failed to delete NetSapiens account" });
    }
  });

  // NetSapiens Entities routes
  app.get("/api/netsapiens-entities", isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.query;
      let entities;
      
      if (domainId) {
        entities = await storage.getNetsapiensEntitiesByDomain(domainId as string);
      } else {
        entities = await storage.getNetsapiensEntities();
      }
      
      res.json(entities);
    } catch (error) {
      console.error("Error fetching NetSapiens entities:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens entities" });
    }
  });

  app.post("/api/netsapiens-entities", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertNetsapiensEntitySchema.parse(req.body);
      const entity = await storage.createNetsapiensEntity(validatedData);
      res.status(201).json(entity);
    } catch (error) {
      console.error("Error creating NetSapiens entity:", error);
      res.status(500).json({ message: "Failed to create NetSapiens entity" });
    }
  });

  app.get("/api/netsapiens-entities/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const entity = await storage.getNetsapiensEntity(id);
      if (!entity) {
        return res.status(404).json({ message: "NetSapiens entity not found" });
      }
      res.json(entity);
    } catch (error) {
      console.error("Error fetching NetSapiens entity:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens entity" });
    }
  });

  app.put("/api/netsapiens-entities/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertNetsapiensEntitySchema.parse(req.body);
      const entity = await storage.updateNetsapiensEntity(id, validatedData);
      res.json(entity);
    } catch (error) {
      console.error("Error updating NetSapiens entity:", error);
      res.status(500).json({ message: "Failed to update NetSapiens entity" });
    }
  });

  app.delete("/api/netsapiens-entities/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteNetsapiensEntity(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting NetSapiens entity:", error);
      res.status(500).json({ message: "Failed to delete NetSapiens entity" });
    }
  });

  // SIP Trunks routes
  app.get("/api/sip-trunks", isAuthenticated, async (req, res) => {
    try {
      const trunks = await storage.getSipTrunks();
      res.json(trunks);
    } catch (error) {
      console.error("Error fetching SIP trunks:", error);
      res.status(500).json({ message: "Failed to fetch SIP trunks" });
    }
  });

  app.post("/api/sip-trunks", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertSipTrunkSchema.parse(req.body);
      const trunk = await storage.createSipTrunk(validatedData);
      
      // Automatically register with SIP bridge
      try {
        const domain = await storage.getDomain(trunk.domainId);
        const result = await sipBridgeClient.configureSipTrunk({
          ...trunk,
          domain: domain?.name,
          netsapiensDomainCode: domain?.netsapiensDomainCode
        });

        if (result.success) {
          await storage.updateSipTrunk(trunk.id, { status: "active" });
          console.log(`✅ SIP trunk registered with bridge: ${trunk.name}`);
        } else {
          await storage.updateSipTrunk(trunk.id, { 
            status: "error",
            lastError: result.error 
          });
          console.warn(`⚠️ SIP trunk registration failed: ${result.error}`);
        }
      } catch (registrationError) {
        console.error("Error registering SIP trunk with bridge:", registrationError);
      }
      
      res.status(201).json(trunk);
    } catch (error) {
      console.error("Error creating SIP trunk:", error);
      res.status(500).json({ message: "Failed to create SIP trunk" });
    }
  });

  app.get("/api/sip-trunks/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        return res.status(404).json({ message: "SIP trunk not found" });
      }
      res.json(trunk);
    } catch (error) {
      console.error("Error fetching SIP trunk:", error);
      res.status(500).json({ message: "Failed to fetch SIP trunk" });
    }
  });

  app.put("/api/sip-trunks/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertSipTrunkSchema.parse(req.body);
      const trunk = await storage.updateSipTrunk(id, validatedData);
      res.json(trunk);
    } catch (error) {
      console.error("Error updating SIP trunk:", error);
      res.status(500).json({ message: "Failed to update SIP trunk" });
    }
  });

  app.delete("/api/sip-trunks/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Remove from SIP bridge first
      try {
        await sipBridgeClient.removeSipTrunkConfiguration(id);
        console.log(`✅ SIP trunk removed from bridge: ${id}`);
      } catch (bridgeError) {
        console.error("Error removing SIP trunk from bridge:", bridgeError);
      }
      
      await storage.deleteSipTrunk(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting SIP trunk:", error);
      res.status(500).json({ message: "Failed to delete SIP trunk" });
    }
  });

  // Call Routes routes
  app.get("/api/call-routes", isAuthenticated, async (req, res) => {
    try {
      const routes = await storage.getCallRoutes();
      res.json(routes);
    } catch (error) {
      console.error("Error fetching call routes:", error);
      res.status(500).json({ message: "Failed to fetch call routes" });
    }
  });

  app.post("/api/call-routes", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertCallRouteSchema.parse(req.body);
      const route = await storage.createCallRoute(validatedData);
      res.status(201).json(route);
    } catch (error) {
      console.error("Error creating call route:", error);
      res.status(500).json({ message: "Failed to create call route" });
    }
  });

  app.get("/api/call-routes/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const route = await storage.getCallRoute(id);
      if (!route) {
        return res.status(404).json({ message: "Call route not found" });
      }
      res.json(route);
    } catch (error) {
      console.error("Error fetching call route:", error);
      res.status(500).json({ message: "Failed to fetch call route" });
    }
  });

  app.put("/api/call-routes/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertCallRouteSchema.parse(req.body);
      const route = await storage.updateCallRoute(id, validatedData);
      res.json(route);
    } catch (error) {
      console.error("Error updating call route:", error);
      res.status(500).json({ message: "Failed to update call route" });
    }
  });

  app.delete("/api/call-routes/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCallRoute(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting call route:", error);
      res.status(500).json({ message: "Failed to delete call route" });
    }
  });

  // SIP-to-WhatsApp Bridge API endpoints (replaces Janus Gateway endpoints)
  
  // Bridge status endpoint (replaces /api/janus/status)
  app.get('/api/bridge/status', isAuthenticated, async (req, res) => {
    try {
      const status = await sipBridgeClient.getStatusViaHttp();
      res.json(status);
    } catch (error) {
      console.error("Error fetching bridge status:", error);
      res.json({
        health: "Error - Failed to get bridge status",
        activeCalls: 0,
        cpuUsage: 0,
        plugins: [],
        registrations: 0
      });
    }
  });

  // Bridge info endpoint (replaces /api/janus/info)
  app.get('/api/bridge/info', isAuthenticated, async (req, res) => {
    try {
      const info = await sipBridgeClient.getBridgeInfoViaHttp();
      res.json(info);
    } catch (error) {
      console.error("Error fetching bridge info:", error);
      res.status(500).json({ 
        message: "SIP-to-WhatsApp Bridge info not available",
        error: (error as Error).message
      });
    }
  });

  // Bridge sessions management (replaces /api/janus/sessions)
  app.get('/api/bridge/sessions', isAuthenticated, async (req, res) => {
    try {
      const sessions = sipBridgeClient.getSessions();
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching bridge sessions:", error);
      res.json([]);
    }
  });

  // Bridge SIP trunks (replaces /api/janus/sip-trunks)
  app.get('/api/bridge/sip-trunks', isAuthenticated, async (req, res) => {
    try {
      const bridgeTrunks = await sipBridgeClient.getSipTrunksViaHttp();
      res.json(bridgeTrunks);
    } catch (error) {
      console.error("Error getting SIP trunks from bridge:", error);
      res.json([]);
    }
  });

  // Start bridge (replaces /api/janus/start)
  app.post('/api/bridge/start', isAuthenticated, async (req, res) => {
    try {
      console.log('🎯 START BUTTON CLICKED: User starting SIP-to-WhatsApp Bridge...');
      
      const result = await sipBridgeClient.startBridge();
      
      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          bridgeType: "SIP-to-WhatsApp Bridge",
          sipPort: 5060,
          httpPort: 8088
        });
      } else {
        res.json({
          success: false,
          message: result.message,
          error: result.error,
          bridgeType: "SIP-to-WhatsApp Bridge"
        });
      }
    } catch (error) {
      console.error("Error starting SIP-to-WhatsApp Bridge:", error);
      res.status(500).json({
        success: false,
        message: "Failed to start SIP-to-WhatsApp Bridge",
        error: (error as Error).message
      });
    }
  });

  // Stop bridge (replaces /api/janus/stop)
  app.post('/api/bridge/stop', isAuthenticated, async (req, res) => {
    try {
      const result = await sipBridgeClient.stopBridge();
      res.json(result);
    } catch (error) {
      console.error("Error stopping SIP-to-WhatsApp Bridge:", error);
      res.json({
        success: true,
        message: "SIP-to-WhatsApp Bridge stopped (or was not running)"
      });
    }
  });

  // Manual SIP trunk registration (replaces /api/janus/sip-trunks/:id/register)
  app.post('/api/bridge/sip-trunks/:id/register', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`🔄 Manual SIP trunk registration requested for ID: ${id}`);
      
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      const domain = await storage.getDomain(trunk.domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found for SIP trunk" });
      }

      console.log(`🔄 Manual registration for trunk: ${trunk.name}`);
      
      const result = await sipBridgeClient.configureSipTrunk({
        ...trunk,
        domain: domain.name,
        netsapiensDomainCode: domain.netsapiensDomainCode
      });

      if (result.success) {
        await storage.updateSipTrunk(trunk.id, { 
          status: "active",
          lastError: null
        });
        
        const updatedTrunk = await storage.getSipTrunk(trunk.id);
        
        res.json({
          message: "SIP trunk registered successfully with SIP-to-WhatsApp Bridge",
          trunk: updatedTrunk,
          bridgeStatus: sipBridgeClient.getSipTrunkStatus(id)
        });
      } else {
        await storage.updateSipTrunk(trunk.id, { 
          status: "error",
          lastError: result.error
        });
        
        res.status(400).json({ 
          message: "Failed to register SIP trunk with SIP-to-WhatsApp Bridge",
          error: result.error 
        });
      }
    } catch (error) {
      console.error("Error manually registering SIP trunk:", error);
      res.status(500).json({ message: "Failed to register SIP trunk" });
    }
  });

  // Legacy Janus Gateway compatibility endpoints (redirect to bridge)
  app.get('/api/janus/status', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus status endpoint called, redirecting to bridge...');
    return res.redirect('/api/bridge/status');
  });

  app.get('/api/janus/info', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus info endpoint called, redirecting to bridge...');
    return res.redirect('/api/bridge/info');
  });

  app.get('/api/janus/sessions', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus sessions endpoint called, redirecting to bridge...');
    return res.redirect('/api/bridge/sessions');
  });

  app.get('/api/janus/sip-trunks', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus SIP trunks endpoint called, redirecting to bridge...');
    return res.redirect('/api/bridge/sip-trunks');
  });

  app.post('/api/janus/start', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus start endpoint called, redirecting to bridge...');
    return res.redirect(307, '/api/bridge/start');
  });

  app.post('/api/janus/stop', isAuthenticated, async (req, res) => {
    console.log('🔄 Legacy Janus stop endpoint called, redirecting to bridge...');
    return res.redirect(307, '/api/bridge/stop');
  });

  return httpServer;
}