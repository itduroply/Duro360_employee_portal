import { formatDate, formatDateTime } from '../../utils/format.js';

// Builds a PDF of a complaint with every detail and saves it straight to the
// computer (no print dialog). The PDF libraries load only when this runs.

const text = (v) => (v === null || v === undefined || String(v).trim() === '' ? '—' : String(v));
const num = (n) => String(Number(n));
const fileName = (p) => String(p || '').split('/').pop();
// The built-in PDF fonts have no rupee sign, so the amount is written as "Rs.".
const rupees = (v) => `Rs. ${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function stageText(row) {
  if (row.status === 'PENDING_COORDINATOR') return 'Waiting on the Complaint Coordinator';
  if (row.status === 'PENDING_MANAGER') return `Waiting on ${row.current_approver_name || 'the reporting manager'}`;
  if (row.status === 'PENDING_LEVEL') return `Waiting on ${row.current_approver_name || 'the level approver'}`;
  if (row.status === 'PENDING_FACTORY') return 'Waiting on the factory team';
  if (row.status === 'PENDING_ACCOUNTS') return 'Waiting on the accounts team';
  return '';
}

// Turns a saved complaints row (as read from the database) into the snapshot
// that downloadComplaint() expects. Complaints filed before the extra details
// existed simply show a dash for them.
export function complaintToPrint(row, statusLabel, extra = {}) {
  const lines = Array.isArray(row.lines) ? row.lines : [];
  return {
    complaintNo: row.complaint_no,
    complaintDate: row.complaint_date || String(row.created_at || '').slice(0, 10),
    originLabel: row.origin === 'END_CUSTOMER' ? 'End-Customer' : 'Dealer',
    isEndCustomer: row.origin === 'END_CUSTOMER',
    customerName: row.customer_name,
    customerMobile: row.customer_mobile,
    leadNumber: row.lead_number,
    sellingBranch: row.selling_branch || row.branch_name,
    zone: extra.zone || '',
    filedBy: row.filed_by_name,
    filedAt: row.created_at ? formatDateTime(row.created_at) : '',
    status: statusLabel || row.status,
    stage: stageText(row),
    managerLevel: row.manager_level,
    requestedLevel: row.requested_level,
    approvedAt: row.approved_at ? formatDateTime(row.approved_at) : '',
    rejectionReason: row.rejection_reason,
    decisions: extra.decisions || [],
    steps: extra.steps || null,
    installation: row.installation_context,
    dealerName: row.dealer_name,
    dealerCode: row.dealer_code,
    dealerMobile: row.dealer_mobile,
    dealerEmail: row.dealer_email,
    dealerMarket: extra.dealer?.market_name,
    dealerCity: extra.dealer?.city,
    dealerState: extra.dealer?.state,
    dealerGroup: extra.dealer?.customer_group,
    dealerSalesman: extra.dealer?.salesman,
    dealerZone: extra.dealer?.zone,
    dealerAddresses: extra.addresses || [],
    physicalVisit: Boolean(row.physical_visit),
    visitDate: row.physical_visit_date,
    invoiceNo: row.invoice_no,
    invoiceDate: row.invoice_date,
    factory: /trading/i.test(row.manufacturing_factory || '') ? '' : row.manufacturing_factory,
    amount: row.amount,
    cnNumber: row.cn_number,
    cnDate: row.cn_date,
    cnValue: row.cn_value,
    lines: lines.map((l) => ({
      ...l,
      supplied: l.quantity,
      qtyDefective: l.qty_defective,
      primary: l.primary_nature,
      secondary: l.secondary_nature,
    })),
    invoiceFileName: fileName(row.invoice_path),
    photoNames: (row.photo_paths || []).map(fileName),
    extraNames: (row.extra_paths || []).filter((p) => !fileName(p).startsWith('guarantee-certificate') && !fileName(p).startsWith('termite-certificate') && !fileName(p).startsWith('complaint-video')).map(fileName),
    termiteName: (row.extra_paths || []).map(fileName).filter((n) => n.startsWith('termite-certificate')).join(', '),
    certificateName: (row.extra_paths || []).map(fileName).find((n) => n.startsWith('guarantee-certificate')) || '',
    remarks: row.remarks,
    branchRemarks: row.branch_remarks,
    targetCloseDate: row.target_close_date,
    actualCloseDate: row.actual_close_date,
    factoryResponse: { SATISFIED: 'Satisfied', DISSATISFIED: 'Dissatisfied' }[row.factory_response] || '',
    routing: statusLabel ? `Status: ${statusLabel}.` : '',
  };
}

// `c` is the snapshot taken when the complaint was saved (see FileComplaintPage)
// or the result of complaintToPrint(). Saves Complaint-<number>.pdf.
export async function downloadComplaint(c) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const left = 14;
  const right = 196;
  const printedOn = formatDate(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));

  // Header
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(31, 41, 55).text('Complaint Registration', left, 18);
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(107, 114, 128).text('Duroply Industries Limited', left, 24);
  doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(31, 41, 55).text(text(c.complaintNo), right, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(107, 114, 128).text(`Complaint Date: ${formatDate(c.complaintDate)}`, right, 24, { align: 'right' });
  doc.setDrawColor(31, 41, 55).setLineWidth(0.5).line(left, 28, right, 28);

  let y = 33;
  const gap = () => (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 6;

  // A section of label/value pairs, two per row.
  function pairs(title, items) {
    const rows = [];
    for (let i = 0; i < items.length; i += 2) {
      const [l1, v1] = items[i];
      const [l2, v2] = items[i + 1] || ['', ''];
      rows.push([l1, text(v1), l2, l2 ? text(v2) : '']);
    }
    autoTable(doc, {
      startY: y,
      margin: { left, right: 210 - right },
      head: [[{ content: title, colSpan: 4 }]],
      body: rows,
      theme: 'plain',
      headStyles: { fillColor: [243, 244, 246], textColor: [31, 41, 55], fontStyle: 'bold', fontSize: 9 },
      styles: { fontSize: 9, cellPadding: { top: 1.6, bottom: 1.6, left: 2, right: 2 }, textColor: [31, 41, 55], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 36, textColor: [107, 114, 128] },
        1: { cellWidth: 55, fontStyle: 'bold' },
        2: { cellWidth: 36, textColor: [107, 114, 128] },
        3: { cellWidth: 55, fontStyle: 'bold' },
      },
    });
    y = gap();
  }

  // Approval route as a stepper: filed, each approver, closed. Drawn from the
  // steps the detail page builds, so the PDF shows the same route as the screen.
  function stepper(steps) {
    const COLORS = { done: [22, 163, 74], rejected: [220, 38, 38], current: [217, 119, 6], skipped: [156, 163, 175], pending: [156, 163, 175] };
    const approved = steps.filter((s, i) => i > 0 && s.state === 'done' && !['Closed', 'Approved', 'Resolved'].includes(s.label));
    const current = steps.find((s) => s.state === 'current');
    const rejected = steps.find((s) => s.state === 'rejected');
    const next = steps.filter((s) => s.state === 'pending' && s.label !== 'Closed' && !/^No manager|^Not needed/.test(s.note || ''))[0];

    if (y > 215) { doc.addPage(); y = 16; }
    doc.setFillColor(243, 244, 246).rect(left, y, right - left, 6.5, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(31, 41, 55).text('APPROVAL STATUS', left + 2, y + 4.4);
    y += 9;

    // Approved by / Now with / Goes next to
    const boxW = (right - left - 6) / 3;
    const boxes = [
      ['APPROVED BY', approved.length ? approved.map((s) => s.label).join(', ') : 'Nobody yet', [240, 253, 244], [22, 163, 74]],
      rejected
        ? ['REJECTED AT', rejected.label, [254, 242, 242], [220, 38, 38]]
        : ['NOW WITH', current ? current.label : 'Complete', current ? [255, 251, 235] : [249, 250, 251], current ? [217, 119, 6] : [107, 114, 128]],
      ['GOES NEXT TO', next && current ? next.label : '-', [249, 250, 251], [107, 114, 128]],
    ];
    boxes.forEach(([label, value, bg, fg], i) => {
      const x = left + i * (boxW + 3);
      doc.setFillColor(...bg).setDrawColor(...fg).setLineWidth(0.2).roundedRect(x, y, boxW, 12, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold').setFontSize(6.5).setTextColor(...fg).text(label, x + 2.5, y + 4);
      doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(31, 41, 55).text(doc.splitTextToSize(value, boxW - 5).slice(0, 2), x + 2.5, y + 8);
    });
    y += 18;

    // The stepper itself
    const colW = (right - left) / steps.length;
    const cy = y + 4;
    steps.forEach((st, i) => {
      const cx = left + colW * i + colW / 2;
      const col = COLORS[st.state];
      if (i < steps.length - 1) {
        doc.setDrawColor(...(st.state === 'done' ? COLORS.done : [209, 213, 219])).setLineWidth(0.6).line(cx + 4.5, cy, cx + colW - 4.5, cy);
      }
      const filled = st.state === 'done' || st.state === 'rejected';
      if (filled) doc.setFillColor(...col); else doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...col).setLineWidth(0.5).circle(cx, cy, 3.5, 'FD');
      if (st.state === 'done') {
        doc.setDrawColor(255, 255, 255).setLineWidth(0.6).line(cx - 1.6, cy, cx - 0.4, cy + 1.3).line(cx - 0.4, cy + 1.3, cx + 1.8, cy - 1.5);
      } else if (st.state === 'rejected') {
        doc.setDrawColor(255, 255, 255).setLineWidth(0.6).line(cx - 1.4, cy - 1.4, cx + 1.4, cy + 1.4).line(cx + 1.4, cy - 1.4, cx - 1.4, cy + 1.4);
      } else {
        doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...col).text(String(i + 1), cx, cy + 1, { align: 'center' });
      }
      const labelColor = st.state === 'done' ? [31, 41, 55] : st.state === 'pending' || st.state === 'skipped' ? [156, 163, 175] : col;
      doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(...labelColor);
      const label = doc.splitTextToSize(st.label, colW - 3);
      doc.text(label, cx, cy + 8, { align: 'center' });
      let ty = cy + 8 + label.length * 3 + 0.5;
      doc.setFont('helvetica', 'normal').setFontSize(6.3).setTextColor(107, 114, 128);
      const note = doc.splitTextToSize(String(st.note || ''), colW - 3);
      doc.text(note, cx, ty, { align: 'center' });
      ty += note.length * 2.6;
      if (st.detail) {
        doc.setFont('helvetica', 'italic');
        doc.text(doc.splitTextToSize(String(st.detail), colW - 3).slice(0, 3), cx, ty, { align: 'center' });
      }
    });
    y += 44;
  }

  if (c.steps?.length) {
    stepper(c.steps);
  } else {
    pairs('APPROVAL STATUS', [
      ['Status', c.status],
      ['Current Stage', c.stage],
      ['Manager Level', c.managerLevel ? `Level ${c.managerLevel}` : ''],
      ['Rejection Reason', c.rejectionReason],
    ]);
  }

  if (c.decisions?.length) {
    autoTable(doc, {
      startY: y,
      margin: { left, right: 210 - right },
      head: [['Decision', 'By', 'Stage', 'Date', 'Reason']],
      body: c.decisions.map((d) => [
        d.decision === 'APPROVED' ? 'Approved' : 'Rejected',
        text(d.approver_name),
        d.stage === 'COORDINATOR'
          ? 'Complaint Coordinator'
          : d.stage === 'ACCOUNTS'
            ? 'Accounts team'
            : d.stage === 'FACTORY'
              ? 'Factory team'
              : d.stage === 'LEVEL'
                ? `Level approver, level ${text(d.manager_level)}`
                : `Reporting manager${d.manager_level ? `, level ${d.manager_level}` : ''}`,
        d.decided_at ? formatDateTime(d.decided_at) : '—',
        text(d.reason),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [243, 244, 246], textColor: [31, 41, 55], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 1.8, textColor: [31, 41, 55], lineColor: [209, 213, 219], overflow: 'linebreak' },
    });
    y = gap();
  }

  pairs('A   ORIGINATION & DEALER', [
    ['Origination', c.originLabel],
    ['Selling Branch', c.sellingBranch],
    ['Dealer Name', c.dealerName],
    ['Dealer Code', c.dealerCode],
    ['Complaint Date', formatDate(c.complaintDate)],
    ['Filed By', c.filedBy],
    ['Mobile Number', c.dealerMobile],
    ['Email ID', c.dealerEmail],
    ['Zone', c.dealerZone || c.zone],
    ['Market', c.dealerMarket],
    ['City', c.dealerCity],
    ['State', c.dealerState],
    ['Customer Group', c.dealerGroup],
    ['Salesman', c.dealerSalesman],
    ['Physical Visit', c.physicalVisit ? 'Yes' : 'No'],
    ['Physical Visit Date', c.physicalVisit ? formatDate(c.visitDate) : '—'],
    ...(c.isEndCustomer ? [['Customer Name', c.customerName], ['Customer Mobile', c.customerMobile], ['Lead Number', c.leadNumber || '—']] : []),
  ]);

  // The dealer's distinct bill-to and ship-to addresses, as [label, text] pairs.
  if (c.dealerAddresses?.length) pairs('DEALER ADDRESSES', c.dealerAddresses);

  pairs('B   INVOICE & PRODUCT LINES', [
    ['Invoice Number', c.invoiceNo],
    ['Invoice Date', c.invoiceDate ? formatDate(c.invoiceDate) : '—'],
    ['Manufacturing Factory', c.factory],
    ['Complaint Amount', rupees(c.amount)],
    ...(c.cnNumber ? [['CN Number', c.cnNumber]] : []),
    ...(c.cnDate ? [['CN Date', formatDate(c.cnDate)]] : []),
    ...(c.cnValue != null ? [['CN Value', rupees(c.cnValue)]] : []),
  ]);

  autoTable(doc, {
    startY: y - 3,
    margin: { left, right: 210 - right },
    head: [['Product', 'Thick', 'Size', 'Qty Supplied', 'Qty Defective', 'Primary Nature', 'Secondary Nature']],
    body: c.lines.map((l) => [
      `${text(l.item_name)}${l.brand ? `\n${l.brand}` : ''}`,
      l.thickness != null ? `${num(l.thickness)} mm` : '—',
      l.length_m != null && l.width_m != null ? `${num(l.length_m)} x ${num(l.width_m)} m` : '—',
      l.supplied != null ? Number(l.supplied).toLocaleString('en-IN') : '—',
      text(l.qtyDefective),
      text(l.primary),
      text(l.secondary),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [243, 244, 246], textColor: [31, 41, 55], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 1.8, textColor: [31, 41, 55], lineColor: [209, 213, 219], overflow: 'linebreak' },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
  });
  y = gap();

  pairs('C   EVIDENCE & REMARKS', [
    ['Invoice Copy', c.invoiceFileName],
    ['Site Photographs', c.photoNames?.length ? c.photoNames.join(', ') : '—'],
    ...(c.isEndCustomer || c.certificateName ? [['Guarantee Certificate', c.certificateName || '—']] : []),
    ...(c.termiteName ? [['Termite Certificate', c.termiteName]] : []),
    ['Additional Documents', c.extraNames?.length ? c.extraNames.join(', ') : '—'],
    // The filing form no longer asks for this. Print it only on older complaints that have it.
    ...(c.installation ? [['Installation Context', c.installation]] : []),
    ['Dealer / Customer Remarks', c.remarks],
    ['Branch Remarks', c.branchRemarks],
    ['Factory Response', c.factoryResponse],
    ['Target Close Date', c.targetCloseDate ? formatDate(c.targetCloseDate) : ''],
    ['Actual Close Date', c.actualCloseDate ? formatDate(c.actualCloseDate) : ''],
  ]);

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(107, 114, 128);
    doc.text(`Downloaded on ${printedOn}. ${c.routing || ''}`.trim(), left, 289);
    doc.text(`Page ${p} of ${pages}`, right, 289, { align: 'right' });
  }

  doc.save(`Complaint-${String(c.complaintNo || 'details').replace(/[^\w-]+/g, '_')}.pdf`);
}
