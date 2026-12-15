import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { QcinsService } from '../../data-access/qcins.service';
import { IdentityService } from 'src/app/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FilterStageexsModalComponent } from '../../components/filter/filter-stageexs-modal.component';
import { FilterQcdefectModalComponent } from '../../components/filter/filter-qcdefect-modal.component';
import { CreateDefectComponent } from './create-defect.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { FilterAspstageModalComponent } from '../../components/filter/filter-aspstage-modal.component';
import { currentShift, hasValue, pickCurrentFrame } from '../../utils/qc-eval.util';
import { showQcError } from '../../utils/qc-error.util';
import { latestCheckForStage } from '../../utils/qc-exins.util';

@Component({
  selector: 'app-create-exins',
  templateUrl: './create-exins.component.html',
  styleUrls: ['./create-exins.component.scss'],
})
export class CreateExinsComponent implements OnInit {
  iqcCheckID: any;
  customCheckName: any;
  createdBy: any;
  createdDate: any;
  headerID: any;
  iqcCheckCont: any;
  iqcTemplateQuantity: any;
  iqcEvalueResult: any;
  iqcPeriodTime: any;
  model: any = {};
  /** Tên các ô do app tự điền mà QC chưa sửa (tô màu xanh trên form) */
  auto = new Set<string>();
  iqcCheckState: string = '';
  /** Hạng mục kiểm tra (mã EXxx), tuỳ chọn; '' = không chọn */
  iqcCheckingContent: string = '';
  exinsContents: any[] = [];
  iqcNote: string = '';
  periodTime: any = [];
  submitting: boolean = false;
  /** Idempotency key của thao tác lưu hiện tại. Giữ nguyên khi lưu lỗi để user bấm lại
   *  không tạo phiếu trùng; chỉ reset khi lưu thành công hoặc khi mở phiếu mới. */
  private submitKey: string = '';
  iqcDefect: any;
  iqcShiftID: any;
  stageName: string = '';
  /** autoID của dòng ngoại quan đang được nhân bản (queryParam copyFrom), rỗng khi tạo mới */
  copyFrom: any;

  constructor(
    private modalController: ModalController,
    private utilityService: UtilityService,
    private qcinsService: QcinsService,
    private identityService: IdentityService,
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
  ) {
    this.headerID = this.route.snapshot.params.headerID;
    this.copyFrom = this.route.snapshot.queryParams.copyFrom;
   }

  ngOnInit() {
    this.submitKey = '';
    this.checkLockStatus();
    this.createdDate = new Date();
    this.createdBy = this.getStrCurrentUser();
    this.iqcShiftID = currentShift();
    this.auto.add('shift');
    this.onCheckStateChange();
    this.getPeriodTime();
    this.loadExinsContents();
    if (this.copyFrom) this.prefillFrom(this.copyFrom);
  }

  /** Danh sách hạng mục ngoại quan; lỗi (vd server chưa deploy) thì để trống, form vẫn dùng được. */
  private async loadExinsContents() {
    this.exinsContents = (await this.qcinsService.GetExinsContentList().catch(() => [])) || [];
  }

  /** SL mẫu theo Trạng thái kiểm tra: trống → 10, có giá trị → 20. */
  onCheckStateChange() {
    this.iqcTemplateQuantity = this.iqcCheckState ? 20 : 10;
    this.auto.add('qty');
  }

