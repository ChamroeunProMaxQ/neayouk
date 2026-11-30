import { forwardRef } from "react";
import {
  type StudentInvoiceAttribute,
  type SchoolProfileDto,
  PaymentMethodEnum,
} from "@repo/contracts";
import { useSchoolProfileQuery } from "@/features/settings";

export interface SchoolReceiptData {
  studentName: string;
  className: string;
  level?: string | number;
  academicYear?: string | number;
  date: string;
  receiptNumber?: string;
  paymentMethod?: PaymentMethodEnum | string;
  referenceNumber?: string;
  receivedBy?: string;
  paymentFor?: string[];
  items: Array<{
    description: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  total: number;
  discount: number;
  subtotal: number;
  amountPaid?: number;
  balance?: number;
  customTerms?: string[];
}

export interface SchoolReceiptProps {
  data?: SchoolReceiptData;
  invoice?: StudentInvoiceAttribute;
  profile?: SchoolProfileDto;
  className?: string;
}

const formatDateSafe = (rawDate?: string | Date | null): string => {
  if (!rawDate) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, "0")} / ${String(now.getMonth() + 1).padStart(2, "0")} / ${now.getFullYear()}`;
  }

  if (typeof rawDate === "string") {
    const cleanStr = rawDate.split("T")[0] || "";
    const parts = cleanStr.split("-");
    if (parts.length === 3 && parts[0] && parts[1] && parts[2] && parts[0].length === 4) {
      return `${parts[2].padStart(2, "0")} / ${parts[1].padStart(2, "0")} / ${parts[0]}`;
    }
  }

  const d = new Date(rawDate);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, "0")} / ${String(now.getMonth() + 1).padStart(2, "0")} / ${now.getFullYear()}`;
  }

  return `${String(d.getDate()).padStart(2, "0")} / ${String(d.getMonth() + 1).padStart(2, "0")} / ${d.getFullYear()}`;
};

const formatUsd = (val: number): string => {
  const num = Number(val || 0);
  return num.toFixed(2);
};

const PAYMENT_FOR_OPTIONS = [
  { key: "tuition", label: "Monthly tuition", keywords: ["tuition", "monthly"] },
  { key: "registration", label: "Registration", keywords: ["registration", "enroll", "admin"] },
  { key: "books", label: "Books", keywords: ["book", "material"] },
  { key: "uniform", label: "Uniform", keywords: ["uniform"] },
  { key: "other", label: "Other", keywords: [] },
] as const;

const CheckboxIndicator = ({ checked }: { checked: boolean }) => (
  <span
    aria-hidden="true"
    className={`inline-flex h-2.5 w-2.5 items-center justify-center border text-[8px] leading-none ${
      checked
        ? "border-[#0f4c75] bg-[#0f4c75] text-white"
        : "border-slate-500 bg-white text-transparent"
    }`}
  >
    {checked ? "✓" : ""}
  </span>
);

