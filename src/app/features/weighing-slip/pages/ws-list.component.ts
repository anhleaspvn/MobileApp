import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, ModalController } from '@ionic/angular';
import * as moment from 'moment';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { UtilityService } from 'src/app/shared';
import { showQcError } from 'src/app/features/qc-inspection/utils/qc-error.util';
import { WeighingSlipPermission, WeighingSlipService } from '../data-access/weighing-slip.service';
import { isWaitingOQC, OQC_STATUS, SLIP_STATUS } from '../utils/weighing-slip.util';
import { WsPickerModalComponent } from '../components/ws-picker-modal.component';

@Component({
  selector: 'app-ws-list',
  templateUrl: './ws-list.component.html',
  styleUrls: ['./ws-list.component.scss'],
})
export class WsListComponent implements OnInit, OnDestroy {
  today = new Date();
  // Mặc định hôm nay (qua VPN giữa các nhà máy tải cả tháng chậm)
  fromDate: any = moment().startOf('day').toDate();
  toDate: any = moment().startOf('day').toDate();
  searchTerm = '';
  data: any[] = [];
  loading = true;
  private entered = false;
  private search$ = new Subject<string>();
  private sub: Subscription;

  /** Quyền EMES_WEIGHSLIP_TAB (null = chưa tải được, server vẫn tự kiểm tra) */
  perm: WeighingSlipPermission | null = null;
  noPermission = false;

  constructor(
    private service: WeighingSlipService,
    private utility: UtilityService,
    private alertCtrl: AlertController,
    private modal: ModalController,
    private router: Router,
  ) {}

  async ngOnInit() {
    this.sub = this.search$.pipe(debounceTime(500), distinctUntilChanged()).subscribe(t => {
      this.searchTerm = t;
      this.getList();
    });
    await this.loadPermission();
    this.getList();
  }

  /** Phân quyền giấy cân (EMES_WEIGHSLIP_TAB): không có quyền xem thì không tải danh sách */
  private async loadPermission() {
    try {
      this.perm = await this.service.getPermission();
      // User OQC (EMES_WEIGHSLIP_OQC, user QC theo line) xem được danh sách line của mình
      this.noPermission = !this.perm.canView && !this.perm.canOQC;
    } catch (err) {
      // Không đọc được quyền (vd API chưa cập nhật): không chặn ở app, server tự kiểm tra
      console.warn('Không đọc được quyền giấy cân', err);
      this.perm = null;
    }
  }

  /** Có quyền thao tác không; chưa đọc được quyền thì không khoá ở app */
  can(action: 'canNew' | 'canEdit' | 'canDelete'): boolean {
    return this.perm === null || this.perm[action];
  }

  /** Duyệt / huỷ: chỉ quản lý (EMES_WEIGHSLIP_APPR); chưa đọc được quyền thì ẩn, server vẫn kiểm tra */
  get canApprove(): boolean {
    return !!this.perm?.canApprove;
  }

  get canOQC(): boolean {
    return !!this.perm?.canOQC;
  }

  /** Lọc "Chỉ phiếu chờ OQC" (user OQC) */
  onlyWaitingOQC = false;

  get view(): any[] {
    return this.onlyWaitingOQC ? this.data.filter(x => isWaitingOQC(x)) : this.data;
  }

  isWaitingOQC(item: any) {
    return isWaitingOQC(item);
  }

  oqcStatus(item: any): number {
    return Number(item.oqcStatus || 0);
  }

  /** Mở trang OQC (kiểm tra / xem kết quả) */
  oqc(item: any) {
    this.router.navigateByUrl(`/components/weighingslip/oqc/${item.slipID}`);
  }

