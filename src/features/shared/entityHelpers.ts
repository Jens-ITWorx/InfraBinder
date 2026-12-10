export function upsertById<T extends { id: string }>(items: T[], item: T) {
  return items.some((current) => current.id === item.id)
    ? items.map((current) => current.id === item.id ? item : current)
    : [item, ...items]
}

export function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function archiveById<T extends { id: string }>(items: T[], id: string, archivedAt = new Date().toISOString()) {
  return items.map((item) => item.id === id ? { ...item, archivedAt, updatedAt: archivedAt } : item)
}

export function deleteById<T extends { id: string }>(items: T[], id: string) {
  return items.filter((item) => item.id !== id)
}
