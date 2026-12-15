import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { QcinsService } from '../../data-access/qcins.service';
import { IdentityService } from 'src/app/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FilterStageexsModalComponent } from '../../components/filter/filter-stageexs-modal.component';
import { FilterQcdefectModalComponent } from '../../components/filter/filter-qcdefect-modal.component';
import { CreateDefectComponent } from '../create/create-defect.component';
import { FilterAspstageModalComponent } from '../../components/filter/filter-aspstage-modal.component';
import { hasValue } from '../../utils/qc-eval.util';
import { showQcError } from '../../utils/qc-error.util';
import { latestCheckForStage } from '../../utils/qc-exins.util';

@Component({
  selector: 'app-edit-exins',
  templateUrl: './edit-exins.component.html',
  styleUrls: ['./edit-exins.component.scss'],
})
export class EditExinsComponent implements OnInit {
  iqcCheckID: any;
  customCheckName: any;
  lastmodifiedBy: any;
  lastmodifiedDate: any;
  headerID: any;
  autoID: any;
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
  submitting: boolean = false;
  iqcDefect: any;
  iqcShiftID: any;
  periodTime: any = [];
  stageName: string = '';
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
    this.loadExinsContents();
  }

  /** Danh sách hạng mục ngoại quan; lỗi (vd server chưa deploy) thì để trống, form vẫn dùng được. */
  private async loadExinsContents() {
    this.exinsContents = (await this.qcinsService.GetExinsContentList().catch(() => [])) || [];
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

  async getList() {
    let res;
    try {
      res = await this.qcinsService.GetListExinsAutoID(this.headerID, this.autoID);
    } catch (err) {
      showQcError(this.utilityService, err, 'Tải dòng ngoại quan cần sửa');
      return;
    }
    if (!res || res.length === 0) {
      this.utilityService.showToast('Không tìm thấy dòng ngoại quan cần sửa (có thể đã bị xoá)', this.utilityService.toastType.error);
      return;
    }
    if (res && res.length > 0) {
      const item = res[0];
      this.model.iqcCheckID = item.iqcCheckID ?? item.IQCCheckID;
      this.iqcCheckCont = item.iqcCheckCont ?? item.IQCCheckCont;
      this.iqcTemplateQuantity = item.iqcTemplateQuantity ?? item.IQCTemplateQuantity;
      this.iqcEvalueResult = item.iqcEvalueResult ?? item.IQCEvalueResult;
      this.iqcPeriodTime = item.iqcPeriodTime ?? item.IQCPeriodTime;
      this.iqcShiftID = item.iqcShiftID ?? item.IQCShiftID;
      this.iqcCheckState = item.checkState ?? item.CheckState ?? '';
      this.iqcNote = item.iqcNote ?? item.IQCNote ?? '';
      this.iqcCheckingContent = item.iqcCheckingContent ?? item.IQCCheckingContent ?? '';

      const checkID = item.iqcCheckID ?? item.IQCCheckID;
      const checkName = item.iqcCheckName ?? item.IQCCheckName;
      if (checkID === 'STEP34') {
        this.customCheckName = checkName;
        this.iqcCheckID = { iqcCheckID: 'STEP34', iqcCheckName: 'Khác' };
      } else {
        this.customCheckName = '';
        this.iqcCheckID = { iqcCheckID: checkID, iqcCheckName: checkName };
      }

      this.loadStageName();
      this.onShiftChange();
    }
  }

  async getPeriodTime() {
    await this.onShiftChange();
  }

  async onShiftChange() {
    try {
      const res = await this.qcinsService.GetPeriodTime(this.iqcShiftID || 'DayShift', 'EXINS');
      this.periodTime = res || [];
    } catch (e) {
      console.error(e);
      this.periodTime = [];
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

  async loadStageName() {
    if (this.iqcCheckCont) {
      const stages = await this.qcinsService.GetASPStageExList(this.iqcCheckCont);
      if (stages && stages.length > 0) {
        const matched = stages.find(s => s.stageID === this.iqcCheckCont);
        if (matched) {
          this.stageName = matched.stageName;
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
        this.iqcCheckCont = dataReturned.data.stageID;
        this.stageName = dataReturned.data.stageName;
        this.syncCheckIDFromStage(this.iqcCheckCont);
      }
    });

    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
  }

  /** SL mẫu theo Trạng thái kiểm tra: trống → 10, có giá trị → 20. Chỉ chạy khi user đổi trạng thái. */
  onCheckStateChange() {
    this.iqcTemplateQuantity = this.iqcCheckState ? 20 : 10;
    this.auto.add('qty');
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
  }

  clearShiftID() {
    this.iqcShiftID = '';
  }

  async openDefectCreate(parentAutoID?: any) {
    const checkIDStr = this.iqcCheckID ? (typeof this.iqcCheckID === 'object' ? this.iqcCheckID.iqcCheckID : this.iqcCheckID) : (this.model.iqcCheckID || '');
    await this.utilityService.showLoader();
    const modal = await this.modalController.create({
      component: CreateDefectComponent,
      componentProps: {
        headerID: this.headerID,
        iqcCheckID: checkIDStr,
        parentAutoID: parentAutoID || this.autoID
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

  async onSubmit() {
    if (this.submitting) return;
    if (!hasValue(this.iqcEvalueResult)) {
      this.utilityService.showToast('Chọn Kết quả kiểm tra', this.utilityService.toastType.error);
      return;
    }
    this.submitting = true;
    
    let checkIDValue = this.iqcCheckID ? (typeof this.iqcCheckID === 'object' ? this.iqcCheckID.iqcCheckID : this.iqcCheckID) : (this.model.iqcCheckID || '');
    let checkNameValue = '';
    if (checkIDValue === 'STEP34' && this.customCheckName) {
      checkNameValue = this.customCheckName;
    }

    const res = await this.qcinsService
      .EditExinsQC(this.autoID, checkIDValue, this.iqcCheckCont, this.iqcTemplateQuantity, this.iqcEvalueResult,
          this.iqcPeriodTime, this.iqcShiftID, this.lastmodifiedBy, this.lastmodifiedDate, checkNameValue, this.iqcCheckState, this.iqcNote, this.iqcCheckingContent)
      .catch(err => this.saveFailed(err))
      .finally(() => (this.submitting = false));
    if (res === false) return; // API error (already toasted); null body still means success

    if (this.iqcEvalueResult === 'NG') {
      await this.openDefectCreate(this.autoID);
    }

    if (res) {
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
