const prizeAmount = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumFractionDigits: 2,
});

export function formatPrizeAmount(value: number): string {
  return prizeAmount.format(value);
}
