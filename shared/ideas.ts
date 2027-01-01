import { MENU } from './menu.ts'
import type { MenuDish } from './menu.ts'

/** Ready-made sets of dishes that go together and keep for two days. Each uses one cuisine, so one cook can make all of it. */
export interface Idea { key: string; name: string; about: string; cuisine: string; hours: number; dishes: MenuDish[] }
const LIST: [key: string, name: string, about: string, hours: number, dishes: string][] = [
  ['indian-family', 'Indian family dinner for two days', 'Two curries, a rice dish and a creamy lentil pot. All of it tastes better on the second day.', 3, 'butter-chicken chana-masala biryani dal'],
  ['indian-vegetarian', 'Vegetarian Indian week starter', 'Four dishes without meat, with plenty of beans, greens and paneer.', 3, 'paneer chana-masala aloo-gobi biryani'],
  ['taco-night', 'Taco night and tomorrow’s lunch', 'Tacos and guacamole tonight, beans and rice to take to work.', 2, 'tacos guacamole beans-rice'],
  ['mexican-feast', 'Mexican Sunday feast', 'Slow-cooked dishes for a full table, with leftovers on purpose.', 4, 'pozole enchiladas chicken-mole beans-rice guacamole tamales'],
  ['italian-comfort', 'Italian comfort food', 'A big lasagna, a pot of soup and a vegetable side.', 3, 'lasagna minestrone caponata bolognese'],
  ['caribbean', 'Caribbean flavors', 'Spicy chicken, rice and peas, and tender beef.', 3, 'jerk-chicken rice-peas ropa-vieja arroz-con-pollo'],
  ['american-classics', 'Classics the kids will eat', 'Macaroni and cheese, meatloaf and chili.', 2, 'mac-cheese meatloaf chili'],
  ['french-bistro', 'French bistro at home', 'A stew, a gratin, a quiche and a vegetable dish.', 3, 'boeuf-bourguignon gratin ratatouille quiche'],
  ['greek-table', 'A Greek table to share', 'Moussaka, spinach pie, stuffed vegetables and a fresh salad.', 3, 'moussaka spanakopita gemista greek-salad'],
  ['mezze', 'Middle Eastern small plates', 'Lots of little dishes for lunches and snacks.', 3, 'hummus falafel tabbouleh kebab'],
  ['west-african', 'West African favorites', 'Jollof rice, peanut stew and sweet fried plantains.', 2, 'jollof peanut-stew plantains'],
  ['chinese-takeout', 'Better than takeout', 'Fried rice, kung pao chicken and dumplings.', 2, 'fried-rice kung-pao dumplings'],
  ['japanese-bowls', 'Japanese bowls for two days', 'Curry, salmon, beef and a light soup, all good over rice.', 3, 'curry-rice teriyaki gyudon miso-soup'],
  ['korean-table', 'A Korean family table', 'Sweet beef, glass noodles and a warming stew.', 3, 'bulgogi japchae kimchi-stew pajeon'],
  ['thai-curries', 'Thai curries and noodles', 'Two curries to reheat, with noodles for tonight.', 2, 'green-curry massaman pad-thai'],
  ['vietnamese-fresh', 'Fresh and light Vietnamese', 'A pot of pho, summer rolls and grilled pork with herbs.', 3, 'pho summer-rolls bun-cha bo-kho'],
]
export const IDEAS: Idea[] = LIST.map(([key, name, about, hours, keys]) => {
  const dishes = keys.split(' ').map(k => MENU.find(d => d.key === k)!)
  return { key, name, about, hours, dishes, cuisine: dishes[0]!.cuisine }
})
/** The same dishes on one cook's menu, or null when the cook can't make them all. A cook's own version of a dish counts. */
export function ideaOn(menu: MenuDish[], x: Idea | undefined): string[] | null {
  const keys = x?.dishes.map(d => menu.find(m => m.key === d.key || m.name.toLowerCase() === d.name.toLowerCase())?.key)
  return keys?.every(k => k !== undefined) ? keys as string[] : null
}
