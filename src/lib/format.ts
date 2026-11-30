const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Format an NPR amount, e.g. Rs. 3,000 */
export function money(n: number) {
  return `Rs. ${whole.format(Math.round(n))}`;
}

export function pad(n: number, size = 2) {
  return String(n).padStart(size, '0');
}

