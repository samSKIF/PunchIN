# PunchPlex SaaS - Time Tracking & HR Platform

## Overview
PunchPlex is a B2B multi-tenant SaaS platform designed for time tracking and HR management. It offers distinct interfaces and functionalities for Super Admins, Tenant Admins, and Employees, aiming to streamline workforce management for businesses. The platform focuses on providing robust time tracking, employee management, and scheduling capabilities.

## User Preferences
I want iterative development. Ask before making major changes. I prefer detailed explanations for complex features. Do not make changes to the file `design_guidelines.md`.

## System Architecture
PunchPlex is built with a modern web stack:
- **Frontend**: React (Vite) with Tailwind CSS and Shadcn UI for a responsive and mobile-first user experience, especially for the employee-facing `/punch` interface.
- **Backend**: Node.js with Express and TypeScript for a robust API.
- **Database**: PostgreSQL, managed with Drizzle ORM, enforcing multi-tenancy through a `tenant_id` on relevant tables.
- **Authentication**: Custom session-based authentication supporting both password and auto-generated PINs, and WebAuthn (biometric) for employees.

The system supports three primary user roles:
- **Super Admin**: Manages all tenants and creates new ones, accessible via `/super-admin`.
- **Tenant Admin**: Manages employees and settings within their specific company, accessible via `/admin`.
- **Employee**: Clocks in/out, manages breaks, views schedules, and updates personal information, accessible via `/punch`.

Key architectural decisions and features include:
- **Multi-Tenancy**: All data is isolated by `tenant_id`, ensuring data security and separation between companies.
- **Role-Based Access Control (RBAC)**: Different functionalities and data views are enforced based on the user's role (Super Admin, Tenant Admin, Employee, Manager).
- **Employee Management**: Comprehensive employee profiles including personal details, identification, work & role information (e.g., `maxWeeklyHours`), and file uploads for profile pictures and ID documents.
- **Time Tracking**: Core clock-in/out and break management, with schedule-based clock-in restrictions for employees.
- **Scheduling (Roster View)**: A visual drag-and-drop scheduler allows Tenant Admins/Managers to create, assign, and publish shifts, with availability and skill role validations. Supports draft mode for shifts.
- **Skill Roles System**: Allows employees to be assigned multiple skills, which are utilized in scheduling and reporting.
- **Advanced Employee Authentication**: Supports PIN, Password, and WebAuthn (biometric) logins for employees, with a secure credential management system.
- **Reporting**: A dedicated reports section provides insights into scheduled vs. actual hours, on-time arrivals, and labor by skill, with date range filtering.
- **UI/UX**: Emphasis on a mobile-first design for the employee punch interface, using Shadcn UI components for a consistent and modern look. The admin dashboard features real-time tracking cards and intuitive navigation.

## External Dependencies
- **PostgreSQL**: Primary database for all application data.
- **Object Storage**: Used for persistent storage of uploaded files like profile pictures and identity documents.
- **@simplewebauthn/server & @simplewebauthn/browser**: Libraries used for implementing WebAuthn (biometric) authentication.
- **@dnd-kit**: Library for accessible drag-and-drop functionality in the scheduler.
- **express-session**: Middleware for session-based authentication.