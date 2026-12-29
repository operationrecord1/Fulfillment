// Category is the existing spreadsheet column. Its value stays readable in CSV and Excel.
// A pipe separates complete labels, so e.g. "Health & Beauty" remains a single choice.
export const groups = {
  categories: ['Home', 'Kitchen', 'Garden', 'Tools', 'Automotive', 'Electronics', 'Fashion', 'Grocery', 'Pets', 'Baby', 'Office', 'Health & Beauty', 'Sports & Outdoors', 'Toys & Hobbies', 'Arts & Crafts', 'Books & Media', 'Other'],
  seasons: ['Spring', 'Summer', 'Fall', 'Winter'],
  occasions: [
    'Christmas',
    'Halloween',
    'Thanksgiving',
    'Easter',
    "Valentine's Day",
    'July 4',
    'New Year',
    "Mother's Day",
    "Father's Day",
    'Back to School',
    'Graduation',
    'Birthday',
    'Wedding',
    'Anniversary',
    'Concert',
    'Hanukkah',
    'Day of the Dead',
    'Party',
    'Retirement',
  ],
}
export const groupTitles = { categories: 'Products', seasons: 'Seasons', occasions: 'Occasions' }
export const groupKeys = Object.keys(groups)
export const groupFor = (label) => groups.seasons.includes(label)
  ? 'seasons' : groups.occasions.includes(label) ? 'occasions' : 'categories'
export const splitLabels = (s) => [...new Set(String(s || '').split(' | ').map((v) => v.trim()).filter(Boolean))]
export const joinLabels = (labels) => labels.join(' | ')
export const withoutCategories = ({ categories, seasons, occasions, match, ...rest }) => rest
export const selections = (f) => groupKeys.flatMap((key) => f[key] || [])

const key = (text) => text.trim().toLowerCase().replace(/['’]/g, '').replace(/\s+(?:and|&)\s+/g, ' ').replace(/\s+/g, ' ')
const aliases = new Map()
for (const name of Object.values(groups).flat()) {
  for (const alias of [name, ...name.split(' & ')]) aliases.set(key(alias), name)
}
for (const [alias, name] of Object.entries({
  toy: 'Toys & Hobbies', hobby: 'Toys & Hobbies', sport: 'Sports & Outdoors', outdoor: 'Sports & Outdoors',
  art: 'Arts & Crafts', craft: 'Arts & Crafts', book: 'Books & Media', groceries: 'Grocery', pet: 'Pets',
  tool: 'Tools', gardening: 'Garden', autumn: 'Fall', xmas: 'Christmas',
  '4th of july': 'July 4', 'july 4th': 'July 4', 'independence day': 'July 4',
  'valentines': "Valentine's Day", 'back-to-school': 'Back to School',
})) aliases.set(alias, name)

export function searchLabel(text, options) {
  if (!text) return ''
  const k = key(text)
  const exact = options.cat?.find((v) => key(v) === k)
  const alias = aliases.get(k)
  return exact || (alias && options.cat?.includes(alias) ? alias : '')
}
// Category searches can intersect an already-selected filter. Keep ASIN, URL and title search intact.
export function categoryQuery(filters, q, options) {
  const label = searchLabel(q, options)
  return label ? { q: '', filters: { ...filters, cat: label } } : { q, filters }
}

export function matchesCategories(row, f) {
  const names = row.labels
  return (!f.cat || row.cat === f.cat || names.includes(f.cat)) &&
    groupKeys.every((k) => !f[k] || (k === 'categories' && f.match === 'all'
      ? f[k].every((v) => names.includes(v)) : f[k].some((v) => names.includes(v))))
}

export function categoryOptions(products) {
  const counts = new Map()
  for (const item of products)
    for (const label of item.labels) counts.set(label, (counts.get(label) || 0) + 1)
  return { cat: [...counts.keys()].sort(), categoryCounts: Object.fromEntries(counts) }
}
