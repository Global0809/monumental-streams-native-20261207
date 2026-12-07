// This module is shared by the native tour, the flat guide and the host handoff.
// Relative media paths keep the same release usable beneath any host URL.
const asset = file => new URL(`media/${file}`, import.meta.url).href;
const image = (file, label, alt) => ({ type: 'image', src: asset(file), label, alt });
const film = (file, label, extras = {}) => ({ type: 'video', src: asset(file), label, ...extras });
const exhibitFilm = (file, label, extras = {}) => film(file, label, { poster: asset('print-' + file.replace(/\.mp4$/, '.webp')), ...extras });

export const edition = {
  title: 'Monumental Streams', author: 'AICANFEEL', phase: 2, name: 'One Thread',
  mark: asset('monumental-emblem.webp'),
  intro: 'Monumental Streams — an atlas of places, stories and possible worlds.',
  kicker: 'AICANFEEL presents · Phase 02',
  finale: ['Six worlds.', 'One thread.'],
};

export const chapters = [
  {
    id: 'living-atlas', nativeId: 'origin', title: 'The Living Atlas',
    line: 'Begin in London. Follow the Thames from Westminster to Blackfriars and see what a street can remember.',
    guide: 'The Living Atlas attaches stories to real places. The London study follows both banks of the Thames. One map shows today’s buildings. An older plan records the cholera deaths around Broad Street in 1854.',
    plate: image('london-archive.webp', 'London field station · project illustration', 'A visitor leans over illuminated maps at a window overlooking London rooftops.'),
  },
  {
    id: 'time-relay', nativeId: 'memory', title: 'The Time Relay',
    line: 'Harlem, May 1925. A library opens a room for Black history. A photograph carries it forward.',
    guide: 'The Harlem study brings a library record, a magazine, a book and a recording together. Each keeps its date. The reference collection opened in May 1925. The photograph of the room was taken a year later.',
    plate: image('reference-room-1926.webp', '135th Street Branch, 1926 · New York Public Library', 'Readers sit at tables beneath tall windows in a black-and-white photograph of the branch.'),
  },
  {
    id: 'mo-movies', nativeId: 'refraction', title: 'MO Movies',
    line: 'In the screening room, a single frame opens onto the places the astronaut has carried.',
    guide: 'MO Movies is the screening room. The astronaut’s thirty-second film brings a London field station, a Harlem photograph and four project worlds into one programme.',
    plate: image('movies-chamber.webp', 'MO Movies · project illustration', 'A shaft of light crosses a dark, curved cinema towards a luminous green screen.'),
  },
  {
    id: 'mo-energy', nativeId: 'work', title: 'MO Energy',
    line: 'Read what lies below the Antarctic ice. Then pass into Agartha, an underground city written for the Grand Tour.',
    guide: 'The Grand Tour has ten chapters. Antarctica uses measured elevation data. Agartha is a twelve-layer fictional journey. Nine starseed profiles describe spiritual ideas, with each account tied to its source. The four exhibits in this gallery bring material from across Monumental into one room.',
    plate: image('energy-observatory.webp', 'MO Energy observatory · project illustration', 'A large gold ring frames an icy landscape beneath an aurora.'),
  },
  {
    id: 'forest-practice', nativeId: 'threshold', title: 'Forest Practice',
    line: 'Choose a forest. Learn whose home it is. Carry one question into an imagined clearing.',
    stats: [['32', 'forests and wetlands in the atlas'], ['3', 'imagined practice trails']],
    guide: 'Forest Sanctuary starts with a documented place and its people. Visitors can then choose an original trail and set their own intention. The practice is written for this experience. The atlas identifies sources for the real places and communities.',
    plate: image('forest-sanctuary.webp', 'Forest Sanctuary · imagined practice landscape', 'A boardwalk winds past a small open shelter towards a waterfall in a lush forest.'),
  },
  {
    id: 'return', nativeId: 'network', title: 'The Return',
    line: 'Take one moment from your own life. Look at it through someone else’s eyes. Decide what you’ll do next.',
    stats: [['5', 'questions in the Perspective Studio'], ['1', 'next action you choose']],
    guide: 'The Perspective Studio asks what happened, what you assumed, what else might explain it, what matters to you and what you will do next. The final answer turns the visit into one action in your own life.',
    plate: image('guide-return.webp', 'The return · Perspective Studio illustration', 'A hand, a blank page and a glass of tea rest on a sunlit desk.'),
  },
];

