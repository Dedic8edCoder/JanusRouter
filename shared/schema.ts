import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Resellers table
export const resellers = pgTable("resellers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  email: varchar("email").notNull(),
  phone: varchar("phone"),
  address: text("address"),
  netsapiensApiUrl: varchar("netsapiens_api_url"),
  netsapiensToken: varchar("netsapiens_token"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Domains table
export const domains = pgTable("domains", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull().unique(),
  resellerId: varchar("reseller_id").references(() => resellers.id).notNull(),
  netsapiensDomainCode: varchar("netsapiens_domain_code").notNull(),
  status: varchar("status").notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// WhatsApp Business accounts
export const whatsappAccounts = pgTable("whatsapp_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domainId: varchar("domain_id").references(() => domains.id).notNull(),
  businessName: varchar("business_name").notNull(),
  businessId: varchar("business_id"),
  apiKey: varchar("api_key").notNull(),
  webhookUrl: varchar("webhook_url"),
  status: varchar("status").notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// WhatsApp phone numbers
export const whatsappNumbers = pgTable("whatsapp_numbers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id").references(() => whatsappAccounts.id).notNull(),
  phoneNumber: varchar("phone_number").notNull().unique(),
  displayName: varchar("display_name"),
  status: varchar("status").notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// NetSapiens accounts
export const netsapiensAccounts = pgTable("netsapiens_accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domainId: varchar("domain_id").references(() => domains.id).notNull(),
  apiUrl: varchar("api_url").notNull(),
  clientId: varchar("client_id").notNull(),
  clientSecret: varchar("client_secret").notNull(),
  username: varchar("username").notNull(),
  status: varchar("status").notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// NetSapiens entities (users, auto attendants, call queues)
export const netsapiensEntities = pgTable("netsapiens_entities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domainId: varchar("domain_id").references(() => domains.id),
  accountId: varchar("account_id").references(() => netsapiensAccounts.id),
  entityType: varchar("entity_type").notNull(), // user, auto_attendant, call_queue
  entityId: varchar("entity_id").notNull(), // NetSapiens entity ID
  name: varchar("name").notNull(),
  email: varchar("email"),
  phoneNumber: varchar("phone_number"),
  status: varchar("status").notNull().default("active"), // active, inactive, pending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// SIP trunks
export const sipTrunks = pgTable("sip_trunks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domainId: varchar("domain_id").references(() => domains.id).notNull(),
  name: varchar("name").notNull(),
  aor: varchar("aor").notNull(), // sip:username@domain.com
  toHostTrans: varchar("to_host_trans"),
  reqHostTrans: varchar("req_host_trans"),
  authUser: varchar("auth_user"),
  authenticationKey: varchar("authentication_key"),
  maxOrig: integer("max_orig").default(0),
  maxTerm: integer("max_term").default(0),
  maxTotal: integer("max_total").default(0),
  status: varchar("status").notNull().default("active"), // active, inactive, error
  lastError: text("last_error"),
  // NetSapiens connection fields for Janus Gateway integration
  domain: varchar("netsapiens_domain"),
  connectionSipRegistrationPassword: varchar("connection_sip_registration_password"),
  connectionSipRegistrationRealm: varchar("connection_sip_registration_realm"),
  connectionSipRegistrationUsername: varchar("connection_sip_registration_username"),
  connectionSipRegistrationProxy: varchar("connection_sip_registration_proxy"), // Proxy IP address for SIP registration
  description: text("description"),
  dialPlan: varchar("dial_plan"),
  dialPolicy: varchar("dial_policy"),
  connectionOrigMatchPattern: varchar("connection_orig_match_pattern"),
  connectionTermMatchPattern: varchar("connection_term_match_pattern"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Call routes
export const callRoutes = pgTable("call_routes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  whatsappNumberId: varchar("whatsapp_number_id").references(() => whatsappNumbers.id).notNull(),
  netsapiensEntityId: varchar("netsapiens_entity_id").references(() => netsapiensEntities.id).notNull(),
  routeName: varchar("route_name").notNull(),
  priority: integer("priority").default(1),
  isActive: boolean("is_active").default(true),
  lastCallAt: timestamp("last_call_at"),
  totalCalls: integer("total_calls").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Janus Gateway sessions
export const janusGatewaySessions = pgTable("janus_gateway_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().unique(),
  routeId: varchar("route_id").references(() => callRoutes.id).notNull(),
  status: varchar("status").notNull(), // connecting, active, ended, failed
  startedAt: timestamp("started_at").defaultNow(),
  endedAt: timestamp("ended_at"),
  errorMessage: text("error_message"),
});

// Relations
export const resellersRelations = relations(resellers, ({ many }) => ({
  domains: many(domains),
}));

export const domainsRelations = relations(domains, ({ one, many }) => ({
  reseller: one(resellers, {
    fields: [domains.resellerId],
    references: [resellers.id],
  }),
  whatsappAccounts: many(whatsappAccounts),
  netsapiensAccounts: many(netsapiensAccounts),
  netsapiensEntities: many(netsapiensEntities),
  sipTrunks: many(sipTrunks),
}));

export const whatsappAccountsRelations = relations(whatsappAccounts, ({ one, many }) => ({
  domain: one(domains, {
    fields: [whatsappAccounts.domainId],
    references: [domains.id],
  }),
  phoneNumbers: many(whatsappNumbers),
}));

export const whatsappNumbersRelations = relations(whatsappNumbers, ({ one, many }) => ({
  account: one(whatsappAccounts, {
    fields: [whatsappNumbers.accountId],
    references: [whatsappAccounts.id],
  }),
  callRoutes: many(callRoutes),
}));

export const netsapiensAccountsRelations = relations(netsapiensAccounts, ({ one, many }) => ({
  domain: one(domains, {
    fields: [netsapiensAccounts.domainId],
    references: [domains.id],
  }),
  entities: many(netsapiensEntities),
}));

export const netsapiensEntitiesRelations = relations(netsapiensEntities, ({ one, many }) => ({
  domain: one(domains, {
    fields: [netsapiensEntities.domainId],
    references: [domains.id],
  }),
  account: one(netsapiensAccounts, {
    fields: [netsapiensEntities.accountId],
    references: [netsapiensAccounts.id],
  }),
  callRoutes: many(callRoutes),
}));

export const sipTrunksRelations = relations(sipTrunks, ({ one }) => ({
  domain: one(domains, {
    fields: [sipTrunks.domainId],
    references: [domains.id],
  }),
}));

export const callRoutesRelations = relations(callRoutes, ({ one, many }) => ({
  whatsappNumber: one(whatsappNumbers, {
    fields: [callRoutes.whatsappNumberId],
    references: [whatsappNumbers.id],
  }),
  netsapiensEntity: one(netsapiensEntities, {
    fields: [callRoutes.netsapiensEntityId],
    references: [netsapiensEntities.id],
  }),
  janusGatewaySessions: many(janusGatewaySessions),
}));

export const janusGatewaySessionsRelations = relations(janusGatewaySessions, ({ one }) => ({
  route: one(callRoutes, {
    fields: [janusGatewaySessions.routeId],
    references: [callRoutes.id],
  }),
}));

// Insert schemas
export const insertResellerSchema = createInsertSchema(resellers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDomainSchema = createInsertSchema(domains).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWhatsappAccountSchema = createInsertSchema(whatsappAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWhatsappNumberSchema = createInsertSchema(whatsappNumbers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNetsapiensAccountSchema = createInsertSchema(netsapiensAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNetsapiensEntitySchema = createInsertSchema(netsapiensEntities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSipTrunkSchema = createInsertSchema(sipTrunks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCallRouteSchema = createInsertSchema(callRoutes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertJanusGatewaySessionSchema = createInsertSchema(janusGatewaySessions).omit({
  id: true,
  startedAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export type InsertReseller = z.infer<typeof insertResellerSchema>;
export type Reseller = typeof resellers.$inferSelect;

export type InsertDomain = z.infer<typeof insertDomainSchema>;
export type Domain = typeof domains.$inferSelect;

export type InsertWhatsappAccount = z.infer<typeof insertWhatsappAccountSchema>;
export type WhatsappAccount = typeof whatsappAccounts.$inferSelect;

export type InsertWhatsappNumber = z.infer<typeof insertWhatsappNumberSchema>;
export type WhatsappNumber = typeof whatsappNumbers.$inferSelect;

export type InsertNetsapiensAccount = z.infer<typeof insertNetsapiensAccountSchema>;
export type NetsapiensAccount = typeof netsapiensAccounts.$inferSelect;

export type InsertNetsapiensEntity = z.infer<typeof insertNetsapiensEntitySchema>;
export type NetsapiensEntity = typeof netsapiensEntities.$inferSelect;

export type InsertSipTrunk = z.infer<typeof insertSipTrunkSchema>;
export type SipTrunk = typeof sipTrunks.$inferSelect;

export type InsertCallRoute = z.infer<typeof insertCallRouteSchema>;
export type CallRoute = typeof callRoutes.$inferSelect;

export type InsertJanusGatewaySession = z.infer<typeof insertJanusGatewaySessionSchema>;
export type JanusGatewaySession = typeof janusGatewaySessions.$inferSelect;
