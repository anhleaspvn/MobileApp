import { Component } from "@angular/core";
import { ModalController, AlertController } from "@ionic/angular";
import { BarcodeScanner, BarcodeScannerOptions } from '@awesome-cordova-plugins/barcode-scanner/ngx';
import { EmpScanService } from "../data-access/empscan.service"
import { UtilityService } from "src/app/shared";
import { FilterWoModalComponent } from "../components/filter-wo-modal.component";
import { FilterStageModalComponent } from "../components/filter-stage-modal.component";
import { FilterMulEmpModalComponent } from "../components/filter-mulemp-modal.component";
import { showQcError } from "src/app/features/qc-inspection/utils/qc-error.util";

/**
 * Ghi nhận giờ công nhân viên (Employee check-in by QR Code):
 * chọn Lệnh sản xuất -> Công đoạn (-> Nhân viên làm chung, tuỳ chọn) rồi quét QR thẻ nhân viên.
 */
@Component({
  selector: 'app-list',
  templateUrl: './list.component.html',
  styleUrls: ['./list.component.scss'],
})
export class ListComponent {
  searchTerm: string = "";
  loading: boolean = true;
  scanning = false;
  today: any = new Date();
  barcodeScannerOptions: BarcodeScannerOptions | undefined;
  data: any[] = [];
  model: any = {};
  /** LSX đã chọn (object từ FilterWoModal: { woDocNo, ... }) */
  woDocNo: any = null;
  /** Công đoạn đã chọn, nối bằng dấu phẩy */
  stageID = '';
  /** Nhân viên làm chung đã chọn, nối bằng dấu phẩy */
  mulempID = '';
  /** Chỉ nhận kết quả của lần tải danh sách mới nhất (đổi LSX liên tục không bị dữ liệu cũ đè) */
  private listSeq = 0;

  constructor(
    private empScanService: EmpScanService,
    private alertController: AlertController,
    private modalController: ModalController,
    private utilityService: UtilityService,
    private barcodeScanner: BarcodeScanner,
  ) { }

  ionViewWillEnter() {
    this.getList();
  }

  /** Danh sách check-in theo ô tìm kiếm (MSNV / tên / công đoạn / ghi chú) */
  get view(): any[] {
    const t = (this.searchTerm || '').trim().toLowerCase();
    if (!t) return this.data;
    return this.data.filter(x => ['empID', 'empName', 'stageID', 'notes', 'mulEmpID', 'woDocNo']
      .some(k => String(x[k] ?? '').toLowerCase().includes(t)));
  }

  async getList(isLoading: boolean = true) {
    const seq = ++this.listSeq;
    this.loading = isLoading;
    try {
      const res = await this.empScanService.GetListEmpCheckIn(1, '', this.woDocNo);
      if (seq === this.listSeq) this.data = res || [];
    } catch (err) {
      if (seq === this.listSeq) showQcError(this.utilityService, err, 'Tải danh sách check-in');
    } finally {
      if (seq === this.listSeq) this.loading = false;
    }
  }

  private split(v: string): string[] {
    return (v || '').split(',').map(x => x.trim()).filter(x => x);
  }

  /** Đổi LSX: công đoạn thuộc LSX nên bỏ chọn công đoạn / nhân viên cũ */
  private setWO(wo: any) {
    const changed = (wo?.woDocNo || '') !== (this.woDocNo?.woDocNo || '');
    this.woDocNo = wo;
    this.model = { ...this.model, woDocNo: wo?.woDocNo || '' };
    if (changed) {
      this.stageID = '';
      this.mulempID = '';
      this.model = { ...this.model, stageID: '', mulempID: '' };
    }
  }

  async openWOsFilterModal() {
    const modal = await this.modalController.create({ component: FilterWoModalComponent });
    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (data) {
      this.setWO(data);
      this.getList();
    }
  }

  clearWODocNo(ev) {
    ev?.stopPropagation();
    this.setWO(null);
    this.getList();
  }

  async openStagesFilterModal() {
    if (!this.woDocNo?.woDocNo) {
      this.utilityService.showToast('Chọn Lệnh sản xuất trước', this.utilityService.toastType.error);
      return;
    }
    const modal = await this.modalController.create({
      component: FilterStageModalComponent,
      componentProps: { woDocNo: this.woDocNo, selected: this.split(this.stageID) },
    });
    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (Array.isArray(data)) {
      this.stageID = data.join(',');
      this.model = { ...this.model, stageID: this.stageID };
    }
  }

  clearStages(ev) {
    ev?.stopPropagation();
    this.stageID = '';
    this.model = { ...this.model, stageID: '' };
  }

