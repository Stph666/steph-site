export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

export function formatShortDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${year}.${month}.${day}`;
}
