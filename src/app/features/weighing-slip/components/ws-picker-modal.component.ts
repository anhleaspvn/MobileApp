import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { UtilityService } from 'src/app/shared';
import { showQcError } from 'src/app/features/qc-inspection/utils/qc-error.util';

/**
 * Modal chọn 1 dòng từ danh sách, có ô tìm kiếm.
 * - `loader(term)`: hàm tải dữ liệu (gọi lại khi đổi từ khoá nếu `serverSearch`)
 * - `titleField` / `subField`: tên cột hiển thị
 */
@Component({
  selector: 'app-ws-picker-modal',
  template: `
<ion-header>
  <ion-toolbar color="asp">
    <ion-buttons slot="start">
      <ion-button (click)="close()" fill="clear"><ion-icon name="close-outline" size="large"></ion-icon></ion-button>
    </ion-buttons>
    <ion-searchbar [ngModel]="term" (ionChange)="onSearch($event)" debounce="300" showCancelButton="never"
      [placeholder]="placeholder"></ion-searchbar>
  </ion-toolbar>
</ion-header>
<ion-content>
  <ng-container *ngIf="!loading; else sk">
    <ion-list>
      <ion-item *ngFor="let item of view" button detail="false" (click)="pick(item)">
        <ion-label class="ion-text-wrap">
          <h3>{{ item[titleField] }}</h3>
          <p *ngIf="subField">{{ subText(item) }}</p>
          <p *ngIf="detail" class="detail">{{ detail(item) }}</p>
        </ion-label>
      </ion-item>
      <ion-item *ngIf="view.length === 0" lines="none">
        <ion-label color="medium" class="ion-text-wrap">{{ emptyText }}</ion-label>
      </ion-item>
    </ion-list>
  </ng-container>
  <ng-template #sk><asp-skeleton></asp-skeleton></ng-template>
</ion-content>`,
})
export class WsPickerModalComponent implements OnInit, OnDestroy {
  @Input() loader: (term: string) => Promise<any[]>;
  @Input() titleField = 'id';
  /** Một hoặc nhiều cột, nối bằng " - " */
  @Input() subField: string | string[] = '';
  /** Dòng mô tả thêm tự định dạng (VD: SL yêu cầu / đã nhập) */
  @Input() detail: (item: any) => string;
  @Input() placeholder = 'Tìm kiếm...';
  @Input() emptyText = 'Không có dữ liệu';
  /** true: gọi loader theo từ khoá; false: tải 1 lần rồi lọc tại máy */
  @Input() serverSearch = false;

  term = '';
  loading = false;
  all: any[] = [];
  view: any[] = [];
  private term$ = new Subject<string>();
  private sub: Subscription;

  constructor(private modal: ModalController, private utility: UtilityService) {}

  ngOnInit() {
    this.sub = this.term$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(t => {
      this.term = t;
      this.serverSearch ? this.load() : this.applyFilter();
    });
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  async load() {
    this.loading = true;
    try {
      this.all = (await this.loader(this.term)) || [];
    } catch (err) {
      showQcError(this.utility, err, 'Tải danh sách');
      this.all = [];
    } finally {
      this.loading = false;
    }
    this.applyFilter();
  }

  applyFilter() {
    const t = (this.term || '').trim().toLowerCase();
    if (!t || this.serverSearch) {
      this.view = this.all;
      return;
    }
    this.view = this.all.filter(x =>
      Object.keys(x).some(k => String(x[k] ?? '').toLowerCase().includes(t)));
  }

  subText(item: any): string {
    const f = Array.isArray(this.subField) ? this.subField : [this.subField];
    return f.map(k => item[k]).filter(v => v !== undefined && v !== null && v !== '').join(' - ');
  }

  onSearch(e: any) {
    this.term$.next(e?.detail?.value ?? '');
  }

  pick(item: any) {
    this.modal.dismiss(item);
  }

  close() {
    this.modal.dismiss(null);
  }
}
