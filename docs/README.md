# PunchPlex Documentation

This folder contains comprehensive documentation for rebuilding the PunchPlex SaaS platform.

## Document Overview

### Business Requirements Document (BRD)
- **[BRD-PunchPlex.md](./BRD-PunchPlex.md)** - Business objectives, stakeholders, scope, and success metrics

### Product Requirements Documents (PRDs)

| PRD | Module | Priority | Description |
|-----|--------|----------|-------------|
| [PRD-01](./PRD-01-Authentication-Onboarding.md) | Authentication & Onboarding | P1 | Login flows, WebAuthn, tenant provisioning |
| [PRD-02](./PRD-02-Workforce-Management.md) | Workforce Management | P1 | Employee CRUD, skills, locations, documents |
| [PRD-03](./PRD-03-Scheduling.md) | Scheduling | P1 | Scheduler, shift templates, staffing plans, availability |
| [PRD-04](./PRD-04-Time-Tracking.md) | Time Tracking | P1 | Clock in/out, geofencing, breaks |
| [PRD-05](./PRD-05-Reporting-Analytics.md) | Reporting & Analytics | P2 | Labor reports, utilization metrics |
| [PRD-06](./PRD-06-Settings-Integrations.md) | Settings & Integrations | P2 | Tenant config, permissions, storage |

### Wireframes
- **[Wireframes-PunchPlex.md](./Wireframes-PunchPlex.md)** - All screens with annotations for each user role

## Quick Start for Development Team

### 1. Read in Order
1. Start with the **BRD** to understand business goals and scope
2. Review each **PRD** for detailed specifications
3. Use **Wireframes** for UI/UX reference

### 2. Key Architecture Points
- **Multi-tenant SaaS** with shared database, logical isolation by `tenant_id`
- **4 User Roles**: Super Admin, Tenant Admin, Manager, Employee
- **Session-based auth** with PostgreSQL storage
- **WebAuthn** for biometric login (Face ID/Touch ID)

### 3. Technology Stack (Reference Implementation)
- **Frontend**: React 18, Vite, Tailwind CSS, Shadcn UI
- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Testing**: Vitest

### 4. Core Data Entities
- `tenants` - Customer companies
- `users` - All users (multi-role)
- `locations` - Work locations with geofencing
- `skill_roles` - Employee skills/capabilities
- `schedules` - Shift assignments
- `time_entries` - Clock in/out records
- `staffing_plans` - Coverage requirements

### 5. API Pattern
All endpoints follow REST conventions:
- Authentication: `/auth/*`
- Employees: `/api/employees/*`
- Schedules: `/api/schedules/*`
- Locations: `/api/locations/*`
- Reports: `/api/reports/*`

## Engineering Standards

These standards MUST be followed during development:

1. **File Size Limit**: Max 250 lines per file
2. **No `any` Types**: Strict TypeScript, define all types
3. **Service-Controller Pattern**: Business logic in services, not routes
4. **Zod Validation**: Validate all inputs
5. **Comprehensive Testing**: Vitest for all services
6. **JSDoc Documentation**: Document all functions

## Document Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | January 2026 | Agent | Initial complete documentation |

---

For questions or clarifications, contact the product team.
