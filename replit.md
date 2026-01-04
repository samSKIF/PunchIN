# PunchPlex SaaS - Time Tracking & HR Platform

## Overview
PunchPlex is a B2B multi-tenant SaaS platform designed for time tracking and HR management. It offers distinct interfaces and functionalities for Super Admins, Tenant Admins, and Employees, aiming to streamline workforce management for businesses. The platform focuses on providing robust time tracking, employee management, and scheduling capabilities.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations for complex features. Do not make changes to the file `design_guidelines.md`.

## System Architecture

### Technology Stack
- **Frontend**: React 18 with Vite, Tailwind CSS, and Shadcn UI
- **Backend**: Node.js with Express and TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Session Storage**: PostgreSQL-backed sessions (connect-pg-simple)
- **Authentication**: Session-based with password, PIN, and WebAuthn (biometric) support

### Directory Structure
```
├── client/src/
│   ├── components/
│   │   ├── ui/              # Shadcn UI components
│   │   ├── scheduler/       # Scheduler-specific components (utils, types, availability)
│   │   ├── employee/        # Employee management components (dialogs, forms, tabs)
│   │   ├── locations/       # Location management components (dialogs, cards, hours)
│   │   ├── super-admin/     # Super admin dashboard components (tenant dialogs, stats)
│   │   ├── team/            # Team page components (filters, table, create dialog)
│   │   ├── reports/         # Reports page components (charts, types)
│   │   ├── shift-settings/  # Shift settings components (cards, dialogs, lists)
│   │   ├── skill-roles/     # Skill roles components (cards, form dialogs)
│   │   ├── settings/        # Settings page components (sections, buttons)
│   │   ├── auth/            # Authentication flow components (steps, types)
│   │   ├── admin-layout.tsx # Admin dashboard layout wrapper
│   │   └── admin-sidebar.tsx # Admin navigation sidebar
│   ├── pages/               # Route pages (all under 250 lines)
│   ├── lib/                 # Utilities and context
│   └── hooks/               # Custom React hooks
├── server/
│   ├── routes.ts            # Route bootstrap (mounts domain routers)
│   ├── routes/              # Domain-specific route modules (auth, employees, scheduler, etc.)
│   ├── storage.ts           # Re-exports from storage/ modules
│   ├── storage/             # Domain-specific storage modules (tenants, users, schedules, etc.)
│   ├── services/            # Business logic (SchedulerService)
│   ├── auth.ts              # Authentication utilities and middleware
│   └── index.ts             # Express server setup
└── shared/
    ├── schema.ts            # Drizzle ORM schema and types
    └── api-types.ts         # API request/response types
```

### User Roles
1. **Super Admin**: Manages all tenants, creates new companies (no tenant_id)
2. **Tenant Admin**: Manages employees and settings for their company
3. **Manager**: Manages team schedules and views reports
4. **Employee**: Clocks in/out, views schedules, manages availability

### Key Features
- **Multi-Tenancy**: All data isolated by `tenant_id` with database indexes for performance
- **Dual-View Scheduler**: Toggle between "By Employee" and "By Skill" views
- **WebAuthn (Biometric)**: Face ID/Touch ID support for employee login
- **Skill Roles System**: Assign multiple skills to employees for scheduling
- **Location-Based Time Tracking**: Geofencing support with operating hours

### Database Schema Key Tables
- `tenants`: Company accounts with subscription status
- `users`: All users with role-based access (tenant_id nullable for super_admin)
- `schedules`: Shift assignments with skill roles
- `time_entries`: Clock in/out records with break tracking
- `skill_roles`: Skills that employees can have
- `user_skill_roles`: Many-to-many junction for employee skills
- `employee_availability`: Weekly availability patterns
- `location_operating_hours`: Location business hours

### Security Features
- PostgreSQL-backed session storage (survives server restarts)
- Tenant isolation verified on all data access
- Role-based middleware (requireAuth, requireRole, requireTenant)
- Password hashing with bcrypt
- WebAuthn credentials with counter for replay protection

### API Patterns
- All routes use session-based authentication
- Tenant data accessed via `req.session.tenantId`
- Validation with Zod schemas from drizzle-zod
- Error responses: `{ error: "message" }` format

### Frontend Patterns
- TanStack Query v5 for data fetching (object form only)
- wouter for routing
- react-hook-form with zodResolver for forms
- Shadcn UI components with custom theme

## External Dependencies
- **PostgreSQL**: Primary database with indexed multi-tenant queries
- **Object Storage**: Profile pictures and identity documents
- **@simplewebauthn/server & browser**: WebAuthn biometric authentication
- **@dnd-kit**: Drag-and-drop for scheduler
- **connect-pg-simple**: PostgreSQL session store
- **express-session**: Session management

## Recent Changes
- **Phase 7 Completed**: Test coverage and service layer improvements:
  - Added auth.test.ts with 29 tests for authentication module
  - Added users.test.ts with 18 tests for user storage
  - Added tenants.test.ts with 16 tests for tenant storage
  - Created AuthService (195 lines) for authentication business logic
  - Created EmployeeService (214 lines) for employee management logic
  - All services include proper JSDoc documentation
  - Total: 91 tests passing
