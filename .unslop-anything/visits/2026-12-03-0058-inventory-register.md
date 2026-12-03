# Inventory register and staff workspace

The previous inventory cards used a separate large surface for every item. Comparing balances required scrolling past repeated labels, and the adjustment form appeared after the list on phones.

## Treatment

- The stock register uses a table at tablet and desktop widths and labeled item rows on phones. Status filters reuse the existing active, balance, and low-stock rules. Sorting supports Arabic names, stock urgency, and comparisons within each unit.
- The existing stock adjustment action opens in a native dialog from any register row or the page header. The selected food, balance, direction, quantity, and reason are grouped in the same form. Recent manual adjustments have a separate view.
- The desktop sidebar groups service, stock, and administration. Shared page layouts lead with task actions. Purchases and consumption link to their history, reports and corrections link to their major sections, and the admin directories consolidate counts and place create forms behind named disclosures.
- Arabic item names keep their direction. Authentication, stock calculations, server actions, data queries, and role checks remain in their original modules.

## Assessment

The earlier workspace assessment was 18 of 24. The inventory treatment improves task access and specificity through comparable balances and row-level adjustments. After treatment the fixture-based assessment is 19 of 24, with task path 4, truth 3, native fit 3, states 3, access 3, and specificity 3. Live runtime performance was not profiled.

## Verification

Headless Chrome rendered sign-in and the 16 concrete dashboard routes at 320, 375, 414, 768, 1024, 1280, 1440, and 1920 CSS pixels using an isolated test fixture. No document-level horizontal overflow was measured on those routes. Representative stock register screenshots and the phone adjustment dialog were inspected.

Interaction checks covered role redirects, invalid login, mobile More, attendance selection, adding purchase and consumption lines, Arabic inventory search, stock filters, recent adjustment navigation, preselected items, signed movement quantities, keyboard dismissal, and the skip link. Successful live writes and physical devices remain outside that coverage. The repository has no application test script.
