import { Component, OnInit } from '@angular/core';
import { AlertController, ModalController } from '@ionic/angular';
import { UtilityService } from 'src/app/shared';
import { QcinsService } from '../../data-access/qcins.service';
import { IdentityService } from 'src/app/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EditDefectComponent } from '../edit/edit-defect.component';
import { showQcError } from '../../utils/qc-error.util';

@Component({
  selector: 'app-defect',
  templateUrl: './defect.component.html',
  styleUrls: ['./defect.component.scss'],
})
export class DefectComponent implements OnInit {
  createdBy: any;
  createdDate: any;
  headerID: any;
  model: any = [];
  submitting: boolean = false;
  defectID: any;
  defectQuantity: any;
  iqcCheckID: any;
  loading: boolean = true;
  private entered = false;
  data: any[];
  iqcDefect: any;
  
  constructor(
      private modalController: ModalController,
      private utilityService: UtilityService,
      private qcinsService: QcinsService,
      private identityService: IdentityService,
      private route: ActivatedRoute,
      private router: Router,
      private alertController: AlertController,
    ) {
      this.headerID = this.route.snapshot.params.headerID;
      this.iqcCheckID = this.route.snapshot.params.iqcCheckID;
      this.defectID = this.route.snapshot.params.defectID;
     }

  ngOnInit() {
    this.getList(true);
  }

  // Ionic caches this page; reload on return so create/edit/delete elsewhere shows up
  ionViewWillEnter() {
    if (this.entered) this.getList(false);
    this.entered = true;
  }

  loadMoreData(event, refresh: boolean = false) {
    setTimeout(async () => {
      await this.getList(refresh).finally(() => event.target.complete());
    }, 20);
  }

  async getList(isLoading: boolean = true) {
    this.loading = isLoading;
    try {
      this.data = await this.qcinsService.GetListDetailDefect(this.headerID, this.iqcCheckID);
    } catch (err) {
      showQcError(this.utilityService, err, 'Tải danh sách Defect');
    } finally {
      this.loading = false;
    }
  }
  async view_exinsdetail() {
    if (this.headerID)
      this.router.navigateByUrl(
        "components/qcinspection/exins/" + this.headerID
      );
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
              await this.qcinsService.DeleteDetailDefect(item);
            } catch (err) {
              showQcError(this.utilityService, err, 'Xoá Defect');
              return;
            }
            this.utilityService.showToast('Đã xoá');
            this.getList();
          }
        }
      ]
      }); await alert.present();
  }

  async openDefectEdit(item: any) {
        await this.utilityService.showLoader();
        const modal = await this.modalController.create({
          component: EditDefectComponent,
          componentProps: {
            headerID: item.headerID,
            iqcCheckID: item.iqcCheckID,
            defectID: item.defectID
        },
        });
        modal.onDidDismiss().then(async (dataReturned) => {
          // EditDefectComponent dismisses with { success: true }
          if (dataReturned.data?.success) {
            this.getList(false);
          }
        });
        return await modal
          .present()
          .finally(() => this.utilityService.hideLoader());
      }
  async edit(item: any){
    if (item)
      this.openDefectEdit(item);
  }
}
