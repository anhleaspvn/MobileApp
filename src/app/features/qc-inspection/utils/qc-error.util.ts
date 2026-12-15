import { UtilityService } from 'src/app/shared';

/**
 * Dịch lỗi gọi API thành câu cho worker, có tiền tố hành động: "Lưu dòng Dim thất bại: ...".
 * Trả null cho status 0 (mất kết nối) và 406 (phiếu bị khoá) vì ApiService đã toast các lỗi này.
 * Backend hiện trả BadRequest() rỗng cho mọi lỗi nên 400 thường không có lý do chi tiết.
 */
export function qcErrorMessage(err: any, action: string): string | null {
  const status = err?.status;
  if (status === 0 || status === 406) {
    return null;
  }
  const body = err?.error;
  const serverMsg = typeof body === 'string' ? body.trim()
    : (body?.Message || body?.message || body?.error_description || '');
  let reason: string;
  if (status === 401) {
    reason = 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại';
  } else if (status === 400) {
    reason = serverMsg || 'Máy chủ từ chối dữ liệu (400) - kiểm tra lại các ô đã nhập';
  } else if (status === 404) {
    reason = 'Không tìm thấy dữ liệu trên máy chủ (404)';
  } else if (status >= 500) {
    reason = `Lỗi máy chủ (${status}), vui lòng báo IT`;
  } else if (status) {
    reason = serverMsg || `Lỗi ${status}`;
  } else {
    reason = err?.message || String(err ?? 'Lỗi không xác định');
  }
  return `${action} thất bại: ${reason}`;
}

/** Toast đỏ (5 giây) với lý do lỗi cụ thể; bỏ qua khi lỗi đã được ApiService báo. */
export function showQcError(utility: UtilityService, err: any, action: string) {
  console.error(action, err);
  const msg = qcErrorMessage(err, action);
  if (msg) {
    utility.showToast(msg, utility.toastType.error, { duration: 5000 });
  }
}
