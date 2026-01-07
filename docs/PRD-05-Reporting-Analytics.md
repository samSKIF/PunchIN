# PRD-05: Reporting & Analytics

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Reporting & Analytics  
**Priority:** P2 - Important  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [Report Types](#4-report-types)
5. [Data Calculations](#5-data-calculations)
6. [API Specifications](#6-api-specifications)
7. [Visualization Specifications](#7-visualization-specifications)
8. [Acceptance Criteria](#8-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the reporting and analytics module covering labor reports, skills utilization, punctuality tracking, and data visualization.

### 1.2 Scope
- Labor hours summary reports
- Skills coverage analysis
- Punctuality reports
- Date range filtering
- Data export
- Visual charts and graphs

### 1.3 User Roles Involved
| Role | Permissions |
|------|-------------|
| Tenant Admin | All reports, all employees |
| Manager | Team reports based on managerViewScope |

---

## 2. User Stories

### 2.1 Tenant Admin Stories

| ID | Story | Priority |
|----|-------|----------|
| US-RPT-01 | As a Tenant Admin, I want to see total hours worked by all employees | P1 |
| US-RPT-02 | As a Tenant Admin, I want to filter reports by date range | P1 |
| US-RPT-03 | As a Tenant Admin, I want to see hours breakdown by employee | P1 |
| US-RPT-04 | As a Tenant Admin, I want to see overtime hours separately | P2 |
| US-RPT-05 | As a Tenant Admin, I want to see labor costs (hours x rate) | P2 |
| US-RPT-06 | As a Tenant Admin, I want to see skills utilization | P2 |
| US-RPT-07 | As a Tenant Admin, I want to see punctuality statistics | P2 |
| US-RPT-08 | As a Tenant Admin, I want to export reports to CSV | P3 |

### 2.2 Manager Stories

| ID | Story | Priority |
|----|-------|----------|
| US-RPT-09 | As a Manager, I want to see my team's hours summary | P1 |
| US-RPT-10 | As a Manager, I want to identify scheduling gaps | P2 |

---

## 3. Functional Specifications

### 3.1 Reports Page (`/admin/reports`)

#### 3.1.1 Layout
- Report type selector (tabs or dropdown)
- Date range picker (start date, end date)
- Filter controls (location, employee, skill)
- Report content area (charts + data tables)
- Export button

#### 3.1.2 Available Report Types
1. **Labor Summary** - Total hours worked
2. **Skills Utilization** - Hours per skill role
3. **Punctuality** - On-time vs late arrivals

### 3.2 Date Range Selection

#### 3.2.1 Preset Options
- Today
- Yesterday
- This Week
- Last Week
- This Month
- Last Month
- Custom Range

#### 3.2.2 Custom Range
- Start date picker
- End date picker
- Maximum range: 1 year

### 3.3 Filter Controls

#### 3.3.1 Location Filter
- All Locations (default)
- Individual location selection
- Multi-select optional

#### 3.3.2 Employee Filter
- All Employees (default)
- Individual employee selection
- Search by name

#### 3.3.3 Skill Role Filter
- All Skills (default)
- Individual skill selection

---

## 4. Report Types

### 4.1 Labor Summary Report

#### 4.1.1 Summary Cards
```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│ Total Hours │  │  Regular    │  │  Overtime   │  │ Total Cost  │
│   1,234.5   │  │   1,100.0   │  │    134.5    │  │  $18,567    │
└─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘
```

#### 4.1.2 Data Table Columns
| Column | Description |
|--------|-------------|
| Employee Name | Full name of employee |
| Total Hours | Sum of hours worked in period |
| Regular Hours | Hours within weekly limit |
| Overtime Hours | Hours exceeding weekly limit |
| Break Hours | Total break time |
| Hourly Rate | Employee's hourly rate |
| Total Cost | Hours x Rate (or overtime rate) |

#### 4.1.3 Chart
- Bar chart: Hours per employee
- Option to toggle regular vs overtime

### 4.2 Skills Utilization Report

#### 4.2.1 Summary
- Total scheduled hours per skill role
- Coverage target vs actual
- Gaps in coverage

#### 4.2.2 Data Table Columns
| Column | Description |
|--------|-------------|
| Skill Role | Name of skill |
| Total Hours Scheduled | Sum of shift hours |
| Employees with Skill | Count of employees |
| Target Coverage | From skill role settings |
| Actual Coverage | Calculated percentage |
| Gap | Target - Actual |

#### 4.2.3 Chart
- Pie chart: Distribution of hours by skill
- Bar chart: Target vs Actual coverage

### 4.3 Punctuality Report

#### 4.3.1 Summary Cards
```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  On Time    │  │   Early     │  │    Late     │  │  No-Show    │
│    85%      │  │    10%      │  │     5%      │  │     0%      │
└─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘
```

#### 4.3.2 Data Table Columns
| Column | Description |
|--------|-------------|
| Employee Name | Full name |
| Total Shifts | Number of scheduled shifts |
| On Time | Count of on-time arrivals |
| Early | Count of early arrivals (>5 min) |
| Late | Count of late arrivals (>5 min) |
| No-Show | Missed shifts without clock-in |
| Punctuality Rate | On-time / Total percentage |

#### 4.3.3 Punctuality Thresholds
| Status | Definition |
|--------|------------|
| On Time | Clock-in within 5 minutes of shift start |
| Early | Clock-in more than 5 minutes before shift |
| Late | Clock-in more than 5 minutes after shift |
| No-Show | No clock-in for scheduled shift |

#### 4.3.4 Chart
- Stacked bar chart: On-time/Early/Late per employee
- Trend line: Punctuality rate over time

---

## 5. Data Calculations

### 5.1 Hours Calculations

#### 5.1.1 Total Hours Worked
```typescript
function calculateTotalHours(timeEntries: TimeEntry[]): number {
  let totalMinutes = 0;
  
  for (const entry of timeEntries) {
    if (entry.clockOutTime) {
      const clockIn = new Date(entry.clockInTime);
      const clockOut = new Date(entry.clockOutTime);
      let shiftMinutes = (clockOut - clockIn) / 60000;
      
      // Subtract break time
      if (entry.breakStart && entry.breakEnd) {
        const breakStart = new Date(entry.breakStart);
        const breakEnd = new Date(entry.breakEnd);
        const breakMinutes = (breakEnd - breakStart) / 60000;
        shiftMinutes -= breakMinutes;
      }
      
      totalMinutes += shiftMinutes;
    }
  }
  
  return totalMinutes / 60; // Return hours
}
```

#### 5.1.2 Overtime Calculation
```typescript
function calculateOvertime(
  totalWeeklyHours: number,
  weeklyLimit: number
): { regular: number; overtime: number } {
  if (totalWeeklyHours <= weeklyLimit) {
    return { regular: totalWeeklyHours, overtime: 0 };
  }
  
  return {
    regular: weeklyLimit,
    overtime: totalWeeklyHours - weeklyLimit
  };
}
```

### 5.2 Labor Cost Calculation

```typescript
function calculateLaborCost(
  regularHours: number,
  overtimeHours: number,
  hourlyRate: number,
  overtimeMultiplier: number = 1.5
): number {
  const regularCost = regularHours * hourlyRate;
  const overtimeCost = overtimeHours * hourlyRate * overtimeMultiplier;
  return regularCost + overtimeCost;
}
```

### 5.3 Punctuality Calculation

```typescript
function calculatePunctuality(
  scheduleStart: Date,
  clockInTime: Date,
  thresholdMinutes: number = 5
): 'on_time' | 'early' | 'late' | 'no_show' {
  if (!clockInTime) return 'no_show';
  
  const diffMinutes = (clockInTime - scheduleStart) / 60000;
  
  if (diffMinutes < -thresholdMinutes) return 'early';
  if (diffMinutes > thresholdMinutes) return 'late';
  return 'on_time';
}
```

### 5.4 Skills Coverage Calculation

```typescript
function calculateSkillsCoverage(
  scheduledHours: number,
  targetPercentage: number,
  totalAvailableHours: number
): { actual: number; gap: number } {
  const targetHours = (targetPercentage / 100) * totalAvailableHours;
  const actualPercentage = (scheduledHours / totalAvailableHours) * 100;
  const gap = targetPercentage - actualPercentage;
  
  return { actual: actualPercentage, gap };
}
```

---

## 6. API Specifications

### 6.1 Report Endpoints

#### GET `/api/reports/labor-summary`
Get labor hours summary

**Query Parameters:**
- `startDate`: Start of date range (ISO date)
- `endDate`: End of date range (ISO date)
- `locationId`: Filter by location (optional)
- `employeeId`: Filter by employee (optional)

**Response (200):**
```json
{
  "summary": {
    "totalHours": 1234.5,
    "regularHours": 1100.0,
    "overtimeHours": 134.5,
    "totalCost": 18567.50,
    "averageHoursPerEmployee": 41.15
  },
  "byEmployee": [
    {
      "employeeId": "uuid",
      "employeeName": "John Smith",
      "totalHours": 42.5,
      "regularHours": 40.0,
      "overtimeHours": 2.5,
      "breakHours": 2.5,
      "hourlyRate": 15.50,
      "laborCost": 658.75
    }
  ],
  "byDay": [
    {
      "date": "2025-01-15",
      "totalHours": 176.5,
      "employeeCount": 15
    }
  ]
}
```

---

#### GET `/api/reports/skills-utilization`
Get skills coverage report

**Query Parameters:**
- `startDate`: Start of date range
- `endDate`: End of date range
- `locationId`: Filter by location (optional)

**Response (200):**
```json
{
  "summary": {
    "totalScheduledHours": 500.0,
    "skillCount": 5,
    "averageCoverage": 85.5
  },
  "bySkill": [
    {
      "skillId": "uuid",
      "skillName": "Cashier",
      "color": "#22c55e",
      "scheduledHours": 120.5,
      "employeesWithSkill": 8,
      "targetCoverage": 30,
      "actualCoverage": 24.1,
      "gap": 5.9
    }
  ]
}
```

---

#### GET `/api/reports/punctuality`
Get punctuality report

**Query Parameters:**
- `startDate`: Start of date range
- `endDate`: End of date range
- `employeeId`: Filter by employee (optional)

**Response (200):**
```json
{
  "summary": {
    "totalShifts": 150,
    "onTimeCount": 127,
    "earlyCount": 15,
    "lateCount": 8,
    "noShowCount": 0,
    "onTimePercentage": 84.7,
    "averageMinutesLate": 12.5
  },
  "byEmployee": [
    {
      "employeeId": "uuid",
      "employeeName": "John Smith",
      "totalShifts": 10,
      "onTime": 9,
      "early": 1,
      "late": 0,
      "noShow": 0,
      "punctualityRate": 90.0
    }
  ],
  "lateArrivals": [
    {
      "employeeId": "uuid",
      "employeeName": "Jane Doe",
      "scheduleStart": "2025-01-15T09:00:00Z",
      "clockInTime": "2025-01-15T09:15:00Z",
      "minutesLate": 15
    }
  ]
}
```

---

#### GET `/api/reports/export`
Export report data as CSV

**Query Parameters:**
- `reportType`: 'labor-summary' | 'skills-utilization' | 'punctuality'
- `startDate`: Start of date range
- `endDate`: End of date range

**Response:** CSV file download

---

## 7. Visualization Specifications

### 7.1 Chart Library
Use `Recharts` for React-based charting.

### 7.2 Labor Summary Charts

#### 7.2.1 Hours by Employee (Bar Chart)
```typescript
<BarChart data={byEmployee}>
  <XAxis dataKey="employeeName" />
  <YAxis label="Hours" />
  <Bar dataKey="regularHours" fill="#22c55e" name="Regular" />
  <Bar dataKey="overtimeHours" fill="#f59e0b" name="Overtime" />
  <Legend />
  <Tooltip />
</BarChart>
```

#### 7.2.2 Hours by Day (Line Chart)
```typescript
<LineChart data={byDay}>
  <XAxis dataKey="date" />
  <YAxis />
  <Line dataKey="totalHours" stroke="#6366f1" />
  <Tooltip />
</LineChart>
```

### 7.3 Skills Utilization Charts

#### 7.3.1 Skills Distribution (Pie Chart)
```typescript
<PieChart>
  <Pie
    data={bySkill}
    dataKey="scheduledHours"
    nameKey="skillName"
    fill={(entry) => entry.color}
  />
  <Legend />
  <Tooltip />
</PieChart>
```

#### 7.3.2 Coverage Target vs Actual (Bar Chart)
```typescript
<BarChart data={bySkill}>
  <XAxis dataKey="skillName" />
  <YAxis />
  <Bar dataKey="targetCoverage" fill="#e5e7eb" name="Target" />
  <Bar dataKey="actualCoverage" fill="#6366f1" name="Actual" />
  <Legend />
</BarChart>
```

### 7.4 Punctuality Charts

#### 7.4.1 Punctuality Breakdown (Stacked Bar)
```typescript
<BarChart data={byEmployee}>
  <XAxis dataKey="employeeName" />
  <YAxis />
  <Bar dataKey="onTime" stackId="a" fill="#22c55e" name="On Time" />
  <Bar dataKey="early" stackId="a" fill="#3b82f6" name="Early" />
  <Bar dataKey="late" stackId="a" fill="#ef4444" name="Late" />
  <Legend />
</BarChart>
```

### 7.5 Responsive Design
- Charts resize based on container width
- Mobile view: Single column, stacked layouts
- Tablet/Desktop: Side-by-side charts

---

## 8. Acceptance Criteria

### 8.1 Labor Summary Report
- [ ] Total hours calculated correctly
- [ ] Overtime hours separated from regular hours
- [ ] Labor costs calculated with hourly rates
- [ ] Date range filter works correctly
- [ ] Location filter narrows results
- [ ] Bar chart displays hours per employee
- [ ] Data table shows all metrics

### 8.2 Skills Utilization Report
- [ ] Hours per skill role calculated
- [ ] Coverage percentage calculated
- [ ] Gap analysis shows shortfalls
- [ ] Pie chart shows distribution
- [ ] Target vs Actual comparison chart

### 8.3 Punctuality Report
- [ ] On-time arrivals counted correctly
- [ ] Late threshold (5 minutes) applied
- [ ] No-shows detected (scheduled but no clock-in)
- [ ] Punctuality rate calculated
- [ ] Late arrivals list with details

### 8.4 General
- [ ] Date preset buttons work (Today, This Week, etc.)
- [ ] Custom date range picker works
- [ ] Reports load within 3 seconds
- [ ] Empty state shown when no data
- [ ] Export to CSV works

---

**End of PRD-05: Reporting & Analytics**
