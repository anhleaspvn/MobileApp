# HƯỚNG DẪN BUILD & CHẠY ỨNG DỤNG (APK & DESKTOP)

Thư mục này chứa toàn bộ các script phục vụ cho việc:
1. **Build file APK Android** (cài đặt lên điện thoại / máy quét mã vạch).
2. **Khởi chạy ứng dụng Desktop** (dùng ngay trên máy tính mà không cần cài đặt).
3. **Đóng gói bộ cài đặt Desktop Windows (.exe)** (bộ cài đặt NSIS chuyên nghiệp hoặc bản portable).

---

## 📁 Danh sách các Script

| Tên file | Định dạng | Mục đích |
| :--- | :--- | :--- |
| **`build-apk.bat`** | File click chạy nhanh | Click đúp để build APK (Debug) |
| **`build-apk.ps1`** | PowerShell Script | Script chính build APK, hỗ trợ tham số nâng cao |
| **`run-desktop.bat`** | File click chạy nhanh | Click đúp để mở ứng dụng Desktop ngay |
| **`run-desktop.ps1`** | PowerShell Script | Script chính khởi chạy ứng dụng Desktop |
| **`build-desktop.bat`** | File click chạy nhanh | Click đúp để đóng gói file cài đặt `.exe` Desktop |
| **`build-desktop.ps1`** | PowerShell Script | Script chính đóng gói Desktop (Installer / Portable) |

---

## 1. Hướng Dẫn Build APK Android

### Cách 1: Click chuột trực tiếp
- Vào thư mục `scripts/` và click đúp chuột vào file **`build-apk.bat`**.

### Cách 2: Chạy qua lệnh npm (trong Terminal)
```bash
# Build bản Debug (mặc định, cài ngay vào điện thoại)
npm run build:apk

# Build bản Release
npm run build:apk:release
```

### Cách 3: Chạy bằng PowerShell (nhiều tùy chọn)
```powershell
# Chạy build thông thường
.\scripts\build-apk.ps1

# Tự động mở thư mục chứa APK sau khi build xong
.\scripts\build-apk.ps1 -OpenFolder

# Bỏ qua bước build Angular web (nếu chỉ sửa code Java/Android native)
.\scripts\build-apk.ps1 -SkipWeb

# Build chế độ release
.\scripts\build-apk.ps1 -Mode release
```

📍 **Vị trí file APK xuất ra:**
> Thư mục: `apk-output/` (ở thư mục gốc dự án)
> - `asp-debug-latest.apk`: Bản mới nhất
> - `asp-debug-<timestamp>.apk`: Bản lưu trữ theo mốc thời gian

---

## 2. Hướng Dẫn Khởi Chạy Desktop App (Dùng Ngay)

Dùng khi bạn muốn mở trực tiếp giao diện ứng dụng trên màn hình máy tính để test hoặc thao tác nhanh.

### Cách 1: Click chuột trực tiếp
- Click đúp vào file **`run-desktop.bat`**.

### Cách 2: Chạy qua lệnh npm (trong Terminal)
```bash
npm run desktop:run
```

### Cách 3: Chạy bằng PowerShell
```powershell
# Mở app desktop
.\scripts\run-desktop.ps1

# Bỏ qua bước build web (nếu code web đã được build trước đó)
.\scripts\run-desktop.ps1 -SkipWeb
```

---

## 3. Hướng Dẫn Đóng Gói Desktop App (.exe)

Dùng khi bạn muốn tạo file cài đặt Windows `.exe` để gửi cho người dùng khác cài đặt.

### Cách 1: Click chuột trực tiếp
- Click đúp vào file **`build-desktop.bat`**.

### Cách 2: Chạy qua lệnh npm (trong Terminal)
```bash
npm run desktop:build
# hoặc
npm run build:desktop
```

### Cách 3: Chạy bằng PowerShell
```powershell
# Đóng gói và tự động mở thư mục kết quả
.\scripts\build-desktop.ps1 -OpenFolder

# Đóng gói bản Portable (chạy ngay không cần cài đặt)
.\scripts\build-desktop.ps1 -Target portable

# Bỏ qua bước build web
.\scripts\build-desktop.ps1 -SkipWeb
```

📍 **Vị trí file Desktop xuất ra:**
> Thư mục: `desktop-output/` (ở thư mục gốc dự án)
> - `ASP_IPQC_Setup_latest.exe`: File cài đặt Windows Setup mới nhất (~82 MB)
> - `win-portable\ASP IPQC.exe`: Bản chạy trực tiếp không cần cài đặt

---

## ⚙️ Yêu Cầu Môi Trường (Đã Tự Động Thiết Lập)

- **Node.js**: Bản đang dùng trên máy (hỗ trợ npm/npx).
- **Java**: Script tự động tìm và gán `JAVA_HOME` tới JDK 17 (tại `~/.jdks/jbr-17.0.14`) để tương thích hoàn toàn với Gradle 7.5.
- **Android SDK**: Script tự động tìm trong `AppData\Local\Android\Sdk`.

---

## Quản lý phiên bản (version)

Phiên bản app chỉ khai báo **một chỗ**: `src/environments/version.ts`

```ts
export const APP_VERSION = '1.0.0.1';
```

- Định dạng `MAJOR.MINOR.PATCH.BUILD`, mỗi phần từ 0–99.
- Trước mỗi lần phát hành: tăng số trong file này rồi build như bình thường.
- Hiển thị ở cuối trang **Cá nhân**: "Phiên bản 1.0.0.1".
- APK: `versionName` = `1.0.0.1`, `versionCode` = `1000001` (tự tính trong `android/app/build.gradle`; số mới phải lớn hơn bản cũ thì máy mới cài đè được). File xuất: `apk-output/asp-<mode>-v1.0.0.1-<thời gian>.apk`.
- Desktop: phiên bản file `.exe` = `1.0.0.1`. File xuất: `desktop-output/ASP_IPQC_Setup_v1.0.0.1_<thời gian>.exe`.
