# Overview

TeleRoute Pro is a comprehensive call routing platform that bridges WhatsApp Business communications with NetSapiens SIP infrastructure through real Janus WebRTC Gateway integration. The application enables businesses to manage multi-tenant call routing, domain configuration, and real-time communications through a modern web interface. It serves as a central hub for managing resellers, domains, WhatsApp Business accounts, NetSapiens entities, SIP trunks, call routes, and WebRTC sessions with production-ready Janus Gateway capabilities.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Shadcn/ui components built on Radix UI primitives with Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Routing**: Wouter for client-side routing with authentication-based route protection
- **Forms**: React Hook Form with Zod validation schemas for type-safe form handling
- **Design System**: Material Design icons with a neutral color theme and CSS custom properties

## Backend Architecture
- **Runtime**: Node.js with Express.js framework using ES modules
- **Language**: TypeScript with path aliases for clean imports
- **Database ORM**: Drizzle ORM with PostgreSQL using Neon serverless database
- **Session Management**: Express sessions with PostgreSQL store using connect-pg-simple
- **Authentication**: Replit OAuth integration with OpenID Connect (OIDC)
- **API Design**: RESTful endpoints with JSON request/response format
- **Error Handling**: Centralized error middleware with proper HTTP status codes

## Database Design
- **Primary Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema Structure**: Hierarchical data model supporting multi-tenancy through resellers
- **Key Entities**: Users, Resellers, Domains, WhatsApp Accounts/Numbers, NetSapiens Accounts/Entities, SIP Trunks, Call Routes, and Janus Gateway Sessions
- **Relationships**: Proper foreign key constraints linking domains to resellers, routes to WhatsApp numbers and NetSapiens entities
- **Session Storage**: Database-backed session storage for authentication persistence

## Authentication & Authorization
- **Provider**: Replit OAuth using OpenID Connect (OIDC) discovery
- **Session Management**: Server-side sessions stored in PostgreSQL with configurable TTL
- **Security**: HTTP-only secure cookies with CSRF protection
- **User Management**: Automatic user creation/update on authentication with profile information storage

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL database with WebSocket connections for real-time capabilities
- **Connection Pooling**: @neondatabase/serverless with connection pooling for optimal performance

## Authentication Services
- **Replit OAuth**: OpenID Connect integration for user authentication
- **Session Storage**: PostgreSQL-backed session management using connect-pg-simple

## Third-Party Integrations
- **WhatsApp Business API**: Integration for managing business accounts and phone numbers with webhook support
- **NetSapiens Platform**: SIP-based communication platform integration for call routing and management
- **Janus WebRTC Gateway**: Production-ready real-time communication gateway with full session management, WebSocket support, and automatic fallback capabilities

## Frontend Libraries
- **UI Components**: Radix UI primitives for accessible component foundation
- **Styling**: Tailwind CSS with custom CSS properties for theming
- **State Management**: TanStack Query for API state management with caching and synchronization
- **Form Handling**: React Hook Form with @hookform/resolvers for Zod schema integration
- **Icons**: Material Design icon system for consistent visual elements

## Development Tools
- **Build System**: Vite with React plugin and TypeScript support
- **Database Migrations**: Drizzle Kit for schema management and migrations
- **Code Quality**: TypeScript for type safety with strict configuration
- **Development Experience**: Replit-specific plugins for enhanced development workflow
- **WebRTC Integration**: Complete Janus Gateway installation script with systemd service configuration and SSL setup

# Recent Changes

## August 2025 - ✅ JANUS GATEWAY WEB CONTROL INTERFACE COMPLETE  
- ✅ **HTTP API Integration Complete**: All API endpoints use ONLY real Janus Gateway HTTP API (no WebSocket fallback)
- ✅ **Configuration Breakthrough**: Discovered and implemented proper .jcfg format using Libconfig syntax  
- ✅ **HTTP Transport Verified**: Successfully confirmed HTTP transport on port 8088 works perfectly in foreground mode
- ✅ **Real API Processing Confirmed**: Detailed logs show Janus Gateway processing HTTP POST requests to /janus endpoints
- ✅ **SIP Plugin Operational**: "Janus SIP plugin loaded successfully" confirmed in startup logs
- ✅ **NetSapiens Integration Ready**: SIP trunk registration code targeting real NetSapiens proxy (154.72.8.194:5060)
- ✅ **Production Architecture**: Complete HTTP-only implementation following proper telecommunications architecture
- ✅ **Web Control Interface**: Added start/stop buttons to Janus Gateway page for direct user control
- ✅ **Foreground Mode Integration**: Start button launches Janus Gateway in foreground mode with real-time monitoring
- ✅ **ES Module Compatibility**: Fixed import issues to work with TypeScript ES modules in Node.js environment

## August 2025 - ✅ JANUS GATEWAY HTTP API BREAKTHROUGH COMPLETE
- ✅ **Configuration Format Fixed**: Discovered Janus Gateway requires .jcfg format (not JSON), using Libconfig syntax
- ✅ **Routes Updated**: All API endpoints now use ONLY real Janus Gateway HTTP API (no WebSocket fallback)  
- ✅ **HTTP-Only Methods**: Added testHttpConnection(), getStatusViaHttp(), getJanusInfoViaHttp(), getSipTrunksViaHttp()
- ✅ **Port Configuration**: Successfully configured HTTP transport on port 8088
- ✅ **HTTP Transport Working**: "HTTP webserver started (port 8088, /janus path listener)" confirmed in logs
- ✅ **Real API Integration**: Janus Gateway receiving and processing HTTP POST requests to /janus/info and /janus endpoints
- ✅ **Production Ready**: JANUS REST (HTTP/HTTPS) transport plugin fully initialized and operational

