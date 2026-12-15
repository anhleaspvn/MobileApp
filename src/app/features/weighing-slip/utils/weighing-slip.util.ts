/**
 * Giấy cân online — công thức theo sheet "Khai báo giấy cân" (KH làm phần mềm 2026).
 * User tự thêm chi tiết thùng: mỗi dòng = 1 thùng (SL + N.W + G.W); n luôn = 1 (giữ để tương thích server).
 * Hàm thuần, không phụ thuộc Angular, để dễ test.
 */

export interface CartonRow {
  /** Số thùng của dòng (các thùng giống nhau) */
  n: number;
  /** Số lượng / thùng (số hoặc chuỗi dạng '1.25' khi đang gõ) */
  q: number | string;
  nw: number | string;
  gw: number | string;
  /** MSNV đóng thùng của thùng (trống = MSNV đầu phiếu) */
  e?: string;
  /** Tên nhân viên đóng thùng (hiển thị) */
  en?: string;
}

/** Kích thước thùng dự phòng khi chưa tải được danh mục (ASPWeighingCartonSize, VPSX cập nhật trên EMES) */
export const CARTON_SIZES = ['44 X 32 X 19 CM', '44 X 32 X 13 CM', '48 X 40 X 24 CM', '30 X 21 X 16.5 CM'];
export const MAX_CARTONS = 999;
/** N.W / G.W tối đa / thùng (kg) */
export const MAX_KG = 30;

/** Trạng thái giấy cân (ASPWeighingSlip.Status) */
export const SLIP_STATUS = { PENDING: 0, APPROVED: 1, CANCELLED: 2, WRONG: 3 } as const;

/** Kết quả OQC: giấy cân (ASPWeighingSlip.OQCStatus) và từng thùng (ASPWeighingSlipCarton.OQCResult) */
export const OQC_STATUS = { NONE: 0, PASS: 1, FAIL: 2 } as const;

/**
 * Kích thước thùng trên LinkQ (Qui_Cach_Thung, vd "44*32*19") -> mục tương ứng trong danh mục ("44 X 32 X 19 CM").
 * So theo dãy số (bỏ đơn vị, '*' / 'x' / 'X'); không khớp -> ''.
 */
export function matchCartonSize(spec: string, sizes: string[]): string {
  const nums = (s: string) => (String(s || '').replace(/,/g, '.').match(/\d+(\.\d+)?/g) || []).map(Number).join('|');
  const key = nums(spec);
  if (!key) return '';
  return (sizes || []).find(s => nums(s) === key) || '';
}

/** Chờ OQC: đã duyệt, đã in tem đủ tất cả thùng, chưa có kết quả OQC */
export function isWaitingOQC(item: any): boolean {
  const total = Number(item?.totalCartons || 0);
  return Number(item?.status) === SLIP_STATUS.APPROVED && total > 0
    && Number(item?.printedCartons || 0) >= total && Number(item?.oqcStatus || 0) === OQC_STATUS.NONE;
}

export const num = (v: any): number => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return isFinite(n) ? n : 0;
};

/**
 * Chuẩn hoá chuỗi số thập phân về dấu chấm (tablet tiếng Việt gõ/hiện dấu phẩy):
 * ',' -> '.', bỏ ký tự không phải số, chỉ giữ dấu chấm đầu tiên.
 */
export function toDot(v: any): string {
  const s = String(v ?? '').replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const i = s.indexOf('.');
  return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '');
}

export function newRow(q: number | string | null = null): CartonRow {
  return { n: 1, q, nw: null, gw: null };
}

export function rowQty(r: CartonRow): number {
  return Math.max(0, Math.floor(num(r.n))) * num(r.q);
}

export function totalCartons(rows: CartonRow[]): number {
  return (rows || []).reduce((s, r) => s + Math.max(0, Math.floor(num(r.n))), 0);
}

export function totalQuantity(rows: CartonRow[]): number {
  return (rows || []).reduce((s, r) => s + rowQty(r), 0);
}

