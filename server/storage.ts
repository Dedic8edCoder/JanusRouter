import {
  resellers,
  domains,
  whatsappAccounts,
  whatsappNumbers,
  netsapiensAccounts,
  netsapiensEntities,
  sipTrunks,
  callRoutes,
  janusGatewaySessions,
  users,
  type User,
  type UpsertUser,
  type InsertReseller,
  type Reseller,
  type InsertDomain,
  type Domain,
  type InsertWhatsappAccount,
  type WhatsappAccount,
  type InsertWhatsappNumber,
  type WhatsappNumber,
  type InsertNetsapiensAccount,
  type NetsapiensAccount,
  type InsertNetsapiensEntity,
  type NetsapiensEntity,
  type InsertSipTrunk,
  type SipTrunk,
  type InsertCallRoute,
  type CallRoute,
  type InsertJanusGatewaySession,
  type JanusGatewaySession,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // User operations for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Reseller operations
  getResellers(): Promise<Reseller[]>;
  getReseller(id: string): Promise<Reseller | undefined>;
  createReseller(reseller: InsertReseller): Promise<Reseller>;
  updateReseller(id: string, reseller: Partial<InsertReseller>): Promise<Reseller>;
  deleteReseller(id: string): Promise<void>;

  // Domain operations
  getDomains(): Promise<(Domain & { reseller: Reseller })[]>;
  getDomainsForReseller(resellerId: string): Promise<Domain[]>;
  getDomain(id: string): Promise<Domain | undefined>;
  createDomain(domain: InsertDomain): Promise<Domain>;
  updateDomain(id: string, domain: Partial<InsertDomain>): Promise<Domain>;
  deleteDomain(id: string): Promise<void>;

  // WhatsApp Account operations
  getWhatsappAccounts(): Promise<(WhatsappAccount & { domain: Domain & { reseller: Reseller } })[]>;
  getWhatsappAccountsForDomain(domainId: string): Promise<WhatsappAccount[]>;
  getWhatsappAccount(id: string): Promise<WhatsappAccount | undefined>;
  createWhatsappAccount(account: InsertWhatsappAccount): Promise<WhatsappAccount>;
  updateWhatsappAccount(id: string, account: Partial<InsertWhatsappAccount>): Promise<WhatsappAccount>;
  deleteWhatsappAccount(id: string): Promise<void>;

  // WhatsApp Number operations
  getWhatsappNumbers(): Promise<(WhatsappNumber & { account: WhatsappAccount & { domain: Domain } })[]>;
  getWhatsappNumbersForAccount(accountId: string): Promise<WhatsappNumber[]>;
  getWhatsappNumber(id: string): Promise<WhatsappNumber | undefined>;
  createWhatsappNumber(number: InsertWhatsappNumber): Promise<WhatsappNumber>;
  updateWhatsappNumber(id: string, number: Partial<InsertWhatsappNumber>): Promise<WhatsappNumber>;
  deleteWhatsappNumber(id: string): Promise<void>;

  // NetSapiens Account operations
  getNetsapiensAccounts(): Promise<(NetsapiensAccount & { domain: Domain })[]>;
  getNetsapiensAccountsForDomain(domainId: string): Promise<NetsapiensAccount[]>;
  getNetsapiensAccount(id: string): Promise<NetsapiensAccount | undefined>;
  createNetsapiensAccount(account: InsertNetsapiensAccount): Promise<NetsapiensAccount>;
  updateNetsapiensAccount(id: string, account: Partial<InsertNetsapiensAccount>): Promise<NetsapiensAccount>;
  deleteNetsapiensAccount(id: string): Promise<void>;

  // NetSapiens Entity operations
  getNetsapiensEntities(): Promise<(NetsapiensEntity & { account: NetsapiensAccount & { domain: Domain } })[]>;
  getNetsapiensEntitiesForAccount(accountId: string): Promise<NetsapiensEntity[]>;
  getNetsapiensEntity(id: string): Promise<NetsapiensEntity | undefined>;
  createNetsapiensEntity(entity: InsertNetsapiensEntity): Promise<NetsapiensEntity>;
  updateNetsapiensEntity(id: string, entity: Partial<InsertNetsapiensEntity>): Promise<NetsapiensEntity>;
  deleteNetsapiensEntity(id: string): Promise<void>;

  // SIP Trunk operations
  getSipTrunks(): Promise<(SipTrunk & { domain: Domain })[]>;
  getSipTrunksForDomain(domainId: string): Promise<SipTrunk[]>;
  getSipTrunk(id: string): Promise<SipTrunk | undefined>;
  createSipTrunk(trunk: InsertSipTrunk): Promise<SipTrunk>;
  updateSipTrunk(id: string, trunk: Partial<InsertSipTrunk>): Promise<SipTrunk>;
  deleteSipTrunk(id: string): Promise<void>;

  // Call Route operations
  getCallRoutes(): Promise<(CallRoute & { 
    whatsappNumber: WhatsappNumber & { account: WhatsappAccount & { domain: Domain } },
    netsapiensEntity: NetsapiensEntity & { account: NetsapiensAccount & { domain: Domain } }
  })[]>;
  getCallRoute(id: string): Promise<CallRoute | undefined>;
  createCallRoute(route: InsertCallRoute): Promise<CallRoute>;
  updateCallRoute(id: string, route: Partial<InsertCallRoute>): Promise<CallRoute>;
  deleteCallRoute(id: string): Promise<void>;

  // Janus Gateway Session operations
  getJanusGatewaySessions(): Promise<(JanusGatewaySession & { route: CallRoute })[]>;
  getJanusGatewaySession(id: string): Promise<JanusGatewaySession | undefined>;
  createJanusGatewaySession(session: InsertJanusGatewaySession): Promise<JanusGatewaySession>;
  updateJanusGatewaySession(id: string, session: Partial<InsertJanusGatewaySession>): Promise<JanusGatewaySession>;
  deleteJanusGatewaySession(id: string): Promise<void>;

  // Dashboard stats
  getDashboardStats(): Promise<{
    activeDomains: number;
    whatsappNumbers: number;
    sipTrunks: number;
    activeRoutes: number;
    activeJanusSessions: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Reseller operations
  async getResellers(): Promise<Reseller[]> {
    return await db.select().from(resellers).orderBy(desc(resellers.createdAt));
  }

  async getReseller(id: string): Promise<Reseller | undefined> {
    const [reseller] = await db.select().from(resellers).where(eq(resellers.id, id));
    return reseller;
  }

  async createReseller(reseller: InsertReseller): Promise<Reseller> {
    const [newReseller] = await db.insert(resellers).values(reseller).returning();
    return newReseller;
  }

  async updateReseller(id: string, reseller: Partial<InsertReseller>): Promise<Reseller> {
    const [updatedReseller] = await db
      .update(resellers)
      .set({ ...reseller, updatedAt: new Date() })
      .where(eq(resellers.id, id))
      .returning();
    return updatedReseller;
  }

  async deleteReseller(id: string): Promise<void> {
    await db.delete(resellers).where(eq(resellers.id, id));
  }

  // Domain operations
  async getDomains(): Promise<(Domain & { reseller: Reseller })[]> {
    return await db
      .select()
      .from(domains)
      .leftJoin(resellers, eq(domains.resellerId, resellers.id))
      .orderBy(desc(domains.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.domains,
          reseller: result.resellers!
        }))
      );
  }

  async getDomainsForReseller(resellerId: string): Promise<Domain[]> {
    return await db
      .select()
      .from(domains)
      .where(eq(domains.resellerId, resellerId))
      .orderBy(desc(domains.createdAt));
  }

  async getDomain(id: string): Promise<Domain | undefined> {
    const [domain] = await db.select().from(domains).where(eq(domains.id, id));
    return domain;
  }

  async createDomain(domain: InsertDomain): Promise<Domain> {
    const [newDomain] = await db.insert(domains).values(domain).returning();
    return newDomain;
  }

  async updateDomain(id: string, domain: Partial<InsertDomain>): Promise<Domain> {
    const [updatedDomain] = await db
      .update(domains)
      .set({ ...domain, updatedAt: new Date() })
      .where(eq(domains.id, id))
      .returning();
    return updatedDomain;
  }

  async deleteDomain(id: string): Promise<void> {
    // Delete in order to respect foreign key constraints
    // First delete call routes that reference WhatsApp numbers from this domain
    const whatsappAccountsForDomain = await db
      .select({ id: whatsappAccounts.id })
      .from(whatsappAccounts)
      .where(eq(whatsappAccounts.domainId, id));
    
    const accountIds = whatsappAccountsForDomain.map(acc => acc.id);
    
    if (accountIds.length > 0) {
      // Get WhatsApp numbers for these accounts
      const whatsappNumbersForAccounts = await db
        .select({ id: whatsappNumbers.id })
        .from(whatsappNumbers)
        .where(inArray(whatsappNumbers.accountId, accountIds));
      
      const numberIds = whatsappNumbersForAccounts.map(num => num.id);
      
      if (numberIds.length > 0) {
        // Delete call routes that reference these WhatsApp numbers
        await db.delete(callRoutes).where(inArray(callRoutes.whatsappNumberId, numberIds));
        
        // Delete WhatsApp numbers
        await db.delete(whatsappNumbers).where(inArray(whatsappNumbers.accountId, accountIds));
      }
      
      // Delete WhatsApp accounts
      await db.delete(whatsappAccounts).where(eq(whatsappAccounts.domainId, id));
    }
    
    // Delete NetSapiens entities for accounts in this domain
    const netsapiensAccountsForDomain = await db
      .select({ id: netsapiensAccounts.id })
      .from(netsapiensAccounts)
      .where(eq(netsapiensAccounts.domainId, id));
    
    const nsAccountIds = netsapiensAccountsForDomain.map(acc => acc.id);
    
    if (nsAccountIds.length > 0) {
      // Delete NetSapiens entities
      await db.delete(netsapiensEntities).where(inArray(netsapiensEntities.accountId, nsAccountIds));
      
      // Delete NetSapiens accounts
      await db.delete(netsapiensAccounts).where(eq(netsapiensAccounts.domainId, id));
    }
    
    // Finally delete the domain
    await db.delete(domains).where(eq(domains.id, id));
  }

  // WhatsApp Account operations
  async getWhatsappAccounts(): Promise<(WhatsappAccount & { domain: Domain & { reseller: Reseller } })[]> {
    return await db
      .select()
      .from(whatsappAccounts)
      .leftJoin(domains, eq(whatsappAccounts.domainId, domains.id))
      .leftJoin(resellers, eq(domains.resellerId, resellers.id))
      .orderBy(desc(whatsappAccounts.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.whatsapp_accounts,
          domain: {
            ...result.domains!,
            reseller: result.resellers!
          }
        }))
      );
  }

  async getWhatsappAccountsForDomain(domainId: string): Promise<WhatsappAccount[]> {
    return await db
      .select()
      .from(whatsappAccounts)
      .where(eq(whatsappAccounts.domainId, domainId))
      .orderBy(desc(whatsappAccounts.createdAt));
  }

  async getWhatsappAccount(id: string): Promise<WhatsappAccount | undefined> {
    const [account] = await db.select().from(whatsappAccounts).where(eq(whatsappAccounts.id, id));
    return account;
  }

  async createWhatsappAccount(account: InsertWhatsappAccount): Promise<WhatsappAccount> {
    const [newAccount] = await db.insert(whatsappAccounts).values(account).returning();
    return newAccount;
  }

  async updateWhatsappAccount(id: string, account: Partial<InsertWhatsappAccount>): Promise<WhatsappAccount> {
    const [updatedAccount] = await db
      .update(whatsappAccounts)
      .set({ ...account, updatedAt: new Date() })
      .where(eq(whatsappAccounts.id, id))
      .returning();
    return updatedAccount;
  }

  async deleteWhatsappAccount(id: string): Promise<void> {
    await db.delete(whatsappAccounts).where(eq(whatsappAccounts.id, id));
  }

  // WhatsApp Number operations
  async getWhatsappNumbers(): Promise<(WhatsappNumber & { account: WhatsappAccount & { domain: Domain } })[]> {
    return await db
      .select()
      .from(whatsappNumbers)
      .leftJoin(whatsappAccounts, eq(whatsappNumbers.accountId, whatsappAccounts.id))
      .leftJoin(domains, eq(whatsappAccounts.domainId, domains.id))
      .orderBy(desc(whatsappNumbers.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.whatsapp_numbers,
          account: {
            ...result.whatsapp_accounts!,
            domain: result.domains!
          }
        }))
      );
  }

  async getWhatsappNumbersForAccount(accountId: string): Promise<WhatsappNumber[]> {
    return await db
      .select()
      .from(whatsappNumbers)
      .where(eq(whatsappNumbers.accountId, accountId))
      .orderBy(desc(whatsappNumbers.createdAt));
  }

  async getWhatsappNumber(id: string): Promise<WhatsappNumber | undefined> {
    const [number] = await db.select().from(whatsappNumbers).where(eq(whatsappNumbers.id, id));
    return number;
  }

  async createWhatsappNumber(number: InsertWhatsappNumber): Promise<WhatsappNumber> {
    const [newNumber] = await db.insert(whatsappNumbers).values(number).returning();
    return newNumber;
  }

  async updateWhatsappNumber(id: string, number: Partial<InsertWhatsappNumber>): Promise<WhatsappNumber> {
    const [updatedNumber] = await db
      .update(whatsappNumbers)
      .set({ ...number, updatedAt: new Date() })
      .where(eq(whatsappNumbers.id, id))
      .returning();
    return updatedNumber;
  }

  async deleteWhatsappNumber(id: string): Promise<void> {
    await db.delete(whatsappNumbers).where(eq(whatsappNumbers.id, id));
  }

  // NetSapiens Account operations
  async getNetsapiensAccounts(): Promise<(NetsapiensAccount & { domain: Domain })[]> {
    return await db
      .select()
      .from(netsapiensAccounts)
      .leftJoin(domains, eq(netsapiensAccounts.domainId, domains.id))
      .orderBy(desc(netsapiensAccounts.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.netsapiens_accounts,
          domain: result.domains!
        }))
      );
  }

  async getNetsapiensAccountsForDomain(domainId: string): Promise<NetsapiensAccount[]> {
    return await db
      .select()
      .from(netsapiensAccounts)
      .where(eq(netsapiensAccounts.domainId, domainId))
      .orderBy(desc(netsapiensAccounts.createdAt));
  }

  async getNetsapiensAccount(id: string): Promise<NetsapiensAccount | undefined> {
    const [account] = await db.select().from(netsapiensAccounts).where(eq(netsapiensAccounts.id, id));
    return account;
  }

  async createNetsapiensAccount(account: InsertNetsapiensAccount): Promise<NetsapiensAccount> {
    const [newAccount] = await db.insert(netsapiensAccounts).values(account).returning();
    return newAccount;
  }

  async updateNetsapiensAccount(id: string, account: Partial<InsertNetsapiensAccount>): Promise<NetsapiensAccount> {
    const [updatedAccount] = await db
      .update(netsapiensAccounts)
      .set({ ...account, updatedAt: new Date() })
      .where(eq(netsapiensAccounts.id, id))
      .returning();
    return updatedAccount;
  }

  async deleteNetsapiensAccount(id: string): Promise<void> {
    await db.delete(netsapiensAccounts).where(eq(netsapiensAccounts.id, id));
  }

  // NetSapiens Entity operations
  async getNetsapiensEntities(): Promise<(NetsapiensEntity & { account: NetsapiensAccount & { domain: Domain } })[]> {
    return await db
      .select()
      .from(netsapiensEntities)
      .leftJoin(netsapiensAccounts, eq(netsapiensEntities.accountId, netsapiensAccounts.id))
      .leftJoin(domains, eq(netsapiensAccounts.domainId, domains.id))
      .orderBy(desc(netsapiensEntities.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.netsapiens_entities,
          account: {
            ...result.netsapiens_accounts!,
            domain: result.domains!
          }
        }))
      );
  }

  async getNetsapiensEntitiesForAccount(accountId: string): Promise<NetsapiensEntity[]> {
    return await db
      .select()
      .from(netsapiensEntities)
      .where(eq(netsapiensEntities.accountId, accountId))
      .orderBy(desc(netsapiensEntities.createdAt));
  }

  async getNetsapiensEntity(id: string): Promise<NetsapiensEntity | undefined> {
    const [entity] = await db.select().from(netsapiensEntities).where(eq(netsapiensEntities.id, id));
    return entity;
  }

  async createNetsapiensEntity(entity: InsertNetsapiensEntity): Promise<NetsapiensEntity> {
    const [newEntity] = await db.insert(netsapiensEntities).values(entity).returning();
    return newEntity;
  }

  async updateNetsapiensEntity(id: string, entity: Partial<InsertNetsapiensEntity>): Promise<NetsapiensEntity> {
    const [updatedEntity] = await db
      .update(netsapiensEntities)
      .set({ ...entity, updatedAt: new Date() })
      .where(eq(netsapiensEntities.id, id))
      .returning();
    return updatedEntity;
  }

  async deleteNetsapiensEntity(id: string): Promise<void> {
    await db.delete(netsapiensEntities).where(eq(netsapiensEntities.id, id));
  }

  // SIP Trunk operations
  async getSipTrunks(): Promise<(SipTrunk & { domain: Domain })[]> {
    return await db
      .select()
      .from(sipTrunks)
      .leftJoin(domains, eq(sipTrunks.domainId, domains.id))
      .orderBy(desc(sipTrunks.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.sip_trunks,
          domain: result.domains!
        }))
      );
  }

  async getSipTrunksForDomain(domainId: string): Promise<SipTrunk[]> {
    return await db
      .select()
      .from(sipTrunks)
      .where(eq(sipTrunks.domainId, domainId))
      .orderBy(desc(sipTrunks.createdAt));
  }

  async getSipTrunk(id: string): Promise<SipTrunk | undefined> {
    const [trunk] = await db.select().from(sipTrunks).where(eq(sipTrunks.id, id));
    return trunk;
  }

  async createSipTrunk(trunk: InsertSipTrunk): Promise<SipTrunk> {
    const [newTrunk] = await db.insert(sipTrunks).values(trunk).returning();
    return newTrunk;
  }

  async updateSipTrunk(id: string, trunk: Partial<InsertSipTrunk>): Promise<SipTrunk> {
    const [updatedTrunk] = await db
      .update(sipTrunks)
      .set({ ...trunk, updatedAt: new Date() })
      .where(eq(sipTrunks.id, id))
      .returning();
    return updatedTrunk;
  }

  async deleteSipTrunk(id: string): Promise<void> {
    await db.delete(sipTrunks).where(eq(sipTrunks.id, id));
  }

  // Call Route operations
  async getCallRoutes(): Promise<(CallRoute & { 
    whatsappNumber: WhatsappNumber & { account: WhatsappAccount & { domain: Domain } },
    netsapiensEntity: NetsapiensEntity & { account: NetsapiensAccount & { domain: Domain } }
  })[]> {
    return await db
      .select()
      .from(callRoutes)
      .leftJoin(whatsappNumbers, eq(callRoutes.whatsappNumberId, whatsappNumbers.id))
      .leftJoin(whatsappAccounts, eq(whatsappNumbers.accountId, whatsappAccounts.id))
      .leftJoin(domains, eq(whatsappAccounts.domainId, domains.id))
      .leftJoin(netsapiensEntities, eq(callRoutes.netsapiensEntityId, netsapiensEntities.id))
      .leftJoin(netsapiensAccounts, eq(netsapiensEntities.accountId, netsapiensAccounts.id))
      .orderBy(desc(callRoutes.createdAt))
      .then(results => 
        results.map(result => ({
          ...result.call_routes,
          whatsappNumber: {
            ...result.whatsapp_numbers!,
            account: {
              ...result.whatsapp_accounts!,
              domain: result.domains!
            }
          },
          netsapiensEntity: {
            ...result.netsapiens_entities!,
            account: {
              ...result.netsapiens_accounts!,
              domain: result.domains!
            }
          }
        }))
      );
  }

  async getCallRoute(id: string): Promise<CallRoute | undefined> {
    const [route] = await db.select().from(callRoutes).where(eq(callRoutes.id, id));
    return route;
  }

  async createCallRoute(route: InsertCallRoute): Promise<CallRoute> {
    const [newRoute] = await db.insert(callRoutes).values(route).returning();
    return newRoute;
  }

  async updateCallRoute(id: string, route: Partial<InsertCallRoute>): Promise<CallRoute> {
    const [updatedRoute] = await db
      .update(callRoutes)
      .set({ ...route, updatedAt: new Date() })
      .where(eq(callRoutes.id, id))
      .returning();
    return updatedRoute;
  }

  async deleteCallRoute(id: string): Promise<void> {
    await db.delete(callRoutes).where(eq(callRoutes.id, id));
  }

  // Janus Gateway Session operations
  async getJanusGatewaySessions(): Promise<(JanusGatewaySession & { route: CallRoute })[]> {
    return await db
      .select()
      .from(janusGatewaySessions)
      .leftJoin(callRoutes, eq(janusGatewaySessions.routeId, callRoutes.id))
      .orderBy(desc(janusGatewaySessions.startedAt))
      .then(results => 
        results.map(result => ({
          ...result.janus_gateway_sessions,
          route: result.call_routes!
        }))
      );
  }

  async getJanusGatewaySession(id: string): Promise<JanusGatewaySession | undefined> {
    const [session] = await db.select().from(janusGatewaySessions).where(eq(janusGatewaySessions.id, id));
    return session;
  }

  async createJanusGatewaySession(session: InsertJanusGatewaySession): Promise<JanusGatewaySession> {
    const [newSession] = await db.insert(janusGatewaySessions).values(session).returning();
    return newSession;
  }

  async updateJanusGatewaySession(id: string, session: Partial<InsertJanusGatewaySession>): Promise<JanusGatewaySession> {
    const [updatedSession] = await db
      .update(janusGatewaySessions)
      .set(session)
      .where(eq(janusGatewaySessions.id, id))
      .returning();
    return updatedSession;
  }

  async deleteJanusGatewaySession(id: string): Promise<void> {
    await db.delete(janusGatewaySessions).where(eq(janusGatewaySessions.id, id));
  }

  // Dashboard stats
  async getDashboardStats(): Promise<{
    activeDomains: number;
    whatsappNumbers: number;
    sipTrunks: number;
    activeRoutes: number;
    activeJanusSessions: number;
  }> {
    const [domainsCount] = await db.select({ count: sql<number>`count(*)` }).from(domains).where(eq(domains.status, 'active'));
    const [numbersCount] = await db.select({ count: sql<number>`count(*)` }).from(whatsappNumbers).where(eq(whatsappNumbers.status, 'active'));
    const [trunksCount] = await db.select({ count: sql<number>`count(*)` }).from(sipTrunks).where(eq(sipTrunks.status, 'active'));
    const [routesCount] = await db.select({ count: sql<number>`count(*)` }).from(callRoutes).where(eq(callRoutes.isActive, true));
    const [sessionsCount] = await db.select({ count: sql<number>`count(*)` }).from(janusGatewaySessions).where(eq(janusGatewaySessions.status, 'active'));

    return {
      activeDomains: domainsCount?.count || 0,
      whatsappNumbers: numbersCount?.count || 0,
      sipTrunks: trunksCount?.count || 0,
      activeRoutes: routesCount?.count || 0,
      activeJanusSessions: sessionsCount?.count || 0,
    };
  }
}

export const storage = new DatabaseStorage();
