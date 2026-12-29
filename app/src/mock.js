export const mockCatalog = {
  hotels: [
    { id:'h1', type:'hotel', title:'Makkah Hotel — near Haram', subtitle:'Makkah · Standard Room', priceNGN:145000, meta:'Breakfast · Free cancellation (sample)', details:'Sample hotel. Real rooms and prices will come from the approved hotel supplier.' },
    { id:'h2', type:'hotel', title:'Madinah Hotel — near Prophet Mosque', subtitle:'Madinah · Deluxe Room', priceNGN:132000, meta:'Wi-Fi · Shuttle (sample)', details:'Sample hotel. Real availability is not connected yet.' },
    { id:'h3', type:'hotel', title:'Jeddah Corniche Hotel', subtitle:'Jeddah · Family Room', priceNGN:118000, meta:'Sea view (sample)', details:'Sample hotel for testing the booking flow.' }
  ],
  flights: [
    { id:'f1', type:'flight', title:'Lagos → Jeddah', subtitle:'Economy · 1 stop (sample)', priceNGN:840000, meta:'E-ticket by email', details:'Sample flight. Real fares will come from the approved flight supplier.' },
    { id:'f2', type:'flight', title:'Abuja → Madinah', subtitle:'Economy · 1 stop (sample)', priceNGN:875000, meta:'E-ticket by email', details:'Sample flight for testing only.' },
    { id:'f3', type:'flight', title:'Kano → Jeddah', subtitle:'Economy (sample)', priceNGN:815000, meta:'E-ticket by email', details:'Sample flight for testing only.' }
  ],
  transfers: [
    { id:'t1', type:'transfer', title:'Jeddah Airport → Makkah Hotel', subtitle:'Sedan · up to 3 passengers', priceNGN:80000, meta:'Fixed price (sample)', details:'Sample transfer price. Final partner price must be agreed with management and supplier.' },
    { id:'t2', type:'transfer', title:'Makkah Hotel → Madinah Hotel', subtitle:'Sedan · up to 3 passengers', priceNGN:140000, meta:'Fixed price (sample)', details:'Sample transfer for testing the flow.' },
    { id:'t3', type:'transfer', title:'Madinah Airport → Madinah Hotel', subtitle:'Van · up to 7 passengers', priceNGN:80000, meta:'Fixed price (sample)', details:'Sample transfer for testing the flow.' },
    { id:'t4', type:'transfer', title:'Makkah Ziyarat', subtitle:'Sedan · private trip', priceNGN:80000, meta:'Sample', details:'Sample Ziyarat trip.' }
  ]
};
