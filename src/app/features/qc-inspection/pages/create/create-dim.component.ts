import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { QcinsService } from '../../data-access/qcins.service';
import { IdentityService } from 'src/app/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FilterStageexsModalComponent } from '../../components/filter/filter-stageexs-modal.component';
import { FilterChecklistModalComponent } from '../../components/filter/filter-checklist-modal.component';
import { FilterQcdefectModalComponent } from '../../components/filter/filter-qcdefect-modal.component';
import { FilterAspstageModalComponent } from '../../components/filter/filter-aspstage-modal.component';
import { FilterAspdeviceModalComponent } from '../../components/filter/filter-aspdevice-modal.component';
import { currentShift, evaluateDimResult, formatCheckingContent, hasValue, invalidNumberFields, isActualValueNg, pickCurrentFrame } from '../../utils/qc-eval.util';
import { showQcError } from '../../utils/qc-error.util';
import { dimStandards, lastDimRow } from '../../utils/qc-exins.util';

@Component({
  selector: 'app-create-dim',
  templateUrl: './create-dim.component.html',
  styleUrls: ['./create-dim.component.scss'],
})
export class CreateDimComponent implements OnInit {
  iqcCheckID: any;
  description: any;
  createdBy: any;
  createdDate: any;
  headerID: any;
  iqcTemplateQuantity: any;
  iqcEvalueResult: any;
  iqcPeriodTime: any;
  iqcDFID: any;
  iqcStandardMin: any;
  iqcStandardMax: any;
  /** Tiêu chuẩn (giá trị đúng): loại trừ với MIN/MAX, thực tế = tiêu chuẩn là OK */
  iqcStandardTarget: any;
  iqcNote: string = '';
  /** Text hiển thị ở ô Hạng mục kiểm tra ("Mã - Description"); model.iqcCheckingContent giữ mã để lưu */
  checkingContentDisplay: string = '';
  iqcEvalueActual1: any;
  iqcEvalueActual2: any;
  iqcEvalueActual3: any;
  iqcEvalueActual4: any;
  iqcEvalueActual5: any;
  iqcEvalueCheckTime: any;
  iqcCheckingContent: any;
  /** null = chưa chọn (bắt buộc chọn); '' = user chọn "Trống" */
  iqcCheckState: string | null = null;
  iqcDeviceID: any;
  iqcMeasuringToolID: any;
  iqcCutterID: any;
  defect: any;
  model: any = {};
  /** Tên các ô do app tự điền mà QC chưa sửa (tô màu xanh trên form) */
  auto = new Set<string>();
  submitting: boolean = false;
  /** Idempotency key của thao tác lưu hiện tại. Giữ nguyên khi lưu lỗi để user bấm lại
   *  không tạo phiếu trùng; chỉ reset khi lưu thành công hoặc khi mở phiếu mới. */
  private submitKey: string = '';
  periodTime: any = [];
  iqcShiftID: any;
  stageName: string = '';
  deviceName: string = '';
  measuringToolName: string = '';
  /** autoID của dòng Dim đang được nhân bản (queryParam copyFrom), rỗng khi tạo mới */
  copyFrom: any;
  constructor(
    private modalController: ModalController,
    private utilityService: UtilityService,
    private qcinsService: QcinsService,
    private identityService: IdentityService,
    private route: ActivatedRoute,
    private router: Router,
  ) {
    this.headerID = this.route.snapshot.params.headerID;
    this.copyFrom = this.route.snapshot.queryParams.copyFrom;
   }

  ngOnInit() {
    this.submitKey = '';
    this.checkLockStatus();
    this.createdBy = this.getStrCurrentUser();
    this.createdDate = new Date();
    this.iqcShiftID = currentShift();
    this.auto.add('shift');
    this.getPeriodTime();
    this.iqcEvalueResult = 'OK';
    if (this.copyFrom) this.prefillFrom(this.copyFrom);
  }

