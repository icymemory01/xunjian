export function fmtMoney(value, unit = '') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return '¥' + Math.round(num).toLocaleString('zh-CN') + (unit ? '/' + unit : '');
}

export function fmtQty(value, unit = '') {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return (Math.round(num * 100) / 100).toLocaleString('zh-CN') + (unit ? ' ' + unit : '');
}

export function fmtNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return Math.round(num).toLocaleString('zh-CN');
}

export function fmtDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function fmtDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
}

export function text(value, fallback = '—') {
  const str = String(value ?? '').trim();
  return str || fallback;
}

export function truncate(value, max = 120) {
  const str = String(value ?? '').trim();
  return str.length > max ? str.slice(0, max) + '…' : str;
}

export function projectRemaining(project) {
  const materials = project?.materials || [];
  return materials.reduce((sum, item) => sum + Math.max(0, Number(item.quantity || 0) - Number(item.locked || 0)), 0);
}

export function projectTotal(project) {
  return (project?.materials || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}
