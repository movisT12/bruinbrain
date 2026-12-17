/* BruinBrain — 12 original campus-themed avatars, Sheridan palette.
   Each is a self-contained SVG string. No mascot artwork is used. */
const NAVY='#003767', SKY='#00B2CE', LIME='#C7DA30', PINK='#CE2A74', DARK='#001F3A';

const face = (bg, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
     <circle cx="32" cy="32" r="31" fill="${bg}"/>${inner}</svg>`;

export const AVATARS = [
  { name:'Bear Paw',   svg: face(NAVY,
    `<circle cx="32" cy="38" r="11" fill="${LIME}"/>
     <circle cx="20" cy="27" r="4.6" fill="${LIME}"/><circle cx="28" cy="20" r="4.6" fill="${LIME}"/>
     <circle cx="38" cy="20" r="4.6" fill="${LIME}"/><circle cx="45" cy="27" r="4.6" fill="${LIME}"/>`) },

  { name:'Open Book',  svg: face(SKY,
    `<path d="M12 22h17v24H12z" fill="${DARK}"/><path d="M35 22h17v24H35z" fill="${DARK}"/>
     <rect x="29" y="20" width="6" height="28" fill="${LIME}"/>
     <path d="M16 28h10M16 34h10M39 28h10M39 34h10" stroke="${SKY}" stroke-width="2.3" stroke-linecap="round"/>`) },

  { name:'Laptop',     svg: face(PINK,
    `<rect x="15" y="20" width="34" height="22" rx="3" fill="${DARK}"/>
     <rect x="19" y="24" width="26" height="14" fill="${SKY}"/>
     <rect x="11" y="43" width="42" height="5" rx="2.5" fill="${LIME}"/>`) },

  { name:'Code',       svg: face(NAVY,
    `<path d="M24 22 L13 32 L24 42" stroke="${LIME}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M40 22 L51 32 L40 42" stroke="${LIME}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="M35 18 L29 46" stroke="${SKY}" stroke-width="4" stroke-linecap="round"/>`) },

  { name:'Flask',      svg: face(LIME,
    `<path d="M27 14h10v13l11 20a4 4 0 0 1-3.5 6H19.5a4 4 0 0 1-3.5-6l11-20z" fill="${DARK}"/>
     <path d="M22 40h20l5 8a2.4 2.4 0 0 1-2 3.6H19a2.4 2.4 0 0 1-2-3.6z" fill="${PINK}"/>
     <rect x="24" y="11" width="16" height="4.6" rx="2.3" fill="${NAVY}"/>`) },

  { name:'Atom',       svg: face(DARK,
    `<ellipse cx="32" cy="32" rx="25" ry="10" stroke="${SKY}" stroke-width="3" fill="none"/>
     <ellipse cx="32" cy="32" rx="25" ry="10" stroke="${LIME}" stroke-width="3" fill="none" transform="rotate(60 32 32)"/>
     <ellipse cx="32" cy="32" rx="25" ry="10" stroke="${PINK}" stroke-width="3" fill="none" transform="rotate(120 32 32)"/>
     <circle cx="32" cy="32" r="6" fill="${LIME}"/>`) },

  { name:'Rocket',     svg: face(SKY,
    `<path d="M32 10c8 7 11 16 11 25l-11 6-11-6c0-9 3-18 11-25z" fill="${DARK}"/>
     <circle cx="32" cy="27" r="5" fill="${LIME}"/>
     <path d="M21 33l-6 11 10-4zM43 33l6 11-10-4z" fill="${PINK}"/>
     <path d="M28 44h8l-4 9z" fill="${LIME}"/>`) },

  { name:'Lightbulb',  svg: face(NAVY,
    `<path d="M32 11c-9 0-15 6.5-15 14.5 0 6 4 9.5 6 13h18c2-3.5 6-7 6-13C47 17.5 41 11 32 11z" fill="${LIME}"/>
     <rect x="24" y="41" width="16" height="4.4" rx="2.2" fill="${DARK}"/>
     <rect x="26" y="47" width="12" height="4.4" rx="2.2" fill="${DARK}"/>
     <path d="M32 20v11" stroke="${NAVY}" stroke-width="3" stroke-linecap="round"/>`) },

  { name:'Gear',       svg: face(PINK,
    `<path d="M32 12l4.4 5.2 6.6-1.8 1.4 6.7 6.4 2.3-2.8 6.2 4.2 5.4-5.4 4.2 1 6.7-6.8.5-3.3 6-6-3.2-6 3.2-3.3-6-6.8-.5 1-6.7-5.4-4.2 4.2-5.4-2.8-6.2 6.4-2.3 1.4-6.7 6.6 1.8z" fill="${DARK}"/>
     <circle cx="32" cy="32" r="9" fill="${LIME}"/>`) },

  { name:'Grad Cap',   svg: face(LIME,
    `<path d="M32 15 56 26 32 37 8 26z" fill="${NAVY}"/>
     <path d="M18 31v11c0 4 6.5 7 14 7s14-3 14-7V31l-14 6.4z" fill="${DARK}"/>
     <path d="M53 27v14" stroke="${PINK}" stroke-width="3" stroke-linecap="round"/>
     <circle cx="53" cy="43" r="3.6" fill="${PINK}"/>`) },

  { name:'Compass',    svg: face(DARK,
    `<circle cx="32" cy="32" r="22" fill="${NAVY}" stroke="${SKY}" stroke-width="3"/>
     <path d="M41 23 27 29l-4 14 14-6z" fill="${LIME}"/>
     <circle cx="32" cy="32" r="3.6" fill="${PINK}"/>`) },

  { name:'Network',    svg: face(SKY,
    `<circle cx="32" cy="16" r="6" fill="${DARK}"/><circle cx="16" cy="45" r="6" fill="${DARK}"/>
     <circle cx="48" cy="45" r="6" fill="${DARK}"/><circle cx="32" cy="34" r="6.6" fill="${NAVY}"/>
     <path d="M32 22v6M28 38l-8 3M36 38l8 3" stroke="${LIME}" stroke-width="3" stroke-linecap="round"/>`) },
];

export const avatarSvg = i => AVATARS[(i || 0) % AVATARS.length].svg;
export const avatarUrl = i =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(avatarSvg(i));
export const avatarName = i => AVATARS[(i || 0) % AVATARS.length].name;