  async openMulEmpsFilterModal() {
    const modal = await this.modalController.create({
      component: FilterMulEmpModalComponent,
      componentProps: { selected: this.split(this.mulempID) },
    });
    await modal.present();
    const { data } = await modal.onDidDismiss();
    if (Array.isArray(data)) {
      this.mulempID = data.join(',');
      this.model = { ...this.model, mulempID: this.mulempID };
    }
  }

  clearMulEmps(ev) {
    ev?.stopPropagation();
    this.mulempID = '';
    this.model = { ...this.model, mulempID: '' };
  }

  async delete(item: any) {
    const alert = await this.alertController.create({
      header: 'Thông báo!',
      message: `Xoá check-in của ${item.empID} ${item.empName || ''}?`,
      buttons: [
        { text: 'Huỷ bỏ', role: 'cancel' },
        {
          text: 'Xác nhận',
          handler: async () => {
            try {
              await this.empScanService.DeleteEmpCheckIn(item);
              this.utilityService.showToast('Đã xoá');
            } catch (err) {
              showQcError(this.utilityService, err, 'Xoá check-in');
            }
            this.getList(false);
          }
        }
      ]
    });
    await alert.present();
  }

  async update(item: any) {
    const alert = await this.alertController.create({
      header: 'Cập nhật số lượng',
      message: 'Nhập số lượng OK và số lượng NG:',
      inputs: [
        {
          name: 'quantityOK',
          type: 'number',
          placeholder: 'Số lượng OK',
          value: item.quantityOK ?? item.quantity_OK ?? item.quantity ?? '',
          min: 0
        },
        {
          name: 'quantityNG',
          type: 'number',
          placeholder: 'Số lượng NG',
          value: item.quantityNG ?? item.quantity_NG ?? '',
          min: 0
        }
      ],
      buttons: [
        { text: 'Huỷ bỏ', role: 'cancel' },
        {
          text: 'Xác nhận',
          handler: async (alertData) => {
            const hasOk = alertData.quantityOK !== '' && alertData.quantityOK !== null && alertData.quantityOK !== undefined;
            const hasNg = alertData.quantityNG !== '' && alertData.quantityNG !== null && alertData.quantityNG !== undefined;
            const numOK = hasOk && !isNaN(Number(alertData.quantityOK)) ? Number(alertData.quantityOK) : 0;
            const numNG = hasNg && !isNaN(Number(alertData.quantityNG)) ? Number(alertData.quantityNG) : 0;
            if (numOK < 0 || numNG < 0) {
              this.utilityService.showToast('Số lượng không được âm', this.utilityService.toastType.error);
              return false;
            }
            const row = Object.assign({}, item, {
              quantity: numOK,
              quantityOK: numOK,
              quantityNG: numNG,
              quantity_OK: numOK,
              quantity_NG: numNG,
              quantityOk: numOK,
              quantityNg: numNG,
              so_Luong_Dat: numOK,
              so_Luong_Khong_Dat: numNG,
              totalQuantity: numOK + numNG,
              notes: item.notes ?? '',
            });
            await this.saveRow(row, 'Cập nhật số lượng');
          }
        }
      ]
    });
    await alert.present();
  }

  async updatenote(item: any) {
    const alert = await this.alertController.create({
      header: 'Ghi chú',
      message: `${item.empID} ${item.empName || ''}`,
      inputs: [{ name: 'notes', type: 'text', value: item.notes || '', placeholder: 'Ghi chú' }],
      buttons: [
        { text: 'Huỷ bỏ', role: 'cancel' },
        {
          text: 'Xác nhận',
          handler: async (alertData) => {
            const row = Object.assign({}, item, {
              notes: alertData.notes ?? '',
              quantity: item.quantity ?? 0,
              quantityNG: item.quantityNG ?? 0,
            });
            await this.saveRow(row, 'Cập nhật ghi chú');
          }
        }
      ]
    });
    await alert.present();
  }

  private async saveRow(row: any, action: string) {
    try {
      await this.empScanService.UpdateEmpCheckIn(row);
      this.utilityService.showToast('Đã cập nhật');
    } catch (err) {
      showQcError(this.utilityService, err, action);
    }
    this.getList(false);
  }

