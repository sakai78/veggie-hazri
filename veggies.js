// The class: ranks, and the drawings used all over the site.
const RANKS = [
  { kind: 'dhaniya', name: 'Dhaniya', at: 0 },
  { kind: 'aloo', name: 'Aloo', at: 100 },
  { kind: 'tamatar', name: 'Tamatar', at: 300 },
  { kind: 'gajar', name: 'Gajar', at: 700 },
  { kind: 'baingan', name: 'Baingan', at: 1500 },
  { kind: 'mirchi', name: 'Mirchi', at: 3000 },
  { kind: 'kaddu', name: 'Kaddu King', at: 6000 }
];
const rankOf = earned => RANKS.filter(r => earned >= r.at).pop();
const nextRank = earned => RANKS.find(r => earned < r.at);

const CLOUD = 'M24 72C6 68 8 44 25 42C21 22 44 11 57 21C68 6 94 13 93 34C114 37 115 64 97 70C94 90 70 94 60 85C48 95 26 91 24 72Z';
const face = (x, y, g = 13) => `<g stroke="none" fill="#151515"><ellipse cx="${x - g}" cy="${y}" rx="5" ry="7"/><ellipse cx="${x + g}" cy="${y}" rx="5" ry="7"/><circle cx="${x - g + 2}" cy="${y - 3}" r="2" fill="#fff"/><circle cx="${x + g + 2}" cy="${y - 3}" r="2" fill="#fff"/></g><path d="M${x - 8} ${y + 11}q8 9 16 0" fill="none"/>`;
const SHAPES = {
  dhaniya: `<path d="M26 126L52 78H68L94 126L74 118L60 127L46 118Z" fill="#b9e27c"/><path d="M60 118V96M48 110L55 94M72 110L65 94" fill="none"/><path d="M12 62C2 48 14 40 20 44C12 28 26 18 36 25C34 8 54 2 60 15C66 2 86 8 84 25C94 18 108 28 100 44C106 40 118 48 108 62C112 78 94 82 88 74C84 90 66 90 60 80C54 90 36 90 32 74C26 82 8 78 12 62Z" fill="#6cc644"/><rect x="44" y="86" width="32" height="11" rx="5" fill="#e8392d"/>${face(60, 48)}`,
  aloo: `<path d="M28 52C30 26 70 14 90 34C112 54 106 108 78 120C52 130 20 118 16 90C14 74 22 66 28 52Z" fill="#d9a35c"/><g fill="#a8743a" stroke="none"><circle cx="78" cy="40" r="3.5"/><circle cx="32" cy="98" r="3.5"/><circle cx="84" cy="102" r="4"/><circle cx="46" cy="38" r="2.5"/></g>${face(58, 72)}`,
  tamatar: `<path d="M60 38C94 24 114 50 110 82C106 112 84 125 60 125C36 125 14 112 10 82C6 50 26 24 60 38Z" fill="#e8392d"/><path d="M60 42L42 54L46 38L26 33L48 27L57 10L67 27L94 30L75 38L80 54Z" fill="#3fae49"/>${face(60, 82, 15)}`,
  gajar: `<path d="M60 42C48 34 34 26 37 8C50 10 56 18 60 27C62 12 68 5 80 4C83 18 76 32 60 42Z" fill="#3fae49"/><path d="M27 48C33 34 87 34 93 48C99 64 72 126 60 126C48 126 21 64 27 48Z" fill="#ff8a1f"/><path d="M34 88L46 91M85 92L75 95M50 112L58 113" fill="none"/>${face(60, 62)}`,
  baingan: `<path d="M60 30C84 30 84 56 98 76C112 104 88 126 60 126C32 126 8 104 22 76C36 56 36 30 60 30Z" fill="#7a3fa8"/><path d="M33 48C36 28 52 25 56 23L53 8L66 5L67 23C76 25 86 30 87 48L74 40L61 52L47 40Z" fill="#3fae49"/>${face(60, 84, 15)}`,
  mirchi: `<path d="M38 38C60 24 90 32 92 58C94 92 72 120 20 125C44 104 34 86 32 64C30 50 30 44 38 38Z" fill="#e8392d"/><path d="M30 50C32 30 50 22 63 21C62 12 68 4 77 3L84 12C77 14 76 18 76 23C90 27 97 40 94 54C80 40 52 38 30 50Z" fill="#3fae49"/>${face(62, 70)}`,
  kaddu: `<ellipse cx="60" cy="86" rx="53" ry="39" fill="#ff8a1f"/><path d="M42 50C24 62 24 110 42 122M78 50C96 62 96 110 78 122" fill="none"/><path d="M34 50L29 16L46 32L60 9L74 32L91 16L86 50Z" fill="#ffe600"/>${face(60, 82, 15)}`,
  veggie: `<path d="M44 78H76C76 96 82 112 86 126H34C38 112 44 96 44 78Z" fill="#a9d873"/><path d="${CLOUD}" fill="#2f9a43"/><path d="M14 60C12 -8 108 -8 106 60" fill="none" stroke-width="8"/><rect x="4" y="44" width="17" height="30" rx="8" fill="#e8392d"/><rect x="99" y="44" width="17" height="30" rx="8" fill="#e8392d"/><path d="M12 74C14 90 28 92 40 88" fill="none"/><circle cx="43" cy="87" r="5" fill="#151515"/>${face(60, 52, 15)}`
};
const veg = (kind, cls = '') => `<svg class="veg ${cls}" viewBox="-3 0 126 130" aria-hidden="true" fill="none" stroke="#151515" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${SHAPES[kind]}</svg>`;
