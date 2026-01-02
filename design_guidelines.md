# WorkPunch SaaS Design Guidelines

## Design Approach
**System Selected:** Material Design principles adapted for B2B enterprise productivity
**Rationale:** Time tracking and HR management require clarity, efficiency, and data-heavy interfaces. Material Design provides robust patterns for forms, data tables, and responsive layouts essential for this application.

## Typography System
- **Primary Font:** Inter (Google Fonts)
- **Secondary Font:** JetBrains Mono (for PIN displays, time stamps)

**Hierarchy:**
- Page Titles: text-3xl font-bold (48px)
- Section Headers: text-xl font-semibold (24px)
- Card Titles: text-lg font-medium (18px)
- Body Text: text-base (16px)
- Labels/Captions: text-sm font-medium (14px)
- Timestamps/Metadata: text-xs text-gray-500 (12px)

## Layout System
**Spacing Primitives:** Use Tailwind units of 2, 4, 6, and 8 exclusively
- Component padding: p-4 or p-6
- Section spacing: space-y-6 or space-y-8
- Card gaps: gap-4
- Button spacing: px-6 py-3

**Container Strategy:**
- Dashboard content: max-w-7xl mx-auto px-4
- Forms/Cards: max-w-2xl for optimal readability
- Employee kiosk view: Full-width with max-w-md mx-auto for centered mobile experience

## Component Library

### Navigation
- **Top Bar (Admin Views):** Fixed header with logo left, tenant name center, user menu right, height h-16
- **Sidebar (Desktop Dashboards):** w-64 with collapsible menu, icons + labels, active state indicators
- **Mobile Navigation:** Bottom tab bar (h-16) for employee view with large touch targets (min 44px)

### Cards & Containers
- **Dashboard Cards:** Rounded corners (rounded-lg), shadow-sm, p-6, border border-gray-200
- **Data Tables:** Striped rows, sticky headers, sortable columns, hover states
- **Employee List Items:** Large touch-friendly rows (min-h-20) with avatar, name, status badge

### Forms & Inputs
- **Text Inputs:** h-12 with rounded-md, clear labels above, helper text below
- **PIN Input:** Large numeric keypad (grid-cols-3) with oversized buttons (h-16) for kiosk mode
- **Dropdowns:** Custom styled select with chevron icon, max-height with scroll for long lists
- **Action Buttons:** 
  - Primary: px-8 py-4 rounded-lg font-semibold (employee punch actions)
  - Secondary: px-6 py-3 rounded-md font-medium (admin actions)
  - Icon buttons: w-10 h-10 rounded-full for compact actions

### Data Display
- **Time Entry Cards:** Timeline view with clock-in/out pairs, duration calculation, break indicators
- **Status Badges:** Rounded-full px-3 py-1 text-sm with semantic meanings (Active/Inactive/On Break)
- **Metrics/Stats:** Large numbers (text-4xl font-bold) with small labels below
- **Empty States:** Centered with icon, heading, description, and CTA button

### Mobile-First Employee Interface
- **Punch Clock Screen:** 
  - Large clock display at top (text-5xl)
  - Single prominent action button (w-full h-24 rounded-2xl)
  - Current status banner below
  - Recent punches list with minimal chrome
- **Touch Targets:** Minimum 44x44px for all interactive elements
- **Contrast:** High contrast text for outdoor/bright light readability

### Admin Dashboards
- **Tenant Admin:** 
  - Summary metrics cards (grid-cols-1 md:grid-cols-3)
  - Employee table with search/filter bar
  - Quick action floating button (+ Add Employee)
- **Super Admin:**
  - Tenant cards in grid (grid-cols-1 md:grid-cols-2 lg:grid-cols-3)
  - Subscription status indicators
  - Global search bar

### Authentication
- **Login Screen:** Centered card (max-w-md) with two-tab interface (Admin/Employee)
- **PIN Pad:** Numeric grid with large buttons, masked input display, clear/backspace actions

## Responsive Breakpoints
- Mobile: base (< 768px) - Stack all content, full-width buttons
- Tablet: md (768px+) - Two-column layouts where appropriate
- Desktop: lg (1024px+) - Sidebar + main content, three-column grids

## Icons
**Library:** Heroicons (outline for navigation, solid for actions)
- Clock icon for time tracking features
- Users icon for employee management
- Building icon for tenant/company
- Shield icon for admin functions
- Key/Lock icons for authentication

## Images
**Hero Image:** None - This is a functional B2B dashboard application, not a marketing site. Focus on data clarity and efficiency.

**Other Images:**
- User avatars: Initials fallback in rounded-full containers
- Tenant logos: Uploadable in sidebar/header (h-8 w-auto)
- Empty state illustrations: Simple line art for "No employees yet", "No time entries"

## Accessibility
- All form inputs have associated labels
- Focus states with visible rings (ring-2 ring-offset-2)
- ARIA labels for icon-only buttons
- Keyboard navigation for all interactive elements
- High contrast text (minimum WCAG AA)

## Animation
**Minimal and Purposeful:**
- Slide-in transitions for modals (transition-transform duration-200)
- Fade for toast notifications
- Pulse animation for active "clocked in" status indicator
- No decorative animations - focus on instant responsiveness