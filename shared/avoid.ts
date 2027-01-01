/**
 * Warns when a dish may contain something the client avoids. It compares words, so it can miss things:
 * a missing warning never means that a dish is safe, and every screen that uses this says so (AVOID_NOTE).
 * When in doubt it warns, because a needless look at a label costs little.
 */
export const AVOID_NOTE = 'This check only knows common words, and can miss things. No warning doesn’t mean a dish is safe. Oil, stock, spices and ready-made sauces can hide allergens, so read every label and ask about every dish.'

export interface Avoiding { allergens: string[]; avoid: string }
export interface Found { what: string; from: string[] }

/** What tends to be in foods with these words in their name. The first group are the nine allergens in index.ts. */
const IN: Record<string, string> = {
  Milk: 'milk|buttermilk|butter|ghee|cream|creamy|creme|cheese\\w*|cheddar|mozzarella|parmesan|feta|gruyere|paneer|ricotta|mascarpone|halloumi|gouda|brie|provolone|parmigiana|queso|cotija|yogh?urt|kefir|whey|casein|custard|ice cream|dairy|bechamel|alfredo|carbonara|gratin|quiche|pizza|lasagna|moussaka|tiramisu|cake|cookies?|brownies?|biscuits?|pancakes?|waffles?|crepes?|pudding|chocolate|margarine|pesto|ranch|caesar|korma|tikka masala|makhani|naan|lassi|tzatziki|risotto|mash|mashed|chowder|pie|crust|roux|breadcrumbs?|panko|bread|buns?|brioche|croissants?|sausages?|hot dogs?|stock|broth|bouillon',
  Eggs: 'eggs?|mayo|mayonnaise|aioli|meringue|custard|quiche|omelet(te)?s?|frittata|carbonara|shakshuka|tortilla espanola|hollandaise|egg noodles?|ramen|fresh pasta|gnocchi|cake|cookies?|brownies?|pancakes?|waffles?|crepes?|brioche|meatloaf|meatballs?|tempura|tiramisu|caesar|ranch|fish cakes?|wrappers?|okonomiyaki|surimi|pudding|ice cream|marshmallows?',
  Fish: '(?!shell|craw|cray)\\w*fish|salmon|tuna|cod|tilapia|halibut|haddock|trout|snapper|bass|mackerel|sardines?|anchov(y|ies)|herring|pollock|sole|flounder|mahi|branzino|eel|roe|caviar|bonito|dashi|miso soup|surimi|imitation crab|worcestershire|caesar|nuoc cham|nam pla|kimchi|curry paste|puttanesca|sushi|poke|ceviche|seafood|paella|yakisoba sauce|okonomiyaki sauce|xo sauce',
  Shellfish: 'shellfish|shrimps?|prawns?|crabs?|lobsters?|crawfish|crayfish|langoustines?|clams?|mussels?|oysters?|scallops?|squid|calamari|octopus|cuttlefish|snails?|escargots?|seafood|paella|bouillabaisse|cioppino|gumbo|kimchi|curry paste|belacan|sambal|xo sauce|yakisoba sauce|okonomiyaki sauce|surimi|ceviche|sushi',
  'Tree nuts': 'nuts?|nutella|almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamias?|pine nuts?|chestnuts?|praline|marzipan|frangipane|amaretto|nougat|pesto|baklava|korma|romesco|granola|mole|coconuts?|chocolate',
  Peanuts: 'nuts?|peanuts?|groundnuts?|satay|pad thai|mole|massaman|kung pao|gado|granola|nougat|(frying|cooking|vegetable) oil|chocolate',
  Wheat: 'wheat|gluten|flour|pasta|spaghetti|macaroni|penne|fettuccine|linguine|lasagna|ravioli|noodles?|ramen|udon|soba|chow mein|lo mein|couscous|bulgur|semolina|farro|spelt|seitan|barley|rye|malt|beer|bread|breadcrumbs?|panko|baguettes?|buns?|rolls?|burgers?|sandwich(es)?|toast|croutons?|pita|naan|roti|chapati|paratha|tortillas?|burritos?|quesadillas?|enchiladas?|injera|filo|phyllo|pastry|pie|crust|pizza|dough|wrappers?|dumplings?|gyoza|samosas?|wontons?|potstickers?|cake|cakes|cookies?|brownies?|biscuits?|crackers?|pancakes?|waffles?|crepes?|croissants?|brioche|gnocchi|tempura|schnitzel|tonkatsu|breaded|battered|roux|gravy|bechamel|soy sauce|shoyu|teriyaki|hoisin|oyster sauce|yakisoba|okonomiyaki|chili bean paste|chili paste|gochujang|miso|sausages?|meatballs?|meatloaf|fish cakes?|rice cakes?|surimi|stock|broth|bouillon|tabbouleh|mole|pot pie|baklava|tiramisu',
  Soy: 'soy|soya|soybeans?|tofu|edamame|tempeh|miso|natto|tamari|shoyu|teriyaki|hoisin|ponzu|oyster sauce|yakisoba|okonomiyaki|chili bean paste|doubanjiang|black bean sauce|chili paste|gochujang|ssamjang|bulgogi|bean sprouts?|mapo|kung pao|ramen|dumplings?|stir.?fry|lo mein|chow mein|mayo|mayonnaise|margarine|roux|lecithin|chocolate|(frying|cooking|vegetable) oil|sausages?|hot dogs?|breadcrumbs?|panko|bread|buns?|crust|wrappers?|fish cakes?|surimi|stock|broth|bouillon|worcestershire|veggie burgers?|textured vegetable protein',
  Sesame: 'sesame|tahini|hummus|halva|halvah|benne|gomasio|furikake|zaatar|za atar|dukkah|falafel|everything bagels?|bagels?|buns?|bread|breadcrumbs?|panko|hoisin|bulgogi|japchae|bibimbap|kimbap|gochujang|ssamjang|mole|baba gano\\w+',
  Pork: 'pork|bacon|ham|prosciutto|pancetta|chorizo|sausages?|pepperoni|salami|lard|carnitas|gelatin|hot dogs?|tonkatsu',
  Beef: 'beef|oxtail|steak|brisket|veal|bolognese|ground meat|meatloaf|meatballs?|burgers?|hot dogs?|gelatin|sausages?',
  Meat: 'meat|pork|bacon|ham|prosciutto|pancetta|chorizo|sausages?|pepperoni|salami|lard|gelatin|beef|oxtail|steak|brisket|veal|meatloaf|meatballs?|burgers?|hot dogs?|lamb|goat|mutton|duck|turkey|chicken|bones|(?!shell)\\w*fish( sauce)?|salmon|tuna|cod|anchov(y|ies)|dashi|shrimps?|prawns?|crabs?|clams?|lobsters?|chicken stock|beef stock',
  Alcohol: 'alcohol|wine|beer|mirin|sake|rum|brandy|cognac|vodka|whisk(e)?y|bourbon|sherry|marsala|liqueur|vin|vanilla extract|tiramisu',
}
/** What people write in their own words, and what it means. */
const SAID: [string, string[]][] = [
  ['milk|dairy|lactose|cheese|butter|cream', ['Milk']], ['eggs?', ['Eggs']], ['fish|salmon|tuna|cod', ['Fish']],
  ['shellfish|shrimps?|prawns?|crabs?|lobsters?|clams?|mussels?|oysters?|scallops?|crustaceans?', ['Shellfish']], ['seafood', ['Fish', 'Shellfish']],
  ['nuts?', ['Tree nuts', 'Peanuts']], ['almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamias?', ['Tree nuts']], ['peanuts?|groundnuts?', ['Peanuts']],
  ['wheat|gluten|celiac|coeliac', ['Wheat']], ['soy|soya|soybeans?|tofu', ['Soy']], ['sesame|tahini', ['Sesame']],
  ['pork|halal|ham|bacon', ['Pork']], ['halal|alcohol|wine|beer', ['Alcohol']], ['kosher', ['Pork', 'Shellfish']], ['beef', ['Beef']],
  ['meat|vegetarian|vegan', ['Meat']], ['vegan', ['Milk', 'Eggs']],
]
/** Words that say nothing about which food someone means. */
const FILLER = new Set('no not any all and or the a an to of for with in on at is are be very please avoid allergy allergies allergic intolerance intolerant intolerances sensitive sensitivity severe mild free food foods anything everything something dish dishes product products ingredient ingredients contain contains containing we i my our he she they us me it its eat eats eating dont don t s cant can like likes too much many also especially only but one two kids kid child children son daughter husband wife partner family raw fresh cooked fried dried canned red green black white yellow sweet hot spicy whole ground large small bell extra other than except none nothing diet based some few sauce paste oil juice made from our has have had do does doesnt doesn'.split(' '))

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim()
/** Names that hold another food's word without that food in them. */
const real = (s: string) => plain(s)
  .replace(/\bcoconut (milk|cream|butter|oil|flour)\b/g, 'coconut').replace(/\b(peanut|almond|cashew|nut) (butter|milk|flour)\b/g, '$1').replace(/\b(oat|rice|soy) milk\b/g, '$1')
  .replace(/\bbutter (beans?|lettuce)\b/g, 'beans').replace(/\bpalm nut( cream)?\b/g, 'palm').replace(/\bcream of tartar\b/g, '')
  .replace(/\b(corn|rice|cassava|plantain|chickpea|gram|potato|tapioca|masa|teff) flour\b/g, '$1').replace(/\b(sushi|risotto) rice\b/g, 'rice').replace(/\b(rice|glass|sweet potato|shirataki|zucchini) noodles?\b/g, '$1')
  .replace(/\bcorn tortillas?\b/g, 'corn').replace(/\bsummer rolls?\b/g, 'summer')
