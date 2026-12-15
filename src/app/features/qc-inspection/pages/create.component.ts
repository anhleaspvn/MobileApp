import { Component, OnInit } from '@angular/core';
import { AlertController, ModalController } from '@ionic/angular';
import { IdentityService } from 'src/app/core';
import { UtilityService } from 'src/app/shared';
import { FilterWoModalComponent } from '../components/filter/filter-wo-modal.component';
import { FilterProdstatusModalComponent } from '../components/filter/filter-prodstatus-modal.component';
import { FilterCheckstateModalComponent } from '../components/filter/filter-checkstate-modal.component';
import { Router } from '@angular/router';
import { QcinsService } from '../data-access/qcins.service';
import { showQcError } from '../utils/qc-error.util';
import { BarcodeScanner } from '@awesome-cordova-plugins/barcode-scanner/ngx';
import * as moment from 'moment';

@Component({
  selector: 'app-create',
  templateUrl: './create.component.html',
  styleUrls: ['./create.component.scss'],
})
export class CreateComponent implements OnInit {
  woDocNo: any;
  status: any;
  checkState: any;
  docDate: any;
  qcID: any;
  createdBy: any;
  createdDate: any;
  submitting: boolean = false;
  /** Idempotency key của thao tác lưu hiện tại. Giữ nguyên khi lưu lỗi để user bấm lại
   *  không tạo phiếu trùng; chỉ reset khi lưu thành công hoặc khi mở phiếu mới. */
  private submitKey: string = '';
  model: any = {};
  /** Tên các ô do app tự điền mà QC chưa sửa (tô màu xanh trên form) */
  auto = new Set<string>();
  constructor(
    private modalController: ModalController,
    private utilityService: UtilityService,
    private qcinsService: QcinsService,
    private identityService: IdentityService,
    private router: Router,
    private barcodeScanner: BarcodeScanner,
  ) { }

  ngOnInit() {
    this.submitKey = '';
    this.createdBy = this.getStrCurrentUser();
    this.createdDate = new Date();
    this.docDate = moment().format('YYYY-MM-DD');
    // Backend đọc checkState.checkState → giữ dạng object như modal trả về
    this.checkState = { checkState: 'FAI' };
    this.model.checkState = 'FAI';
    this.auto.add('docDate').add('checkState');
    this.loadLastProdStatus(); // mặc định theo phiếu gần nhất, chọn LSX sẽ ghi đè
  }

  /** Lấy Tình trạng SX của phiếu gần nhất (cùng LSX nếu truyền wo); không có thì giữ giá trị hiện tại. */
  // shortcut: chỉ tìm 90 ngày & theo filter user của SP, nâng lên endpoint riêng nếu QC báo thiếu
  private async loadLastProdStatus(wo: string = '') {
    const rows: any[] = await this.qcinsService
      .GetListQCInspection(0, moment().subtract(90, 'days').format('YYYY-MM-DD'), moment().format('YYYY-MM-DD'), wo)
      .catch(() => []);
    const last = (rows || [])
      .filter(r => (!wo || r.woDocNo === wo) && r.prodStatus)
      .sort((a, b) => Number(b.headerID ?? b.HeaderID ?? 0) - Number(a.headerID ?? a.HeaderID ?? 0))[0];
    // Không để kết quả mặc định (về chậm) đè lên giá trị đã có theo LSX / user chọn
    if (last && (wo || !this.status)) {
      this.status = { status: last.prodStatus };
      this.model = Object.assign({}, this.model, { status: last.prodStatus });
      this.auto.add('status');
    }
  }

  async scanQcID() {
    try {
      const res = await this.barcodeScanner.scan({
        preferFrontCamera: false,
        showFlipCameraButton: true,
        showTorchButton: true,
        prompt: 'Quét mã QR thẻ QC',
        resultDisplayDuration: 500,
        formats: 'QR_CODE',
        orientation: 'portrait',
      });
      if (res.cancelled || !res.text) return;
      // QR thẻ NV dạng EmpID-Tên-Phòng-Ngày → chỉ lưu EmpID
      this.qcID = res.text.split('-')[0].trim();
    } catch (error) {
      console.error('Lỗi khi quét QR:', error);
    }
  }

  async openWOsFilterModal() {
    await this.utilityService.showLoader();
    
    const modal = await this.modalController.create({
      component: FilterWoModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.woDocNo = dataReturned.data;
        this.model = Object.assign({}, this.model, {
          woDocNo: dataReturned.data.woDocNo,
        });
        this.loadLastProdStatus(dataReturned.data.woDocNo);
      }
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }
  async openStatusFilterModel() {
    const modal = await this.modalController.create({
      component: FilterProdstatusModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.status = dataReturned.data;
        this.model = Object.assign({}, this.model, {
          status: dataReturned.data.status,
        });
        this.auto.delete('status');
      }
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  async openCheckStateFilterModel() {
    const modal = await this.modalController.create({
      component: FilterCheckstateModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.checkState = dataReturned.data;
        this.model = Object.assign({}, this.model, {
          checkState: dataReturned.data.checkState,
        });
        this.auto.delete('checkState');
      }
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  async onSubmit() {
    if (this.submitting) return;
    this.submitting = true;
    if (!this.submitKey) this.submitKey = this.utilityService.newRequestId();

    const res = await this.qcinsService
      .SaveHeaderQC(this.woDocNo, this.docDate, this.status, this.qcID, this.checkState, this.createdBy, this.createdDate, this.submitKey)
      .catch(err => { showQcError(this.utilityService, err, 'Lưu phiếu'); return null; })
      .finally(() => (this.submitting = false));

    if (res) {
      this.submitKey = '';
      this.utilityService.showToast('Lưu thành công');
      this.router.navigateByUrl(
        'components/qcinspection/list'
      );
    }
  }

  private getStrCurrentUser() {
    let strCurrentUser='';
    this.identityService.currentUser.subscribe(res => {
      strCurrentUser = res.Member_ID;
    }); 
    return strCurrentUser;
  }
}
