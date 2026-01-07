# PRD-06: Settings & Integrations

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Settings & Integrations  
**Priority:** P2 - Important  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [Settings Categories](#4-settings-categories)
5. [Data Model](#5-data-model)
6. [API Specifications](#6-api-specifications)
7. [Edge Cases & Error Handling](#7-edge-cases--error-handling)
8. [Acceptance Criteria](#8-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the settings and integrations module covering tenant configuration, permission settings, object storage, skill role management, and location management.

### 1.2 Scope
- Tenant/Company settings
- Permission configurations
- Skill role management
- Location management
- Operating hours
- Object storage for files
- Future: Third-party integrations

### 1.3 User Roles Involved
| Role | Permissions |
|------|-------------|
| Super Admin | Manage all tenants |
| Tenant Admin | Full settings access for own tenant |
| Manager | Limited settings view |

---

## 2. User Stories

### 2.1 Company Settings Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SET-01 | As a Tenant Admin, I want to update my company name | P1 |
| US-SET-02 | As a Tenant Admin, I want to set the default weekly hour limit | P1 |
| US-SET-03 | As a Tenant Admin, I want to choose my company's currency | P1 |
| US-SET-04 | As a Tenant Admin, I want to control who can edit availability | P1 |

### 2.2 Location Management Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SET-05 | As a Tenant Admin, I want to add work locations | P1 |
| US-SET-06 | As a Tenant Admin, I want to set GPS coordinates for geofencing | P1 |
| US-SET-07 | As a Tenant Admin, I want to define operating hours per location | P1 |
| US-SET-08 | As a Tenant Admin, I want to set geofence radius per location | P2 |

### 2.3 Skill Role Management Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SET-09 | As a Tenant Admin, I want to create skill roles | P1 |
| US-SET-10 | As a Tenant Admin, I want to assign colors to skills | P1 |
| US-SET-11 | As a Tenant Admin, I want to set coverage targets per skill | P2 |
| US-SET-12 | As a Tenant Admin, I want to delete unused skill roles | P2 |

### 2.4 Super Admin Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SET-13 | As a Super Admin, I want to view all tenants | P1 |
| US-SET-14 | As a Super Admin, I want to create new tenants | P1 |
| US-SET-15 | As a Super Admin, I want to suspend/activate tenants | P1 |
| US-SET-16 | As a Super Admin, I want to see tenant usage statistics | P2 |

---

## 3. Functional Specifications

### 3.1 Settings Page (`/admin/settings`)

#### 3.1.1 Layout
- Sectioned card layout
- Each section is collapsible
- Save button per section or global save

#### 3.1.2 Sections
1. Company Information
2. Time & Attendance Settings
3. Permission Settings

### 3.2 Locations Page (`/admin/locations`)

#### 3.2.1 Location Card Layout
```
┌─────────────────────────────────────────────┐
│  📍 Main Store                          [Edit] │
│  123 Main Street, City, State 12345          │
│  Radius: 50m                                 │
│  ┌─────────────────────────────────────────┐ │
│  │ Mon: 9:00 AM - 9:00 PM                  │ │
│  │ Tue: 9:00 AM - 9:00 PM                  │ │
│  │ Wed: 9:00 AM - 9:00 PM                  │ │
│  │ Thu: 9:00 AM - 9:00 PM                  │ │
│  │ Fri: 9:00 AM - 10:00 PM                 │ │
│  │ Sat: 10:00 AM - 10:00 PM                │ │
│  │ Sun: Closed                              │ │
│  └─────────────────────────────────────────┘ │
└─────────────────────────────────────────────┘
```

#### 3.2.2 Add/Edit Location Dialog
**Fields:**
- Name (required)
- Address (optional)
- GPS Coordinates (latitude, longitude)
- Geofence Radius (meters, default 50)
- Operating Hours (per day of week)

### 3.3 Skill Roles Page (`/admin/skill-roles`)

#### 3.3.1 Skill Card Layout
```
┌─────────────────────────────────────────────┐
│  ● Cashier                              [Edit] │
│  Front counter and register operations        │
│  Coverage Target: 20% (or 5 employees)        │
│  Employees: 8 assigned                        │
└─────────────────────────────────────────────┘
```

#### 3.3.2 Add/Edit Skill Dialog
**Fields:**
- Name (required)
- Description (optional)
- Color (color picker)
- Coverage Target Mode (percentage or absolute)
- Coverage Target Value (number)

### 3.4 Super Admin Dashboard (`/super-admin`)

#### 3.4.1 Tenant List
- Table of all tenants
- Columns: Name, Company Code, Status, Created, Employees, Actions
- Actions: Edit, Suspend, Activate

#### 3.4.2 Create Tenant Dialog
**Fields:**
- Company Name (required)
- Company Code (auto-generated or custom)
- Admin Email (required)
- Admin Full Name (required)
- Admin Password (required)

---

## 4. Settings Categories

### 4.1 Company Information

| Setting | Description | Type | Default |
|---------|-------------|------|---------|
| Company Name | Display name | text | (from creation) |
| Company Code | Login identifier | text (readonly) | (auto-generated) |

### 4.2 Time & Attendance Settings

| Setting | Description | Type | Default |
|---------|-------------|------|---------|
| Default Weekly Hours Limit | Max hours per week | number | 40 |
| Currency | For labor cost reports | select | USD |
| Overtime Multiplier | Rate multiplier | number | 1.5 |
| Enforce Geofencing | Block punches outside radius | boolean | false |

### 4.3 Permission Settings

| Setting | Description | Type | Options |
|---------|-------------|------|---------|
| Availability Edit Permission | Who can edit availability | select | Admin Only, Admin + Manager, Admin + Manager + Employee |

### 4.4 Location Settings

| Setting | Description | Type | Default |
|---------|-------------|------|---------|
| Name | Location display name | text | (required) |
| Address | Street address | text | - |
| Latitude | GPS latitude | number | (required) |
| Longitude | GPS longitude | number | (required) |
| Radius | Geofence radius (meters) | number | 50 |

### 4.5 Location Operating Hours

| Setting | Description | Type |
|---------|-------------|------|
| Day of Week | Monday through Sunday | select |
| Is Open | Open on this day | boolean |
| Open Time | Opening time | time (HH:MM) |
| Close Time | Closing time | time (HH:MM) |

### 4.6 Skill Role Settings

| Setting | Description | Type | Default |
|---------|-------------|------|---------|
| Name | Skill display name | text | (required) |
| Description | Skill description | text | - |
| Color | Badge color | color | #6366f1 |
| Coverage Target Mode | How to measure target | select | percentage |
| Coverage Target Value | Target number | number | 20 |

---

## 5. Data Model

### 5.1 Tenants Table

```typescript
tenants = {
  id: varchar (PK, UUID),
  name: text,
  companyCode: text (unique),
  subscriptionStatus: enum ['active', 'trial', 'suspended', 'cancelled'],
  availabilityEditPermission: enum ['admin_only', 'admin_manager', 'admin_manager_employee'],
  defaultWeeklyHoursLimit: doublePrecision (default 40.0),
  currency: text (default 'USD'),
  createdAt: timestamp
}
```

### 5.2 Locations Table

```typescript
locations = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  name: text,
  address: text (nullable),
  latitude: doublePrecision,
  longitude: doublePrecision,
  radius: integer (default 50),
  createdAt: timestamp
}
```

### 5.3 Location Operating Hours Table

```typescript
locationOperatingHours = {
  id: varchar (PK, UUID),
  locationId: varchar (FK to locations),
  dayOfWeek: enum ['monday'..'sunday'],
  isOpen: boolean (default true),
  openTime: text (HH:MM, nullable),
  closeTime: text (HH:MM, nullable),
  createdAt: timestamp
}
```

### 5.4 Skill Roles Table

```typescript
skillRoles = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  name: text,
  description: text (nullable),
  color: text (default '#6366f1'),
  coverageTargetMode: text ['percentage', 'absolute'],
  coverageTargetValue: integer (default 20),
  createdAt: timestamp
}
```

### 5.5 Integrations Table (Future)

```typescript
integrations = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  providerName: text,
  apiKey: text (nullable, encrypted),
  configJson: text (nullable),
  createdAt: timestamp
}
```

---

## 6. API Specifications

### 6.1 Tenant Settings Endpoints

#### GET `/api/tenant`
Get current tenant settings

**Response (200):**
```json
{
  "id": "uuid",
  "name": "Acme Corporation",
  "companyCode": "ACME",
  "subscriptionStatus": "active",
  "availabilityEditPermission": "admin_only",
  "defaultWeeklyHoursLimit": 40,
  "currency": "USD",
  "createdAt": "2025-01-01T00:00:00Z"
}
```

---

#### PATCH `/api/tenant`
Update tenant settings

**Request:**
```json
{
  "name": "Acme Corp",
  "defaultWeeklyHoursLimit": 44,
  "currency": "EUR",
  "availabilityEditPermission": "admin_manager"
}
```

---

### 6.2 Location Endpoints

#### GET `/api/locations`
List all locations for tenant

**Response (200):**
```json
[
  {
    "id": "uuid",
    "tenantId": "tenant-uuid",
    "name": "Main Store",
    "address": "123 Main St",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "radius": 50,
    "operatingHours": [
      { "dayOfWeek": "monday", "isOpen": true, "openTime": "09:00", "closeTime": "21:00" }
    ]
  }
]
```

---

#### POST `/api/locations`
Create new location

**Request:**
```json
{
  "name": "Branch Office",
  "address": "456 Oak Ave",
  "latitude": 40.7580,
  "longitude": -73.9855,
  "radius": 75,
  "operatingHours": [
    { "dayOfWeek": "monday", "isOpen": true, "openTime": "09:00", "closeTime": "18:00" },
    { "dayOfWeek": "saturday", "isOpen": false }
  ]
}
```

---

#### PUT `/api/locations/:id`
Update location

---

#### DELETE `/api/locations/:id`
Delete location

**Errors:**
- 400: "Cannot delete location with active shifts"

---

#### PUT `/api/locations/:id/operating-hours`
Update location operating hours

**Request:**
```json
{
  "operatingHours": [
    { "dayOfWeek": "monday", "isOpen": true, "openTime": "09:00", "closeTime": "21:00" },
    { "dayOfWeek": "tuesday", "isOpen": true, "openTime": "09:00", "closeTime": "21:00" },
    { "dayOfWeek": "sunday", "isOpen": false }
  ]
}
```

---

### 6.3 Skill Role Endpoints

#### GET `/api/skill-roles`
List all skill roles for tenant

**Response (200):**
```json
[
  {
    "id": "uuid",
    "tenantId": "tenant-uuid",
    "name": "Cashier",
    "description": "Front counter service",
    "color": "#22c55e",
    "coverageTargetMode": "percentage",
    "coverageTargetValue": 30,
    "employeeCount": 8
  }
]
```

---

#### POST `/api/skill-roles`
Create skill role

**Request:**
```json
{
  "name": "Barista",
  "description": "Coffee preparation",
  "color": "#8b5cf6",
  "coverageTargetMode": "absolute",
  "coverageTargetValue": 3
}
```

---

#### PATCH `/api/skill-roles/:id`
Update skill role

---

#### DELETE `/api/skill-roles/:id`
Delete skill role

**Errors:**
- 400: "Cannot delete skill with assigned employees"

---

### 6.4 Super Admin Endpoints

#### GET `/api/tenants`
List all tenants (Super Admin only)

**Response (200):**
```json
[
  {
    "id": "uuid",
    "name": "Acme Corporation",
    "companyCode": "ACME",
    "subscriptionStatus": "active",
    "createdAt": "2025-01-01T00:00:00Z",
    "employeeCount": 45
  }
]
```

---

#### POST `/api/tenants`
Create new tenant (Super Admin only)

**Request:**
```json
{
  "name": "New Company",
  "companyCode": "NEWCO",
  "adminEmail": "admin@newco.com",
  "adminFullName": "Admin User",
  "adminPassword": "securepassword"
}
```

**Response (201):**
```json
{
  "tenant": {
    "id": "uuid",
    "name": "New Company",
    "companyCode": "NEWCO"
  },
  "adminUser": {
    "id": "uuid",
    "email": "admin@newco.com",
    "fullName": "Admin User"
  }
}
```

---

#### PATCH `/api/tenants/:id`
Update tenant (Super Admin only)

**Request:**
```json
{
  "subscriptionStatus": "suspended"
}
```

---

## 7. Edge Cases & Error Handling

### 7.1 Location Management Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Delete location with future shifts | 400 "Cannot delete location with scheduled shifts" |
| Delete location with assigned employees | Warning, remove assignments first |
| Invalid GPS coordinates | 400 "Invalid coordinates" |
| Negative radius | 400 "Radius must be positive" |

### 7.2 Skill Role Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Delete skill with assigned employees | 400 "Remove employee assignments first" |
| Duplicate skill name | 400 "Skill name already exists" |
| Delete skill used in staffing plan | Warning, update staffing plans |

### 7.3 Tenant Management Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Duplicate company code | 400 "Company code already in use" |
| Suspend tenant with active users | Users cannot login until reactivated |
| Delete tenant | Not allowed (use suspend instead) |

---

## 8. Acceptance Criteria

### 8.1 Company Settings
- [ ] Company name editable
- [ ] Weekly hour limit configurable
- [ ] Currency selectable
- [ ] Availability permissions configurable
- [ ] Changes save correctly

### 8.2 Location Management
- [ ] Locations listed with details
- [ ] Add new location with GPS
- [ ] Edit location information
- [ ] Set geofence radius
- [ ] Configure operating hours per day
- [ ] Delete location (with validation)

### 8.3 Skill Role Management
- [ ] Skill roles listed with employee counts
- [ ] Add new skill role
- [ ] Color picker works
- [ ] Coverage target modes work
- [ ] Delete skill (with validation)

### 8.4 Super Admin
- [ ] Tenant list displays all tenants
- [ ] Create new tenant with admin user
- [ ] Suspend/Activate tenant works
- [ ] Company code validation works

### 8.5 Object Storage
- [ ] Profile pictures upload
- [ ] Identity documents upload
- [ ] Files accessible via URLs
- [ ] Private files secured

---

**End of PRD-06: Settings & Integrations**