  /** Quét QR thẻ nhân viên -> check-in vào LSX / công đoạn đang chọn */
  async employeeScanner() {
    if (this.scanning) return;
    if (!this.woDocNo?.woDocNo || !this.stageID) {
      this.utilityService.showToast('Chọn Lệnh sản xuất và Công đoạn trước khi quét', this.utilityService.toastType.error);
      return;
    }
    let text = '';
    try {
      const data = await this.barcodeScanner.scan(this.barcodeScannerOptions);
      if (data.cancelled) return;
      text = (data.text || '').trim();
    } catch (err) {
      this.utilityService.showToast('Không mở được camera quét QR', this.utilityService.toastType.error);
      return;
    }
    if (!text) return;
    this.scanning = true;
    try {
      await this.checkIn(text);
    } finally {
      this.scanning = false;
    }
    await this.getList(false);
  }

  /** QR thẻ: "MSNV-Tên-Bộ phận-Ngày" hoặc chỉ MSNV */
  private parseEmpID(qrCode: string): string {
    return (qrCode.includes('-') ? qrCode.split('-')[0] : qrCode).trim();
  }

  /** QR thẻ: "PEC1152-Nguyen Ngoc Tai-USB C-21/12/2026" -> "Nguyen Ngoc Tai" */
  private parseEmpName(qrCode: string): string {
    const parts = (qrCode || '').split('-');
    return parts.length > 1 ? parts[1].trim() : '';
  }

  private async checkIn(qrCode: string) {
    const empID = this.parseEmpID(qrCode);
    try {
      // GetEmpByQRCode tra danh mục ERP (L81DMCBNVASP): công nhân thời vụ (PEC...) không có ở đó
      // nhưng có trong ASPEmployee -> KHÔNG chặn ở đây (bản cũ cũng không chặn);
      // SP lưu tự kiểm tra ASPEmployee / điểm danh và trả lỗi rõ ràng nếu không hợp lệ.
      const res = await this.empScanService.GetEmpByQRCode(empID);
      const emp = (Array.isArray(res) && res[0]) || { empID, empName: this.parseEmpName(qrCode) };
      await this.empScanService.SaveInEmpByQRCodeV2({
        ...emp,
        woDocNo: this.woDocNo.woDocNo,
        stageID: this.stageID,
        empID,
        mulempID: this.mulempID,
      });
      this.utilityService.showToast(`Đã check-in ${empID} ${emp.empName || ''}`);
    } catch (err) {
      showQcError(this.utilityService, err, `Check-in ${empID}`);
    }
  }

  async getEmpSkillChecking(item) {
    try {
      const response = await this.empScanService.GetEmpSkillChecking(item);
      const skillData = response;

      // Tạo HTML table với màu chữ đen
      let tableHtml = `
      <table border="1" cellpadding="5" cellspacing="0" 
             style="
               border-collapse: collapse; 
               width:100%; 
               background:white; 
               color:black; 
               font-size:14px; 
               font-family: Arial, sans-serif;
             ">
        <thead>
          <tr>
            <th style="color:black;">STT</th>
            <th style="color:black;">Mã KN</th>
            <th style="color:black;">Tên KN</th>
            <th style="color:black;">Tình trạng</th>
          </tr>
        </thead>
        <tbody>
    `;

      if (skillData.length === 0) {
      }
      else {
        skillData.forEach((item, index) => {
          tableHtml += `
          <tr>
            <td style="color:black;">${index + 1}</td>
            <td style="color:black;">${item.skillID}</td>
            <td style="color:black;">${item.skillName}</td>
            <td style="color: ${item.trangThai_ID === 'No' ? '#b71c1c' : item.trangThai_ID === 'Yes' ? '#0d47a1' : 'black'};">
              <strong>${item.trangThai_Name}</strong>
            </td>
          </tr>
        `;
        });
        tableHtml += `</tbody></table>`;

        // Tạo popup đơn giản
        const popup = document.createElement('div');
        popup.innerHTML = `
        <div style="
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 9999;
        ">
          <div style="
            background: white;
            padding: 16px;
            border-radius: 8px;
            max-height: 80vh;
            width: 90vw;
            overflow-y: auto;
            color: black;
            font-family: Arial, sans-serif;
            font-size: 14px;
          ">
            <h5 style="color:black;">Danh sách kỹ năng cần thiết</h5>
            ${tableHtml}
            <button id="popup-close-btn" style="
              margin-top: 12px;
              padding: 6px 12px;
              border: none;
              background: #3880ff;
              color: white;
              border-radius: 4px;
              cursor: pointer;
            ">Đóng</button>
          </div>
        </div>
      `;
        document.body.appendChild(popup);
        // Bắt sự kiện đóng
        popup.querySelector('#popup-close-btn')?.addEventListener('click', () => {
          document.body.removeChild(popup);
        });
      }
    } catch (error) {
      console.error(error);
      alert('Không tải được dữ liệu');
    }
  }
}
