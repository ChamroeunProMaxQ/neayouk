import { useState, useId, type FC } from 'react';
import {
  DollarSign,
  CreditCard,
  TrendingUp,
  Download,
  Printer,
  Calendar,
  Users,
  Receipt,
  Wallet,
} from 'lucide-react';
import { ReportDatePresetEnum, API_ROUTE } from '@repo/contracts';
import { apiClient } from '@/shared/lib/api-client';
import { useFinancialReportQuery } from '../hooks/use-financial-report';
import { ReportKpiCard } from './report-kpi-card';
import { RevenueExpenseTrendChart } from './charts/revenue-expense-trend-chart';
import { PaymentMethodPieChart } from './charts/payment-method-pie-chart';
import { ExpenseCategoryChart } from './charts/expense-category-chart';

export const FinancialReportView: FC = () => {
  const [preset, setPreset] = useState<ReportDatePresetEnum>(ReportDatePresetEnum.THIS_MONTH);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const startDateInputId = useId();
  const endDateInputId = useId();

  const queryParams = {
    preset: preset === ReportDatePresetEnum.CUSTOM ? undefined : preset,
    startDate: preset === ReportDatePresetEnum.CUSTOM ? startDate : undefined,
    endDate: preset === ReportDatePresetEnum.CUSTOM ? endDate : undefined,
  };

  const { data, isLoading } = useFinancialReportQuery(queryParams);
  const summary = data?.data;

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const res = await apiClient.get<string>(API_ROUTE.REPORT.FINANCIAL_EXPORT, {
        params: queryParams,
        responseType: 'text',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `financial-report-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (amount: number) => {
    const rounded = Math.round(amount);
    return rounded < 0
      ? `-$${Math.abs(rounded).toLocaleString()}`
      : `$${rounded.toLocaleString()}`;
  };

  const expectedIncome = summary?.expectedIncome ?? {
    schoolFee: 0,
    book: 0,
    other: 0,
    total: 0,
  };
  const operationalExpense = summary?.totalOperationalExpense ?? summary?.totalExpenses ?? 0;
  const disbursedPayroll = summary?.totalPayroll ?? 0;
  const staffSalary = summary?.totalStaffSalary ?? summary?.totalPayroll ?? 0;
  const totalExpense = summary?.totalExpense ?? operationalExpense + disbursedPayroll;
  const finalProfit = summary?.finalProfit ?? expectedIncome.total - totalExpense;
  const actualProfit = summary?.actualProfit ?? (summary?.totalRevenue ?? 0) - totalExpense;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Financial Reports & Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor institutional cash flows, tuition collections, operational expenses, and net margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Presets */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600">
            {[
              { label: 'This Month', value: ReportDatePresetEnum.THIS_MONTH },
              { label: 'Last Month', value: ReportDatePresetEnum.LAST_MONTH },
              { label: 'This Quarter', value: ReportDatePresetEnum.THIS_QUARTER },
              { label: 'This Year', value: ReportDatePresetEnum.THIS_YEAR },
              { label: 'Custom', value: ReportDatePresetEnum.CUSTOM },
            ].map((p) => (
              <button
                key={p.value}
                onClick={() => setPreset(p.value)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  preset === p.value ? 'bg-white text-slate-800 shadow-xs font-bold' : 'hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Export Actions */}
          <button
            onClick={handleExportCsv}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker when CUSTOM preset is active */}
      {preset === ReportDatePresetEnum.CUSTOM && (
        <div className="flex items-center gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
          <Calendar className="w-4 h-4 text-slate-400" />
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor={startDateInputId} className="text-slate-500 font-medium">From:</label>
            <input
              id={startDateInputId}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 text-xs focus:ring-1 focus:ring-[#45AC5E]"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor={endDateInputId} className="text-slate-500 font-medium">To:</label>
            <input
              id={endDateInputId}
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 text-xs focus:ring-1 focus:ring-[#45AC5E]"
            />
          </div>
        </div>
      )}

      {/* Top Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <ReportKpiCard
          title="Expected School Income"
          value={isLoading ? '...' : formatCurrency(expectedIncome.total)}
          subtitle={`School Fee: ${formatCurrency(expectedIncome.schoolFee)} • Book: ${formatCurrency(expectedIncome.book)}`}
          icon={<DollarSign className="w-4 h-4" />}
          iconBgColor="bg-[#EBF6EE]"
          iconColor="text-[#45AC5E]"
        />

        <ReportKpiCard
          title="Operational Expense"
          value={isLoading ? '...' : formatCurrency(operationalExpense)}
          subtitle="Approved & paid school expenses"
          icon={<Receipt className="w-4 h-4" />}
          iconBgColor="bg-amber-50"
          iconColor="text-amber-600"
        />

        <ReportKpiCard
          title="Expected Staff Salary"
          value={isLoading ? '...' : formatCurrency(staffSalary)}
          subtitle="Active staff base salaries"
          icon={<Users className="w-4 h-4" />}
          iconBgColor="bg-violet-50"
          iconColor="text-violet-600"
        />

        <ReportKpiCard
          title="Total Expense"
          value={isLoading ? '...' : formatCurrency(totalExpense)}
          subtitle="Operational + Disbursed Payroll"
          icon={<CreditCard className="w-4 h-4" />}
          iconBgColor="bg-rose-50"
          iconColor="text-rose-600"
        />

        <ReportKpiCard
          title="Final Profit"
          value={isLoading ? '...' : formatCurrency(finalProfit)}
          subtitle={`Actual Cash Profit: ${formatCurrency(actualProfit)}`}
          icon={<TrendingUp className="w-4 h-4" />}
          iconBgColor={finalProfit >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}
          iconColor={finalProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}
        />
      </div>

      {/* Financial Summary (P&L Breakdown) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Financial Summary (Expected vs. Collected)</h2>
            <p className="text-xs text-slate-400">
              Breakdown of expected school income, expenses, staff salaries, and profit
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
            Collected: <span className="text-slate-900">{formatCurrency(summary?.totalRevenue ?? 0)}</span>{' '}
            ({summary?.collectionRate ?? 0}% of billed) • Outstanding:{' '}
            <span className="text-amber-600">{formatCurrency(summary?.totalOutstanding ?? 0)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Income Breakdown */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2">
            <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Expected School Income
            </div>
            <div className="flex justify-between text-slate-600">
              <span>School Fee (Tuition)</span>
              <span className="font-semibold text-slate-800">{formatCurrency(expectedIncome.schoolFee)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Book</span>
              <span className="font-semibold text-slate-800">{formatCurrency(expectedIncome.book)}</span>
            </div>
            {expectedIncome.other > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Other Fees</span>
                <span className="font-semibold text-slate-800">{formatCurrency(expectedIncome.other)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
              <span>Total Expected Income</span>
              <span className="text-[#45AC5E]">{formatCurrency(expectedIncome.total)}</span>
            </div>
          </div>

          {/* Expense Breakdown */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2">
            <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Expense Breakdown
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Operational Expense</span>
              <span className="font-semibold text-slate-800">{formatCurrency(operationalExpense)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Disbursed Staff Salary</span>
              <span className="font-semibold text-slate-800">{formatCurrency(disbursedPayroll)}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
              <span>Total Expense</span>
              <span className="text-rose-600">{formatCurrency(totalExpense)}</span>
            </div>
            <div className="flex justify-between text-slate-400 pt-1">
              <span>Expected Staff Salary (Active Staff)</span>
              <span className="font-medium text-slate-500">{formatCurrency(staffSalary)}</span>
            </div>
          </div>

          {/* Profit Summary */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-100 space-y-2">
            <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Profit Summary
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Expected Income − Total Expense</span>
              <span className={`font-bold ${finalProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {formatCurrency(finalProfit)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Collected Cash − Total Expense</span>
              <span className={`font-semibold ${actualProfit >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>
                {formatCurrency(actualProfit)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
              <span>Final Profit</span>
              <span className={finalProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                {formatCurrency(finalProfit)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Cash Flow Trends */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Monthly Cash Flow Trend</h2>
              <p className="text-xs text-slate-400">Comparing Revenue Inflows against Operating Costs and Payroll</p>
            </div>
            <div className="p-2 bg-[#EBF6EE] rounded-lg text-[#45AC5E]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <RevenueExpenseTrendChart data={summary?.monthlyTrends ?? []} height={320} />
        </div>

        {/* Right 1 Col: Revenue Streams Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Revenue Streams</h2>
              <p className="text-xs text-slate-400">Income distribution by fee category</p>
            </div>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>

          <ExpenseCategoryChart data={summary?.revenueByCategory ?? []} height={280} />
        </div>
      </div>

      {/* Bottom Charts & Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Operating Expense Categories */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Operating Cost Distribution</h2>
              <p className="text-xs text-slate-400">Breakdown of utilities, supplies, maintenance, and salaries</p>
            </div>
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>

          <ExpenseCategoryChart data={summary?.expenseByCategory ?? []} height={280} />
        </div>

        {/* Payment Methods */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Payment Methods</h2>
              <p className="text-xs text-slate-400">Transactions collected via Cash, Bank Transfer, and Cards</p>
            </div>
            <div className="p-2 bg-sky-50 rounded-lg text-sky-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>

          <PaymentMethodPieChart data={summary?.paymentMethodsDistribution ?? []} height={280} />
        </div>
      </div>
    </div>
  );
};
