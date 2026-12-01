import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  PaymentStatusEnum,
  ExpenseStatusEnum,
  ReportDatePresetEnum,
  FeeCategoryEnum,
} from '@repo/contracts';
import { FinancialReportService } from './financial-report.service.js';

describe('FinancialReportService (Unit)', () => {
  let service: FinancialReportService;
  let mockPaymentRepo: any;
  let mockPaymentItemRepo: any;
  let mockExpenseRepo: any;
  let mockPayrollRepo: any;
  let mockStudentClassRepo: any;
  let mockStaffRepo: any;
  let mockClassRepo: any;

  beforeEach(() => {
    mockPaymentRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockPaymentItemRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockExpenseRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockPayrollRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockStudentClassRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockStaffRepo = {
      createQueryBuilder: vi.fn(),
    };
    mockClassRepo = {
      createQueryBuilder: vi.fn(),
    };

    service = new FinancialReportService(
      mockPaymentRepo,
      mockPaymentItemRepo,
      mockExpenseRepo,
      mockPayrollRepo,
      mockStudentClassRepo,
      mockStaffRepo,
      mockClassRepo,
    );
  });

  it('should compute financial summary metrics correctly', async () => {
    const mockPayments = [
      {
        id: 1,
        amountPaid: 500,
        amountDue: 0,
        totalAmount: 500,
        status: PaymentStatusEnum.PAID,
        paymentMethod: 'CASH',
        createdAt: new Date('2026-02-15'),
      },
      {
        id: 2,
        amountPaid: 300,
        amountDue: 200,
        totalAmount: 500,
        status: PaymentStatusEnum.PARTIAL,
        paymentMethod: 'BANK_TRANSFER',
        createdAt: new Date('2026-02-16'),
      },
    ];

    const mockExpenses = [
      {
        id: 1,
        amount: 200,
        category: 'UTILITIES',
        status: ExpenseStatusEnum.APPROVED,
        expenseDate: '2026-02-10',
      },
    ];

    const mockPayrolls = [
      {
        id: 1,
        year: 2026,
        month: 2,
        netSalary: 400,
        status: 'PAID',
        createdAt: new Date('2026-02-28'),
      },
    ];

    const mockPaymentItems = [
      {
        id: 1,
        paymentId: 1,
        payment: { id: 1, status: PaymentStatusEnum.PAID },
        feeStructure: { category: FeeCategoryEnum.TUITION },
        title: 'Tuition Fee',
        amount: 800,
      },
      {
        id: 2,
        paymentId: 2,
        payment: { id: 2, status: PaymentStatusEnum.PARTIAL },
        feeStructure: { category: FeeCategoryEnum.BOOK },
        title: 'Textbook Bundle',
        amount: 150,
      },
      {
        id: 3,
        paymentId: 2,
        payment: { id: 2, status: PaymentStatusEnum.PARTIAL },
        feeStructure: { category: FeeCategoryEnum.UNIFORM },
        title: 'School Uniform',
        amount: 50,
      },
    ];

    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    const mockEnrollments = [
      { class: { monthlyFee: 500 }, student: { discount: 0 } },
      { class: { monthlyFee: 300 }, student: { discount: 0 } },
    ];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayments));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock(mockExpenses));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayrolls));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPaymentItems));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock(mockEnrollments));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock([{ baseSalary: 400 }]));

    const result = await service.getSummary({ preset: ReportDatePresetEnum.THIS_MONTH });

    expect(result.expectedIncome).toEqual({
      schoolFee: 800,
      book: 150,
      other: 50,
      total: 1000,
    });
    expect(result.totalRevenue).toBe(800);
    expect(result.totalOutstanding).toBe(200);
    expect(result.totalExpenses).toBe(200);
    expect(result.totalOperationalExpense).toBe(200);
    expect(result.totalPayroll).toBe(400);
    expect(result.totalStaffSalary).toBe(400);
    expect(result.totalExpense).toBe(600);
    expect(result.finalProfit).toBe(400); // 1000 - 600
    expect(result.actualProfit).toBe(200); // 800 - 600
    expect(result.netOperatingMargin).toBe(200); // 800 - (200 + 400)
    expect(result.totalInvoicesCount).toBe(2);
    expect(result.paidInvoicesCount).toBe(1);
  });

  it('should exclude WAIVED invoices, handle null feeStructure, fallback unitemized invoices, and allow negative profit', async () => {
    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    const mockPayments = [
      { id: 1, amountPaid: 100, amountDue: 0, totalAmount: 100, status: PaymentStatusEnum.PAID, createdAt: new Date('2026-02-15') },
      { id: 2, amountPaid: 0, amountDue: 0, totalAmount: 500, status: PaymentStatusEnum.WAIVED, createdAt: new Date('2026-02-15') },
      { id: 3, amountPaid: 0, amountDue: 250, totalAmount: 250, status: PaymentStatusEnum.UNPAID, createdAt: new Date('2026-02-16') },
    ];
    const mockPaymentItems = [
      { id: 1, paymentId: 1, payment: { id: 1, status: PaymentStatusEnum.PAID }, feeStructure: null, amount: 100 },
      { id: 2, paymentId: 2, payment: { id: 2, status: PaymentStatusEnum.WAIVED }, feeStructure: { category: FeeCategoryEnum.TUITION }, amount: 500 },
    ];
    const mockExpenses = [{ id: 1, amount: 600, category: 'UTILITIES', status: ExpenseStatusEnum.PAID, expenseDate: '2026-02-10' }];
    const mockPayrolls = [{ id: 1, year: 2026, month: 2, netSalary: 400, status: 'PAID', createdAt: new Date('2026-02-28') }];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayments));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock(mockExpenses));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayrolls));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPaymentItems));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock([{ baseSalary: 400 }]));

    const result = await service.getSummary({ preset: ReportDatePresetEnum.THIS_MONTH });

    // Payment 1 has null feeStructure (100 -> other), Payment 2 is WAIVED (excluded), Payment 3 has no items (250 -> other fallback)
    expect(result.expectedIncome).toEqual({
      schoolFee: 0,
      book: 0,
      other: 350,
      total: 350,
    });
    expect(result.totalExpense).toBe(1000);
    expect(result.finalProfit).toBe(-650);
    expect(result.actualProfit).toBe(-900);
  });

  it('should return zeros without NaN when period has no records', async () => {
    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock([]));

    const result = await service.getSummary({ preset: ReportDatePresetEnum.THIS_MONTH });

    expect(result.expectedIncome).toEqual({ schoolFee: 0, book: 0, other: 0, total: 0 });
    expect(result.totalOperationalExpense).toBe(0);
    expect(result.totalStaffSalary).toBe(0);
    expect(result.totalExpense).toBe(0);
    expect(result.finalProfit).toBe(0);
    expect(result.actualProfit).toBe(0);
  });

  it('should generate CSV export of combined transaction ledgers', async () => {
    const mockPayments = [
      {
        id: 1,
        paymentNumber: 'INV-1001',
        student: { firstName: 'Sokha', lastName: 'Chan' },
        totalAmount: 500,
        amountPaid: 500,
        status: 'PAID',
        paymentMethod: 'CASH',
        createdAt: new Date('2026-02-15'),
      },
    ];
    const mockExpenses = [
      {
        id: 1,
        receiptRef: 'EXP-5001',
        title: 'Electricity Bill',
        vendor: 'EDC',
        category: 'UTILITIES',
        amount: 150,
        paymentMethod: 'BANK_TRANSFER',
        status: 'PAID',
        expenseDate: '2026-02-12',
      },
    ];

    const mockPayrolls = [
      {
        id: 1,
        year: 2026,
        month: 2,
        netSalary: 400,
        status: 'PAID',
        staff: { firstName: 'Dara', lastName: 'Kim' },
        createdAt: new Date('2026-02-28'),
      },
    ];
    const mockPaymentItems = [
      {
        id: 1,
        paymentId: 1,
        payment: { id: 1, status: PaymentStatusEnum.PAID },
        feeStructure: { category: FeeCategoryEnum.TUITION },
        amount: 500,
      },
    ];

    const createQbMock = (data: any) => ({
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    const mockEnrollments = [
      { class: { monthlyFee: 500 }, student: { discount: 0 } },
      { class: { monthlyFee: 300 }, student: { discount: 0 } },
    ];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayments));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock(mockExpenses));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPayrolls));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock(mockPaymentItems));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock(mockEnrollments));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock([{ baseSalary: 400 }]));

    const csv = await service.exportCsv({});
    expect(csv).toContain('Transaction Type');
    expect(csv).toContain('STUDENT_INVOICE');
    expect(csv).toContain('SCHOOL_EXPENSE');
    expect(csv).toContain('STAFF_SALARY');
    expect(csv).toContain('Chan Sokha');
    expect(csv).toContain('EDC');
    expect(csv).toContain('Expected School Income');
    expect(csv).toContain('Operational Expense');
    expect(csv).toContain('Expected Staff Salary');
    expect(csv).toContain('Total Expense');
    expect(csv).toContain('Final Profit');
  });

  it('should calculate expected schoolFee from active student enrollments minus discounts and scale by range months', async () => {
    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    // Class A ($5) x 3 students (one with $2 discount, one with $10 discount clamped to $0) + Class B ($10) x 1 student
    // Monthly total = 5 + 3 + 0 + 10 = 18
    const mockEnrollments = [
      { class: { monthlyFee: 5 }, student: { discount: 0 } },
      { class: { monthlyFee: 5 }, student: { discount: 2 } },
      { class: { monthlyFee: 5 }, student: { discount: 10 } },
      { class: { monthlyFee: 10 }, student: { discount: 0 } },
    ];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock(mockEnrollments));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock([]));

    const monthlyResult = await service.getSummary({ preset: ReportDatePresetEnum.THIS_MONTH });
    expect(monthlyResult.expectedIncome).toEqual({
      schoolFee: 18,
      book: 0,
      other: 0,
      total: 18,
    });

    const quarterlyResult = await service.getSummary({ preset: ReportDatePresetEnum.THIS_QUARTER });
    expect(quarterlyResult.expectedIncome).toEqual({
      schoolFee: 54,
      book: 0,
      other: 0,
      total: 54,
    });
  });

  it('should calculate expected staff salary from active staff baseSalary scaled by range months', async () => {
    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    const mockStaff = [
      { id: 1, baseSalary: 500 },
      { id: 2, baseSalary: 350 },
      { id: 3, baseSalary: 0 },
    ];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock(mockStaff));

    const monthlyResult = await service.getSummary({ preset: ReportDatePresetEnum.THIS_MONTH });
    expect(monthlyResult.totalStaffSalary).toBe(850);
    expect(monthlyResult.totalExpense).toBe(0);
    expect(monthlyResult.totalPayroll).toBe(0);

    const quarterlyResult = await service.getSummary({ preset: ReportDatePresetEnum.THIS_QUARTER });
    expect(quarterlyResult.totalStaffSalary).toBe(2550);
    expect(quarterlyResult.totalExpense).toBe(0);
  });

  it('should calculate HOURLY teacher expected salary from assigned Class schedule (Mon-Fri)', async () => {
    const createQbMock = (data: any) => ({
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(data),
    });

    const mockStaff = [
      { id: 1, salaryType: 'MONTHLY', baseSalary: 500, hourlyRate: 0 },
      { id: 2, salaryType: 'HOURLY', baseSalary: 0, hourlyRate: 2 },
    ];
    // 2026-12-01 (Tue) to 2026-12-07 (Mon): 5 Mon-Fri weekdays
    // Class: 07:30 - 11:30 (4h/day) * 5 days * $2/hr = $40; + $500 monthly = $540
    const mockClasses = [
      { id: 10, teacherId: 2, startTime: '07:30', endTime: '11:30' },
    ];

    mockPaymentRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockExpenseRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPayrollRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockPaymentItemRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStudentClassRepo.createQueryBuilder.mockReturnValue(createQbMock([]));
    mockStaffRepo.createQueryBuilder.mockReturnValue(createQbMock(mockStaff));
    mockClassRepo.createQueryBuilder.mockReturnValue(createQbMock(mockClasses));

    const result = await service.getSummary({
      startDate: '2026-12-01',
      endDate: '2026-12-07',
    });

    expect(result.totalStaffSalary).toBe(540);
  });
});
