import { Component, OnInit } from '@angular/core';
import { ModalController, NavParams } from '@ionic/angular';
import { ApiParameter, UtilityService } from 'src/app/shared';
import { IdentityService, SQLExecService } from 'src/app/core';
import { EmpScanService } from '../data-access';

@Component({
  selector: 'app-filter-mulemp-modal',
  templateUrl: './filter-mulemp-modal.component.html',
  styleUrls: ['./filter-mulemp-modal.component.scss'],
})
export class FilterMulEmpModalComponent implements OnInit {
  model: any;
  loading: boolean = false;
  searchTerm: string = '';
  radioModel: string = '';
  member_Id: string = '';
  emps: any[] = [];
  selectedCheckboxes: any[] = [];
  /** Các mã đã chọn trước đó (mở lại modal vẫn giữ tick) */
  selected: string[] = [];
  apiParams: ApiParameter = new ApiParameter();

  constructor(
    private identityService: IdentityService,
    private sqlService: SQLExecService,
    private modalController: ModalController,
    public _utilityService: UtilityService,
    private navParams: NavParams,
    private empscanService: EmpScanService
  ) { }

  ngOnInit() {
    this.selectedCheckboxes = [...(this.selected || [])];
    this.filterEmps();
  }

  async filterEmps() {
    this.loading = true;
    try {
      this.emps = (await this.empscanService.GetMulEmpsByLine()) || [];
    } catch (err) {
      this._utilityService.showToast('Không tải được danh sách nhân viên', this._utilityService.toastType.error);
    } finally {
      this.loading = false;
    }
  }

  async onChangeRadio(item) {
    await this.modalController.dismiss(item);
  }
  /** Lọc tại máy theo từ khoá (không tải lại -> giữ đúng trạng thái đã chọn) */
  get view(): any[] {
    const t = (this.searchTerm || '').trim().toLowerCase();
    const list = this.emps || [];
    return t ? list.filter(x => Object.keys(x).some(k => String(x[k] ?? '').toLowerCase().includes(t))) : list;
  }

  isSelected(item: any): boolean {
    return this.selectedCheckboxes.includes(item.empID);
  }

  handleCheckboxChange(event, item) {
    const id = item.empID;
    const isChecked = event.detail.checked;
    const index = this.selectedCheckboxes.indexOf(id);
    if (isChecked && index === -1) this.selectedCheckboxes.push(id);
    if (!isChecked && index !== -1) this.selectedCheckboxes.splice(index, 1);
  }

  /** ok = true: trả danh sách đã chọn; false (nút X): huỷ, giữ lựa chọn cũ */
  async closeModal(ok: boolean = false) {
    await this.modalController.dismiss(ok ? [...this.selectedCheckboxes] : null);
  }
}
