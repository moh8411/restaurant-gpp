# GPP Restaurant workspace redesign

December 3, 2026, 08:36 Baghdad time

The redesigned workspace puts on-hand stock, movement history, meal counts, and the next staff action on consistent ruled surfaces. The visual system uses evergreen, warm white, Barlow Semi Condensed, and DM Sans. Orange emphasizes stock conditions and other information that needs attention. The application interface remains English and left-to-right, while names and records keep their original text and direction.

## Screens and workflows

| Area | What changed |
|---|---|
| Staff sign-in, navigation, and unavailable page | New wordmark treatment, labeled sign-in fields, role-aware desktop rail, five-tab phone navigation, safe-area spacing, stronger focus, and a route back from an unavailable page. |
| Dashboard overview | Linked operating totals, a meal ledger, stock alerts, seven-day attendance, purchase spending, and compact company and usage records. |
| Inventory and inventory preview | Aligned desktop quantities, a stock-status strip, search and sort in one register, expandable phone rows, and a live adjustment sheet with on-hand and projected balances. The preview opens its existing read-only adjustment controls in the same dialog pattern. |
| Purchases and Daily Food Consumption | Reorganized bill and usage entry, visible field labels, stock and cost previews, and expandable history. The consumption form now renders its existing submission-key component, which restores saves through the existing idempotent RPC. |
| Corrections & Audit and Daily Operations Check | One correction form per record, explicit confirmation and return focus, compact audit history, and distinct attendance, stock, and activity sections. |
| Daily attendance, Monthly Meal Attendance, Today Attendance, and Member Meal Dashboard | Clear service and breakfast date controls, dedicated phone meal entry, a reachable sticky Save column in the phone matrix, and company counts with accessible labels. The existing Excel export remains available from the month header. |
| Companies, Food Items, Staff Accounts, Reports & Analytics, and More | Compact directories with expandable editors, labeled date presets and filters, grouped reporting ledgers, and links arranged around staff workflows. The food editor preserves its saved unit selections after successful edits. |

## Architecture and performance

- Shared brand, heading, summary, feedback, ledger, and inventory dialog presentation. Navigation has explicit desktop rail and mobile tab components.
- Presentation CSS is scoped by feature where needed. The Tailwind transform runs on the global stylesheet that uses Tailwind directives, and the framework handles ordinary CSS modules directly.
- Retired or replaced 16 named function definitions and removed obsolete inventory and directory styles. Zero source files and zero npm dependencies were deleted. TypeScript, TSX, and MJS source fell from 12,361 to 9,910 lines, a 19.8% reduction. Combined application source and CSS fell from 12,845 to 12,491 lines.
- Raw emitted JavaScript across the production output changed from 714,390 to 718,358 bytes. CSS changed from 59,232 to 89,977 bytes. Two self-hosted WOFF2 files add 60,176 bytes. These totals measure build artifacts across routes. Client-navigation checks confirmed the heading font loaded on the inventory page.
- A snapshot comparison verified 28 protected action, authentication, Supabase, export, dependency, and configuration files byte-for-byte. Existing server boundaries and data contracts are preserved.

## Verification

| Check | Result |
|---|---|
| Production build | Passed without build warnings. |
| ESLint, TypeScript, Knip | Passed. ESLint used zero permitted warnings, TypeScript checked unused locals and parameters, and Knip ran in full and production modes. |
| Unit tests | All three attendance tests passed. |
| Responsive Chromium matrix | 198 route and viewport checks across 18 screens at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, and 1920 px. Zero document overflows and zero browser exceptions. |
| Automated accessibility | 36 axe checks across 18 screens at 390 and 1440 px, with zero reported violations under the selected WCAG 2.2 AA and earlier A/AA tags. Keyboard checks covered skip navigation, dialog Escape, return focus, disclosure and correction controls. |
| Core browser workflows | 42 desktop and mobile page checks, plus fixture checks for login, role restrictions, stock filtering and sorting, adjustment success and negative-balance rejection, monthly and daily attendance edits, XLSX export, purchase submission, and consumption submission. |
| Additional fixture workflows | Passed company create, rename, deactivate and filter, food search and conversion edits, staff password and access changes, report date presets and custom dates, both correction forms, narrow monthly Save visibility, and reduced-motion reflow. |
| Dependency security audit | Zero production findings. The existing development tree reports one critical and seven moderate findings. |

All browser writes ran against a local Supabase fixture. Manual assistive-technology and physical-device validation remain outstanding.

## Evidence

- [Before desktop inventory](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-before/inventory-1440.png>) and [redesigned desktop inventory](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-verified/inventory-1440.png>)
- [Before mobile inventory](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-before/inventory-390.png>) and [redesigned mobile inventory](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-verified/inventory-390.png>)
- [Mobile monthly attendance](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-verified/monthly-390.png>) and [desktop staff sign-in](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-verified/login-1440.png>)
- [Viewport and accessibility results](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/redesign-verified/results.json>)
- [Pre-redesign recovery snapshot](<C:/Users/M s i/AppData/Local/Temp/gpp-cleanup-f77c627417/working-tree-before-redesign.zip>)
