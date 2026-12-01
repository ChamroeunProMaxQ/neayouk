import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { FinancialReportView } from './financial-report-view';
import { useFinancialReportQuery } from '../hooks/use-financial-report';

vi.mock('../hooks/use-financial-report', () => ({
  useFinancialReportQuery: vi.fn(() => ({
    isLoading: false,
    data: {
      data: {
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
      },
    },
  })),
}));

vi.mock('./charts/revenue-expense-trend-chart', () => ({
  RevenueExpenseTrendChart: () => <div data-testid="trend-chart" />,
}));
vi.mock('./charts/expense-category-chart', () => ({
  ExpenseCategoryChart: () => <div data-testid="category-chart" />,
}));
vi.mock('./charts/payment-method-pie-chart', () => ({
  PaymentMethodPieChart: () => <div data-testid="payment-method-chart" />,
}));

describe('FinancialReportView (Component)', () => {
  it('renders Expected School Income (School Fee & Book), Operational Expense, Expected Staff Salary, Total Expense, and Final Profit', () => {
    render(<FinancialReportView />);

    expect(screen.getAllByText('Expected School Income').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$15,500').length).toBeGreaterThan(0);
    expect(screen.getByText(/School Fee: \$12,000/)).toBeInTheDocument();
    expect(screen.getByText(/Book: \$3,000/)).toBeInTheDocument();

    expect(screen.getAllByText('Operational Expense').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$4,000').length).toBeGreaterThan(0);

    expect(screen.getAllByText('Expected Staff Salary').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$6,000').length).toBeGreaterThan(0);

    expect(screen.getAllByText('Total Expense').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$10,000').length).toBeGreaterThan(0);

    expect(screen.getAllByText('Final Profit').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$5,500').length).toBeGreaterThan(0);
    expect(screen.getByText(/Actual Cash Profit: \$3,000/)).toBeInTheDocument();
    expect(screen.getByText('Other Fees')).toBeInTheDocument();
    expect(screen.getByText('$500')).toBeInTheDocument();
  });

  it('formats negative/deficit profit as -$X and handles empty zero state', () => {
    vi.mocked(useFinancialReportQuery).mockReturnValueOnce({
      isLoading: false,
      data: {
        data: {
          expectedIncome: { schoolFee: 2000, book: 0, other: 0, total: 2000 },
          totalRevenue: 1500,
          totalOutstanding: 500,
          totalExpenses: 1200,
          totalOperationalExpense: 1200,
          totalPayroll: 2000,
          totalStaffSalary: 2000,
          totalExpense: 3200,
          finalProfit: -1200,
          actualProfit: -1700,
          netOperatingMargin: -1700,
          collectionRate: 75,
          totalInvoicesCount: 2,
          paidInvoicesCount: 1,
          unpaidInvoicesCount: 1,
          overdueInvoicesCount: 0,
          monthlyTrends: [],
          revenueByCategory: [],
          expenseByCategory: [],
          paymentMethodsDistribution: [],
        },
      },
    } as any);

    render(<FinancialReportView />);

    expect(screen.getAllByText('-$1,200').length).toBeGreaterThan(0);
    expect(screen.getByText(/Actual Cash Profit: -\$1,700/)).toBeInTheDocument();
    expect(screen.queryByText('Other Fees')).not.toBeInTheDocument();
  });
});
