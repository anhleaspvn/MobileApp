import { Component, OnInit } from '@angular/core';
import { ModalController, NavParams } from '@ionic/angular';
import { ApiParameter, UtilityService } from 'src/app/shared';
import { showQcError } from '../../utils/qc-error.util';
import { IdentityService, SQLExecService } from 'src/app/core';
import { QcinsService } from '../../data-access/qcins.service';

@Component({
  selector: 'app-filter-prodstatus-modal',
  templateUrl: './filter-prodstatus-modal.component.html',
  styleUrls: ['./filter-prodstatus-modal.component.scss'],
})
export class FilterProdstatusModalComponent implements OnInit {

  model: any;
  loading: boolean = false;
  searchTerm: string = '';
  radioModel: string ='';
  member_Id: string ='';
  status: any[] = [];
  apiParams: ApiParameter = new ApiParameter();

  constructor(
    private identityService: IdentityService,
    private sqlService: SQLExecService,
    private modalController: ModalController,
    public _utilityService: UtilityService,
    private navParams: NavParams,
    private qcinsService : QcinsService
  ) { }

  ngOnInit() {
    this.filterStatus()
  }

  async filterStatus() {
    this.loading = true;
    const res = await this.qcinsService.GetProdStatusQC('1')
      .catch(err => { showQcError(this._utilityService, err, 'Tải danh sách'); return []; })
      .finally(() => this.loading = false);
    this.status = res;
  }
  
  async onChangeRadio(item) {
    await this.modalController.dismiss(item);
  }

  async closeModal(ok: boolean = false) {
    if (ok) {
      await this.modalController.dismiss(this.model);
    } else {
      await this.modalController.dismiss(null);
    }
  }

}