  ionViewWillEnter() {
    if (this.entered) this.getList(false);
    this.entered = true;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  onSearchChange(t: string) {
    this.search$.next(t || '');
  }

  onDateChange() {
    if (this.fromDate && this.toDate) this.getList();
  }

  async getList(showSkeleton = true, event?: any) {
    if (this.noPermission) {
      this.data = [];
      this.loading = false;
      event?.target?.complete();
      return;
    }
    if (showSkeleton) this.loading = true;
    try {
      this.data = (await this.service.getList(
        moment(this.fromDate).format('YYYY-MM-DD'),
        moment(this.toDate || this.fromDate).format('YYYY-MM-DD'),
        this.searchTerm)) || [];
    } catch (err) {
      showQcError(this.utility, err, 'Tải danh sách giấy cân');
    } finally {
      this.loading = false;
      event?.target?.complete();
    }
  }

  status(item: any): number {
    return Number(item.status || 0);
  }

  isPending(item: any) {
    return this.status(item) === SLIP_STATUS.PENDING;
  }

  /** Đã huỷ (chưa in) hoặc Phiếu sai (đã in tem): không tính tích luỹ */
  isCancelled(item: any) {
    const s = this.status(item);
    return s === SLIP_STATUS.CANCELLED || s === SLIP_STATUS.WRONG;
  }

  isWrong(item: any) {
    return this.status(item) === SLIP_STATUS.WRONG;
  }

  /** Trạng thái phiếu + tem bên ASPProject: chờ duyệt / đã huỷ / chờ in / đã in x/y */
  labelBadge(item: any): { text: string; color: string } {
    if (this.isWrong(item)) return { text: 'Phiếu sai', color: 'danger' };
    if (this.isCancelled(item)) return { text: 'Đã huỷ', color: 'danger' };
    if (this.isPending(item)) return { text: 'Chờ duyệt', color: 'warning' };
    if (this.oqcStatus(item) === OQC_STATUS.PASS) return { text: 'OQC Pass', color: 'success' };
    if (this.oqcStatus(item) === OQC_STATUS.FAIL) return { text: 'OQC Fail', color: 'danger' };
    if (isWaitingOQC(item)) return { text: 'Chờ OQC', color: 'tertiary' };
    const total = Number(item.labelCount || 0);
    const printed = Number(item.printedCartons || 0);
    if (!total) return { text: 'Chưa chuyển tem', color: 'medium' };
    if (printed >= total) return { text: 'Đã in tem', color: 'success' };
    if (printed > 0) return { text: `Đã in ${printed}/${total}`, color: 'warning' };
    return { text: `Chờ in ${total} tem`, color: 'primary' };
  }

  isPrinted(item: any) {
    return Number(item.printedCartons || 0) > 0;
  }

  /** Sửa được: phiếu Chờ duyệt + quyền sửa (phiếu khác mở chỉ xem) */
  canEditItem(item: any) {
    return this.isPending(item) && this.can('canEdit');
  }

  /** Huỷ được: quản lý, phiếu chưa huỷ và chưa có thùng in tem */
  canCancelItem(item: any) {
    return this.canApprove && !this.isCancelled(item) && !this.isPrinted(item);
  }

  /** Báo phiếu sai: quản lý hoặc OQC, phiếu đã duyệt và đã có thùng in tem */
  canMarkWrongItem(item: any) {
    return (this.canApprove || this.canOQC) && !this.isCancelled(item) && this.isPrinted(item);
  }

  /** Sao chép: quyền thêm giấy cân; user OQC chỉ sao chép được Phiếu sai */
  canCopyItem(item: any) {
    return this.can('canNew') || (this.canOQC && this.isWrong(item));
  }

  edit(item: any) {
    this.router.navigateByUrl(`/components/weighingslip/edit/${item.slipID}`);
  }

  /**
   * Chọn MSNV người thao tác (tài khoản dùng chung):
   * quản lý line -> Leader / Supporter của line giấy cân; user OQC (không có quyền duyệt) -> nhân viên line QC.
   * Trả về null nếu bỏ chọn.
   */
  private async pickActor(item: any, action: string): Promise<{ empID: string; empName: string } | null> {
    const qc = !this.canApprove && this.canOQC;
    const m = await this.modal.create({
      component: WsPickerModalComponent,
      componentProps: qc ? {
        loader: () => this.service.getQCEmps(),
        titleField: 'empID',
        subField: ['empName', 'position'],
        placeholder: `MSNV người ${action} (nhân viên QC)...`,
        emptyText: 'Chưa có nhân viên đang làm việc thuộc line QC.',
      } : {
        loader: () => this.service.getLineLeaders(item.slipID),
        titleField: 'empID',
        subField: ['empName', 'position'],
        placeholder: `MSNV người ${action} (Leader / Supporter)...`,
        emptyText: `Line ${item.lineID} chưa có nhân viên vị trí Leader / Supporter. Liên hệ HR / VPSX cập nhật vị trí.`,
      },
    });
    await m.present();
    const r = await m.onDidDismiss();
    return r.data ? { empID: r.data.empID, empName: r.data.empName || '' } : null;
  }

  async approve(item: any) {
    const actor = await this.pickActor(item, 'duyệt');
    if (!actor) return;
    const ok = await this.ask('Duyệt giấy cân',
      `${actor.empID} ${actor.empName} duyệt giấy cân LSX ${item.woDocNo} (${item.totalCartons} thùng / ${item.totalQty} pcs) và chuyển tem sang "Dữ liệu chưa in"?`, 'Duyệt');
    if (!ok) return;
    try {
      const r = await this.service.approve(item.slipID, actor.empID);
      this.utility.showToast(`Đã duyệt — chuyển ${r.labelCount} tem sang "Dữ liệu chưa in" (Lưới ${r.gridType})`, undefined, { duration: 5000 });
      this.getList(false);
    } catch (err) {
      showQcError(this.utility, err, 'Duyệt giấy cân');
    }
  }

  async cancel(item: any) {
    const actor = await this.pickActor(item, 'huỷ');
    if (!actor) return;
    const alert = await this.alertCtrl.create({
      header: 'Huỷ giấy cân',
      message: `${actor.empID} ${actor.empName} huỷ giấy cân LSX ${item.woDocNo} (${item.totalCartons} thùng)?`
        + (this.isPending(item) ? '' : ' Các tem chưa in sẽ bị gỡ khỏi "Dữ liệu chưa in".'),
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Lý do huỷ (bắt buộc)' }],
      buttons: [{ text: 'Không', role: 'cancel' }, { text: 'Huỷ phiếu', role: 'confirm' }],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss();
    if (role !== 'confirm') return;
    const reason = (data?.values?.reason || '').trim();
    if (!reason) {
      this.utility.showToast('Chưa nhập lý do huỷ', this.utility.toastType.error);
      return;
    }
    try {
      await this.service.cancel(item.slipID, reason, actor.empID);
      this.utility.showToast('Đã huỷ giấy cân');
      this.getList(false);
    } catch (err) {
      showQcError(this.utility, err, 'Huỷ giấy cân');
    }
  }

  /**
   * Phiếu đã in tem nhưng sai: ghi nhận Phiếu sai (lý do bắt buộc, không cộng tích luỹ LSX; tem đã in giữ nguyên,
   * tem chưa in bị gỡ) rồi mở Sao chép để nhập phiếu đúng.
   */
  async markWrong(item: any) {
    const actor = await this.pickActor(item, 'báo sai');
    if (!actor) return;
    const alert = await this.alertCtrl.create({
      header: 'Báo phiếu sai',
      message: `${actor.empID} ${actor.empName}: giấy cân LSX ${item.woDocNo} đã in tem. Ghi nhận phiếu này SAI (không cộng tích luỹ LSX) và sao chép ra phiếu mới để nhập lại?`,
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Sai ở đâu? (bắt buộc)' }],
      buttons: [{ text: 'Không', role: 'cancel' }, { text: 'Báo sai & sao chép', role: 'confirm' }],
    });
    await alert.present();
    const { role, data } = await alert.onDidDismiss();
    if (role !== 'confirm') return;
    const reason = (data?.values?.reason || '').trim();
    if (!reason) {
      this.utility.showToast('Chưa nhập lý do', this.utility.toastType.error);
      return;
    }
    try {
      await this.service.cancel(item.slipID, reason, actor.empID);
      this.utility.showToast('Đã ghi nhận phiếu sai — nhập lại ở phiếu sao chép');
      this.copy(item);
    } catch (err) {
      showQcError(this.utility, err, 'Báo phiếu sai');
    }
  }

  private async ask(header: string, message: string, okText: string): Promise<boolean> {
    const alert = await this.alertCtrl.create({
      header, message,
      buttons: [{ text: 'Không', role: 'cancel' }, { text: okText, role: 'confirm' }],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'confirm';
  }

  copy(item: any) {
    this.router.navigate(['/components/weighingslip/create'], { queryParams: { copyFrom: item.slipID } });
  }

  trackBy(_: number, item: any) {
    return item.slipID;
  }
}
