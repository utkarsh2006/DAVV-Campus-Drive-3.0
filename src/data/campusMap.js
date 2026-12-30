// Traced from the Takshashila campus map. All numbers are pixels on that drawing;
// toWorld() converts them to metres-like world units. Edit here to move things.
export const S = 0.5;
export const toWorld = (px, py) => ({ x: (px - 900) * S, z: (py - 720) * S });

// [x1, y1, x2, y2] footprint rectangle
const R = (x1, y1, x2, y2) => ({ cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, w: x2 - x1, d: y2 - y1, a: 0 });
// rotated rectangle: centre, size, clockwise degrees on the drawing
const T = (cx, cy, w, d, a) => ({ cx, cy, w, d, a });
// hollow square block with a courtyard
const ring = (cx, cy, size, a, t = size * 0.3) => {
  const r = a * Math.PI / 180, o = (size - t) / 2;
  const at = (dx, dy, w, d) => T(cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r), w, d, a);
  return [at(0, -o, size, t), at(0, o, size, t), at(-o, 0, t, size - 2 * t), at(o, 0, t, size - 2 * t)];
};

const B = (id, name, type, floors, color, parts) => ({ id, name, type, floors, color, parts });
const CREAM = '#e6d5ae', PINK = '#d9a79a', BRICK = '#b8684a', SAND = '#d3ab6c', WHITE = '#e7e4da';

export const buildings = [
  B('education', 'School of Education', 'Academic', 2, PINK, [R(100,897,145,940), R(145,912,170,940)]),
  B('law', 'School of Law', 'Academic', 2, SAND, [T(180,1005,32,46,35), R(200,950,222,968)]),
  B('ims', 'Institute of Management Studies', 'Academic', 3, CREAM, [T(232,992,88,36,-40), T(205,1000,30,62,-40), R(212,1014,250,1040)]),
  B('emrc', 'Multimedia Research Centre', 'Academic', 2, PINK, [T(295,968,112,32,45), R(318,1000,343,1092)]),
  B('ugc', 'UGC DAE CSR and SBI', 'Office', 2, CREAM, [R(352,922,374,972), R(380,940,400,1050), R(352,986,374,1006), R(408,975,423,1020)]),
  B('social', 'Social Science and Commerce', 'Academic', 2, WHITE, [R(350,832,420,848), R(350,864,420,880), R(350,848,364,864), R(400,848,416,864), R(392,806,412,832)]),
  B('library', 'Central Library', 'Study', 3, SAND, [R(445,826,492,882), R(515,826,561,882), R(492,860,515,882)]),
  B('itcentre', 'IT Centre', 'Study', 2, SAND, [R(486,780,519,826)]),
  B('data', 'School of Data Science', 'Academic', 2, SAND, [R(571,831,594,853)]),
  B('canteen', 'Canteen', 'Hangout', 1, BRICK, [R(610,858,668,881)]),
  B('animal', 'Animal House', 'Landmark', 1, BRICK, [R(696,858,710,877)]),
  B('computer', 'School of Computer Science', 'Academic', 2, CREAM, [R(621,665,677,680), R(605,680,698,697), R(630,697,668,752), R(592,711,630,748), R(668,711,710,748), R(617,752,683,770), R(625,770,641,797), R(661,770,677,797)]),
  B('electronics', 'School of Electronics', 'Academic', 2, PINK, [R(820,678,910,712), R(840,666,890,722)]),
  B('biotech', 'School of Biotechnology', 'Academic', 2, WHITE, [R(818,751,874,788), R(874,748,912,786)]),
  B('economics', 'School of Economics', 'Academic', 2, WHITE, [R(790,820,858,868)]),
  B('laser', 'Laser Bhawan', 'Academic', 2, SAND, [R(884,840,912,874)]),
  B('chemical', 'School of Chemical Science', 'Academic', 2, PINK, [R(613,928,672,947)]),
  B('vigyan', 'Vigyan Bhawan', 'Academic', 3, PINK, [R(610,962,636,1044), R(636,993,682,1014)]),
  B('warden', 'Chief Warden Office', 'Office', 1, SAND, [R(706,1055,724,1085)]),
  B('instrument', 'School of Instrumentation', 'Academic', 2, PINK, [R(650,1062,692,1082)]),
  B('hrdc', 'HRDC', 'Office', 2, BRICK, [R(810,933,848,970), R(803,942,855,962)]),
  B('journalism', 'School of Journalism', 'Academic', 2, BRICK, [R(885,943,914,975)]),
  B('lifesci', 'School of Life Science', 'Academic', 2, SAND, [R(783,1017,803,1080), R(770,1062,783,1080)]),
  B('biochem', 'School of Biochemistry', 'Academic', 2, SAND, [R(861,1022,882,1080)]),
  B('coffee', 'Indian Coffee House', 'Hangout', 1, BRICK, [R(975,1115,1022,1137), R(988,1137,1012,1147)]),
  B('post', 'Post Office', 'Office', 1, BRICK, [R(1022,1122,1037,1137)]),
  B('daycare', 'Day Care Centre', 'Office', 1, CREAM, [R(410,1157,448,1176)]),
  B('energy', 'School of Energy and Environment', 'Academic', 2, SAND, [T(908,552,32,98,35), T(893,575,52,30,35)]),
  B('iips', 'IIPS', 'Academic', 3, CREAM, [T(1150,492,75,80,40), T(1090,545,58,72,40)]),
  B('directorate', 'Directorate of Physical Education', 'Office', 1, SAND, [T(1022,633,28,28,45)]),
  B('hostel', 'Jawaharlal Nehru Boys Hostel', 'Residential', 3, PINK, ring(1357,305,58,45)),
  B('auditorium', 'Auditorium', 'Events', 3, WHITE, [T(1555,318,86,40,10)]),
  B('pe', 'School of Physical Education', 'Academic', 2, PINK, ring(1485,612,48,-35)),
  B('gym', 'Gym Hall', 'Recreation', 1, BRICK, [T(1372,668,44,18,-35), T(1408,632,32,12,-35)])
];

