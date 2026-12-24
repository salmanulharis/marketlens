import { Decimal as DefaultDecimal } from 'decimal.js';

// 40 digits keep every sum and product of our 12-digit prices and 18-digit volumes exact.
export const Decimal = DefaultDecimal.clone({ precision: 40 });
export type Decimal = DefaultDecimal;
