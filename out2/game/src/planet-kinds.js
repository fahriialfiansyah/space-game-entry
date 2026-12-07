// What each kind of world is: its colours from deep to high, whether a rover can land, and how it reads.

export const PLANET_KINDS = {
  rocky: { label: 'Rocky world', landable: true, palette: ['#3b2a22', '#6b4a36', '#9a7352', '#c9a27a', '#efd9b4'], glow: '#f3c08a', ground: ['#4a3426', '#7a5a40', '#a88462', '#d4b48c'] },
  ice: { label: 'Ice world', landable: true, palette: ['#20406a', '#4f86b8', '#8fc3e6', '#d4ecfa', '#ffffff'], glow: '#bfe6ff', ground: ['#5f86a8', '#8db6d4', '#c3e0f2', '#eef8ff'] },
  lava: { label: 'Molten world', landable: true, palette: ['#1a0a08', '#3d1610', '#6e2414', '#ff5a1f', '#ffd35c'], glow: '#ff7a3a', ground: ['#140c0c', '#2a1815', '#45271f', '#6a3a28'] },
  ocean: { label: 'Ocean world', landable: false, palette: ['#06204a', '#0c3f7a', '#1d6fae', '#5fd0c9', '#e9f6d8'], glow: '#7fd6ff' },
  gas: { label: 'Gas giant', landable: false, palette: ['#4a2a1e', '#8a5a3a', '#d09a62', '#f0cf98', '#fff1d6'], glow: '#ffd8a8' },
  violet: { label: 'Storm giant', landable: false, palette: ['#1c1440', '#3c2a80', '#6c52c8', '#a88cf0', '#e6dcff'], glow: '#b9a0ff' },
  crystal: { label: 'Crystal world', landable: true, palette: ['#10303a', '#1e6a72', '#3fb8b0', '#9ff5df', '#f0fff8'], glow: '#8ff8e6', ground: ['#173c44', '#2a7a7c', '#58c8bc', '#b8fff0'] },
  toxic: { label: 'Toxic world', landable: true, palette: ['#22300c', '#465c14', '#7f9a22', '#c8d84a', '#f4f6b0'], glow: '#d6f060', ground: ['#3a4a14', '#5e7420', '#93ad34', '#d0e070'] },
};

/** True for worlds big and soft enough to skim fuel from their upper atmosphere. */
export function canSkim(kind) {
  return kind === 'gas' || kind === 'violet';
}
