export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const notFound = (what = 'Data') => new HttpError(404, `${what} tidak ditemukan`);

export function paging(query, maxSize = 48) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Number.parseInt(query.pageSize, 10) || 24));
  return { page, pageSize };
}

// Odoo record ids are positive integers; anything else from the URL or body is rejected here.
export const recordId = (s) => (/^[1-9]\d{0,8}$/.test(String(s ?? '')) ? Number(s) : null);