/** Khoảng số thùng của từng dòng, VD dòng 1: 001-010, dòng 2: 011 */
export function cartonRanges(rows: CartonRow[]): string[] {
  let start = 1;
  return (rows || []).map(r => {
    const n = Math.max(0, Math.floor(num(r.n)));
    const from = start;
    start += n;
    if (n <= 0) return '';
    const pad = (x: number) => String(x).padStart(3, '0');
    return n === 1 ? pad(from) : `${pad(from)}-${pad(from + n - 1)}`;
  });
}

/** Danh sách thùng đã lưu -> mỗi thùng 1 dòng (form nhập 1 dòng = 1 thùng) */
export function cartonsToRows(cartons: { quantity: number; nw: number; gw: number; packerEmpID?: string; packerEmpName?: string }[]): CartonRow[] {
  return (cartons || []).map(c => ({
    n: 1, q: num(c.quantity), nw: kg(c.nw), gw: kg(c.gw), e: c.packerEmpID || '', en: c.packerEmpName || '',
  }));
}

/**
 * Số cân N.W / G.W: tối thiểu 2 số thập phân (8.7 -> "8.70", 8 -> "8.00"), giữ số thứ 3 nếu có
 * (DB lưu DECIMAL(18,3): 8.705 -> "8.705"). Rỗng / không phải số -> giữ nguyên chuỗi đã chuẩn hoá.
 */
export function kg(v: any): string {
  const s = toDot(v);
  if (s === '' || s === '.' || !isFinite(Number(s))) return s;
  const n = Number(s);
  const dec = (s.split('.')[1] || '').replace(/0+$/, '').length;
  return n.toFixed(Math.min(3, Math.max(2, dec)));
}

/** Gộp danh sách thùng đã lưu (theo thứ tự) thành các dòng: thùng liền nhau cùng SL/N.W/G.W chung 1 dòng */
export function groupCartons(cartons: { quantity: number; nw: number; gw: number }[]): CartonRow[] {
  const rows: CartonRow[] = [];
  for (const c of cartons || []) {
    const last = rows[rows.length - 1];
    const q = num(c.quantity), nw = num(c.nw), gw = num(c.gw);
    if (last && last.q === q && last.nw === nw && last.gw === gw) {
      last.n++;
    } else {
      rows.push({ n: 1, q, nw, gw });
    }
  }
  return rows;
}

/** Kiểm tra chi tiết thùng; trả về danh sách lỗi (rỗng = hợp lệ) */
export function validateRows(rows: CartonRow[]): string[] {
  const errs: string[] = [];
  if (!rows || rows.length === 0) {
    return ['Chưa nhập chi tiết thùng'];
  }
  rows.forEach((r, i) => {
    const k = `Thùng ${String(i + 1).padStart(3, '0')}`;
    const n = num(r.n);
    if (!Number.isInteger(n) || n < 1 || n > 500) errs.push(`${k}: số thùng phải là số nguyên 1-500`);
    if (num(r.q) <= 0) errs.push(`${k}: số lượng phải > 0`);
    if (num(r.nw) <= 0) errs.push(`${k}: N.W phải > 0`);
    else if (num(r.nw) > MAX_KG) errs.push(`${k}: N.W tối đa ${MAX_KG}.00 kg`);
    if (num(r.gw) <= 0) errs.push(`${k}: G.W phải > 0`);
    else if (num(r.gw) > MAX_KG) errs.push(`${k}: G.W tối đa ${MAX_KG}.00 kg`);
    else if (num(r.gw) < num(r.nw)) errs.push(`${k}: G.W phải ≥ N.W`);
  });
  if (totalCartons(rows) > MAX_CARTONS) errs.push(`Tổng số thùng tối đa ${MAX_CARTONS} / giấy cân`);
  return errs;
}

/** Tình hình LSX: đã nhập các lần khác + lần này so với SL yêu cầu */
export function woProgress(orderQty: number, otherQty: number, thisQty: number) {
  const accumulated = num(otherQty) + num(thisQty);
  return { accumulated, remaining: num(orderQty) - accumulated };
}
