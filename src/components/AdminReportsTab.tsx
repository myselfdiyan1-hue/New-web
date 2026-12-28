import { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  IndianRupee,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import type { OrderStatus, PaymentOrder } from '../types';

type DurationPreset = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom';
type StatusFilter = 'all' | OrderStatus;

interface AdminReportsTabProps {
  orders: PaymentOrder[];
  siteName: string;
  loading: boolean;
  onNotify: (msg: string) => void;
}

function getOrderIdDisplay(order: PaymentOrder): string {
  return order.orderRef || order.id;
}

function getOrderProducts(order: PaymentOrder): string {
  if (order.courseTitles && order.courseTitles.length > 0) {
    return order.courseTitles.join(', ');
  }
  return order.courseTitle || '—';
}

function getOrderTimestampMs(order: PaymentOrder): number | null {
  if (typeof order.createdAtMs === 'number' && Number.isFinite(order.createdAtMs) && order.createdAtMs > 0) {
    return order.createdAtMs;
  }
  const idMatch = /^ord-(\d{12,14})/.exec(order.id);
  if (idMatch) {
    const parsed = Number(idMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (order.createdAtLabel) {
    const parsed = Date.parse(order.createdAtLabel);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateReadable(dateStr: string): string {
  if (!dateStr) return '';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatRupeeUI(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function formatRupeePdf(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString('en-IN')}`;
}

function slugifyFileName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'store';
}

function statusLabel(status: OrderStatus): string {
  if (status === 'approved') return 'Approved';
  if (status === 'rejected') return 'Rejected';
  return 'Pending';
}

function computePresetRange(preset: DurationPreset): { from: string; to: string } {
  const now = new Date();
  const todayStr = toDateInputValue(now);

  if (preset === 'today') {
    return { from: todayStr, to: todayStr };
  }
  if (preset === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { from: toDateInputValue(start), to: todayStr };
  }
  if (preset === '30d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { from: toDateInputValue(start), to: todayStr };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toDateInputValue(start), to: todayStr };
  }
  return { from: '', to: '' };
}

export function AdminReportsTab({
  orders,
  siteName,
  loading,
  onNotify,
}: AdminReportsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [preset, setPreset] = useState<DurationPreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const handleSelectPreset = (nextPreset: DurationPreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'custom') return;
    const range = computePresetRange(nextPreset);
    setFromDate(range.from);
    setToDate(range.to);
  };

  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    setPreset('custom');
  };

  const handleToDateChange = (val: string) => {
    setToDate(val);
    setPreset('custom');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPreset('all');
    setFromDate('');
    setToDate('');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    preset !== 'all' ||
    fromDate !== '' ||
    toDate !== '';

  const durationLabel = useMemo(() => {
    if (preset === 'all' && !fromDate && !toDate) return 'All Time';
    if (preset === 'today') return `Today (${formatDateReadable(fromDate)})`;
    if (preset === '7d') return `Last 7 Days (${formatDateReadable(fromDate)} - ${formatDateReadable(toDate)})`;
    if (preset === '30d') return `Last 30 Days (${formatDateReadable(fromDate)} - ${formatDateReadable(toDate)})`;
    if (preset === 'month') return `This Month (${formatDateReadable(fromDate)} - ${formatDateReadable(toDate)})`;
    if (fromDate && toDate) return `${formatDateReadable(fromDate)} - ${formatDateReadable(toDate)}`;
    if (fromDate) return `From ${formatDateReadable(fromDate)}`;
    if (toDate) return `Up to ${formatDateReadable(toDate)}`;
    return 'Custom Range';
  }, [preset, fromDate, toDate]);

  // Step 1: filter by duration + search (used for accurate status pill counts)
  const dateAndSearchFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const startMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const endMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

    return orders.filter((order) => {
      if (startMs !== null || endMs !== null) {
        const ts = getOrderTimestampMs(order);
        if (ts === null) return false;
        if (startMs !== null && ts < startMs) return false;
        if (endMs !== null && ts > endMs) return false;
      }

      if (q) {
        const orderRef = (order.orderRef || '').toLowerCase();
        const rawId = (order.id || '').toLowerCase();
        const utr = (order.utr || '').toLowerCase();
        const userName = (order.userName || '').toLowerCase();
        const userEmail = (order.userEmail || '').toLowerCase();
        const products = getOrderProducts(order).toLowerCase();
        const matched =
          orderRef.includes(q) ||
          rawId.includes(q) ||
          utr.includes(q) ||
          userName.includes(q) ||
          userEmail.includes(q) ||
          products.includes(q);
        if (!matched) return false;
      }

      return true;
    });
  }, [orders, searchQuery, fromDate, toDate]);

  // Step 2: filter by selected status pill
  const filteredOrders = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? dateAndSearchFiltered
        : dateAndSearchFiltered.filter((o) => o.status === statusFilter);
    return [...base].sort((a, b) => (getOrderTimestampMs(b) ?? 0) - (getOrderTimestampMs(a) ?? 0));
  }, [dateAndSearchFiltered, statusFilter]);

  const statusCounts = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const o of dateAndSearchFiltered) {
      if (o.status === 'approved') approved += 1;
      else if (o.status === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { all: dateAndSearchFiltered.length, approved, pending, rejected };
  }, [dateAndSearchFiltered]);

  const summary = useMemo(() => {
    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let approvedRevenue = 0;
    let totalAmount = 0;

    for (const o of filteredOrders) {
      const amt = Number(o.amountINR || 0);
      totalAmount += amt;
      if (o.status === 'approved') {
        approvedCount += 1;
        approvedRevenue += amt;
      } else if (o.status === 'rejected') {
        rejectedCount += 1;
      } else {
        pendingCount += 1;
      }
    }

    return {
      totalOrders: filteredOrders.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      approvedRevenue,
      totalAmount,
    };
  }, [filteredOrders]);

  const handleCopyOrderId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedId(orderId);
      onNotify(`Copied Order ID: ${orderId}`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === orderId ? null : prev));
      }, 1600);
    } catch {
      onNotify('Could not copy Order ID');
    }
  };

  const handleDownloadPdf = () => {
    if (filteredOrders.length === 0) {
      onNotify('No orders found to export.');
      return;
    }

    setExporting(true);
    try {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 12;

      // Top dark header band with amber accent line
      doc.setFillColor(17, 24, 39);
      doc.rect(0, 0, pageWidth, 26, 'F');
      doc.setFillColor(245, 158, 11);
      doc.rect(0, 26, pageWidth, 1.5, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(`${siteName.toUpperCase()} — ORDERS & SALES REPORT`, marginX, 11.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(209, 213, 219);
      const generatedAt = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      doc.text(`Duration: ${durationLabel}`, marginX, 18.5);
      doc.text(`Generated: ${generatedAt}`, pageWidth - marginX, 11.5, { align: 'right' });

      const filterParts: string[] = [`Status: ${statusFilter === 'all' ? 'All' : statusLabel(statusFilter)}`];
      if (searchQuery.trim()) filterParts.push(`Search: "${searchQuery.trim()}"`);
      doc.text(filterParts.join('  |  '), pageWidth - marginX, 18.5, { align: 'right' });

      // Summary KPI row
      const boxY = 32;
      const boxH = 14;
      const gap = 4;
      const boxCount = 5;
      const boxW = (pageWidth - marginX * 2 - gap * (boxCount - 1)) / boxCount;

      const kpis: Array<{ label: string; value: string; accent: [number, number, number] }> = [
        { label: 'TOTAL ORDERS', value: String(summary.totalOrders), accent: [55, 65, 81] },
        { label: 'APPROVED', value: String(summary.approvedCount), accent: [5, 150, 105] },
        { label: 'PENDING', value: String(summary.pendingCount), accent: [217, 119, 6] },
        { label: 'REJECTED', value: String(summary.rejectedCount), accent: [220, 38, 38] },
        { label: 'APPROVED REVENUE', value: formatRupeePdf(summary.approvedRevenue), accent: [180, 83, 9] },
      ];

      kpis.forEach((kpi, idx) => {
        const x = marginX + idx * (boxW + gap);
        doc.setFillColor(249, 250, 251);
        doc.setDrawColor(229, 231, 235);
        doc.roundedRect(x, boxY, boxW, boxH, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(107, 114, 128);
        doc.text(kpi.label, x + 3, boxY + 5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
        doc.text(kpi.value, x + 3, boxY + 11.2);
      });

      const tableRows = filteredOrders.map((order, idx) => [
        String(idx + 1),
        getOrderIdDisplay(order),
        order.createdAtLabel || '—',
        statusLabel(order.status),
        order.userName || 'Student',
        order.userEmail || '—',
        getOrderProducts(order),
        order.utr || '—',
        formatRupeePdf(order.amountINR),
      ]);

      autoTable(doc, {
        startY: boxY + boxH + 5,
        margin: { left: marginX, right: marginX, bottom: 14 },
        head: [['#', 'Order ID', 'Date & Time', 'Status', 'User Name', 'Email', 'Product(s)', 'UTR', 'Price']],
        body: tableRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.5,
          cellPadding: 2.3,
          textColor: [31, 41, 55],
          lineColor: [229, 231, 235],
          lineWidth: 0.2,
          overflow: 'linebreak',
          valign: 'middle',
        },
        headStyles: {
          fillColor: [245, 158, 11],
          textColor: [17, 24, 39],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'left',
        },
        alternateRowStyles: {
          fillColor: [252, 252, 253],
        },
        columnStyles: {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 25, fontStyle: 'bold' },
          2: { cellWidth: 32 },
          3: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
          4: { cellWidth: 30 },
          5: { cellWidth: 44 },
          6: { cellWidth: 63 },
          7: { cellWidth: 30 },
          8: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 3) {
            const raw = String(data.cell.raw || '').toLowerCase();
            if (raw === 'approved') {
              data.cell.styles.textColor = [5, 150, 105];
            } else if (raw === 'rejected') {
              data.cell.styles.textColor = [220, 38, 38];
            } else {
              data.cell.styles.textColor = [180, 83, 9];
            }
          }
        },
        didDrawPage: (data) => {
          const totalPages = doc.getNumberOfPages();
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(107, 114, 128);
          doc.text(`${siteName} — Orders Report`, marginX, pageHeight - 6);
          doc.text(
            `Page ${data.pageNumber} of ${totalPages}`,
            pageWidth - marginX,
            pageHeight - 6,
            { align: 'right' }
          );
        },
      });

      const dateTag = toDateInputValue(new Date());
      const fileName = `${slugifyFileName(siteName)}-orders-report-${dateTag}.pdf`;
      doc.save(fileName);
      onNotify(`PDF downloaded: ${fileName}`);
    } catch (err) {
      console.error('PDF export failed:', err);
      onNotify('Failed to generate PDF report.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Download Action */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-[#272A33] dark:bg-[#181A20]">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#111827] dark:text-white">
            <FileText className="h-4.5 w-4.5 text-amber-500" />
            Orders &amp; Sales Reports
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Search by Order ID, filter by date range, and download a PDF report with full order details.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={loading || exporting || filteredOrders.length === 0}
          className="btn-yellow inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Generating PDF…' : `Download PDF (${filteredOrders.length})`}
        </button>
      </div>

      {/* Filters Panel */}
      <div className="space-y-3.5 rounded-2xl border border-gray-200/80 bg-white p-4 sm:p-5 dark:border-[#272A33] dark:bg-[#181A20]">
        {/* Search Bar */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID, UTR, User Name, Email or Product…"
              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50/70 pr-9 pl-10 text-xs font-medium text-[#111827] outline-none transition-colors focus:border-amber-400 focus:bg-white dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-white dark:focus:border-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-gray-400 hover:bg-gray-200/70 hover:text-gray-700 dark:hover:bg-[#272A33] dark:hover:text-gray-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-bold text-gray-600 transition-colors hover:bg-gray-50 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-gray-300 dark:hover:bg-[#20232C]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Time Duration Presets + Custom Date Pickers */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
              <Calendar className="h-3.5 w-3.5" />
              Duration:
            </span>
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'month', label: 'This Month' },
                { id: 'custom', label: 'Custom' },
              ] as Array<{ id: DurationPreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPreset(opt.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  preset === opt.id
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827] shadow-sm'
                    : 'border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-gray-300 dark:hover:bg-[#20232C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:max-w-md">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-gray-400">
                From Date
              </span>
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => handleFromDateChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 text-xs font-semibold text-[#111827] outline-none focus:border-amber-400 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-gray-400">
                To Date
              </span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => handleToDateChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 text-xs font-semibold text-[#111827] outline-none focus:border-amber-400 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-white"
              />
            </label>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-3 dark:border-[#272A33]">
          {(
            [
              { id: 'all', label: 'All', count: statusCounts.all },
              { id: 'approved', label: 'Approved', count: statusCounts.approved },
              { id: 'pending', label: 'Pending', count: statusCounts.pending },
              { id: 'rejected', label: 'Rejected', count: statusCounts.rejected },
            ] as Array<{ id: StatusFilter; label: string; count: number }>
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === st.id
                  ? 'bg-[#111827] text-white dark:bg-amber-400 dark:text-[#111827]'
                  : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#2C2F3A] dark:bg-[#12141A] dark:text-gray-300 dark:hover:bg-[#20232C]'
              }`}
            >
              {st.label} ({st.count})
            </button>
          ))}
          <span className="ml-auto text-[11px] font-semibold text-gray-400">
            {durationLabel}
          </span>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-[#272A33] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
              Total Orders
            </span>
            <FileText className="h-4 w-4 text-gray-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#111827] dark:text-white">
            {summary.totalOrders}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Approved
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
            {summary.approvedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-500/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
              Approved Revenue
            </span>
            <IndianRupee className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
            {formatRupeeUI(summary.approvedRevenue)}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 dark:border-[#272A33] dark:bg-[#181A20]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
              Pending / Rejected
            </span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#111827] dark:text-white">
            <span>{summary.pendingCount}</span>
            <span className="mx-1.5 text-base font-bold text-gray-300 dark:text-gray-600">/</span>
            <span className="text-red-500">{summary.rejectedCount}</span>
          </p>
        </div>
      </div>

      {/* Results Area */}
      <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white dark:border-[#272A33] dark:bg-[#181A20]">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
            Loading orders report…
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="mx-auto mb-2.5 h-8 w-8 text-gray-300 dark:text-gray-600" />
            <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
              No matching orders found
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Try changing the date range, status filter, or Order ID search query.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="divide-y divide-gray-100 md:hidden dark:divide-[#272A33]">
              {filteredOrders.map((order) => {
                const displayId = getOrderIdDisplay(order);
                const products = getOrderProducts(order);
                return (
                  <div key={order.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            order.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : order.status === 'rejected'
                                ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {order.status === 'approved' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : order.status === 'rejected' ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {order.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyOrderId(displayId)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 font-mono text-[10px] font-bold text-gray-700 dark:bg-[#22252E] dark:text-gray-200"
                          title="Copy Order ID"
                        >
                          {displayId}
                          {copiedId === displayId ? (
                            <Check className="h-2.5 w-2.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-2.5 w-2.5 opacity-60" />
                          )}
                        </button>
                      </div>
                      <span className="text-sm font-extrabold tabular-nums text-[#111827] dark:text-white">
                        {formatRupeeUI(order.amountINR)}
                      </span>
                    </div>

                    <p className="text-xs font-extrabold text-[#111827] dark:text-white">
                      {products}
                    </p>

                    <div className="grid grid-cols-1 gap-1 rounded-xl bg-gray-50/80 p-2.5 text-[11px] dark:bg-[#12141A]">
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-400">Name</span>
                        <span className="truncate font-semibold text-gray-700 dark:text-gray-200">
                          {order.userName || 'Student'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-400">Email</span>
                        <span className="truncate font-medium text-gray-700 dark:text-gray-200">
                          {order.userEmail || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-400">UTR</span>
                        <span className="font-mono font-bold text-gray-800 dark:text-gray-100">
                          {order.utr || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-400">Date</span>
                        <span className="text-gray-600 dark:text-gray-300">
                          {order.createdAtLabel || '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/90 text-[10px] font-extrabold uppercase tracking-wider text-gray-500 dark:border-[#272A33] dark:bg-[#12141A] dark:text-gray-400">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">User Name</th>
                    <th className="px-4 py-3">User Email</th>
                    <th className="px-4 py-3">Product(s)</th>
                    <th className="px-4 py-3">UTR</th>
                    <th className="px-4 py-3 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#272A33]">
                  {filteredOrders.map((order, idx) => {
                    const displayId = getOrderIdDisplay(order);
                    return (
                      <tr
                        key={order.id}
                        className="transition-colors hover:bg-amber-50/40 dark:hover:bg-[#1E2028]"
                      >
                        <td className="px-4 py-3 font-semibold text-gray-400">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleCopyOrderId(displayId)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-gray-100 px-2 py-1 font-mono text-[11px] font-bold text-gray-800 hover:bg-amber-100 dark:bg-[#22252E] dark:text-gray-200 dark:hover:bg-amber-500/20"
                            title="Click to copy Order ID"
                          >
                            {displayId}
                            {copiedId === displayId ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 opacity-50" />
                            )}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-300">
                          {order.createdAtLabel || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              order.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : order.status === 'rejected'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#111827] dark:text-white">
                          {order.userName || 'Student'}
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                          {order.userEmail || '—'}
                        </td>
                        <td className="max-w-[260px] px-4 py-3 font-semibold text-[#111827] dark:text-gray-100">
                          {getOrderProducts(order)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-gray-700 dark:text-gray-200">
                          {order.utr || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-extrabold tabular-nums text-[#111827] dark:text-white">
                          {formatRupeeUI(order.amountINR)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
