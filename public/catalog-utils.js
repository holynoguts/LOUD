export function genreGroup(genre) {
  const value = String(genre || '').toLowerCase();

  if (/rock|indie|metal|punk|рок|метал/.test(value)) {
    return 'rock';
  }
  if (/rap|hip[- ]?hop|trap|рэп|хип[- ]?хоп|трэп/.test(value)) {
    return 'hip-hop';
  }
  if (/electro|techno|house|ambient|experimental|noise|hyperpop|электрон/.test(value)) {
    return 'electronic';
  }
  if (/pop|поп/.test(value)) {
    return 'pop';
  }

  return 'other';
}

export function mergeCatalog(events) {
  const unique = new Map();

  for (const event of events) {
    if (!event || !Number.isSafeInteger(event.id) || event.id < 1) {
      continue;
    }
    unique.set(event.id, event);
  }

  return [...unique.values()].sort((a, b) => a.id - b.id);
}
