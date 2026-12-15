import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ModalController } from '@ionic/angular';
import * as moment from 'moment';
import { UtilityService } from 'src/app/shared';
import { showQcError } from 'src/app/features/qc-inspection/utils/qc-error.util';
import { WsPickerModalComponent } from '../components/ws-picker-modal.component';
import { WeighingSlipService } from '../data-access/weighing-slip.service';
import {
  CARTON_SIZES, CartonRow, cartonsToRows, kg, matchCartonSize, newRow, num, SLIP_STATUS, toDot,
  totalCartons, totalQuantity, validateRows, woProgress,
} from '../utils/weighing-slip.util';

/**
 * Khai báo giấy cân — thông tin chung + chi tiết thùng do user tự thêm.
 * 1 LSX có thể nhập nhiều ngày: SL tích luỹ = các giấy cân khác của LSX + giấy cân này.
 * Lưu = Chờ duyệt (chưa chuyển tem); chỉ sửa được phiếu Chờ duyệt. Quản lý duyệt / huỷ ở danh sách.
 */
@Component({
  selector: 'app-ws-form',
  templateUrl: './ws-form.component.html',
  styleUrls: ['./ws-form.component.scss'],
})
export class WsFormComponent implements OnInit {
  /** Danh mục kích thước thùng (tải từ server, dự phòng CARTON_SIZES) */
  cartonSizes: string[] = [...CARTON_SIZES];
  slipID = 0;
  loading = false;
  submitting = false;
  printedLocked = false;
  /** Phiếu đã duyệt / đã huỷ: chỉ xem (muốn nhập lại thì Sao chép) */
  statusLocked = '';
  /** Sao chép từ phiếu nào (ghi vào CopiedFromSlipID) */
  private copiedFrom = 0;
  /** Không có quyền lưu (thêm mới cần canNew, sửa cần canEdit) -> chỉ xem */
  readOnly = false;
  readOnlyReason = '';
  /** Quyền OQC (EMES_WEIGHSLIP_OQC) */
  private canOQC = false;
  private submitKey = '';

