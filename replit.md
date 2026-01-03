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
│   │   ├── scheduler/       # Scheduler-specific components
│   │   ├── admin-layout.tsx # Admin dashboard layout wrapper
│   │   └── admin-sidebar.tsx # Admin navigation sidebar
│   ├── pages/               # Route pages
│   ├── lib/                 # Utilities and context
│   └── hooks/               # Custom React hooks
├── server/
│   ├── routes.ts            # API route definitions
│   ├── storage.ts           # Database access layer (IStorage interface)
│   ├── auth.ts              # Authentication utilities and middleware
│   └── index.ts             # Express server setup
└── shared/
    └── schema.ts            # Drizzle ORM schema and types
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
- Added PostgreSQL-backed session storage for persistence
- Added tenant security middleware (requireTenant, verifyTenantAccess)
- Added database indexes for multi-tenant query performance
- Extracted scheduler components to client/src/components/scheduler/
- Added unique constraint on username per tenant

## Development Notes
- Run `npm run db:push` to sync schema changes
- Sessions table auto-created by connect-pg-simple
- Check design_guidelines.md for UI/UX standards
