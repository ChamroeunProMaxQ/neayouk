# Financial Report Rework — Design Spec

**Date:** 2026-11-30  
**Status:** Draft (awaiting approval)

## Intent & Why
Rework the Financial Report so school leadership can immediately see expected vs. collected school income (broken down by School Fee and Book), separated expenses (Operational Expense vs. Total Staff Salary), Total Expense, and Final Profit in one unified view.

## Goals
- Show **Expected School Income** broken down into **School Fee** (`TUITION`), **Book** (`BOOK`), and **Other Fees** (if any), alongside **Actual Collected Revenue** and **Collection Rate**.
- Separate **Operational Expense** (`SchoolExpense`) and **Total Staff Salary** (`Payroll`), and sum them into **Total Expense**.
- Show **Final Profit** (`Expected School Income - Total Expense`) alongside **Actual Cash Profit** (`Actual Collected Revenue - Total Expense`).
- Preserve existing date presets (`THIS_MONTH`, `LAST_MONTH`, `THIS_QUARTER`, `THIS_YEAR`, `CUSTOM`), branch scoping, CSV export, and charts.

## Non-Goals
- No changes to how invoices, fee structures, expenses, or payroll records are created or edited.
- No enrollment-capacity forecasting (expected income is derived from billed invoices, excluding `WAIVED` invoices).

## Approaches Considered
1. **Extend existing Financial Report contract, service, and UI (Chosen):** Add the new structured fields to `FinancialReportSummarySchema` in `@repo/contracts`, compute them in `FinancialReportService.getSummary()` (and include summary/breakdown in `exportCsv()`), and update `FinancialReportView`. Minimal disruption, single API round-trip, preserves branch scoping and Report Overview Hub compatibility.
2. **Add a separate P&L endpoint:** Keeps `/api/v1/reports/financial` untouched, but duplicates date-filtering, branch scoping, and database queries across two endpoints for the same page.

## Design Decisions
- **Expected School Income (Hybrid model):** Sum billed `PaymentItem` amounts (for non-`WAIVED` `StudentPayment` records in the date range), grouped into:
  - `schoolFee`: `FeeCategoryEnum.TUITION`
  - `book`: `FeeCategoryEnum.BOOK`
  - `other`: all other `FeeCategoryEnum` values (or uncategorized items)
  - `total`: `schoolFee + book + other` (fallback to `StudentPayment.totalAmount` if an invoice has no `PaymentItem` rows)
- **Expenses:**
  - `totalOperationalExpense`: sum of `SchoolExpense.amount` where status is `APPROVED` or `PAID`
  - `totalStaffSalary`: sum of `Payroll.netSalary || Payroll.grossSalary` where status is `PAID`
  - `totalExpense`: `totalOperationalExpense + totalStaffSalary`
- **Profit:**
  - `finalProfit`: `expectedIncome.total - totalExpense`
  - `actualProfit`: `totalRevenue - totalExpense` (where `totalRevenue` is actual collected `StudentPayment.amountPaid`)
- **UI Layout (`FinancialReportView`):**
  - Top 5 KPI cards: **Expected School Income** (with School Fee & Book breakdown + Collected subtitle), **Operational Expense**, **Total Staff Salary**, **Total Expense**, and **Final Profit** (with Actual Cash Profit subtitle).
  - Keep existing Monthly Cash Flow Trend chart, Income/Revenue Streams chart, Operating Cost Distribution chart, and Payment Methods chart, plus a clean Financial Summary / P&L breakdown card.