  /** Nhân bản: điền phần khuôn (hạng mục, công đoạn, tiêu chuẩn, thiết bị, trạng thái) từ dòng gốc;
   *  ca & khung giờ theo giờ hiện tại; để trống giá trị thực tế và ghi chú. Mapping giống edit-dim getList(). */
  async prefillFrom(autoID: any) {
    let res;
    try {
      res = await this.qcinsService.GetListDimAutoID(this.headerID, autoID);
    } catch (err) {
      showQcError(this.utilityService, err, 'Tải dòng cần nhân bản');
      return;
    }
    if (!res || res.length === 0) {
      this.utilityService.showToast('Không tìm thấy dòng cần nhân bản (có thể đã bị xoá)', this.utilityService.toastType.error);
      return;
    }
    const item = res[0];
    const checkID = item.iqcCheckID ?? item.IQCCheckID;
    const checkName = item.iqcCheckName ?? item.IQCCheckName;
    this.model = Object.assign({}, this.model, {
      iqcCheckID: checkID,
      iqcCheckingContent: item.iqcCheckingContent ?? item.IQCCheckingContent,
    });
    this.iqcCheckID = checkID === 'STEP34' ? { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' } : { iqcCheckID: checkID, iqcCheckName: checkName };
    this.description = checkID === 'STEP34' ? checkName : '';
    this.checkingContentDisplay = formatCheckingContent(this.model.iqcCheckingContent, item.iqcCheckingContentDesc ?? item.IQCCheckingContentDesc);
    this.iqcDFID = item.iqcDFID ?? item.IQCDFID ?? item.iqcdfid;
    this.iqcStandardTarget = item.iqcStandardTarget ?? item.IQCStandardTarget;
    if (hasValue(this.iqcStandardTarget)) {
      this.iqcStandardMin = '';
      this.iqcStandardMax = '';
    } else {
      this.iqcStandardMin = item.iqcStandardMin ?? item.IQCStandardMin;
      this.iqcStandardMax = item.iqcStandardMax ?? item.IQCStandardMax;
    }
    this.iqcDeviceID = item.iqcDeviceID ?? item.IQCDeviceID;
    this.iqcMeasuringToolID = item.iqcMeasuringToolID ?? item.IQCMeasuringToolID;
    this.iqcCutterID = item.iqcCutterID ?? item.IQCCutterID ?? item.iqccutterid;
    this.iqcCheckState = item.checkState ?? item.CheckState ?? '';

    if (this.iqcDFID) {
      const stages = await this.qcinsService.GetASPStageExList(this.iqcDFID).catch(() => []);
      this.stageName = (stages || []).find(s => s.stageID === this.iqcDFID)?.stageName ?? '';
    }
    if (this.iqcDeviceID) {
      const devices = await this.qcinsService.GetASPDeviceList(this.iqcDeviceID).catch(() => []);
      this.deviceName = (devices || []).find(d => d.ma_May === this.iqcDeviceID)?.ten_May ?? '';
    }
    if (this.iqcMeasuringToolID) {
      const tools = await this.qcinsService.GetASPDeviceList(this.iqcMeasuringToolID).catch(() => []);
      this.measuringToolName = (tools || []).find(d => d.ma_May === this.iqcMeasuringToolID)?.ten_May ?? '';
    }
  }

  async checkLockStatus() {
    try {
      const res = await this.qcinsService.GetListQCInspection(this.headerID, '1970-01-01', '2099-12-31', '');
      if (res && res.length > 0) {
        const isLocked = res[0].isLocked === 1 || res[0].isLocked === true || res[0].IsLocked === 1 || res[0].IsLocked === true;
        if (isLocked) {
          this.utilityService.showToast('Phiếu kiểm tra đã bị khóa bởi Leader.');
          this.router.navigateByUrl('components/qcinspection/dim/' + this.headerID);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async openStageExsFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterStageexsModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcCheckID = dataReturned.data;
        this.model = Object.assign({}, this.model, {
          iqcCheckID: dataReturned.data.iqcCheckID,
        });
        this.auto.delete('checkID');
      }
    });
    
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  async openStageFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterAspstageModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcDFID = dataReturned.data.stageID;
        this.stageName = dataReturned.data.stageName;
        this.syncFromStage(this.iqcDFID);
      }
    });

    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  /** Điền ID gần nhất của công đoạn vừa chọn, rồi tiêu chuẩn nếu đã có hạng mục; không thấy thì giữ nguyên. */
  private async syncFromStage(stageID: string) {
    const row = await lastDimRow(this.qcinsService, this.headerID, stageID);
    if (row && this.iqcDFID === stageID) { // user chưa đổi công đoạn trong lúc chờ
      const checkID = row.iqcCheckID ?? row.IQCCheckID;
      const checkName = row.iqcCheckName ?? row.IQCCheckName;
      const isOther = checkID === 'STEP34';
      this.model = Object.assign({}, this.model, { iqcCheckID: checkID });
      this.iqcCheckID = isOther ? { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' } : { iqcCheckID: checkID, iqcCheckName: checkName };
      this.description = isOther ? checkName : '';
      this.auto.add('checkID');
    }
    await this.syncStandards();
  }

  /** Điền tiêu chuẩn theo lịch sử cùng công đoạn + hạng mục (ưu tiên phiếu này → cùng sản phẩm). */
  private async syncStandards() {
    const stageID = this.iqcDFID;
    const content = this.model.iqcCheckingContent;
    if (!stageID || !content) return;
    const row = await lastDimRow(this.qcinsService, this.headerID, stageID, content);
    if (!row || this.iqcDFID !== stageID || this.model.iqcCheckingContent !== content) return;
    const s = dimStandards(row);
    this.iqcStandardMin = s.min;
    this.iqcStandardMax = s.max;
    this.iqcStandardTarget = s.target;
    // chỉ tô ô có giá trị; ô bị khoá (để trống) không tô
    (['min', 'max', 'target'] as const).forEach(k => hasValue(s[k]) ? this.auto.add(k) : this.auto.delete(k));
    this.autoCheckResult();
  }

  clearStage() {
    this.iqcDFID = '';
    this.stageName = '';
  }

  async openDeviceFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterAspdeviceModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcDeviceID = dataReturned.data.ma_May;
        this.deviceName = dataReturned.data.ten_May;
      }
    });
    
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  clearDevice() {
    this.iqcDeviceID = '';
    this.deviceName = '';
  }

  async openMeasuringToolFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterAspdeviceModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcMeasuringToolID = dataReturned.data.ma_May;
        this.measuringToolName = dataReturned.data.ten_May;
      }
    });
    
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  clearMeasuringTool() {
    this.iqcMeasuringToolID = '';
    this.measuringToolName = '';
  }

  async getPeriodTime() {
    await this.onShiftChange();
  }

  async onShiftChange() {
    try {
      const res = await this.qcinsService.GetPeriodTime(this.iqcShiftID || 'DayShift', 'DIM');
      this.periodTime = res || [];
      const frames = this.periodTime.map(p => p.timeFrame);
      if (!frames.includes(this.iqcEvalueCheckTime)) {
        this.iqcEvalueCheckTime = pickCurrentFrame(frames);
        if (this.iqcEvalueCheckTime) this.auto.add('period'); else this.auto.delete('period');
      }
    } catch (e) {
      console.error(e);
      this.periodTime = [];
    }
  }
  async openCheckListFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterChecklistModalComponent,
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcCheckingContent = dataReturned.data;
        this.model = Object.assign({}, this.model, {
          iqcCheckingContent: dataReturned.data.iqcCheckingContent,
        });
        this.checkingContentDisplay = formatCheckingContent(dataReturned.data.iqcCheckingContent, dataReturned.data.description);
        this.syncStandards();
      }
    });
    
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }
  
  clearIqcCheckID() {
    this.model.iqcCheckID = '';
    this.iqcCheckID = null;
    this.description = '';
    this.auto.delete('checkID');
  }

  clearCheckingContent() {
    this.model.iqcCheckingContent = '';
    this.iqcCheckingContent = null;
    this.checkingContentDisplay = '';
  }

  onCheckingContentTyped(value: string) {
    this.checkingContentDisplay = value;
    this.model.iqcCheckingContent = value;
    this.iqcCheckingContent = null;
  }

  get useExactStandard(): boolean {
    return hasValue(this.iqcStandardTarget);
  }

  get useMinMax(): boolean {
    return hasValue(this.iqcStandardMin) || hasValue(this.iqcStandardMax);
  }

  clearStandard() {
    this.iqcStandardTarget = '';
    this.auto.delete('target');
    this.autoCheckResult();
  }

  clearStandardMin() {
    this.iqcStandardMin = '';
    this.auto.delete('min');
    this.autoCheckResult();
  }

  clearStandardMax() {
    this.iqcStandardMax = '';
    this.auto.delete('max');
    this.autoCheckResult();
  }

  clearEvalueCheckTime() {
    this.iqcEvalueCheckTime = '';
    this.auto.delete('period');
  }

  clearShiftID() {
    this.iqcShiftID = '';
    this.auto.delete('shift');
  }

  clearEvalueActual1() {
    this.iqcEvalueActual1 = '';
    this.autoCheckResult();
  }

  clearEvalueActual2() {
    this.iqcEvalueActual2 = '';
    this.autoCheckResult();
  }

  clearEvalueActual3() {
    this.iqcEvalueActual3 = '';
    this.autoCheckResult();
  }

  clearEvalueActual4() {
    this.iqcEvalueActual4 = '';
    this.autoCheckResult();
  }

  clearEvalueActual5() {
    this.iqcEvalueActual5 = '';
    this.autoCheckResult();
  }

  autoCheckResult() {
    this.iqcEvalueResult = evaluateDimResult(
      this.iqcStandardMin,
      this.iqcStandardMax,
      [
        this.iqcEvalueActual1,
        this.iqcEvalueActual2,
        this.iqcEvalueActual3,
        this.iqcEvalueActual4,
        this.iqcEvalueActual5,
      ],
      this.iqcStandardTarget
    );
  }

  isNg(val: any): boolean {
    return isActualValueNg(this.iqcStandardMin, this.iqcStandardMax, val, this.iqcStandardTarget);
  }

  private validateDim(): boolean {
    if (!hasValue(this.model.iqcCheckingContent)) {
      this.utilityService.showToast('Nhập Hạng mục kiểm tra', this.utilityService.toastType.error);
      return false;
    }
    if (this.iqcCheckState == null) {
      this.utilityService.showToast('Chọn Trạng thái kiểm tra', this.utilityService.toastType.error);
      return false;
    }
    const actuals = [this.iqcEvalueActual1, this.iqcEvalueActual2, this.iqcEvalueActual3, this.iqcEvalueActual4, this.iqcEvalueActual5];
    if (!actuals.some(hasValue)) {
      this.utilityService.showToast('Nhập ít nhất một giá trị Thực tế kiểm tra', this.utilityService.toastType.error);
      return false;
    }
    const invalid = invalidNumberFields({
      'Tiêu chuẩn MIN': this.iqcStandardMin,
      'Tiêu chuẩn MAX': this.iqcStandardMax,
      'Tiêu chuẩn': this.iqcStandardTarget,
      'Thực tế 1': actuals[0],
      'Thực tế 2': actuals[1],
      'Thực tế 3': actuals[2],
      'Thực tế 4': actuals[3],
      'Thực tế 5': actuals[4],
    });
    if (invalid.length) {
      this.utilityService.showToast('Giá trị không hợp lệ: ' + invalid.join(', '), this.utilityService.toastType.error);
      return false;
    }
    return true;
  }

  async onSubmit() {
    if (this.submitting) return;
    if (!this.validateDim()) return;
    if (!this.iqcEvalueResult) {
      this.autoCheckResult();
    }
    if (!this.iqcEvalueResult) {
      this.iqcEvalueResult = 'OK';
    }
    this.submitting = true;
    if (!this.submitKey) this.submitKey = this.utilityService.newRequestId();

    let checkIDValue = this.iqcCheckID ? (typeof this.iqcCheckID === 'object' ? this.iqcCheckID.iqcCheckID : this.iqcCheckID) : (this.model.iqcCheckID || '');
    let checkNameValue = '';
    if (checkIDValue === 'STEP34' && this.description) {
      checkNameValue = this.description;
    }

    const checkingContentStr = this.model.iqcCheckingContent || (typeof this.iqcCheckingContent === 'string' ? this.iqcCheckingContent : this.iqcCheckingContent?.iqcCheckingContent) || '';

    const res = await this.qcinsService
      .SaveDimQC(this.headerID, checkIDValue, this.iqcDFID, this.iqcStandardMin, this.iqcStandardMax, this.iqcEvalueActual1,
                  this.iqcEvalueActual2, this.iqcEvalueActual3, this.iqcEvalueActual4, this.iqcEvalueActual5,
                  this.iqcEvalueResult, this.iqcEvalueCheckTime, checkingContentStr, this.iqcDeviceID, this.iqcMeasuringToolID,
                  this.iqcShiftID, this.createdBy, this.createdDate, checkNameValue, this.iqcCutterID, this.iqcCheckState, true, this.submitKey, this.iqcStandardTarget, this.iqcNote)
      .catch(err => {
        showQcError(this.utilityService, err, 'Lưu dòng Dim');
        return null;
      })
      .finally(() => (this.submitting = false));

    if (res) {
      this.submitKey = '';
      this.utilityService.showToast('Lưu thành công');
      this.router.navigateByUrl(
        'components/qcinspection/dim/' + this.headerID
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
