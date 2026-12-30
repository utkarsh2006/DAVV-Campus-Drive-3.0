import { toWorld } from '../data/campusMap.js';
// Races: where you line up, then the places to reach in order.
export const courses = [
  { id: 'library', name: 'Library Dash', start: toWorld(500, 1150), stops: ['garden', 'library'] },
  { id: 'grounds', name: 'Grounds Loop', start: toWorld(700, 1123), stops: ['coffee', 'cricket', 'track'] },
  { id: 'tour', name: 'Grand Campus Tour', start: toWorld(500, 1150), stops: ['canteen', 'computer', 'iips', 'hostel', 'auditorium'] }
];
// Treasure hunt: five of these are picked each day.
export const clues = [
  ['library', 'Thousands of stories, and everyone whispers.'], ['canteen', 'Where a free period tastes like chai.'],
  ['cricket', 'A round field with a strip in the middle.'], ['coffee', 'Long talks over a famous Indian cup.'],
  ['post', 'Send a letter from here.'], ['botanical', 'Every plant here has a second, Latin name.'],
  ['auditorium', 'Applause lives here.'], ['hostel', 'Named after the first Prime Minister.'],
  ['track', 'Go round in ovals and end where you began.'], ['computer', 'Where bugs are not insects.'],
  ['biochem', 'Life, studied one molecule at a time.'], ['economics', 'Supply meets demand here.'],
  ['law', 'Order, order!'], ['journalism', 'Who, what, when, where and why.'],
  ['gym', 'Come here to lift more than your grades.'], ['garden', 'A green rectangle with a fountain.'],
  ['energy', 'Studies the sun, the wind and the planet.'], ['daycare', 'The youngest people on campus.'],
  ['courts', 'Two games, hoops and nets, side by side.'], ['animal', 'Small residents with whiskers.']
];