  /** Nhân bản: điền hạng mục, công đoạn, trạng thái từ dòng gốc; ca & khung giờ theo giờ hiện tại;
   *  SL mẫu theo trạng thái; để trống kết quả, ghi chú. Mapping giống edit-exins getList(). */
  async prefillFrom(autoID: any) {
    let res;
    try {
      res = await this.qcinsService.GetListExinsAutoID(this.headerID, autoID);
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
    this.model = Object.assign({}, this.model, { iqcCheckID: checkID });
    this.iqcCheckID = checkID === 'STEP34' ? { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' } : { iqcCheckID: checkID, iqcCheckName: checkName };
    this.customCheckName = checkID === 'STEP34' ? checkName : '';
    this.iqcCheckCont = item.iqcCheckCont ?? item.IQCCheckCont;
    this.iqcCheckState = item.checkState ?? item.CheckState ?? '';
    this.iqcCheckingContent = item.iqcCheckingContent ?? item.IQCCheckingContent ?? '';
    this.onCheckStateChange();

    if (this.iqcCheckCont) {
      const stages = await this.qcinsService.GetASPStageExList(this.iqcCheckCont).catch(() => []);
      this.stageName = (stages || []).find(s => s.stageID === this.iqcCheckCont)?.stageName ?? '';
    }
  }

  async checkLockStatus() {
    try {
      const res = await this.qcinsService.GetListQCInspection(this.headerID, '1970-01-01', '2099-12-31', '');
      if (res && res.length > 0) {
        const isLocked = res[0].isLocked === 1 || res[0].isLocked === true || res[0].IsLocked === 1 || res[0].IsLocked === true;
        if (isLocked) {
          this.utilityService.showToast('Phiếu kiểm tra đã bị khóa bởi Leader.');
          this.router.navigateByUrl('components/qcinspection/exins/' + this.headerID);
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
        this.iqcCheckCont = dataReturned.data.stageID;
        this.stageName = dataReturned.data.stageName;
        this.syncCheckIDFromStage(this.iqcCheckCont);
      }
    });

    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  /** Điền Mã nội dung gần nhất của công đoạn vừa chọn; không thấy thì giữ nguyên. */
  private async syncCheckIDFromStage(stageID: string) {
    const last = await latestCheckForStage(this.qcinsService, this.headerID, stageID);
    if (!last || this.iqcCheckCont !== stageID) return; // user đã đổi công đoạn trong lúc chờ
    const isOther = last.iqcCheckID === 'STEP34';
    this.model = Object.assign({}, this.model, { iqcCheckID: last.iqcCheckID });
    this.iqcCheckID = isOther ? { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' } : last;
    this.customCheckName = isOther ? last.iqcCheckName : '';
    this.auto.add('checkID');
  }

  clearStage() {
    this.iqcCheckCont = '';
    this.stageName = '';
  }

  async getPeriodTime() {
    await this.onShiftChange();
  }

  async onShiftChange() {
    try {
      const res = await this.qcinsService.GetPeriodTime(this.iqcShiftID || 'DayShift', 'EXINS');
      this.periodTime = res || [];
      const frames = this.periodTime.map(p => p.timeFrame);
      if (!frames.includes(this.iqcPeriodTime)) {
        this.iqcPeriodTime = pickCurrentFrame(frames);
        if (this.iqcPeriodTime) this.auto.add('period'); else this.auto.delete('period');
      }
    } catch (e) {
      console.error(e);
      this.periodTime = [];
    }
  }

  async openDefectFilterModal() {
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: FilterQcdefectModalComponent,
      componentProps: {
        iqcDefect: this.iqcDefect
    },
    });
    modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
        this.iqcDefect = dataReturned.data.join(',');
        this.model = Object.assign({}, this.model, {
          iqcDefect: dataReturned.data.join(','),
        });
      }
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  async openDefectCreate(parentAutoID?: any) {
    // Lấy mã trước showLoader: nếu lỗi ở đây loader không bị kẹt
    const iqcCheckID = typeof this.iqcCheckID === 'object' ? this.iqcCheckID?.iqcCheckID : (this.iqcCheckID || this.model.iqcCheckID);
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: CreateDefectComponent,
      componentProps: {
        headerID: this.headerID,
        iqcCheckID: iqcCheckID,
        parentAutoID: parentAutoID
    },
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  private saveFailed(err: any): false {
    showQcError(this.utilityService, err, 'Lưu dòng ngoại quan');
    return false;
  }

  async view_defect(headerID: any, iqcCheckID, parentAutoID?: any) {
    //if (item)
      this.router.navigateByUrl(
        "components/qcinspection/create-defect/" + headerID + "/" + iqcCheckID + "/" + (parentAutoID ?? '')
      );
  }

  clearCheckID() {
    this.model.iqcCheckID = '';
    this.iqcCheckID = null;
    this.customCheckName = '';
    this.auto.delete('checkID');
  }

  clearTemplateQuantity() {
    this.iqcTemplateQuantity = '';
    this.auto.delete('qty');
  }

  clearEvalueResult() {
    this.iqcEvalueResult = '';
  }

  clearPeriodTime() {
    this.iqcPeriodTime = '';
    this.auto.delete('period');
  }

  clearShiftID() {
    this.iqcShiftID = '';
    this.auto.delete('shift');
  }

  async onSubmit() {
    if (this.submitting) return;
    if (!hasValue(this.iqcEvalueResult)) {
      this.utilityService.showToast('Chọn Kết quả kiểm tra', this.utilityService.toastType.error);
      return;
    }
    this.submitting = true;
    if (!this.submitKey) this.submitKey = this.utilityService.newRequestId();

    let checkIDValue = this.iqcCheckID ? (typeof this.iqcCheckID === 'object' ? this.iqcCheckID.iqcCheckID : this.iqcCheckID) : (this.model.iqcCheckID || '');
    let checkNameValue = '';
    if (checkIDValue === 'STEP34' && this.customCheckName) {
      checkNameValue = this.customCheckName;
    }

    const checkIDParam = (typeof this.iqcCheckID === 'object' && this.iqcCheckID !== null)
      ? this.iqcCheckID 
      : { iqcCheckID: checkIDValue, iqcCheckName: checkNameValue };

    const res = await this.qcinsService
      .SaveExinsQC(this.headerID, checkIDParam, this.iqcCheckCont, this.iqcTemplateQuantity,
          this.iqcEvalueResult, this.iqcPeriodTime, '', this.iqcShiftID, this.createdBy, this.createdDate, checkNameValue, this.iqcCheckState, this.submitKey, this.iqcNote, this.iqcCheckingContent)
      .catch(err => this.saveFailed(err))
      .finally(() => (this.submitting = false));
    if (res === false) return; // API error (already toasted); null body still means success

    let parentAutoID = null;
    if (res && res.length > 0) {
      parentAutoID = res[0].autoID ?? res[0].AutoID;
    }

    if (this.iqcEvalueResult === 'NG') {
      await this.openDefectCreate(parentAutoID);
    }

    if (res) {
      this.submitKey = '';
      this.utilityService.showToast('Lưu thành công');
      this.router.navigateByUrl(
        'components/qcinspection/exins/' + this.headerID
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
