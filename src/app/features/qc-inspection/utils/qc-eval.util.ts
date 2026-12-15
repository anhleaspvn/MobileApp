/**
 * Chuyển đổi giá trị nhập vào thành số thực an toàn.
 * Hỗ trợ cả định dạng dấu phẩy (vd: 12,5) và dấu chấm (vd: 12.5).
 */
export function parseNumeric(val: any): number | null {
  if (val === null || val === undefined) {
    return null;
  }
  const str = String(val).trim().replace(',', '.');
  if (str === '') {
    return null;
  }
  const num = Number(str);
  return isNaN(num) ? null : num;
}

/** Ô nhập có giá trị (khác null/undefined/chuỗi rỗng). */
export function hasValue(val: any): boolean {
  return val !== null && val !== undefined && String(val).trim() !== '';
}

/** Hiển thị Hạng mục kiểm tra dạng "Mã - Description" (bỏ Description nếu trống hoặc trùng mã). */
export function formatCheckingContent(code: any, description: any): string {
  const c = code ? String(code).trim() : '';
  const d = description ? String(description).trim() : '';
  if (!d || d === c) {
    return c;
  }
  return c ? `${c} - ${d}` : d;
}

/**
 * Kiểm tra một giá trị đo thực tế đơn lẻ có bị NG hay không dựa trên Tiêu chuẩn MIN, MAX
 * hoặc Tiêu chuẩn (giá trị đúng).
 *
 * Quy tắc:
 * - Nếu giá trị rỗng/null: trả về false (chưa nhập thì không coi là NG).
 * - Khi có Tiêu chuẩn: bỏ qua MIN/MAX, actual = Tiêu chuẩn là OK, khác (> hoặc <) là NG.
 * - Khi MAX <= 0: Bỏ qua chặn trên MAX, chỉ cần giá trị thực tế > MIN là OK (actual <= MIN -> true/NG).
 * - Khi MAX > 0 (hoặc không có MAX):
 *    + Nếu actual < MIN (khi có MIN) -> true (NG).
 *    + Nếu actual > MAX (khi có MAX) -> true (NG).
 *    + Ngược lại -> false (OK).
 */
export function isActualValueNg(
  standardMin: any,
  standardMax: any,
  actualValue: any,
  standard?: any
): boolean {
  const actual = parseNumeric(actualValue);
  if (actual === null) {
    return false;
  }

  const std = parseNumeric(standard);
  if (std !== null) {
    // Tiêu chuẩn (giá trị đúng): phải bằng đúng, lệch > hoặc < đều là NG
    return Math.abs(actual - std) > 1e-9;
  }

  const min = parseNumeric(standardMin);
  const max = parseNumeric(standardMax);

  if (max !== null && max <= 0) {
    // Khi MAX <= 0: chỉ cần > MIN là OK (actual <= MIN là NG)
    return min !== null && actual <= min;
  } else {
    if (min !== null && actual < min) {
      return true;
    }
    if (max !== null && actual > max) {
      return true;
    }
    return false;
  }
}

/**
 * Đánh giá kết quả kiểm tra DIM là 'OK' hoặc 'NG' dựa trên Tiêu chuẩn MIN, MAX
 * (hoặc Tiêu chuẩn - giá trị đúng) và các giá trị thực tế đo 1 -> 5.
 *
 * Quy tắc:
 * 0. Khi có Tiêu chuẩn: bất kỳ giá trị thực tế nào khác Tiêu chuẩn -> 'NG' (bỏ qua MIN/MAX).
 * 1. Khi MAX <= 0: Bỏ qua chặn trên MAX, chỉ cần giá trị thực tế > MIN là OK (nếu actual <= MIN -> NG).
 * 2. Khi MAX > 0 (hoặc không có MAX):
 *    - Nếu bất kỳ giá trị thực tế nào < MIN (khi có MIN) hoặc > MAX (khi có MAX) -> 'NG'.
 *    - Ngược lại -> 'OK'.
 * Luôn trả về 'OK' hoặc 'NG' (không để rỗng) để đảm bảo phiếu kiểm tra DIM luôn có Phán định hợp lệ.
 */
export function evaluateDimResult(
  standardMin: any,
  standardMax: any,
  actualValues: any[],
  standard?: any
): 'OK' | 'NG' {
  // Lọc các giá trị thực tế hợp lệ (khác null/undefined/rỗng)
  const validActuals = (actualValues || [])
    .map(v => parseNumeric(v))
    .filter((v): v is number => v !== null);

  // Kiểm tra từng giá trị thực tế: chỉ cần 1 giá trị vi phạm là NG
  for (const actual of validActuals) {
    if (isActualValueNg(standardMin, standardMax, actual, standard)) {
      return 'NG';
    }
  }

  // Mặc định khi đạt chuẩn hoặc chưa có giá trị vi phạm là OK
  return 'OK';
}

/** Tên các ô có nhập nhưng không phải số hợp lệ (vd: "1.5mm", "abc"). Ô trống không tính. */
export function invalidNumberFields(fields: Record<string, any>): string[] {
  return Object.keys(fields).filter(name => hasValue(fields[name]) && parseNumeric(fields[name]) === null);
}

/** Ca theo giờ hiện tại: 08:00–19:59 là ca ngày, còn lại ca đêm. */
export function currentShift(now: Date = new Date()): 'DayShift' | 'NightShift' {
  const m = now.getHours() * 60 + now.getMinutes();
  return m >= 480 && m < 1200 ? 'DayShift' : 'NightShift';
}

/**
 * Chọn khung giờ kiểm tra chứa thời điểm hiện tại, vd "08:00-10:00", "8h-10h", "22:00 - 00:00".
 * Lấy 2 mốc giờ đầu tiên trong chuỗi; khung qua nửa đêm (kết thúc <= bắt đầu) được xử lý.
 * Không khớp / không parse được → ''.
 */
export function pickCurrentFrame(frames: string[], now: Date = new Date()): string {
  const t = now.getHours() * 60 + now.getMinutes();
  for (const frame of frames || []) {
    // match + split thay cho matchAll (lib TS của project < es2020)
    const marks = (String(frame).match(/\d{1,2}\s*[:hH]\s*(?:\d{2})?/g) || [])
      .map(s => { const [h, m] = s.split(/\s*[:hH]\s*/); return +h * 60 + +(m || 0); });
    if (marks.length < 2) continue;
    const [start, end] = marks;
    const inside = end > start ? t >= start && t < end : t >= start || t < end;
    if (inside) return frame;
  }
  return '';
}
