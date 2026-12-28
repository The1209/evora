export interface Tag {
  /** Nom sans préfixe d'espace de noms. */
  name: string;
  isClosing: boolean;
  isSelfClosing: boolean;
  /** Texte brut entre la balise précédente et celle-ci. */
  text: string;
  /** Contenu brut de la balise ; `readAttributes` ne le décode que si nécessaire. */
  source: string;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

export const decodeXml = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (match, decimal, hex, name) => {
    if (name) return ENTITIES[name as string] ?? match;
    const code = decimal ? Number(decimal) : parseInt(hex as string, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

export function readAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [, name, double, single] of source.matchAll(
    /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  )) {
    attributes[name!] = decodeXml(double ?? single ?? '');
  }
  return attributes;
}

/** Vrai si une valeur d'attribut est restée ouverte. Saute de guillemet en guillemet, par vitesse. */
function isInsideQuotes(buffer: string, start: number, end: number): boolean {
  const pattern = /["']/g;
  pattern.lastIndex = start;
  for (;;) {
    const match = pattern.exec(buffer);
    if (!match || match.index >= end) return false;
    const closing = buffer.indexOf(match[0], match.index + 1);
    if (closing === -1 || closing >= end) return true;
    pattern.lastIndex = closing + 1;
  }
}

/**
 * Parcourt un XML par morceaux, sans jamais le garder entier en mémoire : un export Apple Santé
 * dépasse souvent le gigaoctet. Aucune entité externe ni DTD n'est interprétée.
 */
export function createXmlScanner(onTag: (tag: Tag) => void) {
  const decoder = new TextDecoder();
  let buffer = '';
  return (chunk: Uint8Array, isFinal: boolean) => {
    buffer += decoder.decode(chunk, { stream: !isFinal });
    let position = 0;
    for (;;) {
      const start = buffer.indexOf('<', position);
      if (start === -1) break;
      if (buffer.length - start < 4) break;
      const isComment = buffer.startsWith('<!--', start);
      let end = isComment ? buffer.indexOf('-->', start) : buffer.indexOf('>', start);
      const isDeclaration = buffer[start + 1] === '!' || buffer[start + 1] === '?';
      while (end !== -1 && !isDeclaration && isInsideQuotes(buffer, start, end)) {
        end = buffer.indexOf('>', end + 1);
      }
      if (end === -1) break;
      if (!isDeclaration) {
        const isClosing = buffer[start + 1] === '/';
        const isSelfClosing = buffer[end - 1] === '/';
        const source = buffer.slice(start + (isClosing ? 2 : 1), isSelfClosing ? end - 1 : end);
        const name = /^[^\s/]+/.exec(source)?.[0] ?? '';
        onTag({
          name: name.slice(name.indexOf(':') + 1),
          isClosing,
          isSelfClosing,
          text: buffer.slice(position, start),
          source,
        });
      }
      position = isComment ? end + 3 : end + 1;
    }
    buffer = buffer.slice(position);
  };
}
