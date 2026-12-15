import { environment } from 'src/environments/environment';

/**
 * Chọn đường API cho bản hybrid bằng cách đổi environment.baseUrl lúc chạy
 * (mọi chỗ gọi API đều đọc environment.baseUrl tại thời điểm gọi).
 * Ưu tiên PUBLIC: ping local luôn nhanh (độ trễ VPN thấp) nhưng băng thông VPN chậm,
 * nên không chọn theo "đường nào trả lời trước".
 * Không tự gửi lại request khi lỗi: lệnh lưu có thể đã tới server (backend chưa chống trùng).
 * Bản local/public không có hybridUrls nên các hàm này không làm gì.
 */
const hybrid: { public: string; local: string } | undefined = (environment as any).hybridUrls;

const PROBE_TIMEOUT_MS = 2500;
let probing: Promise<void> | null = null;

/** Server trả lời được (bất kể mã HTTP) trong thời hạn → đường này dùng được. */
async function reachable(base: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  try {
    // no-cors: chỉ cần biết kết nối được tới server, không cần đọc nội dung
    await fetch(`${base}/api/?ping=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function use(name: 'PUBLIC' | 'LOCAL', base: string) {
  environment.baseUrl = `${base}/api`;
  environment.resourceUrl = `${base}/resources/file`;
  environment.apiLabel = `HYBRID · ${name}`;
}

/** Thử cả hai đường song song (tối đa ~2,5 s). Gọi trùng lúc đang thử sẽ dùng chung kết quả. */
export function selectApiRoute(): Promise<void> {
  if (!hybrid) return Promise.resolve();
  if (!probing) {
    probing = (async () => {
      const [pub, loc] = await Promise.all([reachable(hybrid.public), reachable(hybrid.local)]);
      if (pub) use('PUBLIC', hybrid.public);
      else if (loc) use('LOCAL', hybrid.local);
      // Cả hai đều không tới được: giữ đường cũ, lần gọi sau sẽ báo mất kết nối
    })().finally(() => (probing = null));
  }
  return probing;
}

/** Thử lại khi app trở lại màn hình, khi có mạng lại, và mỗi 60 giây. */
export function watchApiRoute() {
  if (!hybrid) return;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) selectApiRoute(); });
  window.addEventListener('online', () => selectApiRoute());
  setInterval(() => { if (!document.hidden) selectApiRoute(); }, 60000);
}
