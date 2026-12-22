import { Component, OnInit } from "@angular/core";
import { ModalController, NavParams, AlertController } from "@ionic/angular";

import * as _ from "lodash";

import { WsPickerModalComponent } from "src/app/features/weighing-slip/components/ws-picker-modal.component";

import { EmpScanService } from "../data-access/empscan.service"
import { UtilityService } from "src/app/shared";
import { FilterWoModalComponent } from "../components/filter-wo-modal.component";
import { IdentityService } from "src/app/core";
import { FilterEmpModalComponent } from "../components/filter-emp-modal.component";
import { FilterStageModalComponent } from "../components/filter-stage-modal.component";

@Component({
  selector: 'app-list-machine',
  templateUrl: './list-machine.component.html',
  styleUrls: ['./list-machine.component.scss'],
})
export class ListMachineComponent implements OnInit {
  searchTerm: string = "";
  loading: boolean = true;
  routeLink: string = "";
  today: any = new Date();
  userName: any;
  emps: any = [];
  data: any = [];
  /** Chỉ nhận kết quả lần tải mới nhất */
  private listSeq = 0;
  model: any = [];
  woDocNo: any;
  stageID: any;
  empID: any;
  isNativePlatform: boolean = true;
  platformStr: string = 'web';
  param: { typeOfScanner: number; username: any; woDocNo: any; };
  
  constructor(
    private empScanService: EmpScanService,
    private alertController: AlertController,
    private modalController: ModalController,
    private identityService: IdentityService,
    private utilityService: UtilityService,
  ) { }

  ngOnInit() {}

  ionViewWillEnter() {
    setTimeout(() => {
      this.getList();
    }, 1);
  }

  /**
   * Máy đã check-in hôm nay của LSX đang chọn.
   * Chưa chọn LSX thì không tải (trước đây tải cả máy check-in hôm nay của mọi line / LSX).
   */
  async getList(isLoading: boolean = true) {
    const seq = ++this.listSeq;
    if (!this.woDocNo?.woDocNo) {
      this.data = [];
      this.loading = false;
      return;
    }
    this.loading = isLoading;
    try {
      const res = await this.empScanService.GetListMachineCheckIn(1, '', this.woDocNo);
      if (seq === this.listSeq) this.data = res || [];
    } catch (err) {
      if (seq === this.listSeq) this.utilityService.showToast('Không tải được danh sách máy đã check-in', this.utilityService.toastType.error);
    } finally {
      if (seq === this.listSeq) this.loading = false;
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
        this.getList();
      }
    });
    return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
}

clearWODocNo(ev) {
  ev.stopPropagation();
  this.model.woDocNo = "";
  this.woDocNo = {};
  this.getList();
}

async openStagesFilterModal() {
  await this.utilityService.showLoader();
  const modal = await this.modalController.create({
    component: FilterStageModalComponent,
    componentProps: {
      woDocNo: this.woDocNo
  },
  });
  modal.onDidDismiss().then(async (dataReturned) => {
    if (dataReturned.data) {
      this.stageID = dataReturned.data.join(',');
      this.model = Object.assign({}, this.model, {
        stageID: dataReturned.data.join(','),
      });
      this.getList();
    }
  });
  return await modal
    .present()
    .finally(() => this.utilityService.hideLoader());
}

clearStages(ev) {
  ev.stopPropagation();
  this.stageID = "";
  this.model.stageID = "";
}

async openEmpsFilterModal() {
  await this.utilityService.showLoader();
  const modal = await this.modalController.create({
      component: FilterEmpModalComponent,
      componentProps: {
        woDocNo: this.woDocNo
    },
  });
  modal.onDidDismiss().then(async (dataReturned) => {
      if (dataReturned.data) {
          this.empID = dataReturned.data;
          this.model = Object.assign({}, this.model, {
              empID: dataReturned.data.empID,
          });
          this.getList(true);
      }
  });
  return await modal
      .present()
      .finally(() => this.utilityService.hideLoader());
}

clearEmpID(ev) {
  ev.stopPropagation();
  this.model.empID = "";
  this.empID = {};
}

async delete(item: any)
{
  const alert = await this.alertController.create({
    header: 'Thông báo!',
    message: 'Xoá thông tin máy Scan QR Code',
    buttons: [
      {
        text: 'Huỷ bỏ',
        role: 'cancel',
        handler: (blah) => {
          console.log('Confirm Cancel');
        }
      },
      {
        text: 'Xác nhận',
        handler: async () => {
          const check = await this.empScanService.DeleteMachineCheckIn(item);
        
          setTimeout(() => {
            this.getList();
          }, 1);
        }
      }
    ]
    }); await alert.present();
  }

  /**
   * Chọn máy từ danh mục ASPMachine (thay quét QR Code), rồi lưu check-in máy
   * theo Lệnh sản xuất / Nhân viên / Công đoạn đã chọn.
   */
  async pickMachine() {
    if (!this.woDocNo?.woDocNo || !this.empID?.empID || typeof this.stageID !== 'string' || !this.stageID) {
      this.utilityService.showToast('Chọn Lệnh sản xuất, Nhân viên và Công đoạn trước khi chọn máy', this.utilityService.toastType.error);
      return;
    }
    const modal = await this.modalController.create({
      component: WsPickerModalComponent,
      componentProps: {
        loader: () => this.empScanService.GetMachineList(),
        titleField: 'machineID',
        subField: ['machineName', 'machineGroup'],
        placeholder: 'Tìm mã máy / tên máy / nhóm máy...',
        emptyText: 'Không tìm thấy máy trong danh mục',
      },
    });
    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (!data?.machineID) return;
    try {
      await this.empScanService.SaveMachineByQRCode({
        machineID: data.machineID,
        woDocNo: this.woDocNo.woDocNo,
        empID: this.empID.empID,
        stageID: this.stageID,
      });
      this.utilityService.showToast(`Đã check-in máy ${data.machineID}`);
    } catch (err) {
      this.utilityService.showToast('Lưu check-in máy không thành công', this.utilityService.toastType.error);
    }
    await this.getList();
  }
}
