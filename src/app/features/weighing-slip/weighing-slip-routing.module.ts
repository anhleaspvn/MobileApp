import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WsFormComponent } from './pages/ws-form.component';
import { WsListComponent } from './pages/ws-list.component';
import { WsOqcComponent } from './pages/ws-oqc.component';

const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  { path: 'list', component: WsListComponent },
  { path: 'create', component: WsFormComponent },
  { path: 'edit/:slipID', component: WsFormComponent },
  // OQC kiểm tra sau khi in đủ tem
  { path: 'oqc/:slipID', component: WsOqcComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class WeighingSlipRoutingModule {}
