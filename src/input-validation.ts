export function localToday(now = new Date()) {
  return `${String(now.getFullYear()).padStart(4,'0')}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
export const currentMonth = () => localToday().slice(0,7);
export const currentYear = () => localToday().slice(0,4);
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === value;
}
export const validPastDate = (value:string) => validDate(value) && value <= localToday();
export const validYear = (value:string) => /^\d{4}$/.test(value) && value >= '0001' && value <= currentYear();
export const validMonth = (value:string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= '0001-01' && value <= currentMonth();
export const validMoney = (value:string) => /^\d{1,15}(?:\.\d{1,2})?$/.test(value);
export const validPhone = (value:string) => /^\+?\d[\d ().-]*$/.test(value.trim()) && /^[0-9]{7,15}$/.test(value.replace(/\D/g,''));
export const validEmail = (value:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
