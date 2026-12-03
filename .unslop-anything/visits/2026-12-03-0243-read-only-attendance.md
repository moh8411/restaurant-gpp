# Read-only attendance pages

Today Attendance used decorative dots for meal links and Member repeated table formatting and count handling. Both now use the same three-column attendance table. Today keeps its four full-width meal tables and native jump links, with dates on the right and recorded totals in each footer. Member puts the current meal, counts, and company table in one panel. The Baghdad-time display schedule marks the active period explicitly.

Estimated before score 17/24 from code review. Task path 3, truth 3, native fit 3, states 3, access 3, specificity 2. After score 20/24 from browser and code review. Task path 4, truth 4, native fit 3, states 3, access 3, specificity 3.

Chrome checked the member view of both routes at 320, 375, 767, 768, 1024, 1280, 1440, and 1920 CSS pixels using local fixtures. Phone, tablet, and desktop screenshots were inspected. Checks covered meal jumps, All Meals navigation, partial totals, recorded zero, missing-count display, and route access for signed-out visitors, members, and admins. The UI detector reported no findings. Production data and RPC policy, screen readers, physical devices, browser zoom, and runtime performance were outside this verification.
