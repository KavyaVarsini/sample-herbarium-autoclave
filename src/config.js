/**
 * Central configuration for the Herbarium Autoclave conservatory.
 * Coordinates are defined in a virtual 1280x720 design space and scaled cleanly
 * to any viewport while keeping the entire game single-screen.
 */

export const WORLD = {
  width: 1280,
  height: 720,
};

export const PALETTE = {
  skyTop: '#24423b',
  skyMid: '#376256',
  skyBottom: '#1c332d',
  glassTint: 'rgba(195, 232, 218, 0.08)',
  ironwork: '#162621',
  ironHighlight: '#35564b',
  stoneTop: '#2a332d',
  stoneFront: '#1b221e',
  stoneEdge: '#435249',
  brassDark: '#7a5d28',
  brassMid: '#b78f44',
  brassLight: '#e7ca84',
  verdigris: '#4d9a86',
  parchment: '#f0e8d5',
  danger: '#d46a5e',
  active: '#f2b45c',
  clean: '#76d49f',
};

export const SPECIMENS = [
  {
    id: 'fern',
    name: 'Silver Fern',
    color: '#5ec78f',
    accent: '#2f7a53',
    targetTemp: 121,
    cycleDuration: 4.0,
    safeMinKpa: 130,
    safeMaxKpa: 165,
  },
  {
    id: 'orchid',
    name: 'Glass Orchid',
    color: '#d998c9',
    accent: '#8a4c7a',
    targetTemp: 118,
    cycleDuration: 4.5,
    safeMinKpa: 120,
    safeMaxKpa: 150,
  },
  {
    id: 'moss',
    name: 'Amber Moss',
    color: '#a8cf63',
    accent: '#5d7c2b',
    targetTemp: 121,
    cycleDuration: 3.5,
    safeMinKpa: 140,
    safeMaxKpa: 180,
  },
  {
    id: 'spore',
    name: 'Mist Cap',
    color: '#7cc6c2',
    accent: '#3b7a77',
    targetTemp: 125,
    cycleDuration: 5.0,
    safeMinKpa: 160,
    safeMaxKpa: 200,
  },
];

export const LAYOUT = {
  benchY: 455,
  chamberSlots: [
    { id: 'chamber-1', label: 'Autoclave A', x: 250, y: 270, w: 230, h: 205 },
    { id: 'chamber-2', label: 'Autoclave B', x: 525, y: 270, w: 230, h: 205 },
    { id: 'chamber-3', label: 'Autoclave C', x: 800, y: 270, w: 230, h: 205 },
  ],
  intakeSlots: [
    { x: 185, y: 540, w: 155, h: 92 },
    { x: 370, y: 540, w: 155, h: 92 },
    { x: 555, y: 540, w: 155, h: 92 },
    { x: 740, y: 540, w: 155, h: 92 },
  ],
  archiveShelf: {
    x: 945,
    y: 520,
    w: 225,
    h: 120,
    label: 'Archive Shelf',
  },
};
