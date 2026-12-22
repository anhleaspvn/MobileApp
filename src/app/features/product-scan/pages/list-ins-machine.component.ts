import { Component, OnInit } from "@angular/core";
import { ModalController, NavParams, AlertController } from "@ionic/angular";
import { EmpScanService } from "../data-access/empscan.service"
import { UtilityService } from "src/app/shared";
import { IdentityService } from "src/app/core";

import * as _ from "lodash";
import * as moment from "moment";

@Component({
  selector: 'app-list-ins-machine',
  templateUrl: './list-ins-machine.component.html',
  styleUrls: ['./list-ins-machine.component.scss'],
})
export class ListInsMachineComponent implements OnInit {
  searchTerm: string = "";
  filterModel: FilterModel = {
      fromDate: moment().format('YYYY-MM-DD'),
      toDate: moment().format('YYYY-MM-DD'),
      top: 10,
    };
  loading: boolean = true;
  routeLink: string = "";
  today: any = new Date();
  userName: any;
  data: any = [];   // danh sách đang hiển thị (đã lọc + sắp)
  model: any = [];  // dữ liệu gốc từ server
  statusFilter: StatusFilter = 'all';
  sortMode: SortMode = 'default';
  readonly statusOptions = [
    { value: 'all', label: 'Tất cả' },
    { value: 'priority', label: 'Ưu tiên' },
    { value: 'pending', label: 'Chưa hoàn thành' },
    { value: 'done', label: 'Đã hoàn thành' },
  ];
  readonly sortOptions = [
    { value: 'default', label: 'Mặc định (ngày → ưu tiên → giờ)' },
    { value: 'pending', label: 'Chưa hoàn thành trước' },
    { value: 'prioPending', label: 'Ưu tiên chưa hoàn thành trước' },
    { value: 'time', label: 'Theo giờ yêu cầu (sớm trước)' },
  ];
  isNativePlatform: boolean = true;
  platformStr: string = 'web';

  constructor(private empScanService: EmpScanService,
              private utilityService: UtilityService,
              private identityService: IdentityService) { }

  ngOnInit() {}

  loadMoreData(event, refresh: boolean = false) {
    setTimeout(async () => {
      await this.getList(refresh);
      event.target.complete();
    }, 20);
  }

  ionViewWillEnter() {
    setTimeout(() => {
      this.getList();
    }, 1);
  }

  async getList(isLoading: boolean = true) {
    this.loading = isLoading;
    this.userName = this.getStrCurrentUser();
    const res = await this.empScanService.GetMachineInsByLine(this.userName, this.filterModel.fromDate, this.filterModel.toDate, 0);
    this.model = res && res.length > 0 ? res : [];
    this.applyView();
    this.loading = false;
  }

  /** Lọc theo trạng thái + ô tìm kiếm, rồi sắp theo kiểu đã chọn */
  applyView() {
    const term = (this.searchTerm || '').trim().toLowerCase();
    const list = (this.model || []).filter((x: any) => {
      if (this.statusFilter === 'priority' && !this.isPrio(x)) return false;
      if (this.statusFilter === 'pending' && this.isDone(x)) return false;
      if (this.statusFilter === 'done' && !this.isDone(x)) return false;
      if (!term) return true;
      return [x.machineID, x.stageName, x.lineID, x.techName, x.materialID, x.requiredStatus]
        .some(v => (v || '').toString().toLowerCase().includes(term));
    });
    this.data = this.sortRequests(list);
  }

  private isPrio = (x: any) => x.isPriority === true || x.isPriority === 1 || x.isPriority === 'true';
  private isDone = (x: any) => x.isComplete === true || x.isComplete === 1 || x.isComplete === 'true';

  /**
   * Mặc định (yêu cầu user 17/12/2026, yeucausetmay.png):
   *   ngày cũ trước ngày mới; cùng ngày: ưu tiên trước không ưu tiên; cùng nhóm: giờ yêu cầu sớm trước.
   * Ngày = ngày của phiếu (DocDate); giờ = giờ tạo yêu cầu (CreatedDate).
   * Các kiểu khác đưa một nhóm lên đầu, trong mỗi nhóm vẫn sắp theo mặc định.
   */
  private sortRequests(list: any[]): any[] {
    const ms = (v: any) => (v ? new Date(v).getTime() : 0) || 0;
    const day = (x: any) => {
      const d = new Date(x.docDate || x.createdDate || 0);
      return isNaN(d.getTime()) ? 0 : new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    };
    const prio = (x: any) => this.isPrio(x) ? 0 : 1;
    const done = (x: any) => this.isDone(x) ? 1 : 0;
    const byDefault = (a: any, b: any) => day(a) - day(b) || prio(a) - prio(b) || ms(a.createdDate) - ms(b.createdDate);
    const byTime = (a: any, b: any) => ms(a.createdDate) - ms(b.createdDate);
    const group: Record<SortMode, (x: any) => number> = {
      default: () => 0,
      time: () => 0,
      pending: x => done(x),                                       // chưa HT -> đã HT
      prioPending: x => done(x) ? 2 : (this.isPrio(x) ? 0 : 1),   // ưu tiên chưa HT -> thường chưa HT -> đã HT
    };
    const g = group[this.sortMode] || group.default;
    const inner = this.sortMode === 'time' ? byTime : byDefault;
    return [...list].sort((a, b) => g(a) - g(b) || inner(a, b));
  }

  private getStrCurrentUser() {
    let strCurrentUser='';
    this.identityService.currentUser.subscribe(res => {
      strCurrentUser = res.Member_ID;
    }); 
    return strCurrentUser;
  }

  onDateChange() {
    if (!this.utilityService.hasValue(this.filterModel.toDate)) {
      return;
    }
    // Gửi cả 2 ngày dạng 'YYYY-MM-DD' (gửi đối tượng moment sẽ thành giờ UTC, lệch sang 17:00 ngày hôm trước)
    this.filterModel.fromDate = moment(this.filterModel.fromDate).format('YYYY-MM-DD');
    this.filterModel.toDate = moment(this.filterModel.toDate).format('YYYY-MM-DD');
    this.getList();
  }
}

type StatusFilter = 'all' | 'priority' | 'pending' | 'done';
type SortMode = 'default' | 'pending' | 'prioPending' | 'time';

interface FilterModel {
  fromDate: any;
  toDate: any;
  top?: number;
  keyword?: string;
}