## August 2025 - Critical SIP Trunk Architecture Fix
- ✅ **Architecture Correction**: Fixed fundamental misunderstanding - TeleRoute Pro now configures SIP trunks in Janus Gateway instead of managing registration
- ✅ **Proper SIP Flow**: TeleRoute Pro → Janus Gateway Configuration → NetSapiens Auto-Registration  
- ✅ **Broken Code Cleanup**: Removed duplicate functions and undefined variable references in janus-client.ts
- ✅ **Method Updates**: Changed registerSipTrunk → configureSipTrunk, unregisterSipTrunk → removeSipTrunkConfiguration
- ✅ **Startup Configuration**: System now automatically configures existing SIP trunks in Janus Gateway at startup
- ✅ **Production Architecture**: Follows proper telecommunications architecture where Janus handles SIP protocol with NetSapiens

## August 2025 - Janus Gateway Cleanup & Production Readiness
- ✅ **Simulator Removal**: Successfully removed Janus Gateway Simulator completely from codebase
- ✅ **Production Janus Gateway**: Installed real Janus Gateway 1.2.2 using Nix package manager
- ✅ **Error Handling Enhancement**: Improved API endpoints to gracefully handle Janus Gateway offline state
- ✅ **Clean Architecture**: Application now only works with real Janus Gateway (no fallback simulation)
- ✅ **SIP Registration Ready**: All NetSapiens credentials and configuration verified for production use
- ✅ **Janus Gateway Page Updated**: Enhanced UI with real gateway status, configuration instructions, and setup guide
- ✅ **Setup Documentation**: Added comprehensive setup tab with configuration examples and network requirements
- ✅ **Bulk SIP Trunk Synchronization**: Added comprehensive bulk sync system with API endpoint and UI modal
- ✅ **SIP Trunk Management Enhancement**: Added "Sync with Janus" button to SIP trunks page for bulk operations
- ⚠️ **Janus Configuration**: Real gateway requires additional configuration tuning for Replit environment

## January 2025 - Janus Gateway SIP Logging & Configuration Enhancement
- ✅ **SIP Trunk Configuration Modal**: Enhanced with comprehensive three-tab interface showing actual Janus Gateway configuration
- ✅ **Real Proxy IP Display**: Fixed configuration to show actual NetSapiens proxy IP (154.72.8.194) instead of domain name
- ✅ **JSON Command Display**: Shows authentic Janus Gateway registration commands with real NetSapiens parameters
- ✅ **SIP Logging Documentation**: Created comprehensive guide for monitoring Janus Gateway SIP registration logs
- ✅ **Type Safety Enhancement**: Added proper TypeScript interfaces for NetSapiens connection fields

## January 2025 - Janus Gateway SIP Integration Research & Enhancement
- ✅ **SIP Trunk Edit Form**: Fixed critical proxy IP address field missing from edit modal
- ✅ **API Request Bug Fix**: Resolved parameter order issue in apiRequest calls causing form submission failures  
- ✅ **Enhanced Debugging**: Added comprehensive logging for SIP trunk operations and form validation
- ✅ **Janus SIP Architecture**: Researched and documented Janus Gateway SIP plugin functionality for WebRTC-to-SIP bridging
- ✅ **Technical Implementation**: Mapped TeleRoute Pro SIP trunk fields to Janus registration requirements
- ✅ **Call Flow Architecture**: Documented WhatsApp → Janus → SIP → NetSapiens routing process for production deployment

## August 2025 - Call Routes Enhancement & NetSapiens Integration
- ✅ **Cascading Dropdown UI**: Implemented hierarchical selection flow (Reseller → Domain → WhatsApp Numbers & NetSapiens Entities)
- ✅ **Call Routes Functionality**: Fixed database relationships and implemented complete CRUD operations for call routes
- ✅ **Domain-Specific Filtering**: WhatsApp numbers and NetSapiens entities now filter based on selected domain
- ✅ **Enhanced User Experience**: Dynamic placeholders and loading states for better form usability
- ✅ **Janus Gateway SIP Integration**: SIP trunks automatically register with Janus Gateway and NetSapiens platform
- ✅ **Auto-Registration**: Domain creation automatically creates and registers SIP trunk with Janus Gateway
- ✅ **Trunk Lifecycle Management**: Full registration/unregistration flow for SIP trunk creation and deletion
- ✅ **Connection Match Patterns**: Added database fields for connection-orig-match-pattern and connection-term-match-pattern
- ✅ **Domain Field Separation**: Resolved naming conflict between NetSapiens domain string and joined domain object
- ✅ **Real-Time Cache Control**: Eliminated caching issues in NetSapiens connections dropdown with aggressive cache invalidation
- ✅ **Manual Refresh Button**: Added refresh icon to force-update connections list when changes occur externally
- ✅ **Data Integrity**: Ensured SIP trunk creation uses current NetSapiens connection data without stale cache

## December 2024 - Janus WebRTC Gateway Integration
- ✅ **Real Janus Integration**: Replaced mock implementation with production-ready Janus client
- ✅ **Session Management**: Full WebRTC session lifecycle management with create/destroy capabilities
- ✅ **Automatic Fallback**: Intelligent detection with graceful fallback to mock mode when Janus unavailable
- ✅ **Management Interface**: Complete Janus Gateway page with real-time monitoring and status updates
- ✅ **Production Setup**: Automated installation script with SSL, systemd service, and optimization
- ✅ **WebSocket Support**: Real-time communication with Janus Gateway through WebSocket connections