export const roads = [
  { w: 30, pts: [[0,1197],[1300,1197]], outer: true },
  { w: 30, pts: [[1098,1197],[1095,1268]], outer: true },
  { w: 30, pts: [[1100,1197],[1112,1162],[1160,1090],[1230,990],[1310,855],[1420,745],[1560,640],[1690,560],[1752,318]], outer: true },
  { w: 22, pts: [[103,715],[42,1268]], outer: true },
  { w: 13, pts: [[85,962],[135,975],[140,1030],[190,1085],[300,1112],[440,1127],[575,1125]] },
  { w: 18, pts: [[575,1125],[915,1122],[938,1095],[950,900],[962,560],[985,535],[1030,565],[1085,600],[1135,598],[1380,345],[1420,335],[1712,385]], median: true },
  { w: 11, pts: [[342,908],[755,908],[945,915]] },
  { w: 10, pts: [[441,908],[438,1127]] },
  { w: 10, pts: [[583,908],[583,1125]] },
  { w: 10, pts: [[752,652],[748,1122]] },
  { w: 12, pts: [[600,637],[945,655]] },
  { w: 10, pts: [[905,410],[985,535]] },
  { w: 12, pts: [[1135,598],[1310,852]] },
  { w: 10, pts: [[1315,425],[1452,610]] },
  { w: 12, pts: [[500,1180],[500,1127]] }
];

export const grounds = {
  garden: { name: 'Central Garden', poly: [[450,918],[576,918],[576,1110],[450,1110]] },
  botanical: { name: 'Botanical Garden', poly: [[975,450],[1105,278],[1210,345],[1045,528]] },
  cricket: { name: 'Cricket Ground', cx: 1072, cy: 795, r: 75 },
  football: { name: 'Football Ground', ...T(1061,995,140,95,0) },
  hockey: { name: 'Hockey Ground', ...T(1410,460,120,70,40) },
  track: { name: 'Athletics Track', ...T(1255,595,156,98,-35) },
  basketball: { name: 'Basketball Court', ...T(1455,395,66,40,20) },
  tennis: [T(1532,390,52,25,18), T(1524,423,52,25,18)]
};

export const boundaryWall = [[97,852],[318,840],[1192,188],[1788,318]];
export const frontWall = [[[97,1176],[405,1176]], [[542,1176],[1112,1176]]];
export const playArea = [[103,860],[318,846],[1192,196],[1775,322],[1712,566],[1575,660],[1432,765],[1325,872],[1245,1002],[1175,1102],[1128,1176],[1122,1226],[52,1226]];
export const spawn = [500,1210];
