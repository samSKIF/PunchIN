# PRD-02: Workforce Management

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Workforce Management (HR)  
**Priority:** P1 - Critical  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [User Flows](#4-user-flows)
5. [Data Model](#5-data-model)
6. [API Specifications](#6-api-specifications)
7. [Edge Cases & Error Handling](#7-edge-cases--error-handling)
8. [Acceptance Criteria](#8-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the workforce management module covering employee lifecycle management, skill role assignments, location assignments, and profile management.

### 1.2 Scope
- Employee CRUD operations
- Profile information management
- Skill role assignments
- Work location assignments
- Document management (profile pictures, identity documents)
- Employment settings (hourly rate, weekly limits)

### 1.3 User Roles Involved
| Role | Permissions |
|------|-------------|
| Tenant Admin | Full CRUD on all employees |
| Manager | Read employees, edit limited fields (based on managerViewScope) |
| Employee | View own profile, edit limited fields |

---

## 2. User Stories

### 2.1 Tenant Admin Stories

| ID | Story | Priority |
|----|-------|----------|
| US-WFM-01 | As a Tenant Admin, I want to add new employees so they can access the system | P1 |
| US-WFM-02 | As a Tenant Admin, I want to view all employees in my organization | P1 |
| US-WFM-03 | As a Tenant Admin, I want to edit employee information | P1 |
| US-WFM-04 | As a Tenant Admin, I want to deactivate employees who leave | P1 |
| US-WFM-05 | As a Tenant Admin, I want to assign skill roles to employees | P1 |
| US-WFM-06 | As a Tenant Admin, I want to assign work locations to employees | P1 |
| US-WFM-07 | As a Tenant Admin, I want to regenerate an employee's PIN | P1 |
| US-WFM-08 | As a Tenant Admin, I want to upload employee profile pictures | P2 |
| US-WFM-09 | As a Tenant Admin, I want to store identity documents | P2 |
| US-WFM-10 | As a Tenant Admin, I want to set hourly rates for employees | P1 |
| US-WFM-11 | As a Tenant Admin, I want to set weekly hour limits per employee | P1 |

### 2.2 Manager Stories

| ID | Story | Priority |
|----|-------|----------|
| US-WFM-12 | As a Manager, I want to view employee profiles in my scope | P1 |
| US-WFM-13 | As a Manager, I want to see employee skills for scheduling | P1 |
| US-WFM-14 | As a Manager, I want to see employee availability | P1 |

### 2.3 Employee Stories

| ID | Story | Priority |
|----|-------|----------|
| US-WFM-15 | As an Employee, I want to view my profile information | P1 |
| US-WFM-16 | As an Employee, I want to see my assigned skills | P1 |
| US-WFM-17 | As an Employee, I want to see my assigned locations | P1 |

---

## 3. Functional Specifications

### 3.1 Employee List View

#### 3.1.1 Team Page (`/admin/team`)
- Paginated table of employees
- Columns: Name, Role, Job Title, Status, Actions
- Filters: Role, Status (active/inactive)
- Search by name or username
- Bulk actions: Export, Activate/Deactivate
- Quick actions: Edit, View Profile, Deactivate

#### 3.1.2 Employee Data Display
- Full name with avatar
- Username
- Role badge (Tenant Admin, Manager, Employee)
- Job title
- Status indicator (Active/Inactive)
- Skill badges (up to 3 visible, "+N more")
- Location count

### 3.2 Employee Creation

#### 3.2.1 Create Employee Dialog
**Required Fields:**
- Full Name
- Username (unique within tenant)
- Role (Employee, Manager)

**Optional Fields:**
- Email
- Phone
- Job Title
- Hiring Date
- Hourly Rate
- Skill Roles (multi-select)
- Work Locations (multi-select)

**Auto-generated:**
- 4-digit PIN (displayed once after creation)
- UUID for employee ID

### 3.3 Employee Profile Page (`/admin/employees/:id`)

#### 3.3.1 Profile Header
- Large avatar with upload option
- Full name and job title
- Role badge
- Status indicator
- Edit button

#### 3.3.2 Profile Sections
1. **Personal Information**
   - Full Name, Username, Email, Phone
   
2. **Employment Details**
   - Role, Job Title, Hiring Date
   - Hourly Rate, Max Weekly Hours
   - Use Company Weekly Limit toggle
   
3. **Skills & Locations**
   - Assigned skill roles with color badges
   - Assigned work locations with addresses
   
4. **Identity Documents**
   - Document type (Passport, National ID, Other)
   - Document number
   - Uploaded document image

5. **Authentication**
   - PIN status (masked)
   - WebAuthn credentials list
   - Regenerate PIN button

### 3.4 Edit Employee Dialog

#### 3.4.1 Tabbed Interface
- **Tab 1: Role & Status**
  - Role selector
  - Job Title
  - Manager View Scope (for managers)
  
- **Tab 2: Personal Info**
  - Full Name, Email, Phone
  - Hiring Date
  
- **Tab 3: Compensation**
  - Hourly Rate
  - Max Weekly Hours
  - Use Company Weekly Limit toggle
  
- **Tab 4: Skills**
  - Multi-select checkbox list
  - Add/remove skill assignments
  
- **Tab 5: Locations**
  - Multi-select checkbox list
  - Add/remove location assignments

### 3.5 Skill Role Management

#### 3.5.1 Assignment Logic
- Employees can have multiple skill roles
- Skills determine scheduling eligibility
- Junction table tracks assignments

#### 3.5.2 Skill Display
- Color-coded badges
- Visible on employee cards and profiles
- Used in scheduler filters

### 3.6 Location Assignment

#### 3.6.1 Assignment Logic
- Employees can be assigned to multiple locations
- Location assignment restricts where employee can be scheduled
- Enforced during shift creation/editing

#### 3.6.2 Location Display
- Location name and address
- Visible on employee profile
- Used in scheduler validation

### 3.7 Document Management

#### 3.7.1 Profile Pictures
- Upload via file picker
- Stored in object storage
- Public URL stored in user record
- Displayed in avatar components

#### 3.7.2 Identity Documents
- Supported types: Passport, National ID, Other
- Document number (text field)
- Document image upload
- Stored in object storage (private directory)

---

## 4. User Flows

### 4.1 Create New Employee

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Team Page  │     │  Create     │     │  Fill Form  │     │  Show PIN   │
│  Click Add  │────>│  Dialog     │────>│  & Submit   │────>│  Copy to    │
│             │     │  Opens      │     │             │     │  Clipboard  │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

**Steps:**
1. Tenant Admin clicks "Add Employee" on Team page
2. Create Employee dialog opens
3. Fill in required fields (name, username, role)
4. Optionally add skills, locations, other details
5. Click "Create Employee"
6. System generates PIN and creates employee
7. PIN displayed for admin to share with employee
8. Dialog closes, team list refreshes

### 4.2 Edit Employee Profile

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Click      │     │  Edit       │     │  Modify     │     │  Save &     │
│  Edit on    │────>│  Dialog     │────>│  Fields in  │────>│  Close      │
│  Profile    │     │  Opens      │     │  Tabs       │     │  Dialog     │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### 4.3 Assign Skills to Employee

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Open Edit  │     │  Go to      │     │  Select/    │
│  Dialog     │────>│  Skills     │────>│  Deselect   │
│             │     │  Tab        │     │  & Save     │
└─────────────┘     └─────────────┘     └─────────────┘
```

### 4.4 Regenerate Employee PIN

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Open       │     │  Click      │     │  New PIN    │
│  Profile    │────>│  Regenerate │────>│  Displayed  │
│  Page       │     │  PIN        │     │  (Copy)     │
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## 5. Data Model

### 5.1 Users Table (Extended)

```typescript
users = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  username: text,
  fullName: text,
  email: text (nullable),
  phone: text (nullable),
  passwordHash: text (nullable),
  pinHash: text (nullable),
  role: enum ['super_admin', 'tenant_admin', 'manager', 'employee'],
  isActive: boolean,
  jobTitle: text (nullable),
  hourlyRate: doublePrecision (nullable),
  maxWeeklyHours: doublePrecision (nullable),
  useCompanyWeeklyLimit: boolean (default true),
  overtimeAllowed: boolean (default false),
  canEditOwnTimesheets: boolean (default false),
  canManageSchedules: boolean (default false),
  hiringDate: timestamp (nullable),
  profilePictureUrl: text (nullable),
  identityDocumentType: enum ['PASSPORT', 'NATIONAL_ID', 'OTHER'] (nullable),
  identityDocumentNumber: text (nullable),
  identityDocumentUrl: text (nullable),
  managerViewScope: enum ['OWN_TEAM', 'ALL_EMPLOYEES'] (nullable),
  createdAt: timestamp
}

Indexes:
- users_tenant_id_idx (tenantId)
- users_tenant_role_idx (tenantId, role)
- users_tenant_active_idx (tenantId, isActive)
- users_tenant_username_idx (tenantId, username) UNIQUE
```

### 5.2 Skill Roles Table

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

### 5.3 User Skill Roles Junction Table

```typescript
userSkillRoles = {
  id: varchar (PK, UUID),
  userId: varchar (FK to users),
  skillRoleId: varchar (FK to skillRoles),
  createdAt: timestamp
}

Indexes:
- user_skill_roles_user_idx (userId)
- user_skill_roles_skill_idx (skillRoleId)
- user_skill_roles_unique_idx (userId, skillRoleId) UNIQUE
```

### 5.4 User Locations Junction Table

```typescript
userLocations = {
  id: varchar (PK, UUID),
  userId: varchar (FK to users),
  locationId: varchar (FK to locations),
  createdAt: timestamp
}

Indexes:
- user_locations_user_idx (userId)
- user_locations_location_idx (locationId)
- user_locations_unique_idx (userId, locationId) UNIQUE
```

---

## 6. API Specifications

### 6.1 Employee CRUD Endpoints

#### GET `/api/employees`
List all employees for tenant

**Query Parameters:**
- `role`: Filter by role
- `isActive`: Filter by active status
- `search`: Search by name/username

**Response (200):**
```json
[
  {
    "id": "uuid",
    "tenantId": "tenant-uuid",
    "username": "jsmith",
    "fullName": "John Smith",
    "email": "john@company.com",
    "role": "employee",
    "isActive": true,
    "jobTitle": "Cashier",
    "hourlyRate": 15.50,
    "profilePictureUrl": "https://storage.../avatar.jpg",
    "createdAt": "2025-01-01T00:00:00Z"
  }
]
```

---

#### GET `/api/employees/:id`
Get single employee by ID

**Response (200):**
```json
{
  "id": "uuid",
  "tenantId": "tenant-uuid",
  "username": "jsmith",
  "fullName": "John Smith",
  "email": "john@company.com",
  "phone": "+1234567890",
  "role": "employee",
  "isActive": true,
  "jobTitle": "Cashier",
  "hourlyRate": 15.50,
  "maxWeeklyHours": 40,
  "useCompanyWeeklyLimit": true,
  "hiringDate": "2024-06-15T00:00:00Z",
  "profilePictureUrl": "https://storage.../avatar.jpg",
  "identityDocumentType": "PASSPORT",
  "identityDocumentNumber": "AB123456",
  "identityDocumentUrl": "https://storage.../doc.jpg",
  "createdAt": "2025-01-01T00:00:00Z"
}
```

**Errors:**
- 404: Employee not found
- 403: Access denied (different tenant)

---

#### POST `/api/employees`
Create new employee

**Request:**
```json
{
  "fullName": "John Smith",
  "username": "jsmith",
  "role": "employee",
  "email": "john@company.com",
  "phone": "+1234567890",
  "jobTitle": "Cashier",
  "hourlyRate": 15.50,
  "hiringDate": "2024-06-15",
  "skillRoleIds": ["skill-uuid-1", "skill-uuid-2"],
  "locationIds": ["location-uuid-1"]
}
```

**Response (201):**
```json
{
  "employee": {
    "id": "new-uuid",
    "fullName": "John Smith",
    ...
  },
  "generatedPin": "1234"
}
```

**Errors:**
- 400: Validation error
- 400: Username already exists

---

#### PATCH `/api/employees/:id`
Update employee

**Request:**
```json
{
  "fullName": "John A. Smith",
  "jobTitle": "Senior Cashier",
  "hourlyRate": 17.00
}
```

**Response (200):**
```json
{
  "id": "uuid",
  "fullName": "John A. Smith",
  "jobTitle": "Senior Cashier",
  "hourlyRate": 17.00,
  ...
}
```

**Special Operations:**
```json
{
  "regeneratePin": true
}
```
Returns new PIN in response.

---

#### DELETE `/api/employees/:id`
Deactivate employee (soft delete)

**Response (200):**
```json
{
  "success": true
}
```

---

### 6.2 Skill Role Endpoints

#### GET `/api/employees/:id/skill-roles`
Get employee's assigned skill roles

**Response (200):**
```json
[
  {
    "id": "skill-uuid",
    "name": "Cashier",
    "description": "Front counter service",
    "color": "#22c55e"
  }
]
```

---

#### PUT `/api/employees/:id/skill-roles`
Replace employee's skill role assignments

**Request:**
```json
{
  "skillRoleIds": ["skill-uuid-1", "skill-uuid-2"]
}
```

**Response (200):**
```json
{
  "success": true,
  "skillRoles": [...]
}
```

---

### 6.3 Location Assignment Endpoints

#### GET `/api/employees/:id/locations`
Get employee's assigned locations

**Response (200):**
```json
[
  {
    "id": "uuid",
    "locationId": "location-uuid",
    "locationName": "Main Store",
    "locationAddress": "123 Main St"
  }
]
```

---

#### PUT `/api/employees/:id/locations`
Replace employee's location assignments

**Request:**
```json
{
  "locationIds": ["location-uuid-1", "location-uuid-2"]
}
```

**Response (200):**
```json
{
  "success": true,
  "locations": [...]
}
```

---

## 7. Edge Cases & Error Handling

### 7.1 Employee Management Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Duplicate username in same tenant | 400 "Username already exists" |
| Duplicate username in different tenant | Allowed (tenant-scoped uniqueness) |
| Delete last Tenant Admin | 400 "Cannot delete the only admin" |
| Deactivate employee with future shifts | Warning, proceed with confirmation |
| Edit inactive employee | Allowed |
| View employee from different tenant | 404 "Employee not found" |

### 7.2 Skill Assignment Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Assign deleted skill role | 400 "Skill role not found" |
| Remove all skills | Allowed (empty array) |
| Duplicate skill assignment | Ignored (no error) |

### 7.3 Location Assignment Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Assign deleted location | 400 "Location not found" |
| Remove all locations | Allowed (empty array) |
| Employee has shifts at removed location | Warning, existing shifts remain |

---

## 8. Acceptance Criteria

### 8.1 Employee List
- [ ] Displays all employees for current tenant
- [ ] Filters by role and status work correctly
- [ ] Search finds employees by name or username
- [ ] Pagination handles large employee lists
- [ ] Quick actions (edit, view, deactivate) work

### 8.2 Create Employee
- [ ] Required fields validated (name, username, role)
- [ ] Username uniqueness enforced per tenant
- [ ] PIN auto-generated and displayed once
- [ ] Skills and locations assignable during creation
- [ ] New employee appears in list immediately

### 8.3 Edit Employee
- [ ] All fields editable by Tenant Admin
- [ ] Tabbed interface organizes information
- [ ] Skill role changes saved correctly
- [ ] Location changes saved correctly
- [ ] Changes reflected immediately

### 8.4 Employee Profile
- [ ] Displays all employee information
- [ ] Profile picture shown or default avatar
- [ ] Skills displayed as colored badges
- [ ] Locations listed with addresses
- [ ] Regenerate PIN works and shows new PIN

### 8.5 Document Upload
- [ ] Profile picture upload works
- [ ] Identity document upload works
- [ ] Files stored in object storage
- [ ] URLs saved to user record

---

**End of PRD-02: Workforce Management**
