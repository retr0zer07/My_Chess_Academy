const FEMININE = new Set(['dama', 'torre', 'pieza'])

export function thePiece(name: string): string {
  return `${FEMININE.has(name) ? 'la' : 'el'} ${name}`
}

export function aPiece(name: string): string {
  return `${FEMININE.has(name) ? 'una' : 'un'} ${name}`
}

export function ofPiece(name: string): string {
  return FEMININE.has(name) ? `de la ${name}` : `del ${name}`
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
