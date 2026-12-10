export function loadTextFile(file: File | undefined, onLoad: (text: string) => void, onError: () => void) {
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => onLoad(String(reader.result ?? ''))
  reader.onerror = onError
  reader.readAsText(file)
}
