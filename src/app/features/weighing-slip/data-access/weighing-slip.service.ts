import { Injectable } from '@angular/core';
import { ApiService } from 'src/app/core';

/** API Giấy cân online — backend: ASP.WebApi.Infrastructure/Core/WeighingSlipController.cs */
export interface WeighingSlipPermission {
  canView: boolean;
  canNew: boolean;
  canEdit: boolean;
  canDelete: boolean;
  /** Duyệt / huỷ phiếu (EMES_WEIGHSLIP_APPR - quản lý line) */
  canApprove: boolean;
  /** OQC kiểm tra / duyệt OQC phiếu line của user (EMES_WEIGHSLIP_OQC, user QC theo line) */
  canOQC: boolean;
  lineID: string;
}

@Injectable({ providedIn: 'root' })
export class WeighingSlipService {
  private url = {
    GetWOList: '/WeighingSlip/GetWOList',
    GetWOInfo: '/WeighingSlip/GetWOInfo',
    GetScaleList: '/WeighingSlip/GetScaleList',
    GetCartonSizes: '/WeighingSlip/GetCartonSizes',
    GetPermission: '/WeighingSlip/GetPermission',
    GetList: '/WeighingSlip/GetList',
    GetDetail: '/WeighingSlip/GetDetail',
    Save: '/WeighingSlip/Save',
    Delete: '/WeighingSlip/Delete',
    Approve: '/WeighingSlip/Approve',
    Cancel: '/WeighingSlip/Cancel',
    GetLineLeaders: '/WeighingSlip/GetLineLeaders',
    GetQCEmps: '/WeighingSlip/GetQCEmps',
    OQCApprove: '/WeighingSlip/OQCApprove',
    // Nhân viên cùng line với người đăng nhập, có chấm công hôm nay (dùng chung với Scan nhân viên)
    GetEmps: '/EmpScan/GetMulEmpsByLine',
  };

  constructor(private api: ApiService) {}

  getWOList(searchTerm: string): Promise<any[]> {
    return this.api.post(this.url.GetWOList, { searchTerm: searchTerm || '' });
  }

  async getWOInfo(woDocNo: string, slipID: number = 0): Promise<any> {
    const res = await this.api.post(this.url.GetWOInfo, { woDocNo, slipID });
    return Array.isArray(res) ? res[0] : res;
  }

  getList(fromDate: string, toDate: string, searchTerm: string): Promise<any[]> {
    return this.api.post(this.url.GetList, { fromDate, toDate, searchTerm: searchTerm || '' });
  }

  async getDetail(slipID: number): Promise<{ header: any; cartons: any[] }> {
    const res = await this.api.post(this.url.GetDetail, { slipID });
    return { header: (res?.header || [])[0], cartons: res?.cartons || [] };
  }

  /** Lưu giấy cân -> trạng thái Chờ duyệt (chưa chuyển tem; quản lý Duyệt mới chuyển) */
  async save(model: any, requestId?: string): Promise<{ slipID: number }> {
    const res = await this.api.post(this.url.Save, model, requestId ? { idempotencyKey: requestId } : {});
    const row = Array.isArray(res) ? res[0] : res;
    return { slipID: Number(row?.slipID || 0) };
  }

  /**
   * Quản lý duyệt: server đẩy các thùng sang "Dữ liệu chưa in" của ASPProject.
   * gridType: 1 = Lưới 1, 2 = Lưới 2 (khách GIL/VEROT); labelCount: số dòng tem đã chuyển.
   */
  async approve(slipID: number, actorEmpID: string): Promise<{ gridType: number; labelCount: number }> {
    const res = await this.api.post(this.url.Approve, { slipID, actorEmpID });
    const row = Array.isArray(res) ? res[0] : res;
    return { gridType: Number(row?.gridType || 0), labelCount: Number(row?.labelCount || 0) };
  }

  /** Quản lý huỷ phiếu (chưa in) / báo phiếu sai (đã in) - bắt buộc lý do và MSNV người thao tác */
  cancel(slipID: number, reason: string, actorEmpID: string): Promise<any> {
    return this.api.post(this.url.Cancel, { slipID, reason, actorEmpID });
  }

  /** Nhân viên OQC (line QC) */
  getQCEmps(): Promise<any[]> {
    return this.api.post(this.url.GetQCEmps, {});
  }

  /** OQC duyệt phiếu: results = [{ i: số thứ tự thùng, r: 1 Pass | 2 Fail }] */
  async oqcApprove(slipID: number, oqcEmpID: string, note: string, results: { i: number; r: number }[])
    : Promise<{ oqcStatus: number; checkedCartons: number; failedCartons: number }> {
    const res = await this.api.post(this.url.OQCApprove, { slipID, oqcEmpID, note, results });
    const row = Array.isArray(res) ? res[0] : res;
    return {
      oqcStatus: Number(row?.oqcStatus || 0),
      checkedCartons: Number(row?.checkedCartons || 0),
      failedCartons: Number(row?.failedCartons || 0),
    };
  }

  /** Leader / Supporter của line giấy cân (chọn người Duyệt / Huỷ / Báo sai) */
  getLineLeaders(slipID: number): Promise<any[]> {
    return this.api.post(this.url.GetLineLeaders, { slipID });
  }

  /**
   * Quyền giấy cân tablet (mã EMES_WEIGHSLIP_TAB trên phân quyền LinkQ ERP; EMES_ADMIN = toàn quyền).
   * Server vẫn tự kiểm tra khi xem/lưu/xoá; app chỉ dùng để ẩn/khoá nút.
   */
  async getPermission(): Promise<WeighingSlipPermission> {
    // silent: API cũ chưa có hàm này (404 không CORS -> status 0) thì không báo "Kết nối hệ thống thất bại"
    const res = await this.api.post(this.url.GetPermission, {}, { silent: true });
    const r = (Array.isArray(res) ? res[0] : res) || {};
    const b = (v: any) => v === true || v === 1 || v === '1' || v === 'True';
    return {
      canView: b(r.canView), canNew: b(r.canNew), canEdit: b(r.canEdit), canDelete: b(r.canDelete),
      canApprove: b(r.canApprove), canOQC: b(r.canOQC), lineID: r.lineID || '',
    };
  }

  /** Kích thước thùng đang dùng (danh mục do VPSX cập nhật); silent: API cũ chưa có thì app dùng danh sách dự phòng */
  async getCartonSizes(): Promise<string[]> {
    const res = await this.api.post(this.url.GetCartonSizes, {}, { silent: true });
    return (Array.isArray(res) ? res : []).map((x: any) => String(x.cartonSize || '').trim()).filter(Boolean);
  }

  /** Cân điện tử trong ASPMachine */
  getScales(): Promise<any[]> {
    return this.api.post(this.url.GetScaleList, {});
  }

  getEmps(): Promise<any[]> {
    return this.api.post(this.url.GetEmps, {});
  }
}
