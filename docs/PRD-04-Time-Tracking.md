# PRD-04: Time Tracking

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Time Tracking  
**Priority:** P1 - Critical  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [User Flows](#4-user-flows)
5. [Data Model](#5-data-model)
6. [API Specifications](#6-api-specifications)
7. [Geofencing Logic](#7-geofencing-logic)
8. [Edge Cases & Error Handling](#8-edge-cases--error-handling)
9. [Acceptance Criteria](#9-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the time tracking module covering clock in/out functionality, break tracking, GPS location capture, and geofencing validation.

### 1.2 Scope
- Employee clock in/out
- Break start/end tracking
- GPS location capture
- Geofencing validation
- Time entry status display
- Today's schedule display

### 1.3 User Roles Involved
| Role | Permissions |
|------|-------------|
| Tenant Admin | View all time entries, edit entries |
| Manager | View team time entries |
| Employee | Clock in/out, manage own breaks |

---

## 2. User Stories

### 2.1 Employee Stories

| ID | Story | Priority |
|----|-------|----------|
| US-TIME-01 | As an Employee, I want to clock in to start my shift | P1 |
| US-TIME-02 | As an Employee, I want to clock out to end my shift | P1 |
| US-TIME-03 | As an Employee, I want to start a break during my shift | P1 |
| US-TIME-04 | As an Employee, I want to end my break and resume work | P1 |
| US-TIME-05 | As an Employee, I want to see my current clock status | P1 |
| US-TIME-06 | As an Employee, I want to see my scheduled shifts for today | P1 |
| US-TIME-07 | As an Employee, I want to see my total hours worked today | P2 |

### 2.2 Tenant Admin Stories

| ID | Story | Priority |
|----|-------|----------|
| US-TIME-08 | As a Tenant Admin, I want to view all employee time entries | P1 |
| US-TIME-09 | As a Tenant Admin, I want to filter time entries by date range | P1 |
| US-TIME-10 | As a Tenant Admin, I want to see which employees are currently clocked in | P1 |
| US-TIME-11 | As a Tenant Admin, I want to edit time entries for corrections | P2 |
| US-TIME-12 | As a Tenant Admin, I want to see punch locations on a map | P2 |

---

## 3. Functional Specifications

### 3.1 Employee Punch Page (`/punch`)

#### 3.1.1 Layout
- Large clock display with current time
- Current status indicator (Clocked Out, Clocked In, On Break)
- Primary action button (Clock In, Clock Out, Start Break, End Break)
- Today's schedule section
- Summary of hours worked today

#### 3.1.2 Status Display States

**State: Clocked Out**
```
┌─────────────────────────────────┐
│         Current Time            │
│           10:32 AM              │
│                                 │
│     Status: Clocked Out         │
│                                 │
│   ┌───────────────────────┐     │
│   │      CLOCK IN         │     │
│   └───────────────────────┘     │
│                                 │
│   Today's Shifts:               │
│   9:00 AM - 5:00 PM @ Main      │
└─────────────────────────────────┘
```

**State: Clocked In**
```
┌─────────────────────────────────┐
│         Current Time            │
│           10:32 AM              │
│                                 │
│     Status: Clocked In          │
│     Since: 9:00 AM              │
│     Duration: 1h 32m            │
│                                 │
│   ┌───────────────────────┐     │
│   │     START BREAK       │     │
│   └───────────────────────┘     │
│   ┌───────────────────────┐     │
│   │      CLOCK OUT        │     │
│   └───────────────────────┘     │
└─────────────────────────────────┘
```

**State: On Break**
```
┌─────────────────────────────────┐
│         Current Time            │
│           12:15 PM              │
│                                 │
│     Status: On Break            │
│     Break Started: 12:00 PM     │
│     Duration: 15m               │
│                                 │
│   ┌───────────────────────┐     │
│   │      END BREAK        │     │
│   └───────────────────────┘     │
└─────────────────────────────────┘
```

### 3.2 Clock In Process

#### 3.2.1 Steps
1. Employee taps "Clock In" button
2. System requests GPS location (if enabled)
3. If geofencing enabled: validate location against assigned locations
4. Create time entry with status "clocked_in"
5. Record GPS coordinates (if available)
6. Display success message with clock-in time

#### 3.2.2 Location Capture
- Request browser geolocation permission
- Capture latitude and longitude
- Store with time entry record
- Optional: validate against geofence

### 3.3 Clock Out Process

#### 3.3.1 Steps
1. Employee taps "Clock Out" button
2. System updates current time entry
3. Set clockOutTime to current timestamp
4. Set status to "clocked_out"
5. Display summary of shift duration

### 3.4 Break Tracking

#### 3.4.1 Start Break
1. Employee taps "Start Break"
2. Update time entry with breakStart timestamp
3. Set status to "on_break"
4. Display break timer

#### 3.4.2 End Break
1. Employee taps "End Break"
2. Update time entry with breakEnd timestamp
3. Set status back to "clocked_in"
4. Continue shift timer

### 3.5 Geofencing

#### 3.5.1 Configuration
- Each location has GPS coordinates and radius
- Radius defines acceptable punch area (meters)
- Geofencing can be enabled/disabled per tenant

#### 3.5.2 Validation Logic
1. Get employee's current GPS position
2. Get list of employee's assigned locations
3. Calculate distance from each location
4. If within any location's radius: allow punch
5. If outside all radii: warn or block (configurable)

### 3.6 Today's Schedule Display

#### 3.6.1 Information Shown
- Shift time range (start - end)
- Location name
- Skill role (if assigned)
- Comparison to current time (upcoming, current, past)

---

## 4. User Flows

### 4.1 Complete Shift Flow

```
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│ Clock   │───>│ Work    │───>│ Start   │───>│ End     │───>│ Clock   │
│ In      │    │         │    │ Break   │    │ Break   │    │ Out     │
└─────────┘    └─────────┘    └─────────┘    └─────────┘    └─────────┘
    │              │              │              │              │
    v              v              v              v              v
 Time Entry     Status:        Status:        Status:        Status:
 Created      clocked_in     on_break      clocked_in    clocked_out
```

### 4.2 Clock In with Geofencing

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Tap        │     │  Request    │     │  Validate   │     │  Create     │
│  Clock In   │────>│  GPS        │────>│  Location   │────>│  Entry      │
│             │     │  Position   │     │  (Geofence) │     │             │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
                                              │
                                              ├── Inside radius: Success
                                              └── Outside radius: Warning/Block
```

### 4.3 View Time History

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Navigate   │     │  Filter     │     │  View       │
│  to Time    │────>│  by Date    │────>│  Entries    │
│  History    │     │  Range      │     │  List       │
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## 5. Data Model

### 5.1 Time Entries Table

```typescript
timeEntries = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  userId: varchar (FK to users),
  clockInTime: timestamp,
  clockOutTime: timestamp (nullable),
  breakStart: timestamp (nullable),
  breakEnd: timestamp (nullable),
  status: enum ['clocked_in', 'on_break', 'clocked_out'],
  punchInLat: doublePrecision (nullable),
  punchInLong: doublePrecision (nullable),
  locationId: varchar (FK to locations, nullable),
  createdAt: timestamp
}

Indexes:
- time_entries_tenant_idx (tenantId)
- time_entries_user_idx (userId)
- time_entries_tenant_user_idx (tenantId, userId)
- time_entries_clock_in_idx (clockInTime)
- time_entries_status_idx (status)
```

### 5.2 Locations Table (Reference)

```typescript
locations = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants),
  name: text,
  address: text (nullable),
  latitude: doublePrecision,
  longitude: doublePrecision,
  radius: integer (default 50, in meters),
  createdAt: timestamp
}
```

---

## 6. API Specifications

### 6.1 Time Entry Endpoints

#### GET `/api/time-entries/current`
Get current open time entry for authenticated user

**Response (200) - Has active entry:**
```json
{
  "id": "uuid",
  "userId": "user-uuid",
  "clockInTime": "2025-01-15T09:00:00Z",
  "clockOutTime": null,
  "breakStart": null,
  "breakEnd": null,
  "status": "clocked_in",
  "punchInLat": 40.7128,
  "punchInLong": -74.0060,
  "locationId": "location-uuid"
}
```

**Response (200) - No active entry:**
```json
null
```

---

#### POST `/api/time-entries/clock-in`
Clock in to start a shift

**Request:**
```json
{
  "latitude": 40.7128,
  "longitude": -74.0060,
  "locationId": "location-uuid"
}
```

**Response (201):**
```json
{
  "id": "uuid",
  "userId": "user-uuid",
  "clockInTime": "2025-01-15T09:00:00Z",
  "status": "clocked_in",
  "punchInLat": 40.7128,
  "punchInLong": -74.0060,
  "locationId": "location-uuid"
}
```

**Errors:**
- 400: "Already clocked in"
- 400: "Location is outside geofence radius"

---

#### POST `/api/time-entries/clock-out`
Clock out to end a shift

**Response (200):**
```json
{
  "id": "uuid",
  "userId": "user-uuid",
  "clockInTime": "2025-01-15T09:00:00Z",
  "clockOutTime": "2025-01-15T17:00:00Z",
  "status": "clocked_out",
  "totalHours": 8.0,
  "breakHours": 0.5
}
```

**Errors:**
- 400: "Not currently clocked in"
- 400: "Currently on break, end break first"

---

#### POST `/api/time-entries/break/start`
Start a break

**Response (200):**
```json
{
  "id": "uuid",
  "breakStart": "2025-01-15T12:00:00Z",
  "status": "on_break"
}
```

**Errors:**
- 400: "Not currently clocked in"
- 400: "Already on break"

---

#### POST `/api/time-entries/break/end`
End a break

**Response (200):**
```json
{
  "id": "uuid",
  "breakStart": "2025-01-15T12:00:00Z",
  "breakEnd": "2025-01-15T12:30:00Z",
  "status": "clocked_in",
  "breakDurationMinutes": 30
}
```

**Errors:**
- 400: "Not currently on break"

---

#### GET `/api/time-entries`
List time entries with filters (Admin/Manager)

**Query Parameters:**
- `userId`: Filter by employee
- `startDate`: Start of date range
- `endDate`: End of date range
- `status`: Filter by status

**Response (200):**
```json
[
  {
    "id": "uuid",
    "userId": "user-uuid",
    "userName": "John Smith",
    "clockInTime": "2025-01-15T09:00:00Z",
    "clockOutTime": "2025-01-15T17:00:00Z",
    "breakStart": "2025-01-15T12:00:00Z",
    "breakEnd": "2025-01-15T12:30:00Z",
    "status": "clocked_out",
    "totalHours": 7.5,
    "locationName": "Main Store"
  }
]
```

---

#### GET `/api/time-entries/today`
Get today's time entries for authenticated user

**Response (200):**
```json
[
  {
    "id": "uuid",
    "clockInTime": "2025-01-15T09:00:00Z",
    "clockOutTime": null,
    "status": "clocked_in",
    "hoursWorked": 3.5
  }
]
```

---

#### GET `/api/schedules/today`
Get today's scheduled shifts for authenticated user

**Response (200):**
```json
[
  {
    "id": "schedule-uuid",
    "startTime": "2025-01-15T09:00:00Z",
    "endTime": "2025-01-15T17:00:00Z",
    "locationId": "location-uuid",
    "locationName": "Main Store",
    "skillRoleName": "Cashier"
  }
]
```

---

## 7. Geofencing Logic

### 7.1 Distance Calculation

Using the Haversine formula to calculate distance between two GPS points:

```typescript
function calculateDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // Distance in meters
}
```

### 7.2 Validation Algorithm

```typescript
function validateGeofence(
  userLat: number,
  userLon: number,
  locations: Location[]
): { valid: boolean; nearestLocation: Location | null; distance: number } {
  let nearestLocation = null;
  let minDistance = Infinity;

  for (const location of locations) {
    const distance = calculateDistance(
      userLat, userLon,
      location.latitude, location.longitude
    );
    
    if (distance < minDistance) {
      minDistance = distance;
      nearestLocation = location;
    }
    
    if (distance <= location.radius) {
      return { valid: true, nearestLocation: location, distance };
    }
  }

  return { valid: false, nearestLocation, distance: minDistance };
}
```

### 7.3 Configuration Options

| Setting | Description | Default |
|---------|-------------|---------|
| Geofencing Enabled | Enable/disable location validation | true |
| Enforce Geofence | Block punch if outside (vs warn) | false |
| Default Radius | Default geofence radius in meters | 50 |

---

## 8. Edge Cases & Error Handling

### 8.1 Clock In Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Already clocked in | 400 "Already clocked in" |
| GPS not available | Allow punch without location |
| Outside geofence (warn mode) | Allow with warning message |
| Outside geofence (enforce mode) | 400 "Location is outside geofence" |
| No assigned locations | Allow punch (no geofence check) |
| Browser denies location | Allow punch without GPS |

### 8.2 Clock Out Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Not clocked in | 400 "Not currently clocked in" |
| Currently on break | 400 "End break before clocking out" |
| Crossing midnight | Split into two entries (optional) |
| Very long shift (>16 hours) | Warning to admin |

### 8.3 Break Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Start break while on break | 400 "Already on break" |
| End break without starting | 400 "Not currently on break" |
| Clock out while on break | Auto-end break, then clock out |

### 8.4 GPS Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| GPS permission denied | Proceed without location |
| GPS timeout | Proceed without location |
| GPS accuracy low | Store with accuracy indicator |
| Location spoofing detected | Flag for review |

---

## 9. Acceptance Criteria

### 9.1 Clock In
- [ ] Clock In button visible when clocked out
- [ ] GPS location requested on clock in
- [ ] Time entry created with correct timestamp
- [ ] Status changes to "clocked_in"
- [ ] GPS coordinates stored (if available)
- [ ] Success message displayed

### 9.2 Clock Out
- [ ] Clock Out button visible when clocked in
- [ ] Time entry updated with clock out time
- [ ] Status changes to "clocked_out"
- [ ] Shift duration calculated and displayed
- [ ] Entry appears in time history

### 9.3 Break Tracking
- [ ] Start Break button visible when clocked in
- [ ] Break start time recorded
- [ ] Status changes to "on_break"
- [ ] End Break button visible when on break
- [ ] Break end time recorded
- [ ] Status returns to "clocked_in"

### 9.4 Geofencing
- [ ] Location validated against employee's assigned locations
- [ ] Distance calculated correctly
- [ ] Warning shown if outside radius (warn mode)
- [ ] Punch blocked if outside radius (enforce mode)
- [ ] Works with multiple assigned locations

### 9.5 Status Display
- [ ] Current status accurately shown
- [ ] Clock in time displayed when clocked in
- [ ] Break timer shown when on break
- [ ] Today's scheduled shifts visible
- [ ] Total hours worked today calculated

---

**End of PRD-04: Time Tracking**