const has = (text: string, words: string) => new RegExp(`\\b(${words})\\b`).test(text)
/** One form for "berry" and "berries", "chili" and "chilies", "tomato" and "tomatoes". */
const stem = (w: string) => w.replace(/ies$/, 'y').replace(/(o|sh|ch|x|ss)es$/, '$1').replace(/([^s])s$/, '$1').replace(/y$/, 'i')

/** Which of these foods may contain something this person avoids. */
export function mayContain(foods: string[], who: Avoiding): Found[] {
  const said = plain(who.avoid), kinds = new Set(who.allergens), known = new Set<string>()
  for (const [words, mean] of SAID) if (has(said, words)) for (const k of mean) kinds.add(k)
  for (const w of said.split(' ')) if (w.length > 2 && !FILLER.has(w) && !SAID.some(([words]) => has(w, words))) known.add(w)
  const found = (what: string, hit: (food: string) => boolean): Found[] => { const from = foods.filter(f => hit(real(f))); return from.length ? [{ what, from }] : [] }
  return [...[...kinds].flatMap(k => found(k.toLowerCase(), f => IN[k] !== undefined && has(f, IN[k]))),
    ...[...known].flatMap(w => found(w, f => f.split(' ').some(x => stem(x) === stem(w) || (w.length > 3 && stem(x).startsWith(stem(w))))))]
}