// The public screening programme uses the AICANFEEL cut.

export const projects = [
  {
    id: 'screening-room', name: 'MO Movies', tag: 'Cinema · The astronaut’s film', color: '#b35cff',
    desc: 'Watch the six-chapter film, then look inside the imagined screening chamber where London and Harlem share the screen.',
    cover: film('cover-cinema.mp4', 'MO Movies · screening-room cover', { poster: asset('cover-cinema.webp') }),
    media: [
      film('splicer-one-thread.mp4?v=1cd01bd4a6', 'One Thread · the astronaut’s film', { sound: true, poster: asset('splicer-one-thread.webp?v=2cf1d081b5'), captions: asset('splicer-one-thread.vtt') }),
      image('movies-chamber.webp', 'The screening chamber · project illustration', 'Project illustration of a cinema with tiered seats and a shaft of light crossing the curved screen.'),
    ],
  },
  {
    id: 'grand-tour', name: 'Grand Tour', tag: 'MO Energy · Illustrated edition', color: '#ff2a48',
    desc: 'One expedition holds several ways of looking. Visit the observatory, read a measured ice map, cross an imagined coast and descend into the twelve layers of Agartha.',
    cover: film('cover-grand-tour.mp4', 'Grand Tour · polar observatory cover', { poster: asset('cover-grand-tour.webp') }),
    media: [
      exhibitFilm('observatory.mp4', 'The observatory · project illustration'),
      exhibitFilm('beneath-antarctica.mp4', 'Antarctic surface and bed · Bedmap3, CC BY 4.0'),
      exhibitFilm('glass-coast.mp4', 'Glass Coast · original fiction'),
      exhibitFilm('agartha.mp4', 'The terraces of Agartha · original fiction'),
      image('arcturian-exhibit.webp', 'Arcturian exhibit · spiritual storytelling', 'Blue-lit fictional figure from the project’s illustrated starseed exhibit.'),
    ],
  },
  {
    id: 'harlem-records', name: 'Harlem, 1925', tag: 'Time Relay · Archive', color: '#3b7bff',
    desc: 'Enter the 135th Street Branch through its photographs, then open Alain Locke’s anthology and examine a shellac record. Dates on each object place it in Harlem’s wider story.',
    cover: image('cover-harlem.webp', 'Harlem, 1925 · archive cover', 'A vermilion cover pairs the collection title with the library’s 1926 reference-room photograph.'),
    media: [
      image('reference-room-1926.webp', 'Reference room, 1926 · New York Public Library', 'Long desks and bookshelves inside the 135th Street Branch.'),
      exhibitFilm('locke-reading.mp4', 'The New Negro, 1925 · Smithsonian NMAAHC, CC0'),
      image('branch-exterior-1915.webp', '135th Street Branch, 1915 · New York Public Library', 'Photograph of the stone library façade and arched entrance.'),
      image('victor-label-1914.webp', 'Castle House Rag, 1914 · Victor 35372-B', 'A dark record label credits Europe’s Society Orchestra.'),
    ],
  },
  {
    id: 'london-fieldwork', name: 'London', tag: 'Living Atlas · Maps and records', color: '#3fe0c0',
    desc: 'Read the same city across scales. A Thames survey places three landmarks. A Newgate prison print and a parish map of the 1854 cholera outbreak offer two different records of London life.',
    cover: image('cover-london.webp', 'London · field atlas cover', 'A circular view of the illustrated field station sits on a map of the Thames.'),
    media: [
      image('london-archive.webp', 'London field station · project illustration', 'An illustrated city archive looking out over London.'),
      exhibitFilm('thames-survey.mp4', 'Thames survey · © OpenStreetMap contributors'),
      image('newgate.webp', 'An hour in Newgate · Wellcome Collection', 'An etching shows Elizabeth Fry seated at a table with women at Newgate Prison.'),
      image('soho.webp', 'Soho cholera inquiry plan · Wellcome Collection', 'A parish plan with deaths marked along streets around Broad Street.'),
    ],
  },
];
