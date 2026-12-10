// Printable IT Peripherals Requisition Form, as printRequisition() in it-peripherals.html.

const xe = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const d = (v) => (v ? new Date(v).toLocaleDateString('en-IN') : '');

export function buildPrintHtml(req) {
  const items = Array.isArray(req.peripherals) ? req.peripherals : [];
  const rows = items
    .map(
      (p, i) => `<tr>
        <td class="c">${i + 1}</td><td>${xe(p.type)}</td><td class="c">${xe(p.qty)}</td><td>${xe(p.spec || '')}</td>
      </tr>`
    )
    .join('');

  const requestorName = req.raised_by_name || '';
  const requestorId = req.raised_by_userid || '';
  const isSelf = !req.raised_by_name || req.raised_by_name === req.requester_name;
  const line = (name, at, remark) => (name ? `${xe(name)}${at ? ` — ${d(at)}` : ''}${remark ? ` (${xe(remark)})` : ''}` : '&nbsp;');
  const bmLine = line(req.bm_name, req.bm_approved_at || (req.rejected_by_role === 'branch_manager' ? req.rejected_at : null), req.bm_remark);
  const itLine = line(req.it_name, req.it_approved_at || (req.rejected_by_role === 'it_head' ? req.rejected_at : null), req.it_remark);

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
  <title>IT Peripherals Requisition — ${xe(req.req_number)}</title>
  <style>
    body{font-family:'Times New Roman',serif;font-size:12pt;color:#000;margin:0;}
    .page{max-width:190mm;margin:0 auto;padding:10mm;}
    h2{text-align:center;font-size:14pt;text-decoration:underline;margin:0 0 4px;}
    .sub{text-align:center;font-size:11pt;margin-bottom:16px;}
    .date-line{display:flex;justify-content:space-between;margin-bottom:12px;font-size:11pt;}
    .intro{margin-bottom:12px;line-height:1.6;font-size:11pt;}
    table.info{width:100%;border-collapse:collapse;margin-bottom:12px;}
    table.info td{padding:4px 6px;font-size:11pt;vertical-align:top;}
    table.info td.lbl{font-weight:bold;width:22%;}
    table.periph{width:100%;border-collapse:collapse;margin-bottom:16px;}
    table.periph th,table.periph td{border:1px solid #000;padding:5px 8px;font-size:11pt;}
    table.periph th{background:#f0f0f0;}
    .c{text-align:center;}
    .sign-section{margin-top:28px;display:flex;justify-content:space-between;}
    .sign-block{width:45%;}
    .sign-line{border-bottom:1px solid #000;margin-bottom:5px;height:24px;}
    .sign-label{font-size:10pt;}
    .box{border-top:1px solid #000;margin-top:16px;padding-top:10px;}
    .note{margin-top:18px;padding:10px 14px;border:1px solid #000;background:#f9f9f9;font-size:11pt;}
    @media print{@page{margin:15mm;}}
  </style></head><body>
  <div class="page">
    <h2>IT PERIPHERALS REQUISITION FORM</h2>
    <div class="sub">Duroply Industries Ltd. — IT Department, Kolkata</div>
    <div class="date-line">
      <span><strong>To:</strong> IT Department, Kolkata</span>
      <span><strong>Date:</strong> ${xe(d(req.req_date))} &nbsp; <strong>Req No:</strong> <span style="font-family:monospace">${xe(req.req_number)}</span></span>
    </div>
    <div class="intro">We hereby request you to kindly arrange for the following IT peripheral(s):</div>

    <table class="info">
      <tr>
        <td class="lbl">Requestor</td><td>: ${xe(requestorName)}${requestorId ? ` (${xe(requestorId)})` : ''}</td>
        ${isSelf ? '<td></td><td></td>' : `<td class="lbl">Request For</td><td>: ${xe(req.requester_name)}${req.requester_userid ? ` (${xe(req.requester_userid)})` : ''}</td>`}
      </tr>
      <tr><td class="lbl">Designation</td><td>: ${xe(req.requester_designation)}</td><td class="lbl">Department</td><td>: ${xe(req.requester_department)}</td></tr>
      <tr><td class="lbl">Grade</td><td>: ${xe(req.requester_grade)}</td><td class="lbl">Branch / Location</td><td>: ${xe(req.requester_branch)}</td></tr>
      <tr><td class="lbl">Justification</td><td colspan="3">: ${xe(req.justification)}</td></tr>
    </table>

    <table class="periph">
      <thead><tr><th>#</th><th>Peripheral Name / Type</th><th>Qty</th><th>Specification / Model</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="sign-section">
      <div class="sign-block">
        <div class="sign-line"></div>
        <div class="sign-label"><strong>Requestor Signature</strong></div>
        <div class="sign-label">${xe(requestorName)} / ${xe(requestorId)}</div>
      </div>
      <div class="sign-block">
        <div class="sign-line"></div>
        <div class="sign-label"><strong>Branch / Location</strong></div>
        <div class="sign-label">${xe(req.requester_branch)}</div>
      </div>
    </div>

    <div class="note"><strong>Note:</strong> For Approval or Rejection please refer IT Policy existing in the portal.</div>

    ${req.bm_name || req.it_name ? `<div class="box">
      <strong>Approval Status</strong>
      <table class="info" style="margin-top:8px;">
        <tr><td class="lbl">Reporting Manager</td><td>: ${bmLine}</td></tr>
        <tr><td class="lbl">IT Head</td><td>: ${itLine}</td></tr>
      </table>
    </div>` : ''}

    ${req.issued_at ? `<div class="box">
      <strong>Details of Peripheral Issued (IT Dept. use only)</strong>
      <table class="info" style="margin-top:8px;">
        <tr><td class="lbl">Date of Issue</td><td>: ${xe(d(req.issued_at))}</td><td class="lbl">Model No.</td><td>: ${xe(req.model_no)}</td></tr>
        <tr><td class="lbl">Previous User</td><td>: ${xe(req.prev_user)}</td><td class="lbl">Date of Purchase</td><td>: ${xe(d(req.purchase_date))}</td></tr>
        <tr><td class="lbl">Issued By</td><td colspan="3">: ${xe(req.issued_by_name)}</td></tr>
      </table>
    </div>` : ''}
  </div>
  </body></html>`;
}
