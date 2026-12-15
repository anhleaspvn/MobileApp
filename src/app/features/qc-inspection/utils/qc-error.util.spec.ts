import { qcErrorMessage } from './qc-error.util';

describe('QC Error Util', () => {
  it('skips errors ApiService already toasts (offline, locked)', () => {
    expect(qcErrorMessage({ status: 0 }, 'Lưu')).toBeNull();
    expect(qcErrorMessage({ status: 406, error: 'Phiếu kiểm tra đã bị khóa.' }, 'Lưu')).toBeNull();
  });

  it('explains each status in Vietnamese with the action prefix', () => {
    expect(qcErrorMessage({ status: 401 }, 'Lưu')).toBe('Lưu thất bại: Phiên đăng nhập hết hạn, vui lòng đăng nhập lại');
    expect(qcErrorMessage({ status: 400, error: null }, 'Lưu')).toContain('Máy chủ từ chối dữ liệu (400)');
    expect(qcErrorMessage({ status: 400, error: { Message: 'Sai mã' } }, 'Lưu')).toBe('Lưu thất bại: Sai mã');
    expect(qcErrorMessage({ status: 404 }, 'Xoá')).toContain('(404)');
    expect(qcErrorMessage({ status: 500 }, 'Tải')).toContain('Lỗi máy chủ (500)');
    expect(qcErrorMessage(new Error('x is null'), 'Lưu')).toBe('Lưu thất bại: x is null');
  });
});
