/** A new record may start with a link only when there is nothing to choose. */
export const onlyId = (items: Array<{ id: string }>) => items.length === 1 ? items[0].id : ''
