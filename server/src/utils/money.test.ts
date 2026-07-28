import { describe, expect, it } from 'vitest';
import { formatNPR, fromPaisa, toPaisa } from './money';

describe('toPaisa', () => {
  it('converts rupees to integer paisa', () => {
    expect(toPaisa(699)).toBe(69900);
    expect(toPaisa(0)).toBe(0);
    expect(toPaisa(4850)).toBe(485000);
  });

  it('rounds fractional rupees to the nearest paisa', () => {
    expect(toPaisa(19.99)).toBe(1999);
    expect(toPaisa(10.005)).toBe(1001);
  });
});

describe('fromPaisa', () => {
  it('converts paisa back to rupees', () => {
    expect(fromPaisa(69900)).toBe(699);
    expect(fromPaisa(1999)).toBe(19.99);
  });

  it('round-trips with toPaisa', () => {
    expect(fromPaisa(toPaisa(450))).toBe(450);
  });
});

describe('formatNPR', () => {
  it('formats whole-rupee amounts with a thousands separator', () => {
    expect(formatNPR(69900)).toBe('Rs 699');
    expect(formatNPR(485000)).toBe('Rs 4,850');
    expect(formatNPR(5230000)).toBe('Rs 52,300');
  });

  it('handles zero', () => {
    expect(formatNPR(0)).toBe('Rs 0');
  });
});
