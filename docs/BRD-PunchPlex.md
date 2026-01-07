# PunchPlex Business Requirements Document (BRD)

**Document Version:** 1.0  
**Date:** January 2026  
**Status:** Final  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Business Objectives](#2-business-objectives)
3. [Stakeholder Analysis](#3-stakeholder-analysis)
4. [Scope Definition](#4-scope-definition)
5. [Functional Requirements Overview](#5-functional-requirements-overview)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Multi-Tenancy Architecture](#7-multi-tenancy-architecture)
8. [Success Metrics & KPIs](#8-success-metrics--kpis)
9. [Regulatory & Compliance Considerations](#9-regulatory--compliance-considerations)
10. [Assumptions & Constraints](#10-assumptions--constraints)
11. [Glossary](#11-glossary)

---

## 1. Executive Summary

### 1.1 Purpose
PunchPlex is a B2B multi-tenant SaaS platform designed for workforce time tracking and HR management. The platform serves businesses of all sizes by providing comprehensive tools for employee scheduling, time tracking, availability management, and workforce analytics.

### 1.2 Vision Statement
To become the leading workforce management solution that empowers businesses to optimize labor costs, ensure compliance, and improve employee satisfaction through intuitive scheduling and time tracking tools.

### 1.3 Problem Statement
Small and medium-sized businesses face significant challenges in:
- Managing employee schedules across multiple locations
- Tracking employee time accurately with geofencing capabilities
- Ensuring proper skill coverage during shifts
- Generating labor cost reports and analytics
- Maintaining compliance with labor regulations
- Providing employees with self-service access to schedules and availability management

### 1.4 Proposed Solution
PunchPlex addresses these challenges by providing:
- A multi-tenant SaaS platform with role-based access control
- Drag-and-drop scheduling with skill-based assignment
- Mobile-friendly time clock with GPS/geofencing verification
- Biometric authentication (Face ID/Touch ID) for secure clock-in
- Real-time reporting and analytics dashboard
- Staffing plan templates for consistent coverage

---

## 2. Business Objectives

### 2.1 Primary Objectives

| ID | Objective | Priority |
|----|-----------|----------|
| BO-01 | Reduce time spent on manual scheduling by 70% | High |
| BO-02 | Decrease buddy punching and time theft through biometric verification | High |
| BO-03 | Provide real-time visibility into labor costs | High |
| BO-04 | Enable skill-based scheduling to ensure proper coverage | Medium |
| BO-05 | Improve employee satisfaction through self-service tools | Medium |

### 2.2 Target Market
- **Primary:** Small to medium businesses (10-500 employees)
- **Secondary:** Retail, hospitality, healthcare, and service industries
- **Geographic Focus:** Global (multi-currency support)

### 2.3 Revenue Model
- **Subscription-based SaaS pricing** with tiers based on:
  - Number of active employees
  - Feature access (Basic, Professional, Enterprise)
  - Add-ons: Advanced reporting, integrations, premium support

---

## 3. Stakeholder Analysis

### 3.1 User Roles

| Role | Description | Primary Responsibilities |
|------|-------------|-------------------------|
| **Super Admin** | PunchPlex platform administrator | Manages all tenants, creates companies, monitors platform health, no tenant-specific context |
| **Tenant Admin** | Company administrator | Full access to company settings, employee management, scheduling, reporting, and configuration |
| **Manager** | Team/department manager | Limited admin access: team scheduling, availability management, team reporting, employee profiles |
| **Employee** | Frontline worker | Self-service: clock in/out, view schedule, manage availability, update profile |

### 3.2 Stakeholder Needs Matrix

| Stakeholder | Key Needs | Success Criteria |
|-------------|-----------|------------------|
| **Super Admin** | Tenant management, platform monitoring | Uptime > 99.9%, easy tenant provisioning |
| **Tenant Admin** | Complete workforce visibility, cost control | Reduced overtime, accurate payroll data |
| **Manager** | Efficient team scheduling, quick approvals | Time saved on scheduling, no understaffing |
| **Employee** | Easy clock-in, schedule visibility | Mobile access, notification alerts |

### 3.3 External Stakeholders
- Payroll system integrators
- Third-party HR platforms
- Regulatory compliance bodies

---

## 4. Scope Definition

### 4.1 In-Scope Modules

#### Module 1: Authentication & Onboarding
- Multi-method login (password, PIN, biometric/WebAuthn)
- Tenant provisioning and company code system
- Session-based authentication with role enforcement
- Super Admin isolated login portal

#### Module 2: Workforce Management (HR)
- Employee CRUD operations
- Profile management (personal info, documents, photos)
- Skill role assignments (multiple skills per employee)
- Location assignments (restrict employees to specific work locations)
- Employment details (hourly rate, hire date, job title)

#### Module 3: Scheduling
- Visual drag-and-drop scheduler (dual views: By Employee, By Skill)
- Shift templates with skill-based requirements
- Staffing plans (define daily/weekly staffing needs)
- Employee availability management
- Shift duplication and bulk operations
- Conflict detection (overlapping shifts, availability violations)

#### Module 4: Time Tracking
- Clock in/out with timestamp
- Break tracking (start/end)
- GPS location capture on punch
- Geofencing validation against assigned locations
- Current shift status display

#### Module 5: Locations Management
- Multiple work locations per tenant
- GPS coordinates with customizable radius (geofence)
- Operating hours per day of week
- Location-based scheduling enforcement

#### Module 6: Reporting & Analytics
- Labor hours summary reports
- Skills coverage analysis
- Punctuality tracking
- Overtime monitoring
- Date range filtering

#### Module 7: Settings & Configuration
- Company-level settings (name, currency, weekly hour limits)
- Availability edit permissions (admin-only, manager, employee)
- Skill role management with color coding
- Shift template library

### 4.2 Out of Scope (Future Phases)
- Payroll processing and direct deposit
- Leave/PTO request management
- Employee messaging/chat
- Advanced AI-based auto-scheduling
- Mobile native applications (iOS/Android)
- Third-party integrations (QuickBooks, ADP, etc.)
- Multi-language support
- Advanced compliance reporting (labor law specific)

---

## 5. Functional Requirements Overview

### 5.1 Authentication System

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| AUTH-01 | Super Admin login via dedicated portal (/login/saas) | P1 |
| AUTH-02 | Tenant Admin login via company portal with email/password | P1 |
| AUTH-03 | Employee login via company code + username + PIN or password | P1 |
| AUTH-04 | WebAuthn biometric authentication (Face ID/Touch ID) | P2 |
| AUTH-05 | Session persistence across page refreshes | P1 |
| AUTH-06 | Automatic session expiration after inactivity | P1 |

### 5.2 Employee Management

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| EMP-01 | Create, read, update, delete employees | P1 |
| EMP-02 | Assign multiple skill roles to employees | P1 |
| EMP-03 | Assign employees to work locations | P1 |
| EMP-04 | Upload profile pictures (object storage) | P2 |
| EMP-05 | Store identity documents (passport, ID) | P2 |
| EMP-06 | Set individual or company-default weekly hour limits | P1 |
| EMP-07 | Generate and regenerate PINs for employee login | P1 |

### 5.3 Scheduling System

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| SCH-01 | Visual calendar view with week navigation | P1 |
| SCH-02 | Drag-and-drop shift creation and modification | P1 |
| SCH-03 | View by Employee (rows = employees, columns = days) | P1 |
| SCH-04 | View by Skill (rows = skills, columns = days) | P1 |
| SCH-05 | Filter by location | P1 |
| SCH-06 | Validate shift assignment against employee availability | P1 |
| SCH-07 | Validate shift assignment against employee location assignments | P1 |
| SCH-08 | Detect overlapping shift conflicts | P1 |
| SCH-09 | Create open shifts (unassigned) | P2 |
| SCH-10 | Duplicate shifts to multiple days/times/locations | P2 |
| SCH-11 | Apply shift templates with pre-defined skill requirements | P2 |

### 5.4 Time Tracking

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| TIME-01 | Clock in with GPS location capture | P1 |
| TIME-02 | Clock out with GPS location capture | P1 |
| TIME-03 | Start and end breaks | P1 |
| TIME-04 | Display current time entry status | P1 |
| TIME-05 | Validate punch location against assigned work locations | P2 |
| TIME-06 | Show today's scheduled shifts | P1 |

### 5.5 Staffing Plans

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| STAFF-01 | Define required staff count per skill role | P1 |
| STAFF-02 | Set staffing requirements by day of week | P1 |
| STAFF-03 | Define time blocks for staffing requirements | P1 |
| STAFF-04 | Associate staffing plans with locations | P1 |
| STAFF-05 | Set priority levels (critical, important, nice-to-have) | P2 |
| STAFF-06 | View consolidated shift requirements by time block | P2 |

### 5.6 Reporting

| Req ID | Requirement | Priority |
|--------|-------------|----------|
| RPT-01 | Labor hours summary by employee | P1 |
| RPT-02 | Skills utilization report | P2 |
| RPT-03 | Punctuality report (late arrivals, early departures) | P2 |
| RPT-04 | Date range filtering on all reports | P1 |
| RPT-05 | Visual charts and graphs | P2 |

---

## 6. Non-Functional Requirements

### 6.1 Performance Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| PERF-01 | Page load time | < 2 seconds |
| PERF-02 | API response time | < 500ms (95th percentile) |
| PERF-03 | Concurrent users per tenant | 100+ |
| PERF-04 | Database query optimization | Indexed multi-tenant queries |

### 6.2 Security Requirements

| ID | Requirement | Description |
|----|-------------|-------------|
| SEC-01 | Authentication | Session-based with secure cookies |
| SEC-02 | Password storage | bcrypt hashing (12 rounds) |
| SEC-03 | Tenant isolation | All queries filtered by tenant_id |
| SEC-04 | WebAuthn | FIDO2 compliant biometric auth |
| SEC-05 | Session management | PostgreSQL-backed for persistence |
| SEC-06 | Rate limiting | Express rate-limit middleware |
| SEC-07 | Input validation | Zod schema validation on all inputs |

### 6.3 Scalability Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| SCALE-01 | Multi-tenant capacity | 10,000+ tenants |
| SCALE-02 | Employees per tenant | 1,000+ |
| SCALE-03 | Time entries storage | 5+ years historical data |
| SCALE-04 | Database connection pooling | Managed pool (20 connections) |

### 6.4 Usability Requirements

| ID | Requirement | Description |
|----|-------------|-------------|
| UX-01 | Responsive design | Mobile, tablet, desktop support |
| UX-02 | Dark mode support | System preference detection |
| UX-03 | Accessibility | WCAG 2.1 AA compliance |
| UX-04 | Error messages | User-friendly, actionable messages |
| UX-05 | Loading states | Skeleton loaders and spinners |

### 6.5 Reliability Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| REL-01 | Uptime SLA | 99.9% |
| REL-02 | Data backup | Daily automated backups |
| REL-03 | Disaster recovery | RPO: 1 hour, RTO: 4 hours |
| REL-04 | Error logging | Centralized logging system |

---

## 7. Multi-Tenancy Architecture

### 7.1 Tenant Isolation Model
PunchPlex uses a **shared database, shared schema** multi-tenant architecture with logical tenant isolation:

```
┌─────────────────────────────────────────────────────────┐
│                    PostgreSQL Database                   │
├─────────────────────────────────────────────────────────┤
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐    │
│  │Tenant A │  │Tenant B │  │Tenant C │  │Tenant D │    │
│  │(tenant_ │  │(tenant_ │  │(tenant_ │  │(tenant_ │    │
│  │  id=1)  │  │  id=2)  │  │  id=3)  │  │  id=4)  │    │
│  └─────────┘  └─────────┘  └─────────┘  └─────────┘    │
└─────────────────────────────────────────────────────────┘
```

### 7.2 Tenant Identification
- Each tenant has a unique **company code** for employee login
- Session stores **tenantId** after successful authentication
- All API endpoints filter data by session tenantId

### 7.3 Data Isolation Enforcement
- **Middleware Layer:** `requireTenant` middleware validates tenant context
- **Storage Layer:** All queries include `WHERE tenant_id = ?`
- **Index Optimization:** Composite indexes on (tenant_id, ...) columns
- **Test Coverage:** Isolation tests verify cross-tenant data protection

### 7.4 Super Admin Context
- Super Admin users have **null tenant_id**
- Access dedicated endpoints for tenant management
- Cannot access tenant-specific data directly

---

## 8. Success Metrics & KPIs

### 8.1 Business KPIs

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Customer Acquisition | 100 tenants/month | CRM tracking |
| Customer Retention | 90% annual retention | Subscription renewals |
| Revenue Growth | 20% QoQ | Financial reports |
| Time-to-Value | < 1 hour setup | Onboarding analytics |

### 8.2 Product KPIs

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Daily Active Users | 60% of registered employees | Usage analytics |
| Schedule Creation Time | < 10 minutes/week | In-app tracking |
| Clock-in Success Rate | > 99% | Error logging |
| Support Tickets | < 5/100 users/month | Help desk system |

### 8.3 Technical KPIs

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| API Uptime | 99.9% | Monitoring system |
| Average Response Time | < 200ms | APM tools |
| Error Rate | < 0.1% | Error tracking |
| Test Coverage | > 80% | CI/CD pipeline |

---

## 9. Regulatory & Compliance Considerations

### 9.1 Labor Law Compliance

| Region | Requirement | Implementation |
|--------|-------------|----------------|
| Global | Accurate time tracking | Timestamp with timezone |
| US | Overtime calculation (FLSA) | Weekly hour tracking |
| EU | Working Time Directive | Max weekly hours enforcement |
| California | Meal and rest break tracking | Break start/end recording |

### 9.2 Data Privacy

| Regulation | Requirement | Implementation |
|------------|-------------|----------------|
| GDPR | Data portability | Export functionality |
| GDPR | Right to deletion | Account deletion workflow |
| CCPA | Disclosure of data usage | Privacy policy |
| HIPAA | Protected health info | N/A (no health data stored) |

### 9.3 Security Standards

| Standard | Requirement | Implementation |
|----------|-------------|----------------|
| SOC 2 | Access controls | Role-based permissions |
| SOC 2 | Audit logging | Action logging system |
| PCI DSS | Payment data | Not stored (use payment processor) |

---

## 10. Assumptions & Constraints

### 10.1 Assumptions

| ID | Assumption | Impact if False |
|----|------------|-----------------|
| A-01 | Users have modern web browsers | UI compatibility issues |
| A-02 | Users have GPS-enabled devices | Geofencing disabled |
| A-03 | Users have internet connectivity | Offline mode required |
| A-04 | Biometric hardware available | Fall back to PIN/password |
| A-05 | PostgreSQL as database | Code refactoring needed |

### 10.2 Constraints

| ID | Constraint | Mitigation |
|----|------------|------------|
| C-01 | File size limit: 250 lines per file | Modular architecture |
| C-02 | No `any` types in TypeScript | Strict type definitions |
| C-03 | Service-controller pattern required | Separated business logic |
| C-04 | Comprehensive test coverage | Vitest for all modules |
| C-05 | Zod validation on all inputs | Consistent validation layer |

### 10.3 Dependencies

| ID | Dependency | Risk Level |
|----|------------|------------|
| D-01 | PostgreSQL database | Low |
| D-02 | Object storage for files | Medium |
| D-03 | WebAuthn browser support | Medium |
| D-04 | HTTPS for secure cookies | Low |

---

## 11. Glossary

| Term | Definition |
|------|------------|
| **Tenant** | A company/organization using PunchPlex as a customer |
| **Company Code** | Unique identifier for employees to access their company portal |
| **Skill Role** | A job capability or skill that employees can possess (e.g., Cashier, Cook) |
| **Staffing Plan** | Predefined staffing requirements for specific days and time periods |
| **Shift Template** | Reusable shift configuration with time and skill requirements |
| **WebAuthn** | Web Authentication standard for biometric/passwordless login |
| **Geofencing** | Location-based validation using GPS coordinates and radius |
| **Open Shift** | A scheduled shift not yet assigned to a specific employee |
| **Time Entry** | A record of an employee's clock in/out and break times |
| **Multi-tenancy** | Architecture allowing multiple customers to share one application instance |

---

## Document Approval

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Product Owner | _______________ | ___/___/2026 | _____________ |
| Technical Lead | _______________ | ___/___/2026 | _____________ |
| Business Stakeholder | _______________ | ___/___/2026 | _____________ |

---

**End of Business Requirements Document**