  model: any = this.emptyModel();
  rows: CartonRow[] = [newRow()];
  /** Thông tin tự chạy theo LSX (kèm SL đã nhập ở các giấy cân khác) */
  wo: any = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private modal: ModalController,
    private alertCtrl: AlertController,
    private utility: UtilityService,
    private service: WeighingSlipService,
  ) {}

  async ngOnInit() {
    this.slipID = Number(this.route.snapshot.paramMap.get('slipID') || 0);
    await Promise.all([this.checkPermission(), this.loadCartonSizes()]);
    if (this.slipID) {
      await this.loadSlip();
    } else {
      const copyFrom = Number(this.route.snapshot.queryParamMap.get('copyFrom') || 0);
      if (copyFrom) await this.loadSlip(copyFrom, true);
    }
  }

  /**
   * Phân quyền EMES_WEIGHSLIP_TAB: không có quyền thêm/sửa thì mở ở chế độ chỉ xem.
   * User OQC: được thêm phiếu sao chép từ Phiếu sai (server kiểm tra phiếu gốc là Phiếu sai),
   * được sửa phiếu sao chép do mình tạo khi còn Chờ duyệt (mở khoá trong loadSlip, server kiểm tra người tạo).
   */
  private async checkPermission() {
    try {
      const p = await this.service.getPermission();
      this.canOQC = p.canOQC;
      const copyFrom = Number(this.route.snapshot.queryParamMap.get('copyFrom') || 0);
      const allowed = this.slipID ? p.canEdit : (p.canNew || (p.canOQC && copyFrom > 0));
      this.readOnly = !allowed;
      this.readOnlyReason = allowed ? '' : (this.slipID
        ? 'Bạn chỉ có quyền xem giấy cân này (chưa được cấp quyền sửa).'
        : 'Bạn chưa được cấp quyền thêm giấy cân.');
    } catch (err) {
      // Không đọc được quyền (vd API chưa cập nhật): không chặn ở app, server vẫn kiểm tra khi lưu
      console.warn('Không đọc được quyền giấy cân', err);
    }
  }

  /** Danh mục kích thước thùng; lỗi / API cũ thì giữ danh sách dự phòng */
  private async loadCartonSizes() {
    try {
      const list = await this.service.getCartonSizes();
      if (list.length) this.cartonSizes = list;
    } catch (err) {
      console.warn('Không tải được danh mục kích thước thùng', err);
    }
  }

  private emptyModel() {
    return {
      packDate: moment().format('YYYY-MM-DD'),
      packerEmpID: '',
      packerEmpName: '',
      scaleID: '',
      scaleName: '',
      woDocNo: '',
      cartonSize: CARTON_SIZES[0],
      hasULStamp: false,
      /** Không cần tích luỹ: phiếu không cộng vào SL tích luỹ LSX */
      noAccumulate: false,
      note: '',
    };
  }

  /** Tải giấy cân để sửa, hoặc sao chép (copy=true: giữ toàn bộ dữ liệu kể cả chi tiết thùng, thành phiếu mới Chờ duyệt) */
  private async loadSlip(id: number = this.slipID, copy = false) {
    this.loading = true;
    try {
      const { header, cartons } = await this.service.getDetail(id);
      if (!header) return;
      const m = this.emptyModel();
      Object.keys(m).forEach(k => {
        if (header[k] !== undefined && header[k] !== null) (m as any)[k] = header[k];
      });
      m.packDate = moment(header.packDate).format('YYYY-MM-DD');
      m.hasULStamp = header.hasULStamp === true || header.hasULStamp === 1;
      m.noAccumulate = header.noAccumulate === true || header.noAccumulate === 1;
      // Kích thước đã ngừng dùng trong danh mục: vẫn hiện để xem / giữ nguyên khi sửa
      if (m.cartonSize && !this.cartonSizes.includes(m.cartonSize)) this.cartonSizes = [...this.cartonSizes, m.cartonSize];
      if (copy) {
        // Sao chép = cùng dữ liệu (kể cả ngày đóng thùng, chi tiết thùng) -> phiếu mới Chờ duyệt, user sửa lại nếu cần
        this.copiedFrom = id;
        m.note = '';
      } else {
        // Đã có thùng được line in tem bên ASPProject -> khoá
        this.printedLocked = Number(header.printedCartons || 0) > 0
          || (cartons || []).some(c => c.isPrinted === true || c.isPrinted === 1);
        const st = Number(header.status || 0);
        this.statusLocked = st === SLIP_STATUS.WRONG
          ? `Phiếu sai (${header.cancelledBy}: ${header.cancelReason}) — chỉ xem, không cộng tích luỹ.`
          : st === SLIP_STATUS.CANCELLED
          ? `Giấy cân đã huỷ (${header.cancelledBy}: ${header.cancelReason}) — chỉ xem. Cần nhập lại thì dùng Sao chép.`
          : st === SLIP_STATUS.APPROVED
            ? `Giấy cân đã được duyệt (${header.approvedBy}) — chỉ xem. Sai thì quản lý / OQC Báo phiếu sai rồi Sao chép.`
            : '';
        // User OQC sửa phiếu sao chép (từ Phiếu sai) còn Chờ duyệt
        if (this.readOnly && this.canOQC && st === SLIP_STATUS.PENDING && Number(header.copiedFromSlipID || 0) > 0) {
          this.readOnly = false;
          this.readOnlyReason = '';
        }
      }
      const g = cartonsToRows(cartons || []);
      if (g.length) this.rows = g;
      this.model = m;
      await this.loadWOInfo(m.woDocNo);
    } catch (err) {
      showQcError(this.utility, err, 'Tải giấy cân');
    } finally {
      this.loading = false;
    }
  }

  async loadWOInfo(woDocNo: string) {
    if (!woDocNo) {
      this.wo = null;
      return;
    }
    try {
      this.wo = await this.service.getWOInfo(woDocNo, this.slipID);
      if (!this.wo) this.utility.showToast(`Không tìm thấy LSX ${woDocNo}`, this.utility.toastType.error);
    } catch (err) {
      showQcError(this.utility, err, 'Tải thông tin LSX');
    }
  }

  /** Kg chuẩn / thùng chẵn (LinkQ, ENG cập nhật): hiển thị để line đối chiếu khi cân */
  get stdWeight(): { nw: string; gw: string } | null {
    const nw = num(this.wo?.stdNW), gw = num(this.wo?.stdGW);
    return nw > 0 || gw > 0 ? { nw: nw > 0 ? kg(nw) : '—', gw: gw > 0 ? kg(gw) : '—' } : null;
  }

  /** SL/thùng mặc định theo danh mục vật tư (So_Luong_Tren_Thung) */
  get defaultQty(): number | null {
    const q = num(this.wo?.qtyPerCarton);
    return q > 0 ? q : null;
  }

  async pickWO() {
    const m = await this.modal.create({
      component: WsPickerModalComponent,
      componentProps: {
        loader: (t: string) => this.service.getWOList(t),
        serverSearch: true,
        titleField: 'woDocNo',
        subField: ['productID', 'cusPartNo', 'lineID'],
        detail: (x: any) =>
          `SL yêu cầu: ${num(x.orderQty).toLocaleString('en-US')} · Đã nhập: ${num(x.accumulatedQty).toLocaleString('en-US')}`,
        placeholder: 'Tìm lệnh sản xuất / mã SP...',
      },
    });
    m.onDidDismiss().then(async r => {
      if (r.data) {
        this.model.woDocNo = r.data.woDocNo;
        await this.loadWOInfo(r.data.woDocNo);
        // Kế thừa LinkQ: kích thước thùng theo danh mục vật tư (Qui_Cach_Thung) nếu khớp danh mục
        const size = matchCartonSize(this.wo?.cartonSpec, this.cartonSizes);
        if (size) this.model.cartonSize = size;
        // Điền sẵn SL/thùng cho các dòng chưa nhập
        this.rows.forEach(x => { if (!num(x.q)) x.q = this.defaultQty; });
      }
    });
    await m.present();
  }

  /**
   * Chọn MSNV đóng thùng cho 1 thùng (bắt buộc từng thùng; 2 người có thể cùng đóng 1 giấy cân).
   * Các thùng phía sau chưa chọn người sẽ điền theo cho nhanh.
   */
  async pickEmp(row: CartonRow) {
    if (this.readOnly || this.statusLocked || this.printedLocked) return;
    const m = await this.modal.create({
      component: WsPickerModalComponent,
      componentProps: {
        loader: () => this.service.getEmps(),
        titleField: 'empID',
        subField: ['empName', 'deptID'],
        placeholder: 'Tìm MSNV / tên...',
        emptyText: 'Không có nhân viên cùng line với bạn đã chấm công hôm nay.',
      },
    });
    m.onDidDismiss().then(r => {
      if (!r.data) return;
      row.e = r.data.empID;
      row.en = r.data.empName || '';
      // Thùng phía sau chưa chọn người -> điền theo
      this.rows.slice(this.rows.indexOf(row) + 1).forEach(x => {
        if (!x.e) { x.e = row.e; x.en = row.en; }
      });
    });
    await m.present();
  }

  async pickScale() {
    const m = await this.modal.create({
      component: WsPickerModalComponent,
      componentProps: {
        loader: () => this.service.getScales(),
        titleField: 'scaleID',
        subField: ['scaleName', 'scaleGroup'],
        placeholder: 'Tìm mã số cân...',
        emptyText: 'Không có cân điện tử trong danh sách máy.',
      },
    });
    m.onDidDismiss().then(r => {
      if (r.data) {
        this.model.scaleID = r.data.scaleID;
        this.model.scaleName = r.data.scaleName || '';
      }
    });
    await m.present();
  }

  clear(field: string) {
    (this.model as any)[field] = '';
    if (field === 'woDocNo') this.wo = null;
    if (field === 'scaleID') this.model.scaleName = '';
  }

  // ---- Chi tiết thùng ----
  addRow() {
    // Thùng mới: cùng người đóng với thùng cuối
    const last = this.rows[this.rows.length - 1];
    this.rows.push({ ...newRow(this.defaultQty), e: last?.e || '', en: last?.en || '' });
  }

  /** Nhân bản dòng: giữ SL/N.W/G.W, số thùng = 1 */
  duplicateRow(i: number) {
    const r = this.rows[i];
    this.rows.splice(i + 1, 0, { n: 1, q: toDot(r.q), nw: kg(r.nw), gw: kg(r.gw), e: r.e, en: r.en });
  }

  /** Ô số thập phân: luôn dùng dấu chấm */
  dot(v: any): string {
    return toDot(v);
  }

  /** N.W / G.W: hiện tối thiểu 2 số thập phân khi rời ô (8.7 -> 8.70) */
  kg(v: any): string {
    return kg(v);
  }

  removeRow(i: number) {
    this.rows.splice(i, 1);
    if (this.rows.length === 0) this.addRow();
  }

  trackRow(i: number) {
    return i;
  }

  /** Số thùng theo thứ tự dòng: 001, 002... (trùng số thùng / Lot No khi lưu) */
  cartonNo(i: number): string {
    return String(i + 1).padStart(3, '0');
  }

  get totalCartons(): number {
    return totalCartons(this.rows);
  }

  get totalQty(): number {
    return totalQuantity(this.rows);
  }

  /** Tích luỹ LSX = các giấy cân khác + giấy cân này (phiếu "Không cần tích luỹ" không cộng) */
  get progress() {
    if (!this.wo) return null;
    return woProgress(this.wo.orderQty, this.wo.accumulatedQty, this.model.noAccumulate ? 0 : this.totalQty);
  }

  private errors(): string[] {
    const e: string[] = [];
    this.rows.forEach((r, i) => {
      if (!r.e) e.push(`Thùng ${String(i + 1).padStart(3, '0')}: chưa chọn NV đóng thùng`);
    });
    if (!this.model.scaleID) e.push('Chưa chọn mã số cân');
    if (!this.model.woDocNo || !this.wo) e.push('Chưa chọn lệnh sản xuất');
    if (!this.model.packDate) e.push('Chưa chọn ngày nhập kho');
    if (!this.model.cartonSize) e.push('Chưa chọn kích thước thùng');
    return e.concat(validateRows(this.rows));
  }

  async onSubmit() {
    if (this.submitting) return;
    if (this.readOnly) {
      this.utility.showToast(this.readOnlyReason, this.utility.toastType.error);
      return;
    }
    const errs = this.errors();
    if (errs.length) {
      this.utility.showToast(errs.join('\n'), this.utility.toastType.error, { duration: 5000 });
      return;
    }
    const p = this.progress;
    if (p && p.remaining < 0) {
      const ok = await this.confirm(
        `Tổng SL tích luỹ của LSX (${p.accumulated}) vượt SL yêu cầu ${Math.abs(p.remaining)} pcs. Vẫn lưu?`);
      if (!ok) return;
    }

    this.submitting = true;
    if (!this.submitKey) this.submitKey = this.utility.newRequestId();
    const body = Object.assign({}, this.model, {
      slipID: this.slipID,
      copiedFromSlipID: this.slipID ? 0 : this.copiedFrom,
      // 1 dòng = 1 thùng
      // Không còn MSNV đầu phiếu: gửi MSNV thùng đầu tiên làm giá trị đầu phiếu (danh sách, tìm kiếm, EMES)
      packerEmpID: this.rows[0]?.e || '',
      packerEmpName: this.rows[0]?.en || '',
      cartons: this.rows.map(r => ({ n: 1, q: num(r.q), nw: num(r.nw), gw: num(r.gw), e: r.e })),
    });
    try {
      await this.service.save(body, this.submitKey);
      this.submitKey = '';
      this.utility.showToast('Lưu giấy cân thành công — chờ quản lý duyệt để chuyển tem', undefined, { duration: 5000 });
      this.router.navigateByUrl('/components/weighingslip/list', { replaceUrl: true });
    } catch (err) {
      showQcError(this.utility, err, 'Lưu giấy cân');
    } finally {
      this.submitting = false;
    }
  }

  private async confirm(message: string): Promise<boolean> {
    const alert = await this.alertCtrl.create({
      header: 'Xác nhận',
      message,
      buttons: [
        { text: 'Huỷ', role: 'cancel' },
        { text: 'Lưu', role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }
}
