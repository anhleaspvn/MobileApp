import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { QcinsService } from '../../data-access/qcins.service';
import { IdentityService } from 'src/app/core';
import { FilterStageexsModalComponent } from '../../components/filter/filter-stageexs-modal.component';
import { FilterChecklistModalComponent } from '../../components/filter/filter-checklist-modal.component';
import { FilterAspstageModalComponent } from '../../components/filter/filter-aspstage-modal.component';
import { FilterAspdeviceModalComponent } from '../../components/filter/filter-aspdevice-modal.component';
import { evaluateDimResult, formatCheckingContent, hasValue, invalidNumberFields, isActualValueNg } from '../../utils/qc-eval.util';
import { showQcError } from '../../utils/qc-error.util';
import { dimStandards, lastDimRow } from '../../utils/qc-exins.util';

@Component({
  selector: 'app-edit-dim',
  templateUrl: './edit-dim.component.html',
  styleUrls: ['./edit-dim.component.scss'],
})
export class EditDimComponent implements OnInit {
  autoID: any;
  headerID: any;
  iqcCheckID: any;
  description: any;
  lastmodifiedBy: any;
  lastmodifiedDate: any;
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
  iqcEvalueActual: any;
  iqcEvalueActual1: any;
  iqcEvalueActual2: any;
  iqcEvalueActual3: any;
  iqcEvalueActual4: any;
  iqcEvalueActual5: any;
  autoIDs: any[] = [];
  iqcEvalueCheckTime: any;
  iqcCheckingContent: any;
  iqcDeviceID: any;
  iqcMeasuringToolID: any;
  iqcCutterID: any;
  originalCreatedDate: any;
  defect: any;
  model: any = {};
  /** Tên các ô do app tự điền mà QC chưa sửa (tô màu xanh trên form) */
  auto = new Set<string>();
  /** null = chưa chọn (bắt buộc chọn); '' = "Trống" */
  iqcCheckState: string | null = '';
  submitting: boolean = false;
  iqcShiftID: any;
  periodTime: any = [];
  stageName: string = '';
  deviceName: string = '';
  measuringToolName: string = '';
  constructor(
    private modalController: ModalController,
    private utilityService: UtilityService,
    private qcinsService: QcinsService,
    private identityService: IdentityService,
    private route: ActivatedRoute,
    private router: Router,
  ) {
    this.headerID = this.route.snapshot.params.headerID;
    this.autoID = this.route.snapshot.params.autoID;
   }

