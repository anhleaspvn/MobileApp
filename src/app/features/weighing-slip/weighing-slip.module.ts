import { NgModule } from '@angular/core';
import { SharedModule } from 'src/app/shared/shared.module';
import { WsPickerModalComponent } from './components/ws-picker-modal.component';
import { WsFormComponent } from './pages/ws-form.component';
import { WsListComponent } from './pages/ws-list.component';
import { WsOqcComponent } from './pages/ws-oqc.component';
import { WeighingSlipRoutingModule } from './weighing-slip-routing.module';

/** Giấy cân online (PD-P01/F11) — sheet "Khai báo giấy cân", KH làm phần mềm 2026 */
@NgModule({
  declarations: [WsListComponent, WsFormComponent, WsOqcComponent, WsPickerModalComponent],
  imports: [SharedModule, WeighingSlipRoutingModule],
})
export class WeighingSlipModule {}