const listed = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)
/** What to say about one dish, or an empty text. A dish without ingredients can't be checked, and that is said too. */
export function dishWarning(d: { name: string; ingredients: string[] }, who: Avoiding): string {
  if (!who.allergens.length && !who.avoid.trim()) return ''
  const hit = mayContain([...d.ingredients, d.name], who)
  const from = [...new Set(hit.flatMap(h => h.from))].filter(f => f !== d.name)
  const bare = d.ingredients.length ? '' : `${d.name} has no ingredients listed, so we can’t check it.`
  return [hit.length ? `${d.name} may contain ${listed(hit.map(h => h.what))}${from.length ? `. Look at: ${listed(from.map(f => f.toLowerCase()))}` : ''}.` : '', bare].filter(Boolean).join(' ')
}
/** The same in a few words, for a tile or a line on a list. */
export const shortWarning = (foods: string[], who: Avoiding) => { const hit = mayContain(foods, who); return hit.length ? `May contain ${listed(hit.map(h => h.what))}` : '' }
/** Everything to look at in a whole plan: its dishes, then ingredients that someone added by hand. */
export function planWarnings(b: Avoiding & { dishes: { name: string; ingredients: string[] }[]; items: { kind: string; name: string }[] }): string[] {
  const inDishes = new Set(b.dishes.flatMap(d => d.ingredients.map(plain)))
  return [...b.dishes.map(d => dishWarning(d, b)), ...b.items.filter(i => i.kind === 'ingredient' && !inDishes.has(plain(i.name))).map(i => { const t = shortWarning([i.name], b); return t && `${i.name}: ${t.toLowerCase()}.` })].filter(Boolean)
}
