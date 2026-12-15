# Changelog

Ghi nhận thay đổi theo từng phiên bản app. Phiên bản khai báo tại `src/environments/version.ts`
(định dạng `MAJOR.MINOR.PATCH.BUILD`). Khi phát hành: tăng version, thêm mục mới lên đầu file này.

## [1.1.0.0] - 2026-11-23

> Cần DB + API mới: chạy `QC_LASTBYSTAGE_20261123` và `QC_EXINS_CONTENT_20261123` (ASMVN_ASPProject/Database),
> deploy `ASP.WebApi.Infrastructure.dll` mới. App bản cũ vẫn chạy được với DB/API mới.

### Thêm mới
- Tạo mới LSX: Ngày lập = hôm nay, Trạng thái KT mặc định FAI, Tình trạng SX lấy theo phiếu gần nhất
  (chọn LSX thì theo phiếu gần nhất của LSX đó); quét QR thẻ QC cho ô ID of QC (lưu EmpID).
- Ngoại quan: chọn công đoạn tự điền Mã nội dung gần nhất (ưu tiên phiếu này → cùng sản phẩm → bất kỳ);
  SL mẫu 10/20 theo Trạng thái kiểm tra; Ca và Thời gian kiểm tra theo giờ hiện tại.
- Ngoại quan: thêm field Hạng mục kiểm tra (không bắt buộc): Kiểm tra jig test, Kiểm tra nhãn dán / in ống tube,
  Sample challenge part OK/NG, Kiểm tra mating check; hiện ở màn xem chi tiết.
- Dim Function: chọn công đoạn tự điền ID; chọn hạng mục tự điền Tiêu chuẩn MIN/MAX/Tiêu chuẩn theo lịch sử
  (phiếu này → cùng sản phẩm → bất kỳ); Ca và Thời gian kiểm tra theo giờ hiện tại.

### Giao diện
- Ô do app tự điền tô nền xanh nhạt + vạch trái, có dòng chú thích đầu form; QC sửa ô nào thì ô đó hết màu.
- Dim: sắp lại thứ tự field (Mã công đoạn → ID → Hạng mục → Tiêu chuẩn → Ca/Giờ → Trạng thái → Thiết bị → Thực tế → Phán định → Ghi chú).
- Dim: Phán định khoá, tính tự động hoàn toàn từ Thực tế và Tiêu chuẩn.

### Sửa lỗi
- Dim: bắt buộc chọn Hạng mục kiểm tra và Trạng thái kiểm tra ("Trống" vẫn là lựa chọn hợp lệ) trước khi lưu.
- Ngoại quan: đổi Trạng thái kiểm tra không còn lỗi (hàm `onCheckStateChange` trước đây chưa có).

## [1.0.0.1] - 2026-10-14

### Thêm mới
- Quản lý phiên bản tập trung (`src/environments/version.ts`); hiển thị "Phiên bản" ở cuối trang Cá nhân.
- APK tự lấy `versionName`/`versionCode` từ version; file build có version trong tên
  (`asp-<mode>-v<version>-...apk`, `ASP_IPQC_Setup_v<version>_...exe`).
- Nút ⋮ ở cuối mỗi dòng danh sách (QC, orders, vouchers, inventory, product-scan) để mở thao tác.
- Trạng thái "Không có dữ liệu" cho các danh sách.

### Giao diện
- Tối ưu tablet (dọc/ngang): form tự chia 2–3 cột, trang chủ 4–6 ô/hàng, modal dạng hộp thoại giữa màn hình,
  danh sách card 2 cột khi xoay ngang, vùng chạm và cỡ chữ lớn hơn.
- Redesign "Clean công nghiệp": màu chủ đạo `#1565C0`, nền xám nhạt, ô nhập viền mảnh (focus xanh, lỗi đỏ),
  nút/tiêu đề/footer đồng bộ.
- Ô Phán định / Kết quả kiểm tra tô màu: OK xanh lá, NG đỏ; kết quả trống không còn hiện badge NG.
- Bàn phím số cho các ô MIN, MAX, Tiêu chuẩn, Thực tế, Số lượng.
- Nút "Đóng" trong modal chọn dữ liệu trải hết chiều ngang ở đáy.

### Sửa lỗi
- Lưu DIM/ngoại quan khi API lỗi không còn báo "Lưu thành công"; hiện thông báo lỗi và giữ form.
- Hết crash khi đóng modal sửa/tạo lỗi (defect); danh sách defect tự tải lại sau khi sửa.
- Chặn lưu DIM khi chưa có giá trị thực tế hoặc nhập giá trị không phải số.
- Bắt buộc chọn Kết quả kiểm tra khi lưu ngoại quan.
- Danh sách QC, ngoại quan, defect tự tải lại khi quay về trang.
- Màu `asp` khai báo sai giá trị RGB (bị ám xanh lá ở hiệu ứng chạm/focus).
