import { MENU } from './menu.ts'

const set = (keys: string) => new Set(keys.split(' '))
const COLD = set('guacamole greek-salad hummus tabbouleh summer-rolls papaya-salad onigiri kimbap dolma caponata')
const POT = set('pozole oxtail chili gumbo clam-chowder minestrone boeuf-bourguignon onion-soup coq-au-vin cassoulet peanut-stew fufu light-soup corn-soup miso-soup kimchi-stew tom-yum pho bo-kho dal chana-masala butter-chicken tikka-masala green-curry massaman curry-rice')
const CRISP = set('fried-chicken pot-pie lasagna parmigiana quiche gratin moussaka spanakopita falafel samosa spring-rolls tonkatsu mac-cheese meatloaf jerk-chicken enchiladas chiles-rellenos pajeon okonomiyaki')
/**
 * How to warm a dish up again. 165°F, and boiling for soups and stews, is the advice of the US Department of Agriculture for leftovers.
 * The oven times are a starting point. The thermometer decides.
 */
export function reheating(key: string | null, name: string): string {
  const k = key?.startsWith('own-') || !key ? MENU.find(d => d.name.toLowerCase() === name.toLowerCase())?.key ?? '' : key
  if (COLD.has(k)) return 'Serve it cold, straight from the fridge. Don’t leave it out for more than 2 hours.'
  if (POT.has(k)) return 'Warm it in a pot and stir until it boils. Take only what you will eat now.'
  if (CRISP.has(k)) return 'Oven at 375°F, covered, for about 20 minutes. Uncover for the last 5. The middle has to reach 165°F.'
  return 'Cover it and microwave until it steams, and stir halfway. Or warm it in a pan. The middle has to reach 165°F.'
}
