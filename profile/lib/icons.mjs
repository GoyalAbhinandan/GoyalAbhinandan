import * as brands from 'simple-icons';
import { round } from './svg.mjs';

// Generic 24x24 line icons, used where simple-icons has no logo. None reproduce a vendor mark.
const LINE = {
  server: '<rect x="4" y="3.5" width="16" height="7.5" rx="1.5"/><rect x="4" y="13" width="16" height="7.5" rx="1.5"/><path d="M7.5 7.25h.01M7.5 16.75h.01M11.5 7.25H17M11.5 16.75H17"/>',
  servers: '<rect x="3" y="8" width="13" height="13" rx="1.5"/><path d="M7.5 8V4.5A1.5 1.5 0 0 1 9 3h10.5A1.5 1.5 0 0 1 21 4.5V15a1.5 1.5 0 0 1-1.5 1.5H16M6.5 12.5h6M6.5 16.5h6"/>',
  network: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2.5" y="16" width="6" height="5" rx="1"/><rect x="15.5" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5.5 16v-4h13v4"/>',
  storage: '<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8v-13M4 12c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8"/>',
  webapp: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h.01M8.5 6.5h.01M9.5 12.5l-2 2 2 2M14.5 12.5l2 2-2 2"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  rack: '<rect x="6" y="2.5" width="12" height="19" rx="1.5"/><path d="M9 6.5h6M9 10h6M9 13.5h6M12 18h.01"/>',
  chart: '<path d="M4 4v16h16M8.5 16v-4M12.5 16V8M16.5 16v-6"/>',
  query: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5M7.5 12.5v-2M10.5 12.5v-5M13.5 12.5v-3"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3.5 3L7 15M13 15h4"/>',
  console: '<path d="M7 19h10a4 4 0 0 0 .6-7.95 5.5 5.5 0 0 0-10.7-1.3A4.7 4.7 0 0 0 7 19z"/><path d="M9 12.5l2 1.75-2 1.75M13 16h2.5"/>',
  pipeline: '<rect x="2.5" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><rect x="16.5" y="9.5" width="5" height="5" rx="1"/><path d="M7.5 12h2M14.5 12h2M5 9.5V5.5h14v4M19 14.5v4H5"/>',
  code: '<path d="M8.5 7l-5 5 5 5M15.5 7l5 5-5 5M13.5 5l-3 14"/>',
  container: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5l9 4.5 9-4.5M12 12v9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  profile: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2.3"/><path d="M5.5 16.5c.5-1.9 1.9-3 3.5-3s3 1.1 3.5 3M14.5 9.5h3.5M14.5 13h3.5"/>',
  book: '<path d="M12 6.5C10 5 7.5 4.5 3.5 4.5v13c4 0 6.5.5 8.5 2 2-1.5 4.5-2 8.5-2v-13c-4 0-6.5.5-8.5 2zM12 6.5v13"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
  pin: '<path d="M12 21.5s-7-5.8-7-11.5a7 7 0 0 1 14 0c0 5.7-7 11.5-7 11.5z"/><rect x="9.5" y="7.5" width="5" height="5" rx="1.2"/>',
  pillars: '<path d="M2.5 8 12 3l9.5 5zM4.5 10.5V18M8.25 10.5V18M12 10.5V18M15.75 10.5V18M19.5 10.5V18M2.5 21h19"/>',
  'landing-zone': '<rect x="4" y="3" width="6.5" height="6" rx="1"/><rect x="13.5" y="3" width="6.5" height="6" rx="1"/><path d="M7.25 9v3.5h9.5V9M12 12.5V16"/><rect x="3" y="16" width="18" height="5" rx="1"/>',
  migrate: '<path d="M11 11.5h7a2.9 2.9 0 0 0 .3-5.8 4.4 4.4 0 0 0-8.4-1.2 3.6 3.6 0 0 0 1.1 7z"/><rect x="3" y="14.5" width="6.5" height="6.5" rx="1"/><path d="M9.5 18H15v-4M13 16l2-2 2 2"/>',
  vm: '<rect x="2.5" y="3.5" width="19" height="13" rx="1.5"/><rect x="8.5" y="6.5" width="7" height="7" rx="1"/><path d="M8 20.5h8M12 16.5v4"/>',
  route: '<rect x="2" y="8.5" width="4.5" height="7" rx="1"/><rect x="17.5" y="8.5" width="4.5" height="7" rx="1"/><path d="M6.5 10.5h11L14.5 8M17.5 13.5h-11L9.5 16"/>',
  recovery: '<path d="M19.5 9A8 8 0 0 0 5.2 7.4M4.5 15a8 8 0 0 0 14.3 1.6M5 3.5v4h4M19 20.5v-4h-4"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>',
  api: '<path d="M8 3.5c-2 0-2.5 1-2.5 3v3c0 1.4-.9 2.5-2.5 2.5 1.6 0 2.5 1.1 2.5 2.5v3c0 2 .5 3 2.5 3M16 3.5c2 0 2.5 1 2.5 3v3c0 1.4.9 2.5 2.5 2.5-1.6 0-2.5 1.1-2.5 2.5v3c0 2-.5 3-2.5 3M9 12h.01M12 12h.01M15 12h.01"/>',
  sql: '<ellipse cx="10" cy="5.5" rx="7" ry="2.5"/><path d="M3 5.5v12c0 1.2 2.4 2.2 5.5 2.4M3 11.5c0 1.2 2.4 2.2 5.5 2.4M17 5.5v3.5"/><rect x="11.5" y="12" width="10" height="9" rx="1"/><path d="M11.5 15h10M15.5 15v6"/>',
  factory: '<path d="M3 21V9l6 3.5V9l6 3.5V4h5v17zM7 17h1.5M11.5 17H13M16.5 17H18"/>',
  spark: '<path d="M10.5 4c.8 4.3 2.7 6.2 7 7-4.3.8-6.2 2.7-7 7-.8-4.3-2.7-6.2-7-7 4.3-.8 6.2-2.7 7-7z"/><rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="17.5" y="2.5" width="3" height="3" rx=".7"/>',
  identity: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9.5 5V3h5v2"/><rect x="10" y="9" width="4" height="4" rx="1"/><path d="M8 17.5c.6-1.7 2.1-2.5 4-2.5s3.4.8 4 2.5"/>',
};

export function icon(name, { x, y, size, color, warn = () => {} }) {
  const transform = `translate(${round(x)} ${round(y)}) scale(${round(size / 24)})`;
  if (name?.startsWith('si:')) {
    const slug = name.slice(3);
    const brand = brands[`si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`];
    if (brand) return `<g transform="${transform}"><path d="${brand.path}" fill="${color}"/></g>`;
    warn(`simple-icons has no "${slug}" logo; drawing a generic icon instead`);
  } else if (name && !LINE[name]) {
    warn(`unknown icon "${name}"; drawing a generic icon instead`);
  }
  const body = LINE[name] ?? LINE.terminal;
  return `<g transform="${transform}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}
