export const colors = {
  navy: '#001b48', navy2: '#02457a', navy3: '#0a2f63', sky: '#018abe',
  gold: '#c8a24a', goldSoft: '#f3e5c3', goldDeep: '#9a7a2e',
  bg: '#f4f7fa', surface: '#ffffff', ink: '#0e1e38', text: '#1c2f4d',
  muted: '#6b7c93', faint: '#93a5bb', border: '#e3ebf3', line: '#eef3f8',
  success: '#137a4b', successBg: '#e5f4ec', danger: '#b42318', dangerBg: '#fdecea',
  warnBg: '#fff6dd', warnText: '#7a5a00',
};
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const shadow = {
  card: { shadowColor: '#0a2547', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  lift: { shadowColor: '#0a2547', shadowOpacity: 0.16, shadowRadius: 26, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  soft: { shadowColor: '#0a2547', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
};
export const formatNGN = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');
const U = (id, w = 1200) => `https://images.unsplash.com/${id}?w=${w}&q=80&auto=format&fit=crop`;
export const images = {
  makkah: U('photo-1591604129939-f1efa4d9f7fa'),
  makkahAlt: U('photo-1519817650390-64a93db51149'),
  madinah: U('photo-1466442929976-97f336a657be'),
  mosque: U('photo-1542816417-0983c9c9ad53'),
  jeddah: U('photo-1512632578888-169bbbc64f33'),
  riyadh: U('photo-1512453979798-5ea266f8880c'),
  hotel: U('photo-1566073771259-6a8506099945'),
  hotelRoom: U('photo-1582719508461-905c673771fd'),
  hotelPool: U('photo-1520250497591-112f2f40a3f4'),
  flight: U('photo-1436491865332-7a61a109cc05'),
  car: U('photo-1449965408869-eaa3f722e40d'),
  coach: U('photo-1544620347-c4fd4a3d5957'),
};
export function imageForItem(item) {
  const t = ((item && item.title) || '').toLowerCase();
  if (item && item.type === 'flight') return images.flight;
  if (item && item.type === 'transfer') return /van|bus|coach|hiace|coaster/.test(t) ? images.coach : images.car;
  if (/madinah/.test(t)) return images.hotelRoom;
  if (/jeddah/.test(t)) return images.hotelPool;
  return images.hotel;
}
