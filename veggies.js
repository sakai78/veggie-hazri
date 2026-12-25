// Original art for the site: the agents viewers play as, and the rank crests.
const AGENTS = [
  { id: 'veggie', name: 'Veggie', role: 'The IGL', line: 'Call mera, clutch tera.', tint: '#ff4b50' },
  { id: 'soya', name: 'Soya', role: 'Scout', line: 'Dart maara, ab one tap.', tint: '#f2b632' },
  { id: 'mirchi', name: 'Mirchi', role: 'Entry', line: 'Boom. Site saaf.', tint: '#ffd9a0' },
  { id: 'laung', name: 'Laung', role: 'Smokes', line: 'Dhuaan daalo, gayab ho jao.', tint: '#f49ac1' },
  { id: 'baingan', name: 'Baingan', role: 'Duelist', line: 'Shield on. Aaja 1v1.', tint: '#7fd6c2' },
  { id: 'gobi', name: 'Gobi', role: 'Anchor', line: 'Net laga diya, hilna mat.', tint: '#8fb8ff' }
];
const agentOf = id => AGENTS.find(a => a.id === id) || AGENTS[0];
const XMAS = (d => (d.getMonth() === 11 && d.getDate() >= 15) || (d.getMonth() === 0 && d.getDate() <= 2))(new Date());

