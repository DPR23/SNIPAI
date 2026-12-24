const UNITS = [
  ['year', 31_536_000], ['month', 2_592_000], ['week', 604_800],
  ['day', 86_400], ['hour', 3600], ['minute', 60],
];
const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(date, now = Date.now()) {
  const seconds = (now - new Date(date).getTime()) / 1000;
  const unit = UNITS.find(([, size]) => seconds >= size);
  return unit ? formatter.format(-Math.floor(seconds / unit[1]), unit[0]) : 'just now';
}
