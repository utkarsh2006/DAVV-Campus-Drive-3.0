// Direction boards. at: junction point on the campus drawing. heading: the way a rider is
// travelling when they read it (0 = north, 90 = east). Arrows are from that rider's view.
export const signs = [
  { at: [500,1127], heading: 0, rows: [['↑','Central Garden · Library'], ['←','Management · Law'], ['→','Vigyan Bhawan · Grounds']] },
  { at: [441,908], heading: 0, rows: [['←','Social Science · Commerce'], ['→','Central Library · Canteen']] },
  { at: [583,908], heading: 0, rows: [['←','Central Library · IT Centre'], ['→','Canteen · Electronics'], ['→','Economics · Journalism']] },
  { at: [752,908], heading: 90, rows: [['←','Computer Science · Electronics'], ['↑','Journalism · Laser Bhawan'], ['→','Life Science · Biochemistry']] },
  { at: [950,900], heading: 0, rows: [['↑','IIPS · Auditorium'], ['←','Laser Bhawan · Computer Science'], ['→','Cricket · Football Ground']] },
  { at: [962,560], heading: 0, rows: [['←','Energy and Environment'], ['→','IIPS · Auditorium · Hostel']] },
  { at: [1135,598], heading: 45, rows: [['↑','Auditorium · Boys Hostel'], ['→','Athletics Track · Gym']] },
  { at: [1315,425], heading: 45, rows: [['↑','Auditorium · Boys Hostel'], ['→','Hockey · Physical Education']] },
  { at: [950,1095], heading: 90, rows: [['←','Football · Cricket · IIPS'], ['↑','Coffee House · Post Office']] }
];