const HEADS = (() => {
  const K = '#141a20';
  // brows, half-shut eyes and a smirk: everyone looks ready to peek
  const face = (y, g = 21, white = '#fff') => `<path d="M${100 - g - 15} ${y - 3}L${100 - g + 15} ${y + 5}Q${100 - g + 8} ${y + 19} ${100 - g - 6} ${y + 15}Q${100 - g - 15} ${y + 10} ${100 - g - 15} ${y - 3}Z" fill="${white}" stroke-width="4"/><path d="M${100 + g + 15} ${y - 3}L${100 + g - 15} ${y + 5}Q${100 + g - 8} ${y + 19} ${100 + g + 6} ${y + 15}Q${100 + g + 15} ${y + 10} ${100 + g + 15} ${y - 3}Z" fill="${white}" stroke-width="4"/>
    <circle cx="${100 - g + 3}" cy="${y + 9}" r="4.5" fill="${K}" stroke="none"/><circle cx="${100 + g - 3}" cy="${y + 9}" r="4.5" fill="${K}" stroke="none"/>
    <path d="M${100 - g - 19} ${y - 13}L${100 - g + 15} ${y - 2}M${100 + g + 19} ${y - 13}L${100 + g - 15} ${y - 2}" stroke-width="8" fill="none"/>
    <path d="M${88} ${y + 34}Q${104} ${y + 41} ${117} ${y + 27}" fill="none" stroke-width="5"/>`;
  const vest = (c, d) => `<path d="M22 226C24 184 56 168 100 168S176 184 178 226Z" fill="${c}"/><path d="M56 175L66 226M144 175L134 226" stroke-width="12" stroke="${K}" fill="none"/><path d="M78 196H122V226H78Z" fill="${d}"/><path d="M90 206H110" fill="none"/>`;
  const hat = `<path d="M56 46C60 8 112 -6 146 20L158 44C140 34 128 36 144 52Z" fill="#e8343a"/><path d="M50 40Q98 24 148 46L144 62Q98 42 48 57Z" fill="#fff"/><circle cx="160" cy="46" r="11" fill="#fff"/>`;
  return {
    veggie: vest('#24313b', '#ff4b50') + `<path d="M64 84H136C140 118 138 150 126 166Q100 180 74 166C62 150 60 118 64 84Z" fill="#b6dd7e"/><path d="M120 86H136C140 118 138 150 126 166Q118 171 108 173C122 150 124 118 120 86Z" fill="#93c25c" stroke="none"/>
      <path d="M52 98C26 96 24 64 46 58C38 34 64 18 82 30C90 8 128 10 130 32C152 24 172 44 158 62C178 72 170 98 148 98C140 108 126 104 120 96C112 106 92 106 84 96C76 106 60 106 52 98Z" fill="#2f8f46"/><path d="M60 52Q70 44 80 50M104 36Q116 30 124 40M136 66Q148 62 152 72" fill="none" stroke="#5dbb62"/>
      ${face(118)}<path d="M42 104C30 20 170 20 158 104" fill="none" stroke-width="10"/><rect x="30" y="92" width="24" height="42" rx="11" fill="#ff4b50"/><rect x="146" y="92" width="24" height="42" rx="11" fill="#ff4b50"/><path d="M42 134C44 158 62 164 80 160" fill="none"/><rect x="76" y="153" width="16" height="11" rx="5" fill="${K}"/>` + (XMAS ? hat : ''),
    soya: `<path d="M158 20Q206 112 150 214" fill="none" stroke-width="13"/><path d="M158 20Q206 112 150 214" fill="none" stroke="#a86a2c" stroke-width="6"/><path d="M158 20L150 214" fill="none" stroke="#f2ece1" stroke-width="2.5"/>` + vest('#3d4a2a', '#f2b632') +
      `<path d="M100 12C120 24 124 40 122 52C144 62 146 90 138 102C150 124 138 158 100 172C62 158 50 124 62 102C54 90 56 62 78 52C76 40 80 24 100 12Z" fill="#8ccb4e"/><path d="M122 52C144 62 146 90 138 102C150 124 138 158 100 172C122 150 126 124 116 102C126 88 124 66 112 54Z" fill="#6aa838" stroke="none"/><path d="M82 60Q100 50 118 60" fill="none" stroke="#c9ec9b"/>${face(100)}<path d="M52 82L148 82" stroke="#b03a2e" stroke-width="13"/><path d="M146 82L170 74L164 88L176 96Z" fill="#b03a2e"/>`,
    mirchi: vest('#5a2a1c', '#ffd9a0') + `<path d="M56 62C80 36 138 42 146 82C152 122 132 156 112 170C96 180 70 186 52 176C78 168 72 150 62 130C52 108 44 80 56 62Z" fill="#e8343a"/><path d="M126 52C146 62 150 92 143 120C136 146 122 164 104 174C116 146 132 96 116 48Z" fill="#b81f2b" stroke="none"/><path d="M46 74C48 46 78 32 98 32C96 16 104 6 118 4L128 16C118 20 116 26 116 32C140 38 154 58 152 82C136 62 122 72 112 60C100 74 84 58 74 70C64 62 54 66 46 74Z" fill="#3aa04a"/>${face(100)}<circle cx="160" cy="180" r="21" fill="#141a20"/><circle cx="160" cy="180" r="21" fill="#2b3740"/><path d="M160 159Q162 146 176 146" fill="none"/><path d="M176 136L180 146L190 146L182 152L186 162L176 156L167 162L170 152L163 146L172 146Z" fill="#ffc531" stroke-width="3"/>`,
    laung: `<g fill="#f7b3d1" stroke="none" opacity=".85"><circle cx="32" cy="150" r="28"/><circle cx="60" cy="182" r="26"/><circle cx="170" cy="140" r="30"/><circle cx="150" cy="180" r="26"/><circle cx="184" cy="104" r="16"/><circle cx="18" cy="112" r="14"/></g>` + vest('#49304a', '#f49ac1') +
      `<path d="M72 82H128C136 110 134 146 122 166Q100 178 78 166C66 146 64 110 72 82Z" fill="#9b5a35"/><path d="M114 82H128C136 110 134 146 122 166Q114 172 104 172C118 146 120 110 114 82Z" fill="#74401f" stroke="none"/><circle cx="100" cy="42" r="26" fill="#c98250"/><path d="M84 34Q92 24 104 26" fill="none" stroke="#efb98d"/><path d="M58 92C42 80 40 54 52 42C58 58 70 66 82 70C90 60 110 60 118 70C130 66 142 58 148 42C160 54 158 80 142 92C128 98 116 90 100 90S72 98 58 92Z" fill="#7a4526"/>${face(112)}`,
    baingan: vest('#22363a', '#7fd6c2') + `<path d="M100 40C134 40 136 76 150 104C164 138 140 174 100 174S36 138 50 104C64 76 66 40 100 40Z" fill="#7b46b8"/><path d="M118 44C136 54 138 82 150 104C164 138 140 174 104 174C132 150 134 90 118 44Z" fill="#5a2f8e" stroke="none"/><path d="M60 72C62 44 82 34 92 32L86 10L108 6L110 32C124 36 138 48 140 72L122 60L102 76L82 58Z" fill="#3aa04a"/>${face(106)}<path d="M136 128L176 116L190 150L172 192L138 184L126 152Z" fill="#7fd6c2" fill-opacity=".55" stroke="#dffaf3"/><path d="M150 138L172 132L178 150" fill="none" stroke="#fff"/>`,
    gobi: `<path d="M26 170C6 130 22 84 52 74L74 160ZM174 170C194 130 178 84 148 74L126 160Z" fill="#6dbb55"/><path d="M34 150Q36 112 54 92M166 150Q164 112 146 92" fill="none" stroke="#b9e59a"/>` + vest('#27405e', '#8fb8ff') +
      `<path d="M66 88H134C138 118 136 150 124 166Q100 178 76 166C64 150 62 118 66 88Z" fill="#f4ead0"/><path d="M118 88H134C138 118 136 150 124 166Q116 171 106 172C120 150 122 118 118 88Z" fill="#dccda6" stroke="none"/><path d="M54 102C32 100 32 72 50 66C44 44 66 30 82 40C90 20 124 20 126 42C146 34 164 52 152 68C170 76 164 100 146 102C138 110 126 108 120 100C110 110 92 110 82 100C74 110 60 110 54 102Z" fill="#fffaf0"/><path d="M64 60Q74 52 82 60M102 46Q112 40 120 50M130 74Q142 70 146 80" fill="none" stroke="#d9c9a0"/>${face(120)}<path d="M60 104H140" stroke="#2c3e55" stroke-width="7"/>`
  };
})();
const agentSvg = (id, cls = '') => `<svg class="agent ${cls}" viewBox="0 0 200 226" aria-hidden="true" fill="none" stroke="#141a20" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">${HEADS[agentOf(id).id]}</svg>`;

