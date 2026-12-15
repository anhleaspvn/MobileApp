import { Component, OnInit } from '@angular/core';
import { ApiParameter, UtilityService } from 'src/app/shared';
import { aspPermission, IdentityService } from 'src/app/core';
import { QcinsService } from '../../data-access/qcins.service';
import { AlertController, ModalController } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { formatCheckingContent, isActualValueNg } from '../../utils/qc-eval.util';
import { showQcError } from '../../utils/qc-error.util';

@Component({
  selector: 'app-dim',
  templateUrl: './dim.component.html',
  styleUrls: ['./dim.component.scss'],
})
export class DimComponent implements OnInit {

  perm: aspPermission = Object.create(null);
  today: any = new Date();
  apiParams: ApiParameter = new ApiParameter();
  headerID: any;
  autoID: any;
  data: any[];
  totalCount: number = 0;
  colWidths: number[] = [120, 100, 160, 130, 130, 120, 90, 90, 90, 90, 100, 80, 80, 80, 80, 80, 140, 200];

  reportsBL: any[] = [];
  loading: boolean = true;
  param: { username: any; woDocNo: any; };
  constructor(
    private qcinsService : QcinsService,
    private alertController: AlertController,
    private utilityService: UtilityService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.headerID = this.route.snapshot.params.headerID;
   }

  checkState: string = '';
  isLocked: boolean = false;

  isValNg(min: any, max: any, val: any, standard?: any): boolean {
    return isActualValueNg(min, max, val, standard);
  }

  formatContent(item: any): string {
    return formatCheckingContent(item.iqcCheckingContent, item.iqcCheckingContentDesc);
  }

  ngOnInit() {
    this.getList();
    this.getHeaderInfo();
  }

  async getHeaderInfo() {
    try {
      const res = await this.qcinsService.GetListQCInspection(this.headerID, '1970-01-01', '2099-12-31', '');
      if (res && res.length > 0) {
        this.checkState = res[0].checkState;
        this.isLocked = res[0].isLocked === 1 || res[0].isLocked === true || res[0].IsLocked === 1 || res[0].IsLocked === true;
      }
    } catch (e) {
      console.error(e);
    }
  }

  ionViewWillEnter() {
    this.getList();
    this.getHeaderInfo();
  }

  loadMoreData(event, refresh: boolean = false) {
    setTimeout(async () => {
      await this.getList(refresh).finally(() => event.target.complete());
    }, 20);
  }

  async getList(isLoading: boolean = true) {
    this.loading = isLoading;
    try {
      this.data = await this.qcinsService.GetListDimDetail(this.headerID);
    } catch (err) {
      showQcError(this.utilityService, err, 'Tải danh sách Dim');
    } finally {
      this.loading = false;
    }
  }
  
  onDateChange() {
    this.getList();
  }

  trackBy(index: number, item: any) {
    return item?.autoID ?? item?.AutoID ?? item?.autoId ?? index;
  }

  async delete(item: any){
    const alert = await this.alertController.create({
      header: 'Thông báo!',
      message: 'Xoá thông tin',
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
            try {
              await this.qcinsService.DeleteDimQC(item);
            } catch (err) {
              showQcError(this.utilityService, err, 'Xoá dòng Dim');
              return;
            }
            this.utilityService.showToast('Đã xoá');
            this.getList();
          }
        }
      ]
      }); await alert.present();
  }

  async view_edit(item: any){
    if (item) {
      const autoID = item.autoID ?? item.AutoID ?? item.autoId;
      const headerID = item.headerID ?? item.HeaderID ?? item.headerId;
      this.router.navigateByUrl(
        "components/qcinspection/edit-dim/" + autoID + "/" + headerID
      );
    }
  }

  /** Mở form tạo mới, điền sẵn phần khuôn của dòng này (create-dim đọc queryParam copyFrom) */
  duplicate(item: any) {
    const autoID = item.autoID ?? item.AutoID ?? item.autoId;
    this.router.navigate(['components/qcinspection/create-dim', this.headerID], { queryParams: { copyFrom: autoID } });
  }
}
