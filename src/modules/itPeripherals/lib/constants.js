// IT Peripherals: item types, statuses and the approval steps, as in it-peripherals.html.

export const PERIPH_TYPES = [
  'Laptop', 'Desktop', 'Monitor', 'Keyboard', 'Mouse', 'Printer', 'Scanner',
  'UPS', 'Webcam', 'Headset', 'Pendrive', 'External HDD', 'Network Switch', 'Router', 'Other',
];

export const PERIPH_ICON = {
  Laptop: '💻', Desktop: '🖥️', Monitor: '🖥️', Keyboard: '⌨️', Mouse: '🖱️', Printer: '🖨️', Scanner: '📠',
  UPS: '🔋', Webcam: '📷', Headset: '🎧', Pendrive: '💾', 'External HDD': '💽', 'Network Switch': '🔀', Router: '📡', Other: '📦',
};

export const STATUSES = ['Draft', 'Submitted', 'Approved by Branch Manager', 'Approved by IT', 'Rejected', 'Issued'];

// Short labels for chips where space is tight. The full status shows on hover.
export const STATUS_SHORT = {
  'Approved by Branch Manager': 'Manager Approved',
  'Approved by IT': 'IT Approved',
};

export const STATUS_TONE = {
  Draft: 'border-gray-200 bg-gray-50 text-gray-600',
  Submitted: 'border-blue-light-200 bg-blue-light-50 text-blue-light-700',
  'Approved by Branch Manager': 'border-warning-200 bg-warning-50 text-warning-700',
  'Approved by IT': 'border-success-200 bg-success-50 text-success-700',
  Rejected: 'border-error-200 bg-error-50 text-error-700',
  Issued: 'border-purple-200 bg-purple-50 text-purple-700',
};

export const STATUS_DOT = {
  Draft: 'bg-gray-400',
  Submitted: 'bg-blue-light-500',
  'Approved by Branch Manager': 'bg-warning-500',
  'Approved by IT': 'bg-success-500',
  Rejected: 'bg-error-500',
  Issued: 'bg-purple-500',
};

// The four steps of the trail: Requestor -> Manager -> IT Head -> Issued.
export const STEPS = ['Raised', 'Manager', 'IT Head', 'Issued'];

// How far a requisition has got: { done: number of finished steps, failedAt: step index or -1 }.
export function progressOf(r) {
  if (!r) return { done: 0, failedAt: -1 };
  if (r.status === 'Rejected') return { done: r.rejected_by_role === 'it_head' ? 2 : 1, failedAt: r.rejected_by_role === 'it_head' ? 2 : 1 };
  const done = { Draft: 0, Submitted: 1, 'Approved by Branch Manager': 2, 'Approved by IT': 3, Issued: 4 }[r.status] ?? 0;
  return { done, failedAt: -1 };
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_FILES = 10;
export const FILE_ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png,.xlsx,.xls';

export function itemsSummary(items, max = 2) {
  const list = Array.isArray(items) ? items : [];
  const text = list.slice(0, max).map((p) => `${p.qty}× ${p.type}`).join(', ');
  return list.length > max ? `${text} +${list.length - max} more` : text;
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileIcon(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return '🖼️';
  if (ext === 'pdf') return '📄';
  if (['doc', 'docx'].includes(ext)) return '📝';
  if (['xls', 'xlsx'].includes(ext)) return '📊';
  return '📎';
}
