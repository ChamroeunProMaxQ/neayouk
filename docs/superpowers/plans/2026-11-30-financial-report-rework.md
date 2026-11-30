# Financial Report Rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rework the Financial Report across contracts, API, and web UI to surface Expected School Income (School Fee & Book), Operational Expense, Total Staff Salary, Total Expense, and Final Profit alongside Actual Collected Revenue and Actual Cash Profit.

**Architecture:** Extend `FinancialReportSummarySchema` in `@repo/contracts` with structured expected-income, separated expense, and dual profit fields while preserving existing fields for backward compatibility. Update `FinancialReportService.getSummary()` to compute expected income from non-`WAIVED` `PaymentItem`s (with `StudentPayment.totalAmount` fallback) and rework `FinancialReportView` to display the 5 core KPI cards, a P&L summary breakdown, and existing charts.

**Tech Stack:** TypeScript, Zod (`@repo/contracts`), NestJS + TypeORM (`apps/api`), React 19 + Tailwind CSS + Lucide (`apps/web`), Vitest + Testing Library, `oxlint`.

**Spec:** [2026-11-30-financial-report-rework-design.md](file:///e:/work/neayouk/docs/superpowers/specs/2026-11-30-financial-report-rework-design.md)

## Global Constraints
- All relative and `@src/*` imports in `apps/api` MUST include an explicit `.js` extension (`NodeNext` ESM).
- `@repo/contracts` is the single source of truth for DTOs and Zod schemas; run `pnpm --filter @repo/contracts build` before testing `apps/api` or `apps/web`.
- Run `pnpm lint` (`oxlint`) and targeted Vitest suites to verify zero errors.

## Review Focus
- `WAIVED` invoices: `StudentPayment` records with `status === PaymentStatusEnum.WAIVED` must be excluded from `expectedIncome` (`schoolFee`, `book`, `other`, `total`).
- Invoices without `PaymentItem` rows: if a non-`WAIVED` `StudentPayment` has no linked `PaymentItem` records, its `totalAmount` must fall back into `expectedIncome.other` (or `schoolFee`? Spec says `other` / fallback so `expectedIncome.total` never undercounts billed invoices).
- Deficit / negative profit: when `totalExpense > expectedIncome.total`, `finalProfit` (and `actualProfit`) must be negative, formatted clearly (e.g., `-$1,200` / deficit indicator), not clamped to 0.
- Empty period (no invoices, no expenses, no payroll): all totals must return `0` without `NaN` or division-by-zero errors.
- Uncategorized `PaymentItem` (`feeStructure` is `null`): must map safely to `expectedIncome.other` without throwing.

---

### Task 1: Extend `@repo/contracts` Financial Report Schema

**Files:**
- Modify: `packages/contracts/src/report.dto.ts:25-70`

**Interfaces:**
- Produces:
  ```ts
  // Added to FinancialReportSummarySchema in packages/contracts/src/report.dto.ts
  expectedIncome: {
    schoolFee: number;
    book: number;
    other: number;
    total: number;
  };
  totalOperationalExpense: number;
  totalStaffSalary: number;
  totalExpense: number;
  finalProfit: number;
  actualProfit: number;
  ```

- [ ] **Step 1: Update `FinancialReportSummarySchema` in `packages/contracts/src/report.dto.ts`**

Add the following fields to `FinancialReportSummarySchema` (keeping all existing fields intact):
```ts
  expectedIncome: z.object({
    schoolFee: z.number(),
    book: z.number(),
    other: z.number(),
    total: z.number(),
  }),
  totalOperationalExpense: z.number(),
  totalStaffSalary: z.number(),
  totalExpense: z.number(),
  finalProfit: z.number(),
  actualProfit: z.number(),
```

- [ ] **Step 2: Build `@repo/contracts` and verify TypeScript compilation**

Run: `pnpm --filter @repo/contracts build`
Expected: Exits with code 0 and emits updated `dist/report.dto.d.ts` and `dist/report.dto.js`.

- [ ] **Step 3: Commit**

```bash
git add packages/contracts/src/report.dto.ts
git commit -m "feat(contracts): add expectedIncome, separated expenses, and profit fields to FinancialReportSummarySchema"
```

---

### Task 2: Update `FinancialReportService` & Unit Tests

**Files:**
- Modify: `apps/api/src/report/financial-report.service.ts:61-274`
- Test: `apps/api/src/report/financial-report.service.spec.ts`

**Interfaces:**
- Consumes: `FinancialReportSummaryDto`, `FeeCategoryEnum`, `PaymentStatusEnum` from `@repo/contracts`
- Produces: `FinancialReportService.getSummary(query: FinancialReportQueryDto, currentUser?: AuthContext): Promise<FinancialReportSummaryDto>`

- [ ] **Step 1: Write failing unit tests in `apps/api/src/report/financial-report.service.spec.ts`**

Update the existing test and add targeted tests covering:
1. `should compute expected income (schoolFee, book, other), separated expenses, and final/actual profit`:
   - `PaymentItem`s: `TUITION` = 800, `BOOK` = 150, `UNIFORM` = 50 -> `expectedIncome = { schoolFee: 800, book: 150, other: 50, total: 1000 }`
   - `totalOperationalExpense = 200`, `totalStaffSalary = 400`, `totalExpense = 600`
   - `totalRevenue = 800` -> `finalProfit = 400` (`1000 - 600`), `actualProfit = 200` (`800 - 600`)
2. `should exclude WAIVED invoices and handle fallback/null feeStructure/deficit/empty period`:
   - `WAIVED` `PaymentItem`s are excluded from `expectedIncome`.
   - `PaymentItem` with `feeStructure: null` maps to `expectedIncome.other`.
   - Non-`WAIVED` `StudentPayment` with no matching `PaymentItem` falls back to `totalAmount` in `expectedIncome.other`.
   - When `totalExpense > expectedIncome.total`, `finalProfit` is negative.
   - Empty arrays return `0` for all totals with no `NaN`.

- [ ] **Step 2: Run unit test to verify it fails**

Run: `pnpm --filter api exec vitest run src/report/financial-report.service.spec.ts`
Expected: FAIL because `result.expectedIncome` is `undefined`.

- [ ] **Step 3: Implement expected income, separated expenses, and profit calculations in `apps/api/src/report/financial-report.service.ts`**

In `getSummary()`:
- Ensure `itemQb` also selects `item.paymentId` (or `p.id`, `p.status`) or filter `items` where `item.payment?.status !== PaymentStatusEnum.WAIVED` (select `'p.id'`, `'p.status'` or `leftJoinAndSelect('item.payment', 'p')`).
- Group non-`WAIVED` `items` by `item.feeStructure?.category`:
  - `FeeCategoryEnum.TUITION` -> `schoolFee`
  - `FeeCategoryEnum.BOOK` -> `book`
  - anything else (including `null`/`undefined`) -> `other`
- For any non-`WAIVED` `StudentPayment` in `allPayments` whose `id` has no `PaymentItem` in `items`, add `Number(p.totalAmount || 0)` to `other`.
- Compute:
  - `expectedIncome = { schoolFee: Math.round(schoolFee), book: Math.round(book), other: Math.round(other), total: Math.round(schoolFee + book + other) }`
  - `totalOperationalExpense = Math.round(totalExpenses)`
  - `totalStaffSalary = Math.round(totalPayroll)`
  - `totalExpense = Math.round(totalExpenses + totalPayroll)`
  - `finalProfit = Math.round(expectedIncome.total - totalExpense)`
  - `actualProfit = Math.round(totalRevenue - totalExpense)`
- Include all new fields in the returned object.

- [ ] **Step 4: Run unit test to verify it passes**

Run: `pnpm --filter api exec vitest run src/report/financial-report.service.spec.ts`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/report/financial-report.service.ts apps/api/src/report/financial-report.service.spec.ts
git commit -m "feat(api): compute expectedIncome breakdown, totalExpense, and finalProfit in FinancialReportService"
```

---

### Task 3: Rework `FinancialReportView` UI & Component Tests

**Files:**
- Modify: `apps/web/src/features/reports/components/financial-report-view.tsx`
- Create: `apps/web/src/features/reports/components/financial-report-view.spec.tsx`

**Interfaces:**
- Consumes: `FinancialReportSummaryDto` via `useFinancialReportQuery` from `../hooks/use-financial-report`
- Consumes: `ReportKpiCard` from `./report-kpi-card`

- [ ] **Step 1: Write failing component test in `apps/web/src/features/reports/components/financial-report-view.spec.tsx`**

Mock `useFinancialReportQuery` returning:
```ts
{
  expectedIncome: { schoolFee: 12000, book: 3000, other: 500, total: 15500 },
  totalRevenue: 13000,
  totalOutstanding: 2500,
  totalExpenses: 4000,
  totalOperationalExpense: 4000,
  totalPayroll: 6000,
  totalStaffSalary: 6000,
  totalExpense: 10000,
  finalProfit: 5500,
  actualProfit: 3000,
  netOperatingMargin: 3000,
  collectionRate: 83.9,
  totalInvoicesCount: 20,
  paidInvoicesCount: 15,
  unpaidInvoicesCount: 3,
  overdueInvoicesCount: 2,
  monthlyTrends: [],
  revenueByCategory: [],
  expenseByCategory: [],
  paymentMethodsDistribution: [],
}
```
Assert the rendered view displays:
- `Expected School Income` and `$15,500`, plus `School Fee` (`$12,000`) and `Book` (`$3,000`)
- `Operational Expense` and `$4,000`
- `Total Staff Salary` and `$6,000`
- `Total Expense` and `$10,000`
- `Final Profit` and `$5,500` (plus `Actual Cash Profit: $3,000`)

- [ ] **Step 2: Run component test to verify it fails**

Run: `pnpm --filter web exec vitest run src/features/reports/components/financial-report-view.spec.tsx`
Expected: FAIL because the new labels (`Expected School Income`, `Operational Expense`, `Total Staff Salary`, `Total Expense`, `Final Profit`) are not rendered yet.

- [ ] **Step 3: Update `apps/web/src/features/reports/components/financial-report-view.tsx`**

1. Replace the top 5 KPI cards with:
   - **Expected School Income**: `$15,500` — subtitle showing `School Fee: $X • Book: $Y` (and `Collected: $Z (R%)`).
   - **Operational Expense**: `$4,000` — subtitle `Approved & paid school expenses`.
   - **Total Staff Salary**: `$6,000` — subtitle `Disbursed staff payroll`.
   - **Total Expense**: `$10,000` — subtitle `Operational + Staff Salary`.
   - **Final Profit**: `$5,500` (formatted cleanly for negative values as `-$X`) — subtitle `Actual Cash Profit: $3,000` and surplus/deficit color coding.
2. Add a clean **Financial Summary (P&L Breakdown)** card below the KPI cards showing:
   - Expected School Income (School Fee, Book, Other Fees, Total Expected)
   - Actual Collected Revenue & Outstanding Fees (with Collection Rate)
   - Operational Expense + Total Staff Salary = Total Expense
   - Final Profit (Expected) & Actual Cash Profit (Collected)
3. Keep the existing Monthly Cash Flow Trend, Revenue Streams, Operating Cost Distribution, and Payment Methods charts below.

- [ ] **Step 4: Run component test and linter to verify everything passes**

Run:
- `pnpm --filter web exec vitest run src/features/reports/components/financial-report-view.spec.tsx`
- `pnpm lint`
Expected: All tests PASS and `oxlint` reports 0 errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/reports/components/financial-report-view.tsx apps/web/src/features/reports/components/financial-report-view.spec.tsx
git commit -m "feat(web): rework FinancialReportView with expected income, separated expenses, and final profit"
```
