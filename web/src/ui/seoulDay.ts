/** 서울의 오늘 날짜. "2027-01-01" */
export const seoulDay = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
