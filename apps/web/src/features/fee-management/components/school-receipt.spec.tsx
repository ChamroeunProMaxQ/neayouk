import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BranchStatusEnum,
  PaymentMethodEnum,
  PaymentStatusEnum,
  type SchoolProfileDto,
  type StudentInvoiceAttribute,
} from "@repo/contracts";
import { SchoolReceipt, type SchoolReceiptData } from "./school-receipt";

const mockProfile: SchoolProfileDto = {
  id: 1,
  uuid: "11111111-1111-1111-1111-111111111111",
  name: "ELC Language Center",
  nameKhmer: "សាលា នាយក",
  code: "ELC-01",
  phone: "+855 12 345 678",
  email: "billing@elc.edu.kh",
  website: "https://elc.edu.kh",
  motto: "MORALITY • QUALITY • VIRTUE",
  address: "Phnom Penh, Cambodia",
  logoUrl: "/uploads/logos/elc-crest.png",
  receiptFooterTerms: "Custom Rule 1: No refunds\nCustom Rule 2: Official copy",
  receiptSignatureTitle: "Lead Accountant",
  isDefault: true,
  status: BranchStatusEnum.ACTIVE,
};

const mockReceiptData: SchoolReceiptData = {
  studentName: "Sokha Chamroeun",
  className: "Grade 10A",
  level: "10",
  academicYear: "2026",
  date: "07 / 09 / 2026",
  receiptNumber: "REC-2026-001",
  paymentMethod: PaymentMethodEnum.KHQR,
  referenceNumber: "ABA-998877",
  items: [
    {
      description: "Semester 1 Tuition Fee",
      quantity: 1,
      price: 250,
      total: 250,
    },
    {
      description: "Textbooks & Materials",
      quantity: 2,
      price: 25,
      total: 50,
    },
  ],
  total: 300,
  discount: 30,
  subtotal: 270,
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("SchoolReceipt", () => {
  it("binds universal school profile branding and receipt data dynamically", () => {
    render(<SchoolReceipt data={mockReceiptData} profile={mockProfile} />, {
      wrapper: createWrapper(),
    });

    // Header & Branding
    expect(screen.getAllByText("ELC Language Center").length).toBeGreaterThan(0);
    expect(screen.getByText("សាលា នាយក")).toBeInTheDocument();
    expect(screen.getByText("MORALITY • QUALITY • VIRTUE")).toBeInTheDocument();
    expect(screen.getByText("OFFICIAL SCHOOL RECEIPT")).toBeInTheDocument();

    // Logo
    const logoImg = screen.getByAltText("ELC Language Center");
    expect(logoImg).toBeInTheDocument();
    expect(logoImg).toHaveAttribute("src", "/uploads/logos/elc-crest.png");

    // Address & Contact
    expect(screen.getByText(/Phnom Penh, Cambodia/i)).toBeInTheDocument();
    expect(screen.getByText(/Tel: \+855 12 345 678/i)).toBeInTheDocument();

    // Student & Receipt Metadata
    expect(screen.getByText("REC-2026-001")).toBeInTheDocument();
    expect(screen.getByText("Sokha Chamroeun")).toBeInTheDocument();
    expect(screen.getByText("Grade 10A")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(screen.getByText("07 / 09 / 2026")).toBeInTheDocument();

    // Line items and financial summary
    expect(screen.getByText("Semester 1 Tuition Fee")).toBeInTheDocument();
    expect(screen.getByText("Textbooks & Materials")).toBeInTheDocument();
    expect(screen.getByText("USD 300.00")).toBeInTheDocument();
    expect(screen.getByText("USD 30.00")).toBeInTheDocument();
    expect(screen.getAllByText("USD 270.00").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("USD 0.00")).toBeInTheDocument();

    // Reference & Custom receipt terms / signature
    expect(screen.getByText("ABA-998877")).toBeInTheDocument();
    expect(screen.getByText("Custom Rule 1: No refunds")).toBeInTheDocument();
    expect(screen.getByText("Custom Rule 2: Official copy")).toBeInTheDocument();
    expect(screen.getByText("Lead Accountant:")).toBeInTheDocument();
  });

  it("renders invoice balance correctly for partial payments", () => {
    const partialInvoice: StudentInvoiceAttribute = {
      id: 42,
      uuid: "22222222-2222-2222-2222-222222222222",
      invoiceNumber: "INV-202611-0042",
      studentId: 7,
      studentName: "Dara Sok",
      className: "Level 4 Morning",
      gradeLevel: "Level 4",
      academicYear: "2026-2027",
      books: ["Let's Go 4", "Workbook 4"],
      billingYear: 2026,
      billingMonth: 11,
      issueDate: "2026-11-30",
      subtotal: 120,
      discountAmount: 20,
      totalAmount: 100,
      amountPaid: 60,
      status: PaymentStatusEnum.PARTIAL,
      items: [
        { title: "English Tuition Fee", amount: 100 },
        { title: "Books / Learning Materials", amount: 20 },
      ],
    };

    render(<SchoolReceipt invoice={partialInvoice} profile={mockProfile} />, {
      wrapper: createWrapper(),
    });

    expect(screen.getByText("INV-202611-0042")).toBeInTheDocument();
    expect(screen.getByText("Dara Sok")).toBeInTheDocument();
    expect(screen.getByText("Level 4 Morning")).toBeInTheDocument();
    expect(screen.getByText("Level 4 / Let's Go 4, Workbook 4")).toBeInTheDocument();
    expect(screen.getByText("2026-2027")).toBeInTheDocument();
    expect(screen.getByText("USD 120.00")).toBeInTheDocument();
    expect(screen.getByText("USD 20.00")).toBeInTheDocument();
    expect(screen.getByText("USD 100.00")).toBeInTheDocument();
    expect(screen.getByText("USD 60.00")).toBeInTheDocument();
    expect(screen.getByText("USD 40.00")).toBeInTheDocument();
  });
});
