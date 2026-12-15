import { cartonRanges, cartonsToRows, isWaitingOQC, kg, matchCartonSize, toDot, groupCartons, totalCartons, totalQuantity, validateRows, woProgress } from './weighing-slip.util';

describe('weighing-slip.util', () => {
  const rows = [
    { n: 10, q: 100, nw: 7.05, gw: 7.75 },
    { n: 1, q: 35, nw: 2.5, gw: 3 },
  ];

  it('tính tổng số thùng và tổng số lượng theo chi tiết thùng', () => {
    expect(totalCartons(rows)).toBe(11);
    expect(totalQuantity(rows)).toBe(1035);
  });

  it('khoảng số thùng từng dòng', () => {
    expect(cartonRanges(rows)).toEqual(['001-010', '011']);
  });

  it('gộp thùng đã lưu thành dòng', () => {
    const cartons = [
      { quantity: 12, nw: 1.25, gw: 1.5 }, { quantity: 12, nw: 1.25, gw: 1.5 }, { quantity: 6, nw: 0.7, gw: 0.9 },
    ];
    expect(groupCartons(cartons)).toEqual([{ n: 2, q: 12, nw: 1.25, gw: 1.5 }, { n: 1, q: 6, nw: 0.7, gw: 0.9 }]);
  });

  it('kiểm tra dữ liệu', () => {
    expect(validateRows(rows)).toEqual([]);
    expect(validateRows([])).toEqual(['Chưa nhập chi tiết thùng']);
    expect(validateRows([{ n: 1, q: 5, nw: 2, gw: 1 }])).toEqual(['Thùng 001: G.W phải ≥ N.W']);
  });

  it('LSX nhập nhiều lần: cộng dồn', () => {
    expect(woProgress(100, 60, 30)).toEqual({ accumulated: 90, remaining: 10 });
  });

  it('1 dòng = 1 thùng: thùng đã lưu không gộp', () => {
    const rows = cartonsToRows([{ quantity: 12, nw: 1.25, gw: 1.5 }, { quantity: 12, nw: 1.25, gw: 1.5 }]);
    expect(rows.length).toBe(2);
    expect(rows.every(r => r.n === 1)).toBeTrue();
    expect(cartonRanges(rows)).toEqual(['001', '002']);
  });

  it('N.W / G.W giữ tối thiểu 2 số thập phân', () => {
    expect(kg('8.70')).toBe('8.70');
    expect(kg('8.7')).toBe('8.70');
    expect(kg(8.7)).toBe('8.70');
    expect(kg('8')).toBe('8.00');
    expect(kg('8,705')).toBe('8.705');
    expect(kg('')).toBe('');
    expect(cartonsToRows([{ quantity: 10, nw: 8.7, gw: 9.2 }])[0]).toEqual({ n: 1, q: 10, nw: '8.70', gw: '9.20', e: '', en: '' });
    expect(cartonsToRows([{ quantity: 10, nw: 8.7, gw: 9.2, packerEmpID: 'ASP1', packerEmpName: 'A' }])[0].e).toBe('ASP1');
  });

  it('N.W / G.W tối đa 30 kg', () => {
    expect(validateRows([{ n: 1, q: 5, nw: '30.00', gw: '30.00' }])).toEqual([]);
    expect(validateRows([{ n: 1, q: 5, nw: '29.5', gw: '30.01' }])).toEqual(['Thùng 001: G.W tối đa 30.00 kg']);
    expect(validateRows([{ n: 1, q: 5, nw: '31', gw: '32' }])).toEqual(['Thùng 001: N.W tối đa 30.00 kg', 'Thùng 001: G.W tối đa 30.00 kg']);
  });

  it('kích thước thùng LinkQ -> danh mục', () => {
    const sizes = ['44 X 32 X 19 CM', '44 X 32 X 13 CM', '30 X 21 X 16.5 CM'];
    expect(matchCartonSize('44*32*13', sizes)).toBe('44 X 32 X 13 CM');
    expect(matchCartonSize('30x21x16,5', sizes)).toBe('30 X 21 X 16.5 CM');
    expect(matchCartonSize('48*40*24', sizes)).toBe('');
    expect(matchCartonSize('', sizes)).toBe('');
  });

  it('Chờ OQC: đã duyệt + in đủ tem + chưa OQC', () => {
    expect(isWaitingOQC({ status: 1, totalCartons: 3, printedCartons: 3, oqcStatus: 0 })).toBeTrue();
    expect(isWaitingOQC({ status: 1, totalCartons: 3, printedCartons: 2, oqcStatus: 0 })).toBe(false);
    expect(isWaitingOQC({ status: 1, totalCartons: 3, printedCartons: 3, oqcStatus: 1 })).toBe(false);
    expect(isWaitingOQC({ status: 3, totalCartons: 3, printedCartons: 3, oqcStatus: 0 })).toBe(false);
  });

  it('số thập phân luôn dùng dấu chấm', () => {
    expect(toDot('1,25')).toBe('1.25');
    expect(toDot('7,05 kg')).toBe('7.05');
    expect(toDot('1,2,5')).toBe('1.25');
    expect(toDot(0.7)).toBe('0.7');
    expect(toDot(null)).toBe('');
  });
});
