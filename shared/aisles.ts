/**
 * Sorts a shopping list the way a store is laid out, so that nobody walks back and forth.
 * It is a word list: the first line with a matching word wins, and anything unknown goes last, where people see it.
 */
export const AISLES = ['Fruit and vegetables', 'Meat and fish', 'Milk, cheese and eggs', 'Bread and bakery', 'Frozen', 'Cans, jars and sauces', 'Rice, pasta, beans and baking', 'Herbs and spices', 'International foods', 'Other'] as const
export type Aisle = (typeof AISLES)[number]
const WORDS: [Aisle, string][] = [
  ['International foods', 'masa harina|corn husk|hominy|mole paste|curry paste|curry roux|miso|dashi|mirin|kimchi|seaweed|rice paper|sweet potato noodle|rice noodle|rice cake|fish cake|dumpling wrapper|palm nut|cassava flour|plantain flour|injera|ackee|chili bean paste|okonomiyaki|yakisoba|pickled radish|grape leaves|tahini|salt cod|panko|star anise|garam masala|fish sauce|sesame oil|dried chilies'],
  ['Cans, jars and sauces', 'canned|stock|broth|coconut milk|soy sauce|ketchup|mayonnaise|vinegar|olives|capers|peanut butter|chili paste|hot sauce|wine|frying oil|cooking oil|olive oil|honey|jam|mustard'],
  ['Frozen', 'frozen|filo|ice cream'],
  ['Herbs and spices', 'allspice|chili powder|chili flakes|cumin|turmeric|oregano|paprika|cinnamon|sesame seed|black pepper|peppercorn|salt'],
  ['Rice, pasta, beans and baking', 'rice|pasta|noodle|macaroni|lasagna|lentil|kidney bean|white bean|butter bean|black bean|chickpea|flour|cornstarch|sugar|bulgur|breadcrumb|peanut|nuts|almond|cashew|taco shell|yeast|oats|couscous|quinoa|spaghetti'],
  ['Milk, cheese and eggs', 'milk|butter|cream|yogurt|cheese|cheddar|mozzarella|parmesan|feta|gruyère|paneer|egg$|eggs|pie crust|tofu'],
  ['Meat and fish', 'beef|pork|lamb|goat|chicken|turkey|duck|ground meat|steak|oxtail|bacon|sausage|ham|fish|salmon|shrimp|clam|cod|tuna|mussel|crab'],
  ['Bread and bakery', 'bread|baguette|tortilla|pita|buns|rolls|naan'],
  ['Fruit and vegetables', 'pepper|onion|scallion|tomato|potato|carrot|celery|cabbage|lettuce|spinach|greens|cucumber|zucchini|eggplant|mushroom|okra|radish|cauliflower|broccoli|corn|bean sprout|green bean|green pea|avocado|lime|lemon|pineapple|pear|apple|banana|mango|papaya|plantain|ginger|garlic|lemongrass|chilies|basil|cilantro|parsley|mint|dill|thyme|rosemary|herb|squash|pumpkin|kale|leek|beet'],
]
const RULES = WORDS.map(([aisle, words]) => [aisle, new RegExp(`\\b(${words})`, 'i')] as const)
export const aisleOf = (name: string): Aisle => RULES.find(([, r]) => r.test(name))?.[0] ?? 'Other'
/** The list in store order, without the aisles that have nothing in them. */
export const byAisle = <T extends { name: string }>(items: T[]): [Aisle, T[]][] => AISLES.map(a => [a, items.filter(i => aisleOf(i.name) === a)] as [Aisle, T[]]).filter(([, l]) => l.length)
