// Migrate a known starter collection once. Previous IDs include removed items,
// so somebody's earlier deletions are respected even on the first upgrade.
export function mergeEdition(current, source) {
  if (
    !source?.localEdition ||
    current.localEdition ||
    !current.sourceCaption ||
    current.sourceCaption !== source.priorCaption ||
    !Array.isArray(source.previousIds)
  )
    return current
  const previous = new Set(source.previousIds)
  const unseen = (items, row) => !previous.has(row.id) && !items.some((x) => x.id === row.id)
  const next = { ...current, sourceCaption: source.sourceCaption, localEdition: source.localEdition }
  const additions = source.decks.filter(
    (s) => unseen(current.decks, s) && !current.decks.some((d) => d.title === s.title),
  )
  return { ...next, decks: [...current.decks, ...additions] }
}
