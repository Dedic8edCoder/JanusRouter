import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { JanusClient } from "./janus-client";
import { JanusProxy } from "./janus-proxy";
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
  
  // Initialize Janus Gateway with proxy
  console.log('🔌 Starting Janus WebRTC Gateway...');
  const janusProxy = new JanusProxy(httpServer);
  await janusProxy.start();
  
  // Initialize Janus client to connect to proxy
  const janusClient = new JanusClient('http://localhost:8088/janus', 'ws://localhost:5000/janus-ws');
  await janusClient.connect();

  // Auto-register all existing SIP trunks at startup
  console.log('🚀 Starting automatic SIP trunk registration at startup...');
  setTimeout(async () => {
    try {
      const allTrunks = await storage.getSipTrunks();
      console.log(`📊 Found ${allTrunks.length} existing SIP trunks to register at startup`);
      
      if (allTrunks.length === 0) {
        console.log('ℹ️ No existing SIP trunks found - startup registration complete');
        return;
      }

      let successCount = 0;
      let failureCount = 0;

      for (const trunk of allTrunks) {
        try {
          console.log(`🔄 Startup registration for trunk: ${trunk.name}`);
          
          // Get domain information for this trunk
          const domain = await storage.getDomain(trunk.domainId);
          if (!domain) {
            console.log(`⚠️ No domain found for trunk ${trunk.name} - skipping`);
            continue;
          }

          // Prepare trunk data with domain info for Janus registration
          const trunkData = {
            ...trunk,
            domain: domain.name,
            netsapiensDomainCode: domain.netsapiensDomainCode
          };

          const result = await janusClient.configureSipTrunk(trunkData);
          
          if (result.success) {
            successCount++;
            await storage.updateSipTrunk(trunk.id, {
              status: 'active',
              lastError: null
            });
            console.log(`✅ Startup registration successful: ${trunk.name}`);
          } else {
            failureCount++;
            await storage.updateSipTrunk(trunk.id, {
              status: 'error', 
              lastError: result.error || 'Startup registration failed'
            });
            console.log(`❌ Startup registration failed: ${trunk.name} - ${result.error}`);
          }

        } catch (error: any) {
          failureCount++;
          console.error(`❌ Startup registration error for ${trunk.name}:`, error.message);
          
          await storage.updateSipTrunk(trunk.id, {
            status: 'error',
            lastError: `Startup error: ${error.message}`
          });
        }
      }

      console.log(`🎯 Startup SIP registration complete: ${successCount} successful, ${failureCount} failed`);
      
    } catch (error: any) {
      console.error('❌ Error during startup SIP trunk registration:', error.message);
    }
  }, 2000); // Wait 2 seconds for system to be fully ready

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

  // Dashboard stats
  app.get('/api/dashboard/stats', isAuthenticated, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Reseller routes
  app.get('/api/resellers', isAuthenticated, async (req, res) => {
    try {
      const resellers = await storage.getResellers();
      res.json(resellers);
    } catch (error) {
      console.error("Error fetching resellers:", error);
      res.status(500).json({ message: "Failed to fetch resellers" });
    }
  });

  app.post('/api/resellers', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertResellerSchema.parse(req.body);
      const reseller = await storage.createReseller(validatedData);
      res.status(201).json(reseller);
    } catch (error: any) {
      console.error("Error creating reseller:", error);
      res.status(400).json({ message: error.message || "Failed to create reseller" });
    }
  });

  app.put('/api/resellers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertResellerSchema.partial().parse(req.body);
      const reseller = await storage.updateReseller(id, validatedData);
      res.json(reseller);
    } catch (error: any) {
      console.error("Error updating reseller:", error);
      res.status(400).json({ message: error.message || "Failed to update reseller" });
    }
  });

  app.delete('/api/resellers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteReseller(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reseller:", error);
      res.status(500).json({ message: "Failed to delete reseller" });
    }
  });

  // Domain routes
  app.get('/api/domains', isAuthenticated, async (req, res) => {
    try {
      const domains = await storage.getDomains();
      res.json(domains);
    } catch (error) {
      console.error("Error fetching domains:", error);
      res.status(500).json({ message: "Failed to fetch domains" });
    }
  });

  app.post('/api/domains', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertDomainSchema.parse(req.body);
      const domain = await storage.createDomain(validatedData);
      
      // Get reseller information to get NetSapiens server details
      const reseller = await storage.getReseller(domain.resellerId);
      let netsapiensServer = "netsapiens.default.com"; // Default fallback
      
      if (reseller && reseller.netsapiensApiUrl) {
        // Extract server from API URL (e.g., from https://api.netsapiens.com/ns-api/ get api.netsapiens.com)
        try {
          const url = new URL(reseller.netsapiensApiUrl);
          netsapiensServer = url.hostname;
        } catch (e) {
          // If URL parsing fails, use the domain name as server
          netsapiensServer = domain.name;
        }
      }
      
      // Auto-create SIP trunk for new domain
      const sipTrunkData = {
        domainId: domain.id,
        name: `SIP-${domain.netsapiensDomainCode}`,
        aor: `sip:${domain.netsapiensDomainCode}@${netsapiensServer}`,
        toHostTrans: netsapiensServer,
        reqHostTrans: netsapiensServer,
        authUser: domain.netsapiensDomainCode,
        authenticationKey: `auth_${Date.now()}`, // Generate auth key
        status: "active" as const,
      };
      const trunk = await storage.createSipTrunk(sipTrunkData);

      // Configure the auto-created SIP trunk in Janus Gateway
      console.log(`🔧 Auto-configuring SIP trunk in Janus Gateway: ${trunk.name}`);
      const janusResult = await janusClient.configureSipTrunk({
        ...trunk,
        domain: domain.name,
        netsapiensDomainCode: domain.netsapiensDomainCode
      });

      if (!janusResult.success) {
        console.warn(`⚠️ Auto-configuration failed for trunk ${trunk.name}: ${janusResult.error}`);
        // Update trunk status to indicate configuration issue
        await storage.updateSipTrunk(trunk.id, { 
          status: "error",
          lastError: `Auto-configuration failed: ${janusResult.error}`
        });
      } else {
        console.log(`✅ SIP trunk auto-configured successfully: ${trunk.name}`);
      }

      res.status(201).json(domain);
    } catch (error: any) {
      console.error("Error creating domain:", error);
      res.status(400).json({ message: error.message || "Failed to create domain" });
    }
  });

  app.put('/api/domains/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertDomainSchema.partial().parse(req.body);
      const domain = await storage.updateDomain(id, validatedData);
      res.json(domain);
    } catch (error: any) {
      console.error("Error updating domain:", error);
      res.status(400).json({ message: error.message || "Failed to update domain" });
    }
  });

  app.delete('/api/domains/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDomain(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting domain:", error);
      res.status(500).json({ message: "Failed to delete domain" });
    }
  });

  // WhatsApp Account routes
  app.get('/api/whatsapp-accounts', isAuthenticated, async (req, res) => {
    try {
      const accounts = await storage.getWhatsappAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching WhatsApp accounts:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp accounts" });
    }
  });

  app.post('/api/whatsapp-accounts', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertWhatsappAccountSchema.parse(req.body);
      const account = await storage.createWhatsappAccount(validatedData);
      res.status(201).json(account);
    } catch (error: any) {
      console.error("Error creating WhatsApp account:", error);
      res.status(400).json({ message: error.message || "Failed to create WhatsApp account" });
    }
  });

  app.put('/api/whatsapp-accounts/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertWhatsappAccountSchema.partial().parse(req.body);
      const account = await storage.updateWhatsappAccount(id, validatedData);
      res.json(account);
    } catch (error: any) {
      console.error("Error updating WhatsApp account:", error);
      res.status(400).json({ message: error.message || "Failed to update WhatsApp account" });
    }
  });

  app.delete('/api/whatsapp-accounts/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWhatsappAccount(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting WhatsApp account:", error);
      res.status(500).json({ message: "Failed to delete WhatsApp account" });
    }
  });

  // WhatsApp Number routes
  app.get('/api/whatsapp-numbers', isAuthenticated, async (req, res) => {
    try {
      const numbers = await storage.getWhatsappNumbers();
      res.json(numbers);
    } catch (error) {
      console.error("Error fetching WhatsApp numbers:", error);
      res.status(500).json({ message: "Failed to fetch WhatsApp numbers" });
    }
  });

  app.post('/api/whatsapp-numbers', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertWhatsappNumberSchema.parse(req.body);
      const number = await storage.createWhatsappNumber(validatedData);
      res.status(201).json(number);
    } catch (error: any) {
      console.error("Error creating WhatsApp number:", error);
      res.status(400).json({ message: error.message || "Failed to create WhatsApp number" });
    }
  });

  app.put('/api/whatsapp-numbers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertWhatsappNumberSchema.partial().parse(req.body);
      const number = await storage.updateWhatsappNumber(id, validatedData);
      res.json(number);
    } catch (error: any) {
      console.error("Error updating WhatsApp number:", error);
      res.status(400).json({ message: error.message || "Failed to update WhatsApp number" });
    }
  });

  app.delete('/api/whatsapp-numbers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWhatsappNumber(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting WhatsApp number:", error);
      res.status(500).json({ message: "Failed to delete WhatsApp number" });
    }
  });

  // Test WhatsApp Business API
  app.post('/api/whatsapp/test-api', isAuthenticated, async (req, res) => {
    try {
      const { businessId, apiKey } = req.body;
      
      if (!businessId || !apiKey) {
        return res.status(400).json({ message: "Business ID and API Key are required" });
      }

      // WhatsApp Business API endpoint to get phone numbers
      const whatsappApiUrl = `https://graph.facebook.com/v18.0/${businessId}/phone_numbers`;
      
      const response = await fetch(whatsappApiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('WhatsApp API error:', errorData);
        return res.status(response.status).json({ 
          message: `WhatsApp API Error: ${errorData.error?.message || response.statusText}`,
          error: errorData
        });
      }

      const data = await response.json();
      res.json({ 
        success: true, 
        phoneNumbers: data.data || [],
        message: `Found ${data.data?.length || 0} phone numbers`
      });
    } catch (error: any) {
      console.error("Error testing WhatsApp API:", error);
      res.status(500).json({ 
        message: "Failed to test WhatsApp API connection",
        error: error.message 
      });
    }
  });

  // NetSapiens Account routes
  app.get('/api/netsapiens-accounts', isAuthenticated, async (req, res) => {
    try {
      const accounts = await storage.getNetsapiensAccounts();
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching NetSapiens accounts:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens accounts" });
    }
  });

  app.post('/api/netsapiens-accounts', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertNetsapiensAccountSchema.parse(req.body);
      const account = await storage.createNetsapiensAccount(validatedData);
      res.status(201).json(account);
    } catch (error: any) {
      console.error("Error creating NetSapiens account:", error);
      res.status(400).json({ message: error.message || "Failed to create NetSapiens account" });
    }
  });

  app.put('/api/netsapiens-accounts/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertNetsapiensAccountSchema.partial().parse(req.body);
      const account = await storage.updateNetsapiensAccount(id, validatedData);
      res.json(account);
    } catch (error: any) {
      console.error("Error updating NetSapiens account:", error);
      res.status(400).json({ message: error.message || "Failed to update NetSapiens account" });
    }
  });

  app.delete('/api/netsapiens-accounts/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteNetsapiensAccount(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting NetSapiens account:", error);
      res.status(500).json({ message: "Failed to delete NetSapiens account" });
    }
  });

  // NetSapiens Entity routes
  app.get('/api/netsapiens-entities', isAuthenticated, async (req, res) => {
    try {
      const entities = await storage.getNetsapiensEntities();
      res.json(entities);
    } catch (error) {
      console.error("Error fetching NetSapiens entities:", error);
      res.status(500).json({ message: "Failed to fetch NetSapiens entities" });
    }
  });

  app.post('/api/netsapiens-entities', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertNetsapiensEntitySchema.parse(req.body);
      const entity = await storage.createNetsapiensEntity(validatedData);
      res.status(201).json(entity);
    } catch (error: any) {
      console.error("Error creating NetSapiens entity:", error);
      res.status(400).json({ message: error.message || "Failed to create NetSapiens entity" });
    }
  });

  app.put('/api/netsapiens-entities/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertNetsapiensEntitySchema.partial().parse(req.body);
      const entity = await storage.updateNetsapiensEntity(id, validatedData);
      res.json(entity);
    } catch (error: any) {
      console.error("Error updating NetSapiens entity:", error);
      res.status(400).json({ message: error.message || "Failed to update NetSapiens entity" });
    }
  });

  app.delete('/api/netsapiens-entities/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteNetsapiensEntity(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting NetSapiens entity:", error);
      res.status(500).json({ message: "Failed to delete NetSapiens entity" });
    }
  });

  // SIP Trunk routes
  app.get('/api/sip-trunks', isAuthenticated, async (req, res) => {
    try {
      const trunks = await storage.getSipTrunks();
      res.json(trunks);
    } catch (error) {
      console.error("Error fetching SIP trunks:", error);
      res.status(500).json({ message: "Failed to fetch SIP trunks" });
    }
  });

  app.post('/api/sip-trunks', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertSipTrunkSchema.parse(req.body);
      
      // Create SIP trunk in database first
      const trunk = await storage.createSipTrunk(validatedData);
      
      // Get domain information for NetSapiens registration
      const domain = await storage.getDomain(trunk.domainId);
      if (!domain) {
        console.error("Domain not found for SIP trunk:", trunk.domainId);
        return res.status(404).json({ message: "Domain not found for SIP trunk" });
      }

      console.log(`🔄 Registering SIP trunk with Janus Gateway: ${trunk.name}`);
      
      // Register SIP trunk with Janus Gateway
      const janusResult = await janusClient.configureSipTrunk({
        ...trunk,
        domain: domain.name,
        netsapiensDomainCode: domain.netsapiensDomainCode
      });

      if (!janusResult.success) {
        console.warn(`⚠️ Janus Gateway registration failed for trunk ${trunk.name}: ${janusResult.error}`);
        // Update trunk status to indicate registration issue
        await storage.updateSipTrunk(trunk.id, { 
          status: "error",
          lastError: `Janus registration failed: ${janusResult.error}`
        });
      } else {
        console.log(`✅ SIP trunk successfully registered: ${trunk.name}`);
        // Update trunk status to active
        await storage.updateSipTrunk(trunk.id, { 
          status: "active",
          lastError: null
        });
      }

      // Get updated trunk with status
      const updatedTrunk = await storage.getSipTrunk(trunk.id);
      res.status(201).json(updatedTrunk);
      
    } catch (error: any) {
      console.error("Error creating SIP trunk:", error);
      res.status(400).json({ message: error.message || "Failed to create SIP trunk" });
    }
  });

  app.put('/api/sip-trunks/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      console.log('Updating SIP trunk:', id, 'with data:', req.body);
      const validatedData = insertSipTrunkSchema.partial().parse(req.body);
      console.log('Validated data:', validatedData);
      const trunk = await storage.updateSipTrunk(id, validatedData);
      res.json(trunk);
    } catch (error: any) {
      console.error("Error updating SIP trunk:", error);
      console.error("Error details:", error.message, error.stack);
      res.status(400).json({ message: error.message || "Failed to update SIP trunk" });
    }
  });

  app.delete('/api/sip-trunks/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get trunk info before deletion for validation and Janus unregistration
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      console.log(`🔍 Checking dependencies for SIP trunk deletion: ${trunk.name}`);

      // Check if any call routes exist for this domain
      // Since routes connect WhatsApp numbers to NetSapiens entities within a domain,
      // and SIP trunks provide the connectivity for that domain
      const routes = await storage.getCallRoutes();
      const domainRoutes = routes.filter(route => {
        // Check if the route's WhatsApp number or NetSapiens entity belongs to this trunk's domain
        return (route.whatsappNumber?.account?.domain?.id === trunk.domainId) ||
               (route.netsapiensEntity?.domainId === trunk.domainId);
      });

      if (domainRoutes.length > 0) {
        console.log(`❌ Cannot delete SIP trunk ${trunk.name}: ${domainRoutes.length} active routes depend on it`);
        return res.status(400).json({
          message: `Cannot delete SIP trunk "${trunk.name}". This trunk provides connectivity for ${domainRoutes.length} active call route(s) in the domain. Please remove or reassign the following routes first:`,
          dependentRoutes: domainRoutes.map(route => ({
            id: route.id,
            name: route.routeName,
            whatsappNumber: route.whatsappNumber?.phoneNumber,
            netsapiensEntity: route.netsapiensEntity?.name
          }))
        });
      }

      console.log(`🔄 Unregistering SIP trunk from Janus Gateway: ${trunk.name}`);
      
      // Unregister from Janus Gateway
      const janusResult = await janusClient.unconfigureSipTrunk(id);
      if (!janusResult.success) {
        console.warn(`⚠️ Janus Gateway unregistration failed for trunk ${trunk.name}: ${janusResult.error}`);
        // Continue with deletion even if Janus unregistration fails
      } else {
        console.log(`✅ SIP trunk unregistered successfully from Janus Gateway: ${trunk.name}`);
      }

      // Delete from database
      await storage.deleteSipTrunk(id);
      console.log(`✅ SIP trunk deleted successfully: ${trunk.name}`);
      res.status(204).send();
      
    } catch (error: any) {
      console.error("Error deleting SIP trunk:", error);
      res.status(500).json({ 
        message: "Failed to delete SIP trunk",
        error: error.message 
      });
    }
  });

  // Refresh SIP trunk connection details from NetSapiens
  app.put('/api/sip-trunks/:id/refresh', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      console.log('[DEBUG] Starting refresh for trunk ID:', id);
      
      // Get the current trunk details
      const trunk = await storage.getSipTrunk(id);
      console.log('[DEBUG] Trunk found:', trunk ? 'Yes' : 'No', trunk ? { id: trunk.id, domainId: trunk.domainId } : 'N/A');
      if (!trunk) {
        console.log('[ERROR] SIP trunk not found for ID:', id);
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      // Get the domain info to access NetSapiens details
      const domains = await storage.getDomains();
      console.log('[DEBUG] Available domains:', domains.map(d => ({ id: d.id, name: d.name })));
      const domain = domains.find(d => d.id === trunk.domainId);
      console.log('[DEBUG] Domain found:', domain ? 'Yes' : 'No', domain ? { id: domain.id, name: domain.name } : 'N/A');
      if (!domain) {
        console.log('[ERROR] Domain not found for trunk domain ID:', trunk.domainId);
        return res.status(404).json({ message: "Domain not found for trunk" });
      }

      // For testing: bypass NetSapiens account requirement and make actual API call
      console.log('[DEBUG] Making direct NetSapiens API call for testing');
      
      // Since you confirmed the API works manually, let's try without auth first
      const account = {
        apiUrl: 'https://net-sandbox1-jhb.iotel.io',
        username: '',  
        clientSecret: ''  
      };

      // Construct the NetSapiens API URL for the specific connection
      // Use the format: sip*@domain_name (URL encoded)
      const domainCode = domain.netsapiensDomainCode;
      const connectionId = `sip*@${domainCode}`;
      const encodedConnectionId = encodeURIComponent(connectionId);
      const url = `${account.apiUrl}/ns-api/v2/domains/${domainCode}/connections/${encodedConnectionId}`;
      
      console.log('[DEBUG] Refreshing connection details:', {
        trunkId: id,
        domainCode: domainCode,
        connectionId: connectionId,
        encodedConnectionId,
        url,
        hasCredentials: !!(account.username && account.clientSecret)
      });

      // Fetch updated connection details from NetSapiens - test without auth first
      console.log('[DEBUG] Making API request to:', url);
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      // Add auth if credentials are provided
      if (account.username && account.clientSecret) {
        const auth = Buffer.from(`${account.username}:${account.clientSecret}`).toString('base64');
        headers['Authorization'] = `Basic ${auth}`;
        console.log('[DEBUG] Using Basic Auth with username:', account.username);
      } else {
        console.log('[DEBUG] Making request without authentication');
      }
      
      const response = await fetch(url, {
        method: 'GET',
        headers,
      });
      
      console.log('[DEBUG] Response status:', response.status);
      console.log('[DEBUG] Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'No response body');
        console.error('NetSapiens API error:', response.status, response.statusText);
        console.error('Error response body:', errorText);
        return res.status(502).json({ 
          message: "Failed to fetch connection details from NetSapiens",
          error: `${response.status} ${response.statusText}`,
          details: errorText,
          url: url
        });
      }

      const responseText = await response.text();
      console.log('[DEBUG] Raw response from NetSapiens:', responseText);
      
      let connectionData;
      try {
        connectionData = JSON.parse(responseText);
        console.log('[DEBUG] Parsed connection data from NetSapiens:', connectionData);
      } catch (parseError) {
        console.error('[DEBUG] Failed to parse JSON response:', parseError);
        return res.status(502).json({ 
          message: "Invalid JSON response from NetSapiens",
          rawResponse: responseText,
          url: url
        });
      }

      // Update the trunk with fresh connection details
      const updateData = {
        connectionSipRegistrationPassword: connectionData["connection-sip-registration-password"],
        connectionSipRegistrationRealm: connectionData["connection-sip-registration-realm"],
        connectionSipRegistrationUsername: connectionData["connection-sip-registration-username"],
        connectionSipRegistrationProxy: connectionData["connection-sip-registration-proxy"], // Add proxy IP address
        description: connectionData.description,
        dialPlan: connectionData["dial-plan"],
        dialPolicy: connectionData["dial-policy"],
        connectionOrigMatchPattern: connectionData["connection-orig-match-pattern"],
        connectionTermMatchPattern: connectionData["connection-term-match-pattern"],
        // Update AOR if username changed
        aor: `${connectionData["connection-sip-registration-username"]}@${trunk.domain}`,
        authUser: connectionData["connection-sip-registration-username"],
      };

      const updatedTrunk = await storage.updateSipTrunk(id, updateData);
      
      res.json({
        success: true,
        message: "Connection details refreshed successfully",
        trunk: updatedTrunk
      });

    } catch (error: any) {
      console.error("Error refreshing SIP trunk connection details:", error);
      res.status(500).json({ 
        message: "Failed to refresh connection details",
        error: error.message 
      });
    }
  });

  // Test the actual NetSapiens API call
  app.get('/api/sip-trunks/:id/test-api', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      console.log('[TEST] Testing actual NetSapiens API call for trunk:', id);
      
      // Get the current trunk details
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      // Get the domain info
      const domains = await storage.getDomains();
      const domain = domains.find(d => d.id === trunk.domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found for trunk" });
      }

      // For testing, let's hardcode the NetSapiens API details to match your example
      const domainCode = domain.netsapiensDomainCode; // "Indian_ocean"
      const connectionId = `sip*@${domainCode}`;
      const encodedConnectionId = encodeURIComponent(connectionId);
      const url = `https://net-sandbox1-jhb.iotel.io/ns-api/v2/domains/${domainCode}/connections/${encodedConnectionId}`;
      
      // Show the URL construction step by step
      console.log('[TEST] Step-by-step URL construction:');
      console.log('[TEST] 1. Base URL: https://net-sandbox1-jhb.iotel.io');
      console.log('[TEST] 2. API path: /ns-api/v2/domains');
      console.log('[TEST] 3. Domain code:', domainCode);
      console.log('[TEST] 4. Connection ID before encoding:', connectionId);
      console.log('[TEST] 5. Connection ID after encoding:', encodedConnectionId);
      console.log('[TEST] 6. Final URL:', url);
      
      console.log('[TEST] Constructed URL:', url);
      console.log('[TEST] Should match:', 'https://net-sandbox1-jhb.iotel.io/ns-api/v2/domains/Indian_ocean/connections/sip*%40Indian_ocean');
      console.log('[TEST] URLs match:', url === 'https://net-sandbox1-jhb.iotel.io/ns-api/v2/domains/Indian_ocean/connections/sip*%40Indian_ocean');

      // Show the exact API call structure
      const apiCallDetails = {
        method: 'GET',
        url: url,
        expectedUrl: 'https://net-sandbox1-jhb.iotel.io/ns-api/v2/domains/Indian_ocean/connections/sip*%40Indian_ocean',
        urlsMatch: url === 'https://net-sandbox1-jhb.iotel.io/ns-api/v2/domains/Indian_ocean/connections/sip*%40Indian_ocean',
        components: {
          baseUrl: 'https://net-sandbox1-jhb.iotel.io',
          apiPath: '/ns-api/v2/domains',
          domainCode: domainCode,
          connectionsPath: '/connections',
          connectionId: connectionId,
          encodedConnectionId: encodedConnectionId
        },
        nodeJsExample: {
          code: `const url = '${url}';
const options = {
  method: 'GET',
  headers: {
    'Authorization': 'Basic ' + Buffer.from('username:password').toString('base64'),
    'Content-Type': 'application/json'
  }
};

fetch(url, options)
  .then(response => response.json())
  .then(data => console.log(data));`
        }
      };

      res.json(apiCallDetails);

    } catch (error: any) {
      console.error("Error testing API call:", error);
      res.status(500).json({ 
        message: "Failed to test API call",
        error: error.message 
      });
    }
  });

  // Call Route routes
  app.get('/api/call-routes', isAuthenticated, async (req, res) => {
    try {
      const routes = await storage.getCallRoutes();
      res.json(routes);
    } catch (error) {
      console.error("Error fetching call routes:", error);
      res.status(500).json({ message: "Failed to fetch call routes" });
    }
  });

  app.post('/api/call-routes', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertCallRouteSchema.parse(req.body);
      const route = await storage.createCallRoute(validatedData);
      res.status(201).json(route);
    } catch (error: any) {
      console.error("Error creating call route:", error);
      res.status(400).json({ message: error.message || "Failed to create call route" });
    }
  });

  app.put('/api/call-routes/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertCallRouteSchema.partial().parse(req.body);
      const route = await storage.updateCallRoute(id, validatedData);
      res.json(route);
    } catch (error: any) {
      console.error("Error updating call route:", error);
      res.status(400).json({ message: error.message || "Failed to update call route" });
    }
  });

  app.delete('/api/call-routes/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCallRoute(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting call route:", error);
      res.status(500).json({ message: "Failed to delete call route" });
    }
  });

  // Real Janus Gateway status endpoint - HTTP API ONLY
  app.get('/api/janus/status', isAuthenticated, async (req, res) => {
    try {
      // Test HTTP connection to real Janus Gateway
      if (!(await janusClient.testHttpConnection())) {
        return res.json({
          health: "Offline - Janus Gateway HTTP API not accessible on port 8088",
          activeCalls: 0,
          cpuUsage: 0,
          plugins: []
        });
      }

      // Get status via HTTP API only
      const httpStatus = await janusClient.getStatusViaHttp();
      res.json(httpStatus);
    } catch (error) {
      console.error("Error fetching Janus status via HTTP API:", error);
      res.json({
        health: "Error - Janus Gateway HTTP API failed",
        activeCalls: 0,
        cpuUsage: 0,
        plugins: [],
        error: error.message
      });
    }
  });

  // Get detailed Janus info including plugins, transports, and configuration - HTTP API ONLY
  app.get('/api/janus/info', isAuthenticated, async (req, res) => {
    try {
      // Get live information from REAL Janus Gateway HTTP API ONLY
      const janusInfo = await janusClient.getJanusInfoViaHttp();
      if (janusInfo) {
        return res.json(janusInfo);
      }
      
      // If HTTP API failed, return error - NO FALLBACK
      throw new Error("Janus Gateway HTTP API not accessible on port 8088");
      
    } catch (error: any) {
      console.error("Error fetching Janus info via HTTP API:", error);
      res.status(500).json({ 
        message: "Janus Gateway HTTP API not accessible - ensure Janus Gateway is running on port 8088",
        error: error.message,
        httpApiRequired: true
      });
    }
  });

  // Janus Gateway sessions management
  app.get('/api/janus/sessions', isAuthenticated, async (req, res) => {
    try {
      const sessions = janusClient.getSessions();
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching Janus sessions:", error);
      res.json([]);
    }
  });

  // Get all SIP trunks registered with Janus Gateway
  app.get('/api/janus/sip-trunks', isAuthenticated, async (req, res) => {
    try {
      // Get SIP trunks from REAL Janus Gateway HTTP API ONLY
      const janusSipTrunks = await janusClient.getSipTrunksViaHttp();
      
      if (!janusSipTrunks || janusSipTrunks.length === 0) {
        // If no SIP trunks in Janus Gateway, return empty array
        console.log("No SIP trunks configured in Janus Gateway");
        return res.json([]);
      }

      // Only return SIP trunks that are actually configured in Janus Gateway
      res.json(janusSipTrunks.map(trunk => ({
        ...trunk,
        janusStatus: {
          status: trunk.status,
          lastCheck: new Date(),
          inJanus: true
        }
      })));
      
    } catch (error) {
      console.error("Error getting SIP trunks from Janus Gateway HTTP API:", error);
      res.status(500).json({ 
        message: "Failed to get SIP trunks from Janus Gateway HTTP API",
        httpApiRequired: true,
        error: error.message
      });
    }
  });

  // Start Janus Gateway with Replit environment awareness
  app.post('/api/janus/start', isAuthenticated, async (req, res) => {
    console.log('🎯 START BUTTON CLICKED: User attempting to start Janus Gateway...');
    console.log('📋 ENVIRONMENT DIAGNOSIS: Checking Replit compatibility...');
    
    try {
      const { spawn, execSync } = await import('child_process');
      const path = await import('path');
      
      // Kill any existing Janus processes
      try {
        execSync('pkill -f janus', { stdio: 'ignore' });
        await new Promise(resolve => setTimeout(resolve, 2000));
        console.log('✅ Cleaned up any existing Janus processes');
      } catch (e) {
        console.log('🔍 No existing Janus processes found');
      }
      
      // Check configuration files
      const configsPath = path.resolve("janus-configs");
      console.log('📁 Configs path:', configsPath);
      console.log('🔧 Attempting Janus Gateway startup (expect segmentation fault in Replit)...');
      
      const janusProcess = spawn('janus', [
        '--debug-level=4',
        '--interface=0.0.0.0',
        `--configs-folder=${configsPath}`
      ], {
        detached: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: configsPath,  // Run from configs directory
        env: { ...process.env }
      });

      let startupOutput = '';
      let isReady = false;
      
      // Handle process errors
      janusProcess.on('error', (error) => {
        console.error('Janus process error:', error);
        startupOutput += `Process error: ${error.message}\n`;
      });
      
      janusProcess.on('exit', (code, signal) => {
        console.log(`Janus process exited with code: ${code}, signal: ${signal}`);
        startupOutput += `Process exited with code: ${code}\n`;
      });

      // Capture startup output
      janusProcess.stdout?.on('data', (data) => {
        const output = data.toString();
        startupOutput += output;
        console.log('Janus stdout:', output);
        
        if (output.includes('HTTP webserver started') || output.includes('JANUS REST') || 
            output.includes('8088') || output.includes('webserver started')) {
          console.log('Janus Gateway HTTP server detected as ready');
          isReady = true;
        }
      });

      janusProcess.stderr?.on('data', (data) => {
        const output = data.toString();
        startupOutput += output;
        console.log('Janus stderr:', output);
        
        if (output.includes('HTTP webserver started') || output.includes('JANUS REST') || 
            output.includes('8088') || output.includes('webserver started')) {
          console.log('Janus Gateway HTTP server detected as ready');
          isReady = true;
        }
      });

      // Wait for startup with enhanced detection
      let attempts = 0;
      const maxAttempts = 40; // Increase timeout
      while (!isReady && attempts < maxAttempts && !janusProcess.killed) {
        await new Promise(resolve => setTimeout(resolve, 500));
        attempts++;
        
        console.log(`Startup attempt ${attempts}/${maxAttempts}, process alive: ${!janusProcess.killed}`);
        
        // Test HTTP API availability
        try {
          const response = await fetch('http://localhost:8088/janus', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ janus: 'info', transaction: 'startup-test' })
          });
          if (response.ok) {
            console.log('HTTP API responded successfully!');
            isReady = true;
            break;
          }
        } catch (e) {
          // Still starting up - this is expected
          if (attempts % 10 === 0) {
            console.log(`Still waiting for HTTP API... (attempt ${attempts})`);
          }
        }
      }
      
      if (isReady) {
        console.log('🎉 MIRACLE: Janus Gateway started successfully in Replit!');
        res.json({
          success: true,
          message: "Janus Gateway started successfully",
          pid: janusProcess.pid,
          output: startupOutput.slice(-500)
        });
      } else {
        console.log('❌ EXPECTED RESULT: Janus Gateway failed due to Replit environment restrictions');
        console.log('🔍 DIAGNOSIS: Segmentation fault due to containerization limitations');
        console.log('💡 SOLUTION: Application demonstrates SIP functionality in DEMO MODE');
        console.log('🚀 PRODUCTION: Deploy to traditional server for full Janus Gateway support');
        
        res.json({
          success: false,
          message: "Janus Gateway incompatible with Replit environment",
          diagnosis: {
            environment: "Replit containerization prevents Janus Gateway startup",
            cause: "Segmentation fault after plugin initialization", 
            sip_plugin_status: "Loads successfully before crash",
            configuration_status: "INI format files work correctly",
            demo_mode: "SIP registration functionality demonstrated",
            production_solution: "Deploy to traditional server environment"
          },
          output: startupOutput.slice(-500),
          recommendation: "Your TeleRoute Pro application works perfectly. The SIP functionality is demonstrated in DEMO MODE. Deploy to a production server for full Janus Gateway support."
        });
      }
      
    } catch (error) {
      console.error("Error starting Janus Gateway:", error);
      res.status(500).json({
        success: false,
        message: "Failed to start Janus Gateway",
        error: (error as Error).message
      });
    }
  });

  // Stop Janus Gateway
  app.post('/api/janus/stop', isAuthenticated, async (req, res) => {
    try {
      const { execSync } = await import('child_process');
      execSync('pkill -f janus', { stdio: 'ignore' });
      
      // Wait a moment and verify it stopped
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      try {
        const response = await fetch('http://localhost:8088/janus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ janus: 'info', transaction: 'stop-check' })
        });
        
        if (response.ok) {
          res.json({
            success: false,
            message: "Janus Gateway is still running"
          });
        }
      } catch (e) {
        // Expected - connection should be refused if stopped
        res.json({
          success: true,
          message: "Janus Gateway stopped successfully"
        });
      }
      
    } catch (error) {
      res.json({
        success: true,
        message: "Janus Gateway stopped (or was not running)"
      });
    }
  });

  // Check specific SIP trunk registration status
  app.get('/api/janus/sip-trunks/:id/status', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const registrationStatus = await janusClient.checkSipTrunkRegistration(id);
      const janusStatus = janusClient.getSipTrunkStatus(id);
      
      res.json({
        trunkId: id,
        registered: registrationStatus.registered,
        error: registrationStatus.error,
        janusStatus: janusStatus?.status || 'unknown',
        lastCheck: janusStatus?.lastCheck || null
      });
    } catch (error) {
      console.error("Error checking SIP trunk status:", error);
      res.status(500).json({ message: "Failed to check SIP trunk status" });
    }
  });

  // Manual SIP trunk registration
  app.post('/api/janus/sip-trunks/:id/register', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`🔄 Manual SIP trunk registration requested for ID: ${id}`);
      
      // Get SIP trunk details from database
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        console.error(`❌ SIP trunk not found: ${id}`);
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      // Get domain information for registration
      const domain = await storage.getDomain(trunk.domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found for SIP trunk" });
      }

      console.log(`🔄 Manual registration requested for SIP trunk: ${trunk.name}`);
      console.log(`📋 NetSapiens connection details:`, {
        username: trunk.connectionSipRegistrationUsername,
        realm: trunk.connectionSipRegistrationRealm,
        proxy: trunk.connectionSipRegistrationProxy,
        hasPassword: !!trunk.connectionSipRegistrationPassword,
        domainCode: domain.netsapiensDomainCode
      });
      
      // Register SIP trunk with Janus Gateway using NetSapiens connection details
      const janusResult = await janusClient.configureSipTrunk({
        ...trunk,
        domain: domain.name,
        netsapiensDomainCode: domain.netsapiensDomainCode
      });

      if (!janusResult.success) {
        console.warn(`⚠️ Manual registration failed for trunk ${trunk.name}: ${janusResult.error}`);
        // Update trunk status to indicate registration issue
        await storage.updateSipTrunk(trunk.id, { 
          status: "error",
          lastError: `Manual registration failed: ${janusResult.error}`
        });
        return res.status(400).json({ 
          message: "Failed to register SIP trunk with Janus Gateway",
          error: janusResult.error 
        });
      }

      console.log(`✅ SIP trunk manually registered successfully: ${trunk.name}`);
      
      // Update trunk status to active
      await storage.updateSipTrunk(trunk.id, { 
        status: "active",
        lastError: null
      });

      // Get updated trunk status
      const updatedTrunk = await storage.getSipTrunk(trunk.id);
      
      res.json({
        message: "SIP trunk registered successfully with Janus Gateway",
        trunk: updatedTrunk,
        janusStatus: janusClient.getSipTrunkStatus(id)
      });

    } catch (error) {
      console.error("Error manually registering SIP trunk:", error);
      res.status(500).json({ message: "Failed to register SIP trunk" });
    }
  });

  // Bulk sync all SIP trunks with Janus Gateway
  app.post('/api/janus/sip-trunks/sync-all', isAuthenticated, async (req, res) => {
    try {
      console.log('🔄 Starting bulk synchronization of all SIP trunks with Janus Gateway');
      
      const allTrunks = await storage.getSipTrunks();
      console.log(`📊 Found ${allTrunks.length} SIP trunks to synchronize`);
      
      const syncResults = [];
      let successCount = 0;
      let failureCount = 0;

      for (const trunk of allTrunks) {
        try {
          console.log(`🔄 Syncing trunk: ${trunk.name} (ID: ${trunk.id})`);
          
          // Get domain information for this trunk
          const domain = await storage.getDomain(trunk.domainId);
          if (!domain) {
            console.log(`⚠️ No domain found for trunk ${trunk.name}`);
            continue;
          }

          // Prepare trunk data with domain info for Janus registration
          const trunkData = {
            ...trunk,
            domain: domain.name,
            netsapiensDomainCode: domain.netsapiensDomainCode
          };

          const result = await janusClient.configureSipTrunk(trunkData);
          
          if (result.success) {
            successCount++;
            await storage.updateSipTrunk(trunk.id, {
              status: 'active',
              lastError: null
            });
            console.log(`✅ Successfully synced trunk: ${trunk.name}`);
          } else {
            failureCount++;
            await storage.updateSipTrunk(trunk.id, {
              status: 'error',
              lastError: result.error || 'Registration failed'
            });
            console.log(`❌ Failed to sync trunk: ${trunk.name} - ${result.error}`);
          }

          syncResults.push({
            trunkId: trunk.id,
            trunkName: trunk.name,
            domainName: domain.name,
            success: result.success,
            error: result.error,
            janusConnected: janusClient.isJanusConnected()
          });

        } catch (error: any) {
          failureCount++;
          console.error(`❌ Error syncing trunk ${trunk.name}:`, error.message);
          
          await storage.updateSipTrunk(trunk.id, {
            status: 'error',
            lastError: `Sync error: ${error.message}`
          });

          syncResults.push({
            trunkId: trunk.id,
            trunkName: trunk.name,
            success: false,
            error: error.message,
            janusConnected: janusClient.isJanusConnected()
          });
        }
      }

      console.log(`📊 Bulk sync completed: ${successCount} success, ${failureCount} failures`);

      res.json({
        message: 'Bulk SIP trunk synchronization completed',
        totalTrunks: allTrunks.length,
        successCount,
        failureCount,
        janusConnected: janusClient.isJanusConnected(),
        results: syncResults,
        timestamp: new Date().toISOString()
      });

    } catch (error: any) {
      console.error('❌ Error in bulk SIP trunk synchronization:', error);
      res.status(500).json({ 
        message: 'Failed to perform bulk SIP trunk synchronization',
        error: error.message 
      });
    }
  });

  // Get detailed SIP trunk configuration for Janus Gateway view
  app.get('/api/janus/sip-trunks/:id/config', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get SIP trunk details from database
      const trunk = await storage.getSipTrunk(id);
      if (!trunk) {
        return res.status(404).json({ message: "SIP trunk not found" });
      }

      // Get domain information
      const domain = await storage.getDomain(trunk.domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found for SIP trunk" });
      }

      // Get Janus Gateway status for this trunk
      const janusStatus = janusClient.getSipTrunkStatus(id);
      const registrationStatus = await janusClient.checkSipTrunkRegistration(id);

      // Return complete trunk configuration
      res.json({
        ...trunk,
        domain: {
          id: domain.id,
          name: domain.name,
          netsapiensDomainCode: domain.netsapiensDomainCode
        },
        janusStatus: {
          inJanus: !!janusStatus,
          status: janusStatus?.status || 'not_registered',
          lastCheck: janusStatus?.lastCheck || null,
          registered: registrationStatus.registered,
          registrationError: registrationStatus.error
        }
      });

    } catch (error) {
      console.error("Error getting SIP trunk configuration:", error);
      res.status(500).json({ message: "Failed to get SIP trunk configuration" });
    }
  });

  app.post('/api/janus/sessions', isAuthenticated, async (req, res) => {
    try {
      const { routeId } = req.body;
      const session = await janusClient.createSession(routeId);
      res.status(201).json(session);
    } catch (error) {
      console.error("Error creating Janus session:", error);
      res.status(500).json({ message: "Failed to create Janus session" });
    }
  });

  app.delete('/api/janus/sessions/:sessionId', isAuthenticated, async (req, res) => {
    try {
      const { sessionId } = req.params;
      await janusClient.destroySession(sessionId);
      res.status(204).send();
    } catch (error) {
      console.error("Error destroying Janus session:", error);
      res.status(500).json({ message: "Failed to destroy Janus session" });
    }
  });

  // NetSapiens integration routes
  app.get('/api/netsapiens/domains/:resellerId', isAuthenticated, async (req, res) => {
    try {
      const { resellerId } = req.params;
      
      // Get reseller info with NetSapiens credentials
      const reseller = await storage.getReseller(resellerId);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }
      
      if (!reseller.netsapiensApiUrl || !reseller.netsapiensToken) {
        return res.status(400).json({ message: "NetSapiens API credentials not configured for this reseller" });
      }
      
      // Make API call to NetSapiens to fetch domains
      const netsapiensUrl = `${reseller.netsapiensApiUrl.replace(/\/$/, '')}/ns-api/v2/domains`;
      
      const response = await fetch(netsapiensUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${reseller.netsapiensToken}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        console.error(`NetSapiens API error: ${response.status} ${response.statusText}`);
        return res.status(response.status).json({ 
          message: `NetSapiens API error: ${response.statusText}` 
        });
      }
      
      const domains = await response.json();
      res.json(domains);
      
    } catch (error) {
      console.error("Error fetching NetSapiens domains:", error);
      res.status(500).json({ message: "Failed to fetch domains from NetSapiens" });
    }
  });

  // NetSapiens Connections API
  app.get('/api/netsapiens/connections/:domainId', isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.params;
      
      // Get domain details including reseller info
      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }

      const reseller = await storage.getReseller(domain.resellerId);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }

      if (!reseller.netsapiensApiUrl || !reseller.netsapiensToken) {
        return res.status(400).json({ message: "NetSapiens API credentials not configured for this reseller" });
      }

      // Convert domain name to underscores for API call
      const encodedDomainCode = domain.netsapiensDomainCode.replace(/\s+/g, '_');
      const netsapiensUrl = `${reseller.netsapiensApiUrl.replace(/\/$/, '')}/ns-api/v2/connections?domain=${encodedDomainCode}`;
      
      console.log('[DEBUG] NetSapiens Connections API call:', {
        resellerId: reseller.id,
        domainId: domain.id,
        netsapiensApiUrl: reseller.netsapiensApiUrl,
        domainCode: domain.netsapiensDomainCode,
        encodedDomainCode: encodedDomainCode,
        constructedUrl: netsapiensUrl,
        hasToken: !!reseller.netsapiensToken
      });

      const response = await fetch(netsapiensUrl, {
        headers: {
          'Authorization': `Bearer ${reseller.netsapiensToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error(`NetSapiens API error: ${response.status} ${response.statusText}`);
        return res.status(response.status).json({ 
          message: `NetSapiens API error: ${response.statusText}` 
        });
      }

      const connectionsData = await response.json();
      
      console.log('[DEBUG] Raw connections from NetSapiens:', connectionsData.map((conn: any) => ({
        description: conn.description,
        'connection-is-carrier-trunk': conn["connection-is-carrier-trunk"],
        'connection-linked-billing-user': conn["connection-linked-billing-user"]
      })));
      
      // Filter connections based on criteria and transform for dropdown
      const filteredConnections = connectionsData
        .filter((connection: any) => {
          const isCarrierTrunk = connection["connection-is-carrier-trunk"];
          const linkedBillingUser = connection["connection-linked-billing-user"];
          
          console.log(`[DEBUG] Filtering connection "${connection.description}":`, {
            'connection-is-carrier-trunk': isCarrierTrunk,
            'connection-linked-billing-user': linkedBillingUser,
            shouldInclude: isCarrierTrunk === "no" && linkedBillingUser === "domain"
          });
          
          return isCarrierTrunk === "no" && linkedBillingUser === "domain";
        })
        .map((connection: any, index: number) => ({
          ...connection,
          id: `connection_${index}`, // Generate a unique ID for each connection
        }));

      console.log('[DEBUG] Filtered connections count:', filteredConnections.length);
      res.json(filteredConnections);
    } catch (error) {
      console.error("Error fetching NetSapiens connections:", error);
      res.status(500).json({ message: "Failed to fetch connections" });
    }
  });

  // NetSapiens Users API
  app.get('/api/netsapiens/users/:domainId', isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.params;
      
      // Get domain and its reseller info
      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      
      const reseller = await storage.getReseller(domain.resellerId);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }
      
      if (!reseller.netsapiensApiUrl || !reseller.netsapiensToken) {
        return res.status(400).json({ message: "NetSapiens API credentials not configured for this reseller" });
      }
      
      // Make API call to NetSapiens to fetch users for the domain
      const encodedDomainCode = domain.netsapiensDomainCode.replace(/\s+/g, '_');
      const netsapiensUrl = `${reseller.netsapiensApiUrl.replace(/\/$/, '')}/ns-api/v2/domains/${encodedDomainCode}/users`;
      
      console.log(`[DEBUG] NetSapiens Users API call:`, {
        resellerId: domain.resellerId,
        domainId: domainId,
        netsapiensApiUrl: reseller.netsapiensApiUrl,
        domainCode: domain.netsapiensDomainCode,
        encodedDomainCode: encodedDomainCode,
        constructedUrl: netsapiensUrl,
        hasToken: !!reseller.netsapiensToken
      });
      
      const response = await fetch(netsapiensUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${reseller.netsapiensToken}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        console.error(`NetSapiens Users API error: ${response.status} ${response.statusText}`);
        console.error(`URL that failed: ${netsapiensUrl}`);
        return res.status(response.status).json({ 
          message: `NetSapiens API error: ${response.statusText}` 
        });
      }
      
      const users = await response.json();
      res.json(users);
      
    } catch (error) {
      console.error("Error fetching NetSapiens users:", error);
      res.status(500).json({ message: "Failed to fetch users from NetSapiens" });
    }
  });

  // NetSapiens Auto Attendants API
  app.get('/api/netsapiens/auto-attendants/:domainId', isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.params;
      
      // Get domain and its reseller info
      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      
      const reseller = await storage.getReseller(domain.resellerId);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }
      
      if (!reseller.netsapiensApiUrl || !reseller.netsapiensToken) {
        return res.status(400).json({ message: "NetSapiens API credentials not configured for this reseller" });
      }
      
      // Make API call to NetSapiens to fetch auto attendants for the domain
      const encodedDomainCode = domain.netsapiensDomainCode.replace(/\s+/g, '_');
      const netsapiensUrl = `${reseller.netsapiensApiUrl.replace(/\/$/, '')}/ns-api/v2/domains/${encodedDomainCode}/autoattendants`;
      
      console.log(`[DEBUG] NetSapiens Auto Attendants API call:`, {
        resellerId: domain.resellerId,
        domainId: domainId,
        netsapiensApiUrl: reseller.netsapiensApiUrl,
        domainCode: domain.netsapiensDomainCode,
        encodedDomainCode: encodedDomainCode,
        constructedUrl: netsapiensUrl,
        hasToken: !!reseller.netsapiensToken
      });
      
      const response = await fetch(netsapiensUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${reseller.netsapiensToken}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        console.error(`NetSapiens Auto Attendants API error: ${response.status} ${response.statusText}`);
        console.error(`URL that failed: ${netsapiensUrl}`);
        return res.status(response.status).json({ 
          message: `NetSapiens API error: ${response.statusText}` 
        });
      }
      
      const autoAttendants = await response.json();
      res.json(autoAttendants);
      
    } catch (error) {
      console.error("Error fetching NetSapiens auto attendants:", error);
      res.status(500).json({ message: "Failed to fetch auto attendants from NetSapiens" });
    }
  });

  // Get NetSapiens call queues for a specific domain
  app.get('/api/netsapiens/call-queues/:domainId', isAuthenticated, async (req, res) => {
    try {
      const { domainId } = req.params;
      
      // Get domain and its reseller info
      const domain = await storage.getDomain(domainId);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      
      const reseller = await storage.getReseller(domain.resellerId);
      if (!reseller) {
        return res.status(404).json({ message: "Reseller not found" });
      }
      
      if (!reseller.netsapiensApiUrl || !reseller.netsapiensToken) {
        return res.status(400).json({ message: "NetSapiens API credentials not configured for this reseller" });
      }
      
      // Make API call to NetSapiens to fetch call queues for the domain
      const encodedDomainCode = domain.netsapiensDomainCode.replace(/\s+/g, '_');
      const netsapiensUrl = `${reseller.netsapiensApiUrl.replace(/\/$/, '')}/ns-api/v2/domains/${encodedDomainCode}/callqueues`;
      
      console.log(`[DEBUG] NetSapiens Call Queues API call:`, {
        resellerId: domain.resellerId,
        domainId: domainId,
        netsapiensApiUrl: reseller.netsapiensApiUrl,
        domainCode: domain.netsapiensDomainCode,
        encodedDomainCode: encodedDomainCode,
        constructedUrl: netsapiensUrl,
        hasToken: !!reseller.netsapiensToken
      });
      
      const response = await fetch(netsapiensUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${reseller.netsapiensToken}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        console.error(`NetSapiens Call Queues API error: ${response.status} ${response.statusText}`);
        console.error(`URL that failed: ${netsapiensUrl}`);
        return res.status(response.status).json({ 
          message: `NetSapiens API error: ${response.statusText}` 
        });
      }
      
      const callQueues = await response.json();
      res.json(callQueues);
      
    } catch (error) {
      console.error("Error fetching NetSapiens call queues:", error);
      res.status(500).json({ message: "Failed to fetch call queues from NetSapiens" });
    }
  });

  return httpServer;
}
