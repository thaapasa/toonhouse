// The piece settings and the options that saved cartoons can refer to, by the
// id of the character. See "Cartoon format versions" in ARCHITECTURE.md.
export const pieceIds: Record<string, Record<string, string[]>> = {
  'fantasy/dwarf': {
    head: ['proud', 'helmeted', 'classic'],
  },
  'fantasy/elf': {
    head: ['ranger', 'classic'],
  },
  'fantasy/explorer': {
    head: ['friendly', 'classic'],
  },
  'fantasy/halfling': {
    head: ['curious', 'classic'],
  },
  'fantasy/knight': {
    head: ['seasoned', 'classic'],
  },
  'fantasy/mage': {
    head: ['wise', 'classic'],
  },
};
