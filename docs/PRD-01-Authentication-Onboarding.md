# PRD-01: Authentication & Onboarding

**Document Version:** 1.0  
**Date:** January 2026  
**Module:** Authentication & Onboarding  
**Priority:** P1 - Critical  

---

## Table of Contents

1. [Overview](#1-overview)
2. [User Stories](#2-user-stories)
3. [Functional Specifications](#3-functional-specifications)
4. [User Flows](#4-user-flows)
5. [Data Model](#5-data-model)
6. [API Specifications](#6-api-specifications)
7. [Security Requirements](#7-security-requirements)
8. [Edge Cases & Error Handling](#8-edge-cases--error-handling)
9. [Acceptance Criteria](#9-acceptance-criteria)

---

## 1. Overview

### 1.1 Purpose
This PRD defines the authentication and onboarding module for PunchPlex, covering all login flows, session management, tenant provisioning, and biometric authentication.

### 1.2 Scope
- Super Admin authentication
- Tenant Admin authentication
- Employee authentication (password, PIN, WebAuthn)
- Tenant provisioning
- Session management

### 1.3 User Roles Involved
| Role | Access Method |
|------|---------------|
| Super Admin | Username/Password via `/login/saas` |
| Tenant Admin | Email/Password via main login |
| Manager | Email/Password via main login |
| Employee | Company Code + Username + PIN/Password/Biometric via `/login/:companyCode` |

---

## 2. User Stories

### 2.1 Super Admin Stories

| ID | Story | Acceptance Criteria |
|----|-------|---------------------|
| US-AUTH-01 | As a Super Admin, I want to log in via a dedicated portal so that my access is separate from tenant users | Login at `/login/saas` with username/password |
| US-AUTH-02 | As a Super Admin, I want to manage all tenants from a central dashboard | Access to tenant list, create/suspend tenants |

### 2.2 Tenant Admin Stories

| ID | Story | Acceptance Criteria |
|----|-------|---------------------|
| US-AUTH-03 | As a Tenant Admin, I want to log in with my email and password | Login at main portal, redirect to admin dashboard |
| US-AUTH-04 | As a Tenant Admin, I want to create a new company account | Provision tenant with name and company code |
| US-AUTH-05 | As a Tenant Admin, I want to invite employees to the platform | Create employee with generated PIN |

### 2.3 Employee Stories

| ID | Story | Acceptance Criteria |
|----|-------|---------------------|
| US-AUTH-06 | As an Employee, I want to find my company's login page | Enter company code on main portal to navigate |
| US-AUTH-07 | As an Employee, I want to log in with my PIN | Enter username + 4-digit PIN |
| US-AUTH-08 | As an Employee, I want to log in with Face ID/Touch ID | WebAuthn biometric authentication |
| US-AUTH-09 | As an Employee, I want to register my biometric credential | One-time setup after first login |
| US-AUTH-10 | As an Employee, I want to see available login methods | Display password, PIN, biometric options |

---

## 3. Functional Specifications

### 3.1 Login Portals

#### 3.1.1 Main Login Portal (`/`)
- Company code entry form
- Links to Super Admin login
- Tenant Admin email/password login

#### 3.1.2 Super Admin Portal (`/login/saas`)
- Username and password fields
- Isolated from tenant context
- Redirects to `/super-admin` on success

#### 3.1.3 Employee Portal (`/login/:companyCode`)
- Validates company code exists
- Displays company name
- Multi-method authentication:
  - Step 1: Enter username
  - Step 2: Check available auth methods
  - Step 3: Select and complete authentication

### 3.2 Authentication Methods

#### 3.2.1 Password Authentication
- Minimum 8 characters
- bcrypt hashed (12 salt rounds)
- For Tenant Admin and Manager roles

#### 3.2.2 PIN Authentication
- 4-digit numeric PIN
- bcrypt hashed
- Auto-generated on employee creation
- Regeneratable by Tenant Admin

#### 3.2.3 WebAuthn (Biometric) Authentication
- FIDO2/WebAuthn standard
- Platform authenticators (Face ID, Touch ID, Windows Hello)
- Cross-platform authenticators (YubiKey)
- Challenge-response protocol
- Credential counter for replay prevention

### 3.3 Session Management

- PostgreSQL-backed session storage (connect-pg-simple)
- Session cookie: `connect.sid`
- Session data: `userId`, `role`, `tenantId`, `username`, `fullName`
- Session expiration: configurable (default 24 hours)
- Secure cookie flags in production

### 3.4 Tenant Provisioning

- Unique company code generation
- Company name and settings
- Default admin user creation
- Subscription status tracking (trial, active, suspended, cancelled)

---

## 4. User Flows

### 4.1 Employee Login Flow (PIN)

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Main       │     │  Company    │     │  Username   │     │  PIN Entry  │
│  Portal     │────>│  Lookup     │────>│  Entry      │────>│  & Verify   │
│  (Enter     │     │  (Validate  │     │  (Check     │     │  (Redirect  │
│  Code)      │     │  Code)      │     │  Methods)   │     │  to /punch) │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

**Step-by-step:**
1. User navigates to `/` and enters company code
2. System validates company code exists
3. User redirected to `/login/:companyCode`
4. User enters username
5. System returns available auth methods (PIN, password, biometric)
6. User selects PIN, enters 4-digit code
7. System validates PIN against stored hash
8. On success: Create session, redirect to `/punch`
9. On failure: Show error, allow retry (max 5 attempts)

### 4.2 Employee Login Flow (WebAuthn)

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Username   │     │  Get        │     │  Browser    │     │  Verify     │
│  Entry      │────>│  Challenge  │────>│  Biometric  │────>│  Response   │
│             │     │  (Server)   │     │  Prompt     │     │  (Server)   │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

**Step-by-step:**
1. User enters username, selects biometric option
2. Client requests challenge from `/auth/webauthn/authenticate/start`
3. Server generates challenge, returns with allowed credentials
4. Browser prompts for biometric (Face ID/Touch ID)
5. User completes biometric authentication
6. Client sends assertion to `/auth/webauthn/authenticate/complete`
7. Server verifies signature, counter, creates session
8. Redirect to `/punch`

### 4.3 WebAuthn Registration Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Already    │     │  Request    │     │  Browser    │     │  Store      │
│  Logged In  │────>│  Challenge  │────>│  Create     │────>│  Credential │
│             │     │  (Server)   │     │  Credential │     │  (Server)   │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

**Step-by-step:**
1. User logged in, navigates to biometric setup
2. Client requests registration challenge
3. Server generates challenge with user info
4. Browser prompts to create credential
5. User confirms with biometric
6. Client sends attestation to server
7. Server verifies and stores credential
8. Success message displayed

### 4.4 Tenant Admin Login Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Login      │     │  Verify     │     │  Admin      │
│  Form       │────>│  Credentials│────>│  Dashboard  │
│  (Email/    │     │  (Session)  │     │  (/admin)   │
│  Password)  │     │             │     │             │
└─────────────┘     └─────────────┘     └─────────────┘
```

### 4.5 Super Admin Login Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  /login/    │     │  Verify     │     │  Super      │
│  saas       │────>│  Credentials│────>│  Admin      │
│  (Username/ │     │  (No Tenant)│     │  Dashboard  │
│  Password)  │     │             │     │             │
└─────────────┘     └─────────────┘     └─────────────┘
```

---

## 5. Data Model

### 5.1 Users Table

```typescript
users = {
  id: varchar (PK, UUID),
  tenantId: varchar (FK to tenants, nullable for super_admin),
  username: text (unique per tenant),
  fullName: text,
  email: text (nullable),
  phone: text (nullable),
  passwordHash: text (nullable, bcrypt),
  pinHash: text (nullable, bcrypt),
  role: enum ['super_admin', 'tenant_admin', 'manager', 'employee'],
  isActive: boolean (default true),
  createdAt: timestamp
}
```

### 5.2 Tenants Table

```typescript
tenants = {
  id: varchar (PK, UUID),
  name: text,
  companyCode: text (unique),
  subscriptionStatus: enum ['active', 'trial', 'suspended', 'cancelled'],
  createdAt: timestamp
}
```

### 5.3 WebAuthn Credentials Table

```typescript
webauthnCredentials = {
  id: varchar (PK, UUID),
  userId: varchar (FK to users),
  credentialId: text (unique, Base64),
  publicKey: text (Base64),
  counter: integer (replay prevention),
  deviceType: text ['platform', 'cross-platform'],
  transports: text (JSON array),
  deviceName: text (e.g., "iPhone 15"),
  lastUsedAt: timestamp,
  createdAt: timestamp
}
```

### 5.4 Sessions Table (Auto-managed by connect-pg-simple)

```sql
CREATE TABLE "session" (
  "sid" varchar NOT NULL PRIMARY KEY,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL
);
```

---

## 6. API Specifications

### 6.1 Authentication Endpoints

#### POST `/auth/login/admin`
Login for Tenant Admin/Manager

**Request:**
```json
{
  "email": "admin@company.com",
  "password": "securepassword"
}
```

**Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "username": "admin",
    "fullName": "John Admin",
    "role": "tenant_admin",
    "tenantId": "tenant-uuid"
  }
}
```

**Errors:**
- 401: Invalid credentials
- 400: Validation error

---

#### POST `/auth/login/super-admin`
Login for Super Admin

**Request:**
```json
{
  "username": "superadmin",
  "password": "supersecret"
}
```

**Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "username": "superadmin",
    "fullName": "Super Admin",
    "role": "super_admin"
  }
}
```

---

#### POST `/auth/login/employee`
Login for Employee (PIN or Password)

**Request:**
```json
{
  "companyCode": "ACME",
  "username": "jsmith",
  "pin": "1234"
}
```
OR
```json
{
  "companyCode": "ACME",
  "username": "jsmith",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "username": "jsmith",
    "fullName": "John Smith",
    "role": "employee",
    "tenantId": "tenant-uuid"
  }
}
```

---

#### POST `/auth/check-methods`
Check available authentication methods for a user

**Request:**
```json
{
  "companyCode": "ACME",
  "username": "jsmith"
}
```

**Response (200):**
```json
{
  "hasPin": true,
  "hasPassword": false,
  "hasWebauthn": true,
  "userId": "uuid"
}
```

---

#### POST `/auth/logout`
Destroy session and log out

**Response (200):**
```json
{
  "success": true
}
```

---

#### GET `/auth/session`
Check current session status

**Response (200) - Authenticated:**
```json
{
  "user": {
    "id": "uuid",
    "username": "jsmith",
    "fullName": "John Smith",
    "role": "employee",
    "tenantId": "tenant-uuid"
  }
}
```

**Response (200) - Not authenticated:**
```json
{
  "user": null
}
```

---

### 6.2 WebAuthn Endpoints

#### POST `/auth/webauthn/register/start`
Start WebAuthn registration (requires authenticated session)

**Response (200):**
```json
{
  "challenge": "base64-challenge",
  "rp": { "name": "PunchPlex", "id": "domain.com" },
  "user": {
    "id": "base64-user-id",
    "name": "jsmith",
    "displayName": "John Smith"
  },
  "pubKeyCredParams": [...],
  "timeout": 60000,
  "attestation": "none",
  "authenticatorSelection": {
    "authenticatorAttachment": "platform",
    "userVerification": "required"
  }
}
```

---

#### POST `/auth/webauthn/register/complete`
Complete WebAuthn registration

**Request:**
```json
{
  "response": {
    "id": "credential-id",
    "rawId": "base64",
    "response": {
      "attestationObject": "base64",
      "clientDataJSON": "base64"
    },
    "type": "public-key",
    "clientExtensionResults": {},
    "authenticatorAttachment": "platform"
  },
  "deviceName": "iPhone 15"
}
```

**Response (200):**
```json
{
  "success": true,
  "credential": {
    "id": "credential-uuid",
    "deviceName": "iPhone 15"
  }
}
```

---

#### POST `/auth/webauthn/authenticate/start`
Start WebAuthn authentication

**Request:**
```json
{
  "companyCode": "ACME",
  "username": "jsmith"
}
```

**Response (200):**
```json
{
  "challenge": "base64-challenge",
  "timeout": 60000,
  "rpId": "domain.com",
  "allowCredentials": [
    {
      "id": "base64-credential-id",
      "type": "public-key",
      "transports": ["internal"]
    }
  ],
  "userVerification": "required"
}
```

---

#### POST `/auth/webauthn/authenticate/complete`
Complete WebAuthn authentication

**Request:**
```json
{
  "companyCode": "ACME",
  "username": "jsmith",
  "response": {
    "id": "credential-id",
    "rawId": "base64",
    "response": {
      "authenticatorData": "base64",
      "clientDataJSON": "base64",
      "signature": "base64"
    },
    "type": "public-key"
  }
}
```

**Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "username": "jsmith",
    "fullName": "John Smith",
    "role": "employee",
    "tenantId": "tenant-uuid"
  }
}
```

---

### 6.3 Company Lookup Endpoints

#### GET `/api/company/:companyCode`
Look up company by code

**Response (200):**
```json
{
  "id": "tenant-uuid",
  "name": "Acme Corporation",
  "companyCode": "ACME"
}
```

**Errors:**
- 404: Company not found

---

## 7. Security Requirements

### 7.1 Password Security
- Minimum length: 8 characters
- Bcrypt with 12 salt rounds
- Never transmitted in plain text over wire
- Never logged or stored in plain text

### 7.2 PIN Security
- 4 numeric digits
- Bcrypt hashed (same as password)
- Rate limiting: 5 attempts per 15 minutes
- Lockout after excessive failures

### 7.3 Session Security
- HTTP-only cookies
- Secure flag in production (HTTPS only)
- SameSite: Lax
- Session ID regeneration on login
- Server-side session storage (PostgreSQL)

### 7.4 WebAuthn Security
- Challenge expiration: 5 minutes
- Credential counter verification (replay attack prevention)
- Origin verification
- User verification required

### 7.5 Rate Limiting
- Login attempts: 10 per minute per IP
- WebAuthn attempts: 5 per minute per user
- Company lookup: 30 per minute per IP

---

## 8. Edge Cases & Error Handling

### 8.1 Login Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Invalid company code | 404 "Company not found" |
| Inactive user | 401 "Account is deactivated" |
| Wrong password | 401 "Invalid credentials" |
| Wrong PIN | 401 "Invalid credentials" |
| Suspended tenant | 403 "Company account suspended" |
| Session expired | 401 redirect to login |

### 8.2 WebAuthn Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Browser doesn't support WebAuthn | Hide biometric option |
| No credentials registered | Hide biometric option |
| Credential counter mismatch | 401 "Security violation detected" |
| Challenge expired | 400 "Challenge expired, please retry" |
| User cancels prompt | Stay on login, show info message |

### 8.3 Registration Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Duplicate username (same tenant) | 400 "Username already exists" |
| Duplicate company code | 400 "Company code already in use" |
| Invalid email format | 400 validation error |

---

## 9. Acceptance Criteria

### 9.1 Super Admin Login
- [ ] Dedicated login page at `/login/saas`
- [ ] Username and password authentication
- [ ] Redirect to `/super-admin` on success
- [ ] No tenant context in session
- [ ] Access to tenant management endpoints

### 9.2 Tenant Admin Login
- [ ] Login via main portal with email/password
- [ ] Session contains tenantId from user record
- [ ] Redirect to `/admin` on success
- [ ] Access to all tenant-scoped endpoints

### 9.3 Employee PIN Login
- [ ] Enter company code to navigate to company login
- [ ] Enter username to see available methods
- [ ] Enter 4-digit PIN
- [ ] Redirect to `/punch` on success
- [ ] Error message on incorrect PIN

### 9.4 Employee WebAuthn Login
- [ ] Biometric option shown if credentials registered
- [ ] Browser prompts for Face ID/Touch ID
- [ ] Successful authentication creates session
- [ ] Counter incremented on success

### 9.5 WebAuthn Registration
- [ ] Available after authenticated login
- [ ] Browser prompts to create credential
- [ ] Credential stored with device name
- [ ] Multiple credentials per user supported

### 9.6 Session Management
- [ ] Session persists across page refresh
- [ ] Session stored in PostgreSQL
- [ ] Logout destroys session
- [ ] `/auth/session` returns current user

---

**End of PRD-01: Authentication & Onboarding**
