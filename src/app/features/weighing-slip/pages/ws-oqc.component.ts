import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { showQcError } from 'src/app/features/qc-inspection/utils/qc-error.util';
import { WsPickerModalComponent } from '../components/ws-picker-modal.component';
import { WeighingSlipService } from '../data-access/weighing-slip.service';
import { kg, OQC_STATUS, SLIP_STATUS } from '../utils/weighing-slip.util';

/**
 * OQC kiểm tra giấy cân sau khi in đủ tem: chọn MSNV OQC (line QC), bốc mẫu thùng bất kỳ,
 * đánh Pass (tích xanh) / Fail (chéo đỏ), ghi chú, Duyệt OQC. Đã duyệt OQC thì chỉ xem.
 */
@Component({
  selector: 'app-ws-oqc',
  templateUrl: './ws-oqc.component.html',
  styleUrls: ['./ws-oqc.component.scss'],
})
export class WsOqcComponent implements OnInit {
  readonly OQC = OQC_STATUS;
  slipID = 0;
  loading = true;
  submitting = false;
  header: any = null;
  cartons: any[] = [];
  /** Kết quả từng thùng theo cartonIndex: 1 Pass, 2 Fail, không có = không kiểm */
  results: { [cartonIndex: number]: number } = {};
  /** Ghi chú OQC từng thùng (theo cartonIndex) */
  notes: { [cartonIndex: number]: string } = {};
  oqcEmpID = '';
  oqcEmpName = '';
  note = '';
  canOQC = false;
  /** Lý do chỉ xem (đã OQC / chưa đủ điều kiện / không có quyền) */
  lockedReason = '';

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
    try {
      this.canOQC = (await this.service.getPermission()).canOQC;
    } catch {
      this.canOQC = false;
    }
    await this.load();
  }

  private async load() {
    this.loading = true;
    try {
      const { header, cartons } = await this.service.getDetail(this.slipID);
      this.header = header;
      this.cartons = (cartons || []).map(c => ({ ...c, nwText: kg(c.nw), gwText: kg(c.gw) }));
      this.results = {};
      this.notes = {};
      this.cartons.forEach(c => {
        if (c.oqcResult) this.results[c.cartonIndex] = Number(c.oqcResult);
        if (c.oqcNote) this.notes[c.cartonIndex] = c.oqcNote;
      });
      if (this.done) {
        this.oqcEmpID = header.oqcEmpID;
        this.oqcEmpName = header.oqcEmpName;
        this.note = header.oqcNote || '';
      }
      this.lockedReason = this.computeLock();
    } catch (err) {
      showQcError(this.utility, err, 'Tải giấy cân');
    } finally {
      this.loading = false;
    }
  }

  /** Đã có kết quả OQC */
  get done(): boolean {
    return Number(this.header?.oqcStatus || 0) !== OQC_STATUS.NONE;
  }

  get readOnly(): boolean {
    return !!this.lockedReason;
  }

  private computeLock(): string {
    const h = this.header;
    if (!h) return 'Không tải được giấy cân';
    if (this.done) return '';
    if (!this.canOQC) return 'Bạn chưa được cấp quyền OQC giấy cân (EMES_WEIGHSLIP_OQC) — chỉ xem.';
    if (Number(h.status) !== SLIP_STATUS.APPROVED) return 'Giấy cân không ở trạng thái Đã duyệt — không OQC được.';
    if (Number(h.printedCartons || 0) < Number(h.totalCartons || 0))
      return `Giấy cân chưa in đủ tem (${h.printedCartons}/${h.totalCartons} thùng) — chưa OQC được.`;
    return '';
  }

  get checked(): number {
    return Object.keys(this.results).length;
  }

  get failed(): number {
    return Object.values(this.results).filter(r => r === OQC_STATUS.FAIL).length;
  }

  /** Bấm Pass / Fail; bấm lại đúng nút đang chọn = bỏ kiểm thùng đó */
  mark(c: any, r: number) {
    if (this.readOnly || this.done) return;
    if (this.results[c.cartonIndex] === r) delete this.results[c.cartonIndex];
    else this.results[c.cartonIndex] = r;
  }

  async pickEmp() {
    if (this.readOnly || this.done) return;
    const m = await this.modal.create({
      component: WsPickerModalComponent,
      componentProps: {
        loader: () => this.service.getQCEmps(),
        titleField: 'empID',
        subField: ['empName', 'position'],
        placeholder: 'Tìm MSNV OQC...',
        emptyText: 'Không có nhân viên line QC đang làm việc.',
      },
    });
    m.onDidDismiss().then(r => {
      if (r.data) {
        this.oqcEmpID = r.data.empID;
        this.oqcEmpName = r.data.empName || '';
      }
    });
    await m.present();
  }

  async submit() {
    if (this.submitting || this.readOnly || this.done) return;
    if (!this.oqcEmpID) {
      this.utility.showToast('Chưa chọn MSNV OQC', this.utility.toastType.error);
      return;
    }
    if (!this.checked) {
      this.utility.showToast('Chưa đánh Pass / Fail thùng nào', this.utility.toastType.error);
      return;
    }
    const fail = this.failed;
    const alert = await this.alertCtrl.create({
      header: 'Duyệt OQC',
      message: `Kiểm ${this.checked} thùng: ${this.checked - fail} Pass, ${fail} Fail → Kết quả <b>OQC ${fail ? 'FAIL' : 'PASS'}</b>.`
        + '<br>Sau khi duyệt OQC sẽ không sửa được.',
      buttons: [{ text: 'Không', role: 'cancel' }, { text: 'Duyệt OQC', role: 'confirm' }],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'confirm') return;

    this.submitting = true;
    try {
      const res = Object.keys(this.results).map(i => ({
        i: Number(i), r: this.results[Number(i)], n: (this.notes[Number(i)] || '').trim(),
      }));
      const r = await this.service.oqcApprove(this.slipID, this.oqcEmpID, this.note, res);
      this.utility.showToast(r.oqcStatus === OQC_STATUS.FAIL ? 'Đã duyệt OQC — kết quả FAIL' : 'Đã duyệt OQC — kết quả PASS',
        r.oqcStatus === OQC_STATUS.FAIL ? this.utility.toastType.error : undefined, { duration: 4000 });
      this.router.navigateByUrl('/components/weighingslip/list', { replaceUrl: true });
    } catch (err) {
      showQcError(this.utility, err, 'Duyệt OQC');
    } finally {
      this.submitting = false;
    }
  }

  trackBy(_: number, c: any) {
    return c.cartonIndex;
  }
}
