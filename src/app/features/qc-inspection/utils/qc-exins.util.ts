import { QcinsService } from '../data-access/qcins.service';
import { hasValue } from './qc-eval.util';

/** Dòng Dim gần nhất của công đoạn (ưu tiên phiếu này → cùng sản phẩm → bất kỳ), lọc hạng mục nếu có. Lỗi/không có → null. */
export async function lastDimRow(svc: QcinsService, headerID: any, stageID: string, checkingContent?: string): Promise<any | null> {
  if (!stageID) return null;
  const rows = await svc.GetLastByStage(stageID, 'DIM', headerID, checkingContent).catch(() => []);
  return (rows || [])[0] ?? null;
}

/** Tiêu chuẩn của một dòng Dim; có Tiêu chuẩn (giá trị đúng) thì MIN/MAX bỏ trống, giống quy tắc trên form. */
export function dimStandards(row: any): { min: any; max: any; target: any } {
  const target = row?.iqcStandardTarget ?? row?.IQCStandardTarget;
  return hasValue(target)
    ? { min: '', max: '', target }
    : { min: row?.iqcStandardMin ?? row?.IQCStandardMin ?? '', max: row?.iqcStandardMax ?? row?.IQCStandardMax ?? '', target: '' };
}

const pickLatest = (rows: any[], stageID: string) =>
  (rows || [])
    .filter(r => (r.iqcCheckCont ?? r.IQCCheckCont) === stageID && (r.iqcCheckID ?? r.IQCCheckID))
    .sort((a, b) => Number(b.autoID ?? b.AutoID ?? 0) - Number(a.autoID ?? a.AutoID ?? 0))[0];

/**
 * Mã nội dung gần nhất đã nhập cho công đoạn: phiếu hiện tại trước, không có thì
 * dòng mới nhất trên mọi phiếu (API GetLastByStage). Không thấy hoặc API lỗi
 * (vd server chưa deploy endpoint) → null, form vẫn dùng bình thường.
 */
export async function latestCheckForStage(
  svc: QcinsService, headerID: any, stageID: string,
): Promise<{ iqcCheckID: string; iqcCheckName: string } | null> {
  if (!stageID) return null;
  const row = pickLatest(await svc.GetListExinsDetail(headerID).catch(() => []), stageID)
    ?? pickLatest(await svc.GetLastByStage(stageID, 'EXINS', headerID).catch(() => []), stageID);
  return row ? { iqcCheckID: row.iqcCheckID ?? row.IQCCheckID, iqcCheckName: row.iqcCheckName ?? row.IQCCheckName } : null;
}