export const SchoolReceipt = forwardRef<HTMLDivElement, SchoolReceiptProps>(
  ({ data, invoice, profile: propProfile, className = "" }, ref) => {
    const { data: fetchedProfile } = useSchoolProfileQuery();
    const activeProfile = propProfile ?? fetchedProfile;

    const schoolNameEn = activeProfile?.name || "ELC Language Center";
    const schoolNameKm = activeProfile?.nameKhmer || "";
    const schoolMotto = activeProfile?.motto || "MORALITY • QUALITY • VIRTUE";
    const schoolLogo = activeProfile?.logoUrl || null;
    const schoolAddress = activeProfile?.address || "";
    const schoolPhone = activeProfile?.phone || "";
    const signatureTitle = activeProfile?.receiptSignatureTitle || "Received By";

    let derivedLevel = "";
    if (invoice?.className) {
      const match = invoice.className.match(/(?:grade|level|g|l)\s*(\d+)/i);
      if (match && match[1]) {
        derivedLevel = match[1];
      }
    }

    const invoiceLevelParts: string[] = [];
    if (invoice?.gradeLevel) {
      invoiceLevelParts.push(invoice.gradeLevel);
    } else if (derivedLevel) {
      invoiceLevelParts.push(derivedLevel);
    }
    if (invoice?.books && invoice.books.length > 0) {
      invoiceLevelParts.push(invoice.books.join(", "));
    }

    const items = data
      ? data.items
      : invoice?.items && invoice.items.length > 0
        ? invoice.items.map((item) => ({
            description: item.title,
            quantity: 1,
            price: Number(item.amount),
            total: Number(item.amount),
          }))
        : [
            {
              description: "English Tuition Fee",
              quantity: 1,
              price: Number(invoice?.subtotal || invoice?.totalAmount || 0),
              total: Number(invoice?.subtotal || invoice?.totalAmount || 0),
            },
          ];

    const subtotalAmount = data
      ? Number(data.total ?? items.reduce((s, i) => s + Number(i.total || 0), 0))
      : Number(invoice?.subtotal || invoice?.totalAmount || 0);

    const discountAmount = data
      ? Number(data.discount || 0)
      : Number(invoice?.discountAmount || 0);

    const totalDueAmount = data
      ? Math.max(0, subtotalAmount - discountAmount)
      : Number(invoice?.totalAmount ?? Math.max(0, subtotalAmount - discountAmount));

    const amountPaidValue = data
      ? Number(data.amountPaid ?? data.subtotal ?? totalDueAmount)
      : Number(invoice?.amountPaid || 0);

    const balanceValue = data
      ? Number(data.balance ?? Math.max(0, totalDueAmount - amountPaidValue))
      : Math.max(0, totalDueAmount - amountPaidValue);

    const receiptNumber =
      data?.receiptNumber ||
      invoice?.invoiceNumber ||
      `REC-${Date.now().toString().slice(-6)}`;

    const studentName =
      data?.studentName ||
      invoice?.studentName ||
      `Student #${invoice?.studentId || ""}`;

    const classNameValue =
      data?.className || invoice?.className || "—";

    const levelValue =
      data?.level !== undefined && data?.level !== ""
        ? String(data.level)
        : invoiceLevelParts.length > 0
          ? invoiceLevelParts.join(" / ")
          : "—";

    const academicYearValue =
      data?.academicYear !== undefined && data?.academicYear !== ""
        ? String(data.academicYear)
        : invoice?.academicYear
          ? String(invoice.academicYear)
          : invoice?.billingYear
            ? String(invoice.billingYear)
            : String(new Date().getFullYear());

    const formattedDate = data?.date || formatDateSafe(invoice?.issueDate || invoice?.createdAt);
    const paymentMethod = data?.paymentMethod || PaymentMethodEnum.CASH;
    const referenceNumber = data?.referenceNumber || "";
    const receivedBy = data?.receivedBy || "";

    // Determine checked "Payment For" categories from explicit list or item descriptions
    const lowerDescriptions = items.map((i) => i.description.toLowerCase());
    const explicitCategories = new Set((data?.paymentFor ?? []).map((c) => c.toLowerCase()));

    const isCategoryChecked = (key: string, keywords: readonly string[]) => {
      if (explicitCategories.size > 0) {
        return explicitCategories.has(key);
      }
      if (key === "other") {
        const matchedKnown = lowerDescriptions.some((desc) =>
          PAYMENT_FOR_OPTIONS.some(
            (opt) => opt.key !== "other" && opt.keywords.some((kw) => desc.includes(kw))
          )
        );
        return lowerDescriptions.length > 0 && !matchedKnown;
      }
      return lowerDescriptions.some((desc) => keywords.some((kw) => desc.includes(kw)));
    };

    const isCash = paymentMethod === PaymentMethodEnum.CASH;
    const isBankTransfer =
      paymentMethod === PaymentMethodEnum.BANK_TRANSFER ||
      paymentMethod === PaymentMethodEnum.KHQR;
    const isOtherMethod = !isCash && !isBankTransfer;

    const acknowledgementLines = activeProfile?.receiptFooterTerms
      ? activeProfile.receiptFooterTerms.split("\n").filter(Boolean)
      : data?.customTerms || [
          `This receipt confirms that the amount stated above has been received by ${schoolNameEn}. Please keep this document as proof of payment. Any outstanding balance remains payable according to the school's payment schedule.`,
        ];

    return (
      <div
        ref={ref}
        id="printable-receipt"
        className={`bg-white text-slate-900 mx-auto font-sans selection:bg-sky-100 receipt-a5-container ${className}`}
        style={{
          width: "100%",
          maxWidth: "560px",
          minHeight: "680px",
          padding: "24px 24px",
          boxSizing: "border-box",
        }}
      >
        {/* Top Header Branding */}
        <div className="flex items-center gap-4 pb-3 border-b-2 border-[#0f4c75]">
          <div className="w-16 h-16 flex-shrink-0 flex items-center justify-center">
            {schoolLogo ? (
              <img
                src={schoolLogo}
                alt={schoolNameEn}
                className="w-full h-full object-contain"
              />
            ) : (
              <svg viewBox="0 0 64 64" className="w-14 h-14" fill="none">
                <circle cx="32" cy="32" r="28" fill="#e0f2fe" stroke="#0f4c75" strokeWidth="2.5" />
                <path
                  d="M32 22c-5-2-11-2-15 1v19c4-2 10-2 15 0 5-2 11-2 15 0V23c-4-3-10-3-15-1z"
                  fill="#ffffff"
                  stroke="#0f4c75"
                  strokeWidth="1.75"
                />
                <path d="M32 22v20" stroke="#0f4c75" strokeWidth="1.75" />
                <path
                  d="M21 17l11-4.5L43 17l-11 4.5L21 17z"
                  fill="#9e2a2b"
                  stroke="#0f4c75"
                  strokeWidth="1.2"
                />
              </svg>
            )}
          </div>

          <div className="flex-1 min-w-0">
            {schoolNameKm && (
              <div
                className="text-sm font-bold text-[#9e2a2b] leading-tight"
                style={{
                  fontFamily: "'Khmer OS Muol Light', 'Siemreap', 'Battambang', serif",
                }}
              >
                {schoolNameKm}
              </div>
            )}
            <h2 className="text-xl font-extrabold text-[#9e2a2b] tracking-tight leading-tight">
              {schoolNameEn}
            </h2>
            {schoolMotto && (
              <p className="text-[10px] font-bold text-[#0f4c75] tracking-wider uppercase mt-0.5">
                {schoolMotto}
              </p>
            )}
            <p className="text-[11px] text-slate-600 mt-0.5">
              School Payment Receipt
              {schoolAddress ? ` • ${schoolAddress}` : ""}
              {schoolPhone ? ` • Tel: ${schoolPhone}` : ""}
            </p>
          </div>
        </div>

        {/* Document Title */}
        <div className="text-center my-4">
          <h1 className="text-lg font-extrabold text-[#0f4c75] tracking-wide uppercase">
            OFFICIAL SCHOOL RECEIPT
          </h1>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Please retain this receipt for your records.
          </p>
        </div>

        {/* Metadata Grid */}
        <div className="border border-slate-300 text-[11px] mb-4">
          <div className="grid grid-cols-12 border-b border-slate-300">
            <div className="col-span-7 px-2.5 py-1.5 border-r border-slate-300 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Receipt No.:</span>
              <span className="font-semibold text-slate-900 truncate">{receiptNumber}</span>
            </div>
            <div className="col-span-5 px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Date:</span>
              <span className="font-medium text-slate-900">{formattedDate}</span>
            </div>
          </div>

          <div className="grid grid-cols-12 border-b border-slate-300">
            <div className="col-span-7 px-2.5 py-1.5 border-r border-slate-300 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Student&apos;s Name:</span>
              <span className="font-semibold text-slate-900 truncate">{studentName}</span>
            </div>
            <div className="col-span-5 px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Class:</span>
              <span className="font-medium text-slate-900 truncate">{classNameValue}</span>
            </div>
          </div>

          <div className="grid grid-cols-12 border-b border-slate-300">
            <div className="col-span-7 px-2.5 py-1.5 border-r border-slate-300 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Level / Book:</span>
              <span className="font-medium text-slate-900 truncate">{levelValue}</span>
            </div>
            <div className="col-span-5 px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="font-bold text-slate-800 whitespace-nowrap">Academic Year:</span>
              <span className="font-medium text-slate-900">{academicYearValue}</span>
            </div>
          </div>

          <div className="px-2.5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-slate-800">Payment For:</span>
            {PAYMENT_FOR_OPTIONS.map((opt) => (
              <span key={opt.key} className="inline-flex items-center gap-1 text-slate-800">
                <CheckboxIndicator checked={isCategoryChecked(opt.key, opt.keywords)} />
                <span>{opt.label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Payment Details Table */}
        <div className="mb-4">
          <div className="text-[11px] font-extrabold text-[#164b73] uppercase tracking-wide mb-1.5">
            PAYMENT DETAILS
          </div>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr
                className="bg-[#164b73] text-white"
                style={{
                  backgroundColor: "#164b73",
                  color: "#ffffff",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
              >
                <th
                  className="py-2 px-2 text-center font-bold border-r border-[#6f94b5] w-10 bg-[#164b73] text-white"
                  style={{ backgroundColor: "#164b73", color: "#ffffff" }}
                >
                  No.
                </th>
                <th
                  className="py-2 px-2.5 text-center font-bold border-r border-[#6f94b5] bg-[#164b73] text-white"
                  style={{ backgroundColor: "#164b73", color: "#ffffff" }}
                >
                  Description
                </th>
                <th
                  className="py-2 px-2 text-center font-bold border-r border-[#6f94b5] w-12 bg-[#164b73] text-white"
                  style={{ backgroundColor: "#164b73", color: "#ffffff" }}
                >
                  Qty.
                </th>
                <th
                  className="py-2 px-2.5 text-center font-bold border-r border-[#6f94b5] w-24 bg-[#164b73] text-white"
                  style={{ backgroundColor: "#164b73", color: "#ffffff" }}
                >
                  Unit Price (USD)
                </th>
                <th
                  className="py-2 px-2.5 text-center font-bold w-24 bg-[#164b73] text-white"
                  style={{ backgroundColor: "#164b73", color: "#ffffff" }}
                >
                  Amount (USD)
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={idx} className="border-b border-slate-300">
                  <td className="py-2 px-2 text-center text-slate-700 border-r border-slate-300">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-2.5 text-left text-slate-900 font-medium border-r border-slate-300">
                    {item.description}
                  </td>
                  <td className="py-2 px-2 text-center text-slate-800 border-r border-slate-300">
                    {item.quantity}
                  </td>
                  <td className="py-2 px-2.5 text-right text-slate-800 border-r border-slate-300">
                    ${formatUsd(item.price)}
                  </td>
                  <td className="py-2 px-2.5 text-right font-semibold text-slate-900">
                    ${formatUsd(item.total)}
                  </td>
                </tr>
              ))}
              {invoice?.notes && (
                <tr className="border-b border-slate-300 bg-slate-50/50">
                  <td className="py-1.5 px-2 text-center text-slate-500 border-r border-slate-300" />
                  <td
                    colSpan={4}
                    className="py-1.5 px-2.5 text-left text-[10px] text-slate-600 italic"
                  >
                    Additional: {invoice.notes}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Received By & Financial Summary */}
        <div className="flex items-start justify-between gap-6 mb-4">
          <div className="w-44 pt-1">
            <div className="text-xs font-semibold text-slate-800 mb-10">
              {signatureTitle}:
            </div>
            {receivedBy && (
              <div className="text-[11px] font-medium text-slate-900 mb-1">{receivedBy}</div>
            )}
            <div className="border-b border-slate-400 w-full" />
          </div>

          <div className="w-60 text-[11px] space-y-1">
            <div className="flex justify-between items-center px-2 py-0.5">
              <span className="font-bold text-slate-800">Subtotal</span>
              <span className="font-semibold text-slate-900">USD {formatUsd(subtotalAmount)}</span>
            </div>
            <div className="flex justify-between items-center px-2 py-0.5">
              <span className="font-bold text-slate-800">Discount</span>
              <span className="font-semibold text-slate-900">USD {formatUsd(discountAmount)}</span>
            </div>
            <div className="flex justify-between items-center px-2 py-1 border border-[#0f4c75] bg-[#f0f6fa]">
              <span className="font-extrabold text-[#0f4c75]">TOTAL DUE</span>
              <span className="font-extrabold text-[#0f4c75]">USD {formatUsd(totalDueAmount)}</span>
            </div>
            <div className="flex justify-between items-center px-2 py-0.5">
              <span className="font-bold text-slate-800">Amount Paid</span>
              <span className="font-semibold text-slate-900">USD {formatUsd(amountPaidValue)}</span>
            </div>
            <div className="flex justify-between items-center px-2 py-0.5">
              <span className="font-bold text-slate-800">Balance</span>
              <span className="font-semibold text-slate-900">USD {formatUsd(balanceValue)}</span>
            </div>
          </div>
        </div>

        {/* Payment Method & Reference Box */}
        <div className="border border-slate-300 bg-slate-50/70 text-[11px] mb-4">
          <div className="px-2.5 py-1.5 border-b border-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-slate-800">Payment Method:</span>
            <span className="inline-flex items-center gap-1 text-slate-800">
              <CheckboxIndicator checked={isCash} />
              <span>Cash</span>
            </span>
            <span className="inline-flex items-center gap-1 text-slate-800">
              <CheckboxIndicator checked={isBankTransfer} />
              <span>ABA / Bank Transfer</span>
            </span>
            <span className="inline-flex items-center gap-1 text-slate-800">
              <CheckboxIndicator checked={isOtherMethod} />
              <span>
                Other{isOtherMethod && paymentMethod ? `: ${paymentMethod}` : ""}
              </span>
            </span>
          </div>
          <div className="px-2.5 py-1.5 flex items-center gap-1.5">
            <span className="font-bold text-slate-800 whitespace-nowrap">
              Transaction / Reference No. (if applicable):
            </span>
            <span className="font-medium text-slate-900 truncate">
              {referenceNumber || "—"}
            </span>
          </div>
        </div>

        {/* Acknowledgement Footer */}
        <div className="pt-1">
          <h4 className="text-[10px] font-extrabold text-[#0f4c75] uppercase tracking-wide mb-1">
            ACKNOWLEDGEMENT
          </h4>
          <div className="space-y-1 text-[10px] text-slate-600 leading-relaxed">
            {acknowledgementLines.map((line, idx) => (
              <p key={idx}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    );
  }
);

SchoolReceipt.displayName = "SchoolReceipt";
