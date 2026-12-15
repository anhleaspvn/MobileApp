import { currentShift, evaluateDimResult, invalidNumberFields, isActualValueNg, parseNumeric, pickCurrentFrame } from './qc-eval.util';

describe('QC Evaluation Util', () => {
  describe('parseNumeric', () => {
    it('should parse valid numbers', () => {
      expect(parseNumeric(10)).toBe(10);
      expect(parseNumeric('10.5')).toBe(10.5);
      expect(parseNumeric('10,5')).toBe(10.5);
      expect(parseNumeric('-5.2')).toBe(-5.2);
    });

    it('should return null for null, undefined, empty, or invalid values', () => {
      expect(parseNumeric(null)).toBeNull();
      expect(parseNumeric(undefined)).toBeNull();
      expect(parseNumeric('')).toBeNull();
      expect(parseNumeric('   ')).toBeNull();
      expect(parseNumeric('abc')).toBeNull();
    });
  });

  describe('evaluateDimResult', () => {
    it('should return OK by default when no actual values are provided', () => {
      expect(evaluateDimResult(10, 20, [])).toBe('OK');
      expect(evaluateDimResult(10, 20, ['', null, undefined])).toBe('OK');
    });

    it('should return OK when all actual values are within [min, max]', () => {
      expect(evaluateDimResult(10, 20, [15])).toBe('OK');
      expect(evaluateDimResult(10, 20, [10, 20, '15.5', '12,5'])).toBe('OK');
    });

    it('should return NG when any actual value is below min', () => {
      expect(evaluateDimResult(10, 20, [9.9])).toBe('NG');
      expect(evaluateDimResult(10, 20, [15, '9,9', 18])).toBe('NG');
    });

    it('should return NG when any actual value is above max', () => {
      expect(evaluateDimResult(10, 20, [20.1])).toBe('NG');
      expect(evaluateDimResult(10, 20, [15, '20,5', 18])).toBe('NG');
    });

    it('should evaluate correctly when only MIN is specified', () => {
      expect(evaluateDimResult(10, '', [10])).toBe('OK');
      expect(evaluateDimResult(10, '', [15])).toBe('OK');
      expect(evaluateDimResult(10, '', [9.5])).toBe('NG');
    });

    it('should evaluate correctly when only MAX is specified', () => {
      expect(evaluateDimResult('', 20, [20])).toBe('OK');
      expect(evaluateDimResult('', 20, [15])).toBe('OK');
      expect(evaluateDimResult('', 20, [20.5])).toBe('NG');
    });

    it('should return OK when actual values exist but neither MIN nor MAX is specified', () => {
      expect(evaluateDimResult('', '', [15, 20])).toBe('OK');
    });

    describe('when MAX <= 0 (only requires actual > MIN)', () => {
      it('should return OK when actual > MIN', () => {
        expect(evaluateDimResult(10, 0, [10.1])).toBe('OK');
        expect(evaluateDimResult(10, 0, [15])).toBe('OK');
        expect(evaluateDimResult(10, -1, [15])).toBe('OK');
        expect(evaluateDimResult('10', '0', ['15.5'])).toBe('OK');
      });

      it('should return NG when actual <= MIN (e.g. MIN = 10, Actual = 10 => NG)', () => {
        expect(evaluateDimResult(10, 0, [10])).toBe('NG');
        expect(evaluateDimResult(10, 0, [9.9])).toBe('NG');
        expect(evaluateDimResult(10, -1, [10])).toBe('NG');
        expect(evaluateDimResult('10', '0', ['10'])).toBe('NG');
        expect(evaluateDimResult('10', '0', ['9.5'])).toBe('NG');
      });

      it('should not enforce upper bound when MAX <= 0', () => {
        expect(evaluateDimResult(10, 0, [100, 500])).toBe('OK');
      });
    });
  });

  describe('isActualValueNg', () => {
    it('should return false for empty or non-numeric actual value', () => {
      expect(isActualValueNg(10, 20, null)).toBe(false);
      expect(isActualValueNg(10, 20, undefined)).toBe(false);
      expect(isActualValueNg(10, 20, '')).toBe(false);
      expect(isActualValueNg(10, 20, '   ')).toBe(false);
    });

    it('should return false when actual value is within [MIN, MAX]', () => {
      expect(isActualValueNg(10, 20, 10)).toBe(false);
      expect(isActualValueNg(10, 20, 15)).toBe(false);
      expect(isActualValueNg(10, 20, 20)).toBe(false);
      expect(isActualValueNg('10', '20', '15.5')).toBe(false);
      expect(isActualValueNg('10', '20', '12,5')).toBe(false);
    });

    it('should return true when actual value is outside [MIN, MAX]', () => {
      expect(isActualValueNg(10, 20, 9.9)).toBe(true);
      expect(isActualValueNg(10, 20, 20.1)).toBe(true);
      expect(isActualValueNg('10', '20', '8')).toBe(true);
      expect(isActualValueNg('10', '20', '25')).toBe(true);
    });

    it('should handle MAX <= 0 correctly (requires actual > MIN, actual <= MIN is NG)', () => {
      expect(isActualValueNg(10, 0, 10)).toBe(true); // Actual == MIN => NG
      expect(isActualValueNg(10, 0, 9.9)).toBe(true); // Actual < MIN => NG
      expect(isActualValueNg(10, 0, 10.1)).toBe(false); // Actual > MIN => OK
      expect(isActualValueNg(10, 0, 15)).toBe(false); // Actual > MIN => OK
      expect(isActualValueNg(10, 0, 500)).toBe(false); // Upper bound ignored
      expect(isActualValueNg(10, -1, 10)).toBe(true);
      expect(isActualValueNg(10, -1, 15)).toBe(false);
    });

    it('should require actual == Tiêu chuẩn when standard is specified (ignores MIN/MAX)', () => {
      expect(isActualValueNg('', '', 10, 10)).toBe(false);
      expect(isActualValueNg('', '', '10,5', '10.5')).toBe(false);
      expect(isActualValueNg('', '', 10.1, 10)).toBe(true);
      expect(isActualValueNg('', '', 9.9, 10)).toBe(true);
      expect(isActualValueNg(0, 100, 50, 10)).toBe(true);
      expect(isActualValueNg('', '', '', 10)).toBe(false);
    });
  });

  describe('evaluateDimResult with Tiêu chuẩn', () => {
    it('should return OK only when every actual equals the standard', () => {
      expect(evaluateDimResult('', '', [10, '10', '10,0'], 10)).toBe('OK');
      expect(evaluateDimResult('', '', [10, 10.2], 10)).toBe('NG');
      expect(evaluateDimResult('', '', [9.8, 10], 10)).toBe('NG');
    });

    it('should fall back to MIN/MAX when standard is empty', () => {
      expect(evaluateDimResult(10, 20, [15], '')).toBe('OK');
      expect(evaluateDimResult(10, 20, [25], null)).toBe('NG');
    });
  });

  describe('invalidNumberFields', () => {
    it('flags only filled, non-numeric fields', () => {
      expect(invalidNumberFields({ a: '1.5mm', b: '1,5', c: '', d: '0', e: '-0.2', f: 'abc', g: null })).toEqual(['a', 'f']);
    });

    it('treats multiple commas as invalid', () => {
      expect(parseNumeric('1,2,3')).toBeNull();
    });
  });

  describe('currentShift', () => {
    const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);
    it('08:00–19:59 is day shift, otherwise night', () => {
      expect(currentShift(at(8))).toBe('DayShift');
      expect(currentShift(at(19, 59))).toBe('DayShift');
      expect(currentShift(at(20))).toBe('NightShift');
      expect(currentShift(at(7, 59))).toBe('NightShift');
    });
  });

  describe('pickCurrentFrame', () => {
    const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);
    it('picks the frame containing now', () => {
      expect(pickCurrentFrame(['08:00-10:00', '10:00 - 12:00'], at(10, 15))).toBe('10:00 - 12:00');
      expect(pickCurrentFrame(['8h-10h', '10h-12h'], at(9))).toBe('8h-10h');
    });
    it('handles frames across midnight', () => {
      expect(pickCurrentFrame(['22:00-00:00', '00:00-02:00'], at(23))).toBe('22:00-00:00');
      expect(pickCurrentFrame(['23:00-01:00'], at(0, 30))).toBe('23:00-01:00');
    });
    it('returns empty when nothing matches or unparseable', () => {
      expect(pickCurrentFrame(['08:00-10:00'], at(11))).toBe('');
      expect(pickCurrentFrame(['Lần 1'], at(9))).toBe('');
      expect(pickCurrentFrame(null, at(9))).toBe('');
    });
  });
});
