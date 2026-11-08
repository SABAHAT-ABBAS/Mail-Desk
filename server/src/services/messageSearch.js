export function buildMessageSearchCondition(search) {
  if (!search) return null

  const pattern = `%${search}%`
  return {
    sql: '(sender LIKE ? OR recipient LIKE ? OR subject LIKE ? OR preview LIKE ? OR body LIKE ?)',
    values: [pattern, pattern, pattern, pattern, pattern],
  }
}