- **Phase 6 Completed**: Frontend refactoring to meet 250-line file limit:
  - Split employee-profile.tsx (1,478→210 lines)
  - Split tenant-admin-dashboard.tsx (1,130→171 lines)
  - Split employee-punch.tsx (1,087→231 lines)
  - Split locations.tsx (665→205 lines)
  - Split super-admin-dashboard.tsx (538→119 lines)
  - All 16 page files now under 250 lines
  - Created 9 new component directories with 50+ extracted components
- **Phase 5 Completed**: Backend refactoring to meet 250-line file limit:
  - Split routes.ts (1932→77 lines) into 13 domain-specific route modules
  - Split storage.ts (689→5 lines) into 10 domain-specific storage modules
  - Split scheduler-utils.ts (281→158 lines) into focused utility modules
- Eliminated all `any` types from backend code
- Added PostgreSQL-backed session storage for persistence
- Added tenant security middleware (requireTenant, verifyTenantAccess)
- Added database indexes for multi-tenant query performance

## Development Notes
- Run `npm run db:push` to sync schema changes
- Sessions table auto-created by connect-pg-simple
- Check design_guidelines.md for UI/UX standards

## Engineering Standards (Mandatory)

### 1. File Size Limits (Strict)
- **Maximum Lines:** No file should exceed **250 lines** of code.
- **Refactoring Rule:** If a file approaches this limit, refactor immediately by breaking it into smaller sub-modules, hooks, or service files.
- **Why:** To ensure maintainability and reduce cognitive load for future edits.

### 2. Testing Requirements
- **Framework:** Use `Vitest` for both Frontend and Backend tests.
- **Coverage Goal:** Functional Testing for Critical Paths (not meaningless 100% coverage).
- **Requirement:** Every new "Service" or "Complex Logic" (like Scheduler, Overlap Validation) must have a corresponding `.test.ts` file that verifies:
  1. Success cases
  2. Failure/Edge cases (e.g., overlapping times)
  3. Input validation errors

### 3. Type Safety
- **Strict TypeScript:** No use of `any`. Define Interfaces or Types for all data structures.
- **Shared Types:** Keep all shared types in `shared/` folder (schema.ts, api-types.ts) for reuse between Frontend and Backend.

### 4. Code Structure & Style
- **Service-Controller Pattern:** Never write business logic inside Route handlers or UI components.
  - *Bad:* Calculating overtime inside `routes.ts`
  - *Good:* Calling `PayrollService.calculateOvertime()` inside the route
- **Comments:** Add JSDoc/Docstrings to every function explaining *what* it does and *what* it returns.

### 5. Error Handling
- Never fail silently. Use global Error Handler middleware to catch and log errors.
- Frontend must display user-friendly Toasts for errors (e.g., "Shift conflict detected") rather than generic "Error 500".

## Developer Handoff Guide

### Getting Started
1. Clone the repository and run `npm install`
2. Set up PostgreSQL database (DATABASE_URL environment variable)
3. Run `npm run db:push` to create database schema
4. Run `npm run dev` to start the development server

### Key Files to Understand
- `shared/schema.ts` - Database schema with Drizzle ORM, defines all tables and types
- `shared/api-types.ts` - TypeScript interfaces for API request/response types
- `server/auth.ts` - Authentication middleware and password/PIN hashing utilities
- `server/routes.ts` - All API endpoints (~2000 lines, well-organized by feature)
- `server/storage.ts` - Database access layer implementing IStorage interface
- `client/src/lib/auth-context.tsx` - React context for authentication state

### Multi-Tenancy Architecture
All tenant-scoped data is isolated by `tenant_id`. The pattern used:
1. Session stores `tenantId` after login
2. Routes use `req.session.tenantId` to filter queries
3. Before returning/modifying data, verify `resource.tenantId === req.session.tenantId`

### Authentication Flow
1. **Super Admin**: Username/password login, no tenant context
2. **Tenant Admin/Manager**: Email/password login, tenant derived from user record
3. **Employee**: Company code + username + PIN/password/biometric

### WebAuthn (Biometric) Implementation
- Uses `@simplewebauthn/server` and `@simplewebauthn/browser`
- Challenge tokens stored in memory with 5-minute expiry
- Credentials stored in `webauthn_credentials` table with counter for replay protection

### Running Tests
Run the multi-tenant isolation tests with:
```bash
npx vitest run
```

Tests cover:
- Employee isolation between tenants
- Location isolation between tenants
- Skill role isolation between tenants
- verifyTenantAccess helper function

### Additional Testing Recommendations
- Add HTTP-level tests with supertest for route middleware
- Add unit tests for authentication middleware
- Test WebAuthn flow with physical devices

### Production Considerations
- Set `SESSION_SECRET` environment variable to a secure random value
- Enable `secure: true` for cookies in production
- Consider adding rate limiting middleware
- Set up database connection pooling (already configured)
- Monitor session table size and implement cleanup
