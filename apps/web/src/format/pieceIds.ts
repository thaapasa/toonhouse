// The piece settings and the options that saved cartoons can refer to, by the
// id of the character. See "Cartoon format versions" in ARCHITECTURE.md.
export const pieceIds: Record<string, Record<string, string[]>> = {
  'fantasy/mage': {
    head: ['wise', 'classic'],
  },
};
