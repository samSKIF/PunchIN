# PRD-03: Scheduling

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Scheduling  
**Priority:** P1 - Critical  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [User Flows](#4-user-flows)
5. [Data Model](#5-data-model)
6. [API Specifications](#6-api-specifications)
7. [Validation Rules](#7-validation-rules)
8. [Edge Cases & Error Handling](#8-edge-cases--error-handling)
9. [Acceptance Criteria](#9-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the scheduling module covering shift creation, visual scheduler, shift templates, staffing plans, and employee availability management.

### 1.2 Scope
- Visual drag-and-drop scheduler
- Dual view modes (By Employee, By Skill)
- Shift templates with skill requirements
- Staffing plans for daily coverage
- Employee availability management
- Shift conflict detection

### 1.3 User Roles Involved
| Role | Permissions |
|------|-------------|
| Tenant Admin | Full scheduling access, template management |
| Manager | Schedule creation/editing within scope |
| Employee | View own schedule, manage own availability |

---

## 2. User Stories

### 2.1 Scheduling Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SCH-01 | As a Tenant Admin, I want to view all employee schedules in a weekly calendar | P1 |
| US-SCH-02 | As a Tenant Admin, I want to create shifts by dragging on the calendar | P1 |
| US-SCH-03 | As a Tenant Admin, I want to view schedules grouped by skill role | P1 |
| US-SCH-04 | As a Tenant Admin, I want to filter schedules by location | P1 |
| US-SCH-05 | As a Tenant Admin, I want to assign employees to shifts | P1 |
| US-SCH-06 | As a Tenant Admin, I want to create open (unassigned) shifts | P2 |
| US-SCH-07 | As a Tenant Admin, I want to duplicate shifts to other days | P2 |
| US-SCH-08 | As a Tenant Admin, I want to see shift conflicts highlighted | P1 |

### 2.2 Shift Template Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SCH-09 | As a Tenant Admin, I want to create reusable shift templates | P2 |
| US-SCH-10 | As a Tenant Admin, I want templates to include skill requirements | P2 |
| US-SCH-11 | As a Tenant Admin, I want to apply templates when creating shifts | P2 |
| US-SCH-12 | As a Tenant Admin, I want to set which days templates apply to | P2 |

### 2.3 Staffing Plan Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SCH-13 | As a Tenant Admin, I want to define daily staffing requirements | P1 |
| US-SCH-14 | As a Tenant Admin, I want to specify required count per skill role | P1 |
| US-SCH-15 | As a Tenant Admin, I want to set time blocks for requirements | P1 |
| US-SCH-16 | As a Tenant Admin, I want to see staffing vs actual coverage | P2 |

### 2.4 Availability Stories

| ID | Story | Priority |
|----|-------|----------|
| US-SCH-17 | As an Employee, I want to set my weekly availability | P1 |
| US-SCH-18 | As a Tenant Admin, I want to view employee availability when scheduling | P1 |
| US-SCH-19 | As a Tenant Admin, I want to be warned when scheduling outside availability | P1 |

---

## 3. Functional Specifications

### 3.1 Visual Scheduler (`/admin/scheduler`)

#### 3.1.1 Calendar Layout
- **Weekly view** with 7 day columns
- **Navigation**: Previous/Next week buttons, "Today" button
- **Date header** showing week date range
- **Row-based layout**: Each row represents an employee or skill

#### 3.1.2 View Modes
**By Employee View:**
- Rows = Employees (sorted alphabetically)
- Columns = Days of week
- Each cell shows shifts for that employee on that day
- Employee avatar and name in row header

**By Skill View:**
- Rows = Skill Roles (sorted by name)
- Columns = Days of week
- Each cell shows shifts for employees with that skill
- Skill color indicator in row header

#### 3.1.3 Shift Display
- Color-coded by skill role or status
- Time range displayed (e.g., "9:00 AM - 5:00 PM")
- Employee name (if assigned)
- Location indicator
- Click to edit/view details

#### 3.1.4 Filters
- **Location filter**: Dropdown to filter by work location
- **Employee search**: Quick search by name
- **Skill filter**: Show only specific skills (in skill view)

### 3.2 Shift Creation

#### 3.2.1 Create Shift Dialog
**Fields:**
- Date (pre-filled from click location)
- Start Time (time picker)
- End Time (time picker)
- Location (dropdown)
- Skill Role (dropdown, optional)
- Employee (dropdown, optional - null = open shift)
- Notes (text area)

**Validation:**
- End time must be after start time
- If employee selected, must have selected skill
- If employee selected, must be assigned to selected location
- Check for overlapping shifts

#### 3.2.2 Drag-and-Drop Creation
- Click and drag on empty cell to create shift
- Drag existing shift to move it
- Drag edge of shift to resize

### 3.3 Shift Editing

#### 3.3.1 Edit Shift Dialog
- All creation fields editable
- Additional options:
  - Delete shift
  - Duplicate shift
  - Publish/Unpublish

#### 3.3.2 Duplicate Shift Dialog
**Options:**
- Target days (multi-select checkboxes)
- Target time (same time or specify new)
- Target location (same or different)
- Apply to current week or next N weeks

### 3.4 Shift Templates

#### 3.4.1 Template Management (`/admin/shift-settings`)
**Template Fields:**
- Name (unique per tenant)
- Start Time (HH:MM format)
- End Time (HH:MM format)
- Days of Week (checkboxes)
- Location (optional)
- Color
- Active/Inactive toggle

#### 3.4.2 Template Requirements
- Skill Role (dropdown)
- Required Count (number of employees)
- Priority (1=Critical, 2=Important, 3=Nice-to-have)

### 3.5 Staffing Plans (`/admin/staffing-plan`)

#### 3.5.1 Staffing Plan View
- **Row-based display**: Each row = time block at location
- **Grouped by**: Day of week, then location, then time
- **Shows**: Skill requirements for each time block

#### 3.5.2 Staffing Requirement
**Fields:**
- Day of Week
- Location
- Start Time - End Time
- Skill Role
- Required Count
- Priority

#### 3.5.3 Shift Grouping Concept
A "Shift" in staffing context = one time block containing ALL skill requirements
- Group by: startTime + endTime + locationId
- Display: Single card showing all skills needed in that block

### 3.6 Employee Availability

#### 3.6.1 Availability Page (`/admin/availability`)
- Grid view: Rows = Employees, Columns = Days
- Each cell shows availability status
- Click to edit individual availability

#### 3.6.2 Availability Settings
**Per Day:**
- Available/Unavailable toggle
- Start Time (if available)
- End Time (if available)

**Permission Control:**
- Admin Only: Only admins can edit
- Admin + Manager: Managers can also edit
- Admin + Manager + Employee: Employees can self-manage

### 3.7 Open Shifts

#### 3.7.1 Concept
- Shift without assigned employee (userId = null)
- Displayed differently (outline style, "Open" label)
- Can be claimed or assigned later

---

## 4. User Flows

### 4.1 Create Shift via Calendar

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Click on   │     │  Create     │     │  Fill       │     │  Shift      │
│  Empty Cell │────>│  Dialog     │────>│  Details    │────>│  Appears    │
│  on Calendar│     │  Opens      │     │  & Submit   │     │  on Calendar│
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### 4.2 Edit Existing Shift

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Click on   │     │  Edit       │     │  Save or    │
│  Shift Card │────>│  Dialog     │────>│  Delete     │
│             │     │  Opens      │     │             │
└─────────────┘     └─────────────┘     └─────────────┘
```

### 4.3 Duplicate Shift to Multiple Days

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Click Shift│     │  Click      │     │  Select     │     │  Shifts     │
│  to Open    │────>│  Duplicate  │────>│  Target     │────>│  Created    │
│  Edit Dialog│     │  Button     │     │  Days       │     │             │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

### 4.4 Create Staffing Plan

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Staffing   │     │  Add        │     │  Fill       │
│  Plan Page  │────>│  Requirement│────>│  Day/Time/  │
│  Click Add  │     │  Dialog     │     │  Skill/Count│
└─────────────┘     └─────────────┘     └─────────────┘
```

### 4.5 Set Employee Availability

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Availability│    │  Click on   │     │  Set Hours  │
│  Page        │───>│  Day Cell   │────>│  or Mark    │
│              │    │             │     │  Unavailable│
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## 5. Data Model

### 5.1 Schedules Table

```typescript
schedules = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  userId: varchar (FK to users, nullable - null = open shift),
  startTime: timestamp,
  endTime: timestamp,
  locationId: varchar (FK to locations, nullable),
  skillRoleId: varchar (FK to skillRoles, nullable),
  notes: text (nullable),
  isPublished: boolean (default false),
  createdAt: timestamp
}

Indexes:
- schedules_tenant_idx (tenantId)
- schedules_user_idx (userId)
- schedules_location_idx (locationId)
- schedules_start_time_idx (startTime)
- schedules_tenant_location_idx (tenantId, locationId)
- schedules_tenant_published_idx (tenantId, isPublished)
```

### 5.2 Shift Templates Table

```typescript
shiftTemplates = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  name: text (unique per tenant),
  startTime: text (HH:MM format),
  endTime: text (HH:MM format),
  daysOfWeek: text[] (array of day names, nullable = all days),
  locationId: varchar (FK to locations, nullable),
  color: text (default '#6366f1'),
  isActive: boolean (default true),
  createdAt: timestamp
}
```

### 5.3 Shift Template Requirements Table

```typescript
shiftTemplateRequirements = {
  id: varchar (PK, UUID),
  templateId: varchar (FK to shiftTemplates),
  skillRoleId: varchar (FK to skillRoles),
  requiredCount: integer (default 1),
  priority: integer (1-3, default 1),
  createdAt: timestamp
}
```

### 5.4 Staffing Plans Table

```typescript
staffingPlans = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  name: text,
  locationId: varchar (FK to locations, nullable),
  dayOfWeek: enum ['monday'..'sunday'],
  skillRoleId: varchar (FK to skillRoles),
  requiredCount: integer (default 1),
  startTime: text (HH:MM format),
  endTime: text (HH:MM format),
  priority: integer (1-3, default 1),
  isActive: boolean (default true),
  createdAt: timestamp
}
```

### 5.5 Employee Availability Table

```typescript
employeeAvailability = {
  id: varchar (PK, UUID),
  userId: varchar (FK to users),
  dayOfWeek: enum ['monday'..'sunday'],
  isAvailable: boolean (default true),
  startTime: text (HH:MM format, nullable),
  endTime: text (HH:MM format, nullable),
  createdAt: timestamp
}
```

---

## 6. API Specifications

### 6.1 Schedule Endpoints

#### GET `/api/schedules`
List schedules with filters

**Query Parameters:**
- `startDate`: Start of date range (ISO date)
- `endDate`: End of date range (ISO date)
- `locationId`: Filter by location
- `userId`: Filter by employee
- `skillRoleId`: Filter by skill

**Response (200):**
```json
[
  {
    "id": "uuid",
    "tenantId": "tenant-uuid",
    "userId": "user-uuid",
    "userName": "John Smith",
    "startTime": "2025-01-15T09:00:00Z",
    "endTime": "2025-01-15T17:00:00Z",
    "locationId": "location-uuid",
    "locationName": "Main Store",
    "skillRoleId": "skill-uuid",
    "skillRoleName": "Cashier",
    "skillRoleColor": "#22c55e",
    "notes": null,
    "isPublished": true
  }
]
```

---

#### POST `/api/schedules`
Create new shift

**Request:**
```json
{
  "userId": "user-uuid",
  "startTime": "2025-01-15T09:00:00Z",
  "endTime": "2025-01-15T17:00:00Z",
  "locationId": "location-uuid",
  "skillRoleId": "skill-uuid",
  "notes": "Opening shift"
}
```

**Response (201):**
```json
{
  "id": "new-uuid",
  ...
}
```

**Errors:**
- 400: Validation error
- 400: "Employee not assigned to this location"
- 400: "Employee does not have required skill"
- 400: "Shift overlaps with existing shift"

---

#### PATCH `/api/schedules/:id`
Update shift

**Request:**
```json
{
  "userId": "new-user-uuid",
  "startTime": "2025-01-15T10:00:00Z"
}
```

---

#### DELETE `/api/schedules/:id`
Delete shift

**Response (200):**
```json
{
  "success": true
}
```

---

#### POST `/api/schedules/duplicate`
Duplicate shift to multiple days

**Request:**
```json
{
  "sourceShiftId": "uuid",
  "targetDays": ["2025-01-16", "2025-01-17", "2025-01-18"],
  "targetLocationId": "location-uuid",
  "startTime": "09:00",
  "endTime": "17:00"
}
```

---

### 6.2 Shift Template Endpoints

#### GET `/api/shift-templates`
List all templates for tenant

#### POST `/api/shift-templates`
Create template with requirements

**Request:**
```json
{
  "name": "Morning Shift",
  "startTime": "09:00",
  "endTime": "14:00",
  "daysOfWeek": ["monday", "tuesday", "wednesday", "thursday", "friday"],
  "locationId": "location-uuid",
  "color": "#22c55e",
  "requirements": [
    { "skillRoleId": "skill-uuid-1", "requiredCount": 2, "priority": 1 },
    { "skillRoleId": "skill-uuid-2", "requiredCount": 1, "priority": 2 }
  ]
}
```

---

### 6.3 Staffing Plan Endpoints

#### GET `/api/staffing-plans`
List staffing plans

**Query Parameters:**
- `dayOfWeek`: Filter by day
- `locationId`: Filter by location

#### POST `/api/staffing-plans`
Create staffing requirement

#### PUT `/api/staffing-plans/:id`
Update staffing requirement

#### DELETE `/api/staffing-plans/:id`
Delete staffing requirement

---

### 6.4 Availability Endpoints

#### GET `/api/employees/:id/availability`
Get employee's weekly availability

**Response (200):**
```json
[
  { "dayOfWeek": "monday", "isAvailable": true, "startTime": "09:00", "endTime": "17:00" },
  { "dayOfWeek": "tuesday", "isAvailable": true, "startTime": "09:00", "endTime": "17:00" },
  { "dayOfWeek": "wednesday", "isAvailable": false, "startTime": null, "endTime": null }
]
```

#### PUT `/api/employees/:id/availability`
Update employee's availability

---

## 7. Validation Rules

### 7.1 Shift Validation

| Rule | Error Message |
|------|---------------|
| End time after start time | "End time must be after start time" |
| No past shifts | "Cannot create shifts in the past" |
| Employee has skill | "Employee does not have required skill" |
| Employee assigned to location | "Employee is not assigned to this location" |
| No overlapping shifts | "Shift overlaps with existing shift for this employee" |

### 7.2 Availability Validation

| Rule | Error Message |
|------|---------------|
| Shift within availability hours | "Shift is outside employee's available hours" |
| Employee available on day | "Employee is not available on {day}" |

### 7.3 Template Validation

| Rule | Error Message |
|------|---------------|
| Unique name per tenant | "Template name already exists" |
| Valid time format | "Invalid time format" |
| At least one requirement | "Template must have at least one skill requirement" |

---

## 8. Edge Cases & Error Handling

### 8.1 Scheduling Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Create shift for inactive employee | 400 "Employee is not active" |
| Assign to deleted location | 400 "Location not found" |
| Assign skill not in employee's skills | 400 "Employee does not have required skill" |
| Move shift to unavailable day | Warning, allow with confirmation |
| Delete employee with future shifts | Shifts become open (userId = null) |

### 8.2 Drag-and-Drop Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Drop on different employee row | Reassign shift to new employee |
| Drop on different day | Move shift to new date |
| Drop on cell with existing shift | Show conflict warning |
| Drag to resize below minimum | Enforce minimum shift duration |

---

## 9. Acceptance Criteria

### 9.1 Visual Scheduler
- [ ] Weekly calendar displays correctly
- [ ] Week navigation works (prev/next/today)
- [ ] By Employee view shows employee rows
- [ ] By Skill view shows skill role rows
- [ ] Location filter updates displayed shifts
- [ ] Shift cards show time, employee, skill

### 9.2 Shift Creation
- [ ] Click on calendar opens create dialog
- [ ] All fields validate correctly
- [ ] Location assignment enforced
- [ ] Skill assignment enforced
- [ ] Overlap detection works
- [ ] New shift appears immediately

### 9.3 Shift Editing
- [ ] Click on shift opens edit dialog
- [ ] All fields editable
- [ ] Delete removes shift
- [ ] Duplicate creates copies correctly

### 9.4 Shift Templates
- [ ] Templates listed on settings page
- [ ] Create template with requirements
- [ ] Templates apply when creating shifts
- [ ] Day restrictions enforced

### 9.5 Staffing Plans
- [ ] View staffing requirements by day
- [ ] Create requirements with skill counts
- [ ] Group requirements by time block
- [ ] Visual indicator of coverage status

### 9.6 Availability
- [ ] View all employee availability
- [ ] Edit individual availability
- [ ] Availability conflicts shown on scheduler
- [ ] Permission controls work

---

**End of PRD-03: Scheduling**