const RANKS = [
  { name: 'Beej', at: 0, c: '#8a958c', d: '#5d6a62' },
  { name: 'Ankur', at: 100, c: '#c98f4f', d: '#8f5f2c' },
  { name: 'Paudha', at: 300, c: '#ff6a5e', d: '#c22d2d' },
  { name: 'Jungle', at: 700, c: '#ffab3d', d: '#e06f0c' },
  { name: 'Thela Boss', at: 1500, c: '#a77be6', d: '#6a3bab' },
  { name: 'Mandi Don', at: 3000, c: '#59d08a', d: '#1c8d55' },
  { name: 'Sabzi King', at: 6000, c: '#fff3b0', d: '#f0b91d' }
];
const rankNo = earned => RANKS.reduce((n, r, i) => earned >= r.at ? i : n, 0);
const rankOf = earned => RANKS[rankNo(earned)];
const nextRank = earned => RANKS[rankNo(earned) + 1];
// A crest gains one bar per rank and wings near the top.
const crest = n => { const r = RANKS[n]; return `<svg class="crest" viewBox="0 0 100 100" aria-hidden="true">
  ${n >= 4 ? `<path d="M22 40L0 24L8 52L2 56L16 72L30 74ZM78 40L100 24L92 52L98 56L84 72L70 74Z" fill="${r.d}"/>` : ''}
  <path d="M50 4L82 22V58L50 96L18 58V22Z" fill="${r.d}"/><path d="M50 4L18 22V58L50 96Z" fill="${r.c}"/><path d="M50 18L70 29V54L50 78L30 54V29Z" fill="#141a20"/>
  ${n === 6 ? `<path d="M34 34L42 44L50 28L58 44L66 34L62 58H38Z" fill="${r.c}"/>` : Array.from({ length: n % 3 + 1 }, (_, i) => `<path d="M38 ${40 + i * 11}L50 ${48 + i * 11}L62 ${40 + i * 11}" fill="none" stroke="${r.c}" stroke-width="6"/>`).join('')}</svg>`; };