  ngOnInit() {
    this.checkLockStatus();
    this.lastmodifiedBy = this.getStrCurrentUser();
    this.lastmodifiedDate = new Date();
    this.getList();
    this.getPeriodTime();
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

  async getList() {
    let res;
    try {
      res = await this.qcinsService.GetListDimAutoID(this.headerID, this.autoID);
    } catch (err) {
      showQcError(this.utilityService, err, 'Tải dòng Dim cần sửa');
      return;
    }
    if (!res || res.length === 0) {
      this.utilityService.showToast('Không tìm thấy dòng Dim cần sửa (có thể đã bị xoá)', this.utilityService.toastType.error);
      return;
    }
    if (res && res.length > 0) {
      const item = res[0];
      this.model.iqcCheckID = item.iqcCheckID ?? item.IQCCheckID;
      this.iqcDFID = item.iqcDFID ?? item.IQCDFID ?? item.iqcdfid;
      this.model.iqcCheckingContent = item.iqcCheckingContent ?? item.IQCCheckingContent;
      this.iqcStandardMin = item.iqcStandardMin ?? item.IQCStandardMin;
      this.iqcStandardMax = item.iqcStandardMax ?? item.IQCStandardMax;
      this.iqcStandardTarget = item.iqcStandardTarget ?? item.IQCStandardTarget;
      if (hasValue(this.iqcStandardTarget)) {
        // Phiếu theo Tiêu chuẩn: bỏ MIN/MAX (WinForms sửa phiếu có thể ghi 0 vào MIN/MAX)
        this.iqcStandardMin = '';
        this.iqcStandardMax = '';
      }
      this.iqcNote = item.iqcNote ?? item.IQCNote ?? '';
      this.checkingContentDisplay = formatCheckingContent(this.model.iqcCheckingContent, item.iqcCheckingContentDesc ?? item.IQCCheckingContentDesc);
      this.iqcEvalueCheckTime = item.iqcEvalueCheckTime ?? item.IQCEvalueCheckTime;
      this.iqcDeviceID = item.iqcDeviceID ?? item.IQCDeviceID;
      this.iqcMeasuringToolID = item.iqcMeasuringToolID ?? item.IQCMeasuringToolID;
      this.iqcCutterID = item.iqcCutterID ?? item.IQCCutterID ?? item.iqccutterid;
      this.iqcEvalueResult = item.iqcEvalueResult ?? item.IQCEvalueResult;
      this.iqcPeriodTime = item.iqcEvalueCheckTime ?? item.IQCEvalueCheckTime;
      this.iqcShiftID = item.iqcShiftID ?? item.IQCShiftID;
      this.iqcCheckState = item.checkState ?? item.CheckState ?? '';
      this.originalCreatedDate = item.createdDate ?? item.CreatedDate;
      console.log('originalCreatedDate from database:', this.originalCreatedDate);

      this.autoIDs = res.map(r => r.autoID ?? r.AutoID);
      this.iqcEvalueActual1 = res[0] ? (res[0].iqcEvalueActual ?? res[0].IQCEvalueActual) : null;
      this.iqcEvalueActual2 = res[1] ? (res[1].iqcEvalueActual ?? res[1].IQCEvalueActual) : null;
      this.iqcEvalueActual3 = res[2] ? (res[2].iqcEvalueActual ?? res[2].IQCEvalueActual) : null;
      this.iqcEvalueActual4 = res[3] ? (res[3].iqcEvalueActual ?? res[3].IQCEvalueActual) : null;
      this.iqcEvalueActual5 = res[4] ? (res[4].iqcEvalueActual ?? res[4].IQCEvalueActual) : null;
      
      this.loadStageName();
      this.loadDeviceName();
      this.loadMeasuringToolName();
      
      const checkID = item.iqcCheckID ?? item.IQCCheckID;
      const checkName = item.iqcCheckName ?? item.IQCCheckName;
      
      if (checkID === 'STEP34') {
        this.description = checkName;
        this.iqcCheckID = { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' };
      } else {
        this.description = '';
        this.iqcCheckID = { iqcCheckID: checkID, iqcCheckName: checkName };
      }

      this.onShiftChange();
      if (!this.iqcEvalueResult) {
        this.autoCheckResult();
      }
    }
  }

  async getPeriodTime() {
    await this.onShiftChange();
  }

  async onShiftChange() {
    try {
      const res = await this.qcinsService.GetPeriodTime(this.iqcShiftID || 'DayShift', 'DIM');
      this.periodTime = res || [];
    } catch (e) {
      console.error(e);
      this.periodTime = [];
    }
  }

  async loadStageName() {
    if (this.iqcDFID) {
      const stages = await this.qcinsService.GetASPStageExList(this.iqcDFID);
      if (stages && stages.length > 0) {
        const matched = stages.find(s => s.stageID === this.iqcDFID);
        if (matched) {
          this.stageName = matched.stageName;
        }
      }
    }
  }

  async loadDeviceName() {
    if (this.iqcDeviceID) {
      const devices = await this.qcinsService.GetASPDeviceList(this.iqcDeviceID);
      if (devices && devices.length > 0) {
        const matched = devices.find(d => d.ma_May === this.iqcDeviceID);
        if (matched) {
          this.deviceName = matched.ten_May;
        }
      }
    }
  }

  async loadMeasuringToolName() {
    if (this.iqcMeasuringToolID) {
      const devices = await this.qcinsService.GetASPDeviceList(this.iqcMeasuringToolID);
      if (devices && devices.length > 0) {
        const matched = devices.find(d => d.ma_May === this.iqcMeasuringToolID);
        if (matched) {
          this.measuringToolName = matched.ten_May;
        }
      }
    }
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

  /** Đổi công đoạn: điền ID gần nhất, rồi tiêu chuẩn nếu đã có hạng mục; không thấy thì giữ nguyên. */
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

  clearPeriodTime() {
    this.iqcPeriodTime = '';
  }

  clearShiftID() {
    this.iqcShiftID = '';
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
   
    let checkIDValue = this.iqcCheckID ? (typeof this.iqcCheckID === 'object' ? this.iqcCheckID.iqcCheckID : this.iqcCheckID) : (this.model.iqcCheckID || '');
    let checkNameValue = '';
    if (checkIDValue === 'STEP34' && this.description) {
      checkNameValue = this.description;
    }

    const checkingContentStr = this.model.iqcCheckingContent || (typeof this.iqcCheckingContent === 'string' ? this.iqcCheckingContent : this.iqcCheckingContent?.iqcCheckingContent) || '';

    const evalues = [
      this.iqcEvalueActual1,
      this.iqcEvalueActual2,
      this.iqcEvalueActual3,
      this.iqcEvalueActual4,
      this.iqcEvalueActual5
    ];

    let i = 0;
    try {
      for (i = 0; i < 5; i++) {
        const val = evalues[i];
        const currentAutoID = this.autoIDs[i];

        if (currentAutoID) {
          await this.qcinsService.EditDimQC(
            currentAutoID, checkIDValue, this.iqcDFID, this.iqcStandardMin, this.iqcStandardMax, val,
            this.iqcEvalueResult, this.iqcPeriodTime, checkingContentStr, this.iqcDeviceID, this.iqcMeasuringToolID,
            this.iqcShiftID, this.lastmodifiedBy, this.lastmodifiedDate, checkNameValue, this.iqcCutterID, this.iqcCheckState, this.iqcStandardTarget, this.iqcNote
          );
        } else if (val !== null && val !== undefined && val !== '') {
          await this.qcinsService.SaveDimQC(
            this.headerID, checkIDValue, this.iqcDFID, this.iqcStandardMin, this.iqcStandardMax,
            i === 0 ? val : null,
            i === 1 ? val : null,
            i === 2 ? val : null,
            i === 3 ? val : null,
            i === 4 ? val : null,
            this.iqcEvalueResult, this.iqcPeriodTime, checkingContentStr, this.iqcDeviceID, this.iqcMeasuringToolID,
            this.iqcShiftID, this.lastmodifiedBy, this.originalCreatedDate || this.lastmodifiedDate, checkNameValue, this.iqcCutterID, this.iqcCheckState, false, undefined, this.iqcStandardTarget, this.iqcNote
          );
        }
      }
    } catch (e) {
      showQcError(this.utilityService, e, `Lưu Thực tế kiểm tra ${i + 1}` + (i > 0 ? ' (các giá trị trước đã lưu)' : ''));
      // Lấy lại autoID từ server: giá trị vừa lưu thành công sẽ được sửa chứ không chèn trùng khi bấm Lưu lại
      const rows = await this.qcinsService.GetListDimAutoID(this.headerID, this.autoID).catch(() => null);
      if (rows) this.autoIDs = rows.map(r => r.autoID ?? r.AutoID);
      return;
    } finally {
      this.submitting = false;
    }

    this.utilityService.showToast('Lưu thành công');
    this.router.navigateByUrl(
      'components/qcinspection/dim/' + this.headerID
    );
  }

  private getStrCurrentUser() {
    let strCurrentUser='';
    this.identityService.currentUser.subscribe(res => {
      strCurrentUser = res.Member_ID;
    }); 
    return strCurrentUser;
  }

  view_backdim() {
      this.router.navigateByUrl(
        "components/qcinspection/dim/" + this.headerID
      );
  }
}
