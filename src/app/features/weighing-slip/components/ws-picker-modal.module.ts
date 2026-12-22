import { NgModule } from '@angular/core';
import { SharedModule } from 'src/app/shared/shared.module';
import { WsPickerModalComponent } from './ws-picker-modal.component';

/**
 * Modal chọn 1 dòng có tìm kiếm, dùng chung (giấy cân, chọn máy check-in...).
 * Module riêng để module nào dùng cũng import được: ở chế độ JIT (ionic serve, build "ci"),
 * component phải thuộc một module đã nạp thì *ngFor / *ngIf trong template mới chạy.
 */
@NgModule({
  declarations: [WsPickerModalComponent],
  imports: [SharedModule],
  exports: [WsPickerModalComponent],
})
export class WsPickerModalModule {}
