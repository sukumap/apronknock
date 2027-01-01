import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STATES, VISIT_HOURS, addDays } from '@cook/shared'
import { hashPassword } from './auth.ts'
import { Db } from './db.ts'
import { savePhoto } from './photos.ts'

/** Made-up people for trying the app. The password is public, so this refuses to run on a live server. */
export const DEMO_PASSWORD = 'try-the-app-2027'
/** The photo is a file in app/assets/dishes. `was` is the name this dish had before the photos were added. */
/** Where each sample cook starts from, and how many miles they travel. */
const AREA: Record<string, [zip: string, radius: number]> = { rosa: ['48083', 25], imani: ['48334', 25], wei: ['48375', 20], arjun: ['48187', 30], elena: ['48009', 15], daniel: ['48104', 40] }
type D = [name: string, ingredients: string[], utensils: string[], photo: string, was?: string]
const COOKS: { name: string; email: string; city: string; cuisines: string[]; diets: string[]; rate: number; years: number; bio: string; travel: string; hours: string; dishes: D[] }[] = [
  { name: 'Rosa Marín', email: 'rosa@example.com', city: 'Troy', cuisines: ['Mexican', 'Caribbean'], diets: ['Gluten-free'], rate: 38, years: 9, travel: 'Troy, Royal Oak, Birmingham and nearby', hours: '100011010010101001101',
    bio: 'Tacos, baked dishes and rice that reheat well after a long day.', dishes: [
      ['Vegetable tacos', ['Taco shells', 'Bell peppers', 'Corn', 'Canned tomatoes'], [], 'tacos', 'Chicken tamale pie'],
      ['Red beans and rice', ['Kidney beans', 'Rice', 'Bell peppers'], [], 'beans-rice', 'Black beans and rice'],
      ['Chicken enchiladas', ['Tortillas', 'Chicken thighs', 'Cheddar', 'Canned tomatoes'], ['Baking dish'], 'enchiladas', 'Vegetable enchiladas']] },
  { name: 'Imani Kone', email: 'imani@example.com', city: 'Farmington Hills', cuisines: ['African', 'Caribbean'], diets: ['Halal', 'Dairy-free'], rate: 42, years: 12, travel: 'Farmington Hills, Southfield and Novi', hours: '011001000110101001110',
    bio: 'West African home cooking in family portions. Happy to turn the heat down.', dishes: [
      ['Peanut stew with fish', ['White fish', 'Peanut butter', 'Sweet potatoes', 'Canned tomatoes'], ['Large pot'], 'peanut-stew', 'Peanut chicken stew'],
      ['Jollof rice', ['Rice', 'Canned tomatoes', 'Bell peppers'], ['Large pot'], 'jollof'],
      ['Fried plantains', ['Ripe plantains', 'Cooking oil'], [], 'plantains', 'Braised greens']] },
  { name: 'Wei Lin', email: 'wei@example.com', city: 'Novi', cuisines: ['Chinese', 'Japanese', 'Thai'], diets: ['Vegetarian', 'Dairy-free'], rate: 40, years: 7, travel: 'Within 20 miles of Novi', hours: '110010011001010110001',
    bio: 'Weeknight noodles, tofu and soups. Spice level is up to you.', dishes: [
      ['Shrimp noodles', ['Egg noodles', 'Shrimp', 'Bean sprouts', 'Soy sauce'], ['Wok'], 'noodles', 'Sesame noodles'],
      ['Mapo tofu', ['Tofu', 'Ground pork', 'Chili bean paste', 'Green onions'], ['Wok'], 'tofu', 'Ginger tofu and broccoli'],
      ['Creamy corn soup', ['Corn', 'Milk', 'Butter', 'Bread'], ['Blender'], 'corn-soup', 'Chicken and corn soup']] },
  { name: 'Arjun Sethi', email: 'arjun@example.com', city: 'Canton', cuisines: ['Indian', 'Middle Eastern'], diets: ['Vegetarian', 'Vegan', 'Gluten-free'], rate: 36, years: 5, travel: 'Canton, Livonia, Plymouth and Ann Arbor', hours: '001110101010011001101',
    bio: 'Mostly vegetarian cooking. Dal and rice keep nicely for two days.', dishes: [
      ['Dal makhani', ['Black lentils', 'Kidney beans', 'Butter', 'Cream'], [], 'dal', 'Red lentil dal'],
      ['Spinach paneer', ['Spinach', 'Paneer', 'Onions', 'Garlic'], ['Blender'], 'paneer'],
      ['Vegetable biryani', ['Rice', 'Carrots', 'Green peas', 'Onions'], [], 'biryani', 'Vegetable pulao']] },
  { name: 'Elena Russo', email: 'elena@example.com', city: 'Birmingham', cuisines: ['Italian', 'French', 'Greek'], diets: ['Vegetarian', 'Low-salt'], rate: 44, years: 15, travel: 'Birmingham, Bloomfield Hills and Troy', hours: '010110001011010001110',
    bio: 'Slow sauces and oven dishes. Most of what I make is better the next day.', dishes: [] },
  { name: 'Daniel Park', email: 'daniel@example.com', city: 'Ann Arbor', cuisines: ['Korean', 'Vietnamese', 'American', 'Japanese'], diets: [], rate: 39, years: 6, travel: 'Ann Arbor, Ypsilanti and Canton', hours: '101010100101100110010',
    bio: 'Noodles, rice bowls and comfort food for families.', dishes: [] },
]

function addCook(db: Db, pass: string, c: (typeof COOKS)[number]) {
  const today = new Date().toISOString().slice(0, 10), id = db.insert("INSERT INTO users(email,pass,role,name) VALUES(?,?,'cook',?)", c.email, pass, c.name)
  db.run(`INSERT INTO cooks(user_id,city,state,zone,cuisines,bio,rate_cents,years,travel,cert_issuer,cert_number,cert_expires,cert_verified,interview_passed,consent_name,consent_at,consent_version,check_status,check_date)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,?,'clear',?)`, id, c.city, 'MI', STATES.MI!, JSON.stringify(c.cuisines), c.bio, c.rate * 100, c.years, c.travel, 'Sample certificate', 'SAMPLE', `${Number(today.slice(0, 4)) + 2}-06-30`, c.name, new Date().toISOString(), 'sample', today)
  db.run('UPDATE cooks SET diets=? WHERE user_id=?', JSON.stringify(c.diets), id)
  db.run('UPDATE cooks SET zip=?, radius=? WHERE user_id=?', ...AREA[c.email.split('@')[0]!]!, id)
  for (const [n, i, t] of c.dishes) db.run('INSERT INTO dishes(cook_id,name,ingredients,utensils) VALUES(?,?,?,?)', id, n, JSON.stringify(i), JSON.stringify(t))
  ;[...c.hours].forEach((v, i) => { if (v === '1') db.run('INSERT INTO weekly_hours VALUES(?,?,?)', id, i / 3 | 0, [9, 13, 17][i % 3]!) })
}

export async function seed(db: Db) {
  const pass = await hashPassword(DEMO_PASSWORD)
  const user = (email: string, role: string, name: string) => db.insert('INSERT INTO users(email,pass,role,name) VALUES(?,?,?,?)', email, pass, role, name)
  db.tx(() => {
    db.run(`INSERT INTO clients(user_id,street,city,state,zip,entry_notes) VALUES(?,?,?,?,?,?)`, user('sam@example.com', 'client', 'Sam Taylor'), '100 Sample Street', 'Royal Oak', 'MI', '48067', 'Park in the driveway. One friendly dog.')
    user('team@example.com', 'admin', 'Team')
    // A new cook who still has to go through approval.
    db.run('INSERT INTO cooks(user_id,city,state,zone) VALUES(?,?,?,?)', user('noor@example.com', 'cook', 'Noor Haddad'), 'Dearborn', 'MI', STATES.MI!)
    for (const c of COOKS) addCook(db, pass, c)
  })
  samplePhotos(db)
  await newerSamples(db)
}

type Rev = [cook: string, client: string, stars: number, daysAgo: number, body: string]
/** Made-up reviews. Each one hangs on a made-up finished visit, because nobody can review a cook without one. */
const REVIEWS: Rev[] = [
  ['rosa', 'jordan', 5, 12, 'The enchiladas were just as good on the second day. The kitchen was spotless when we got home.'],
  ['rosa', 'priya', 4, 26, 'Friendly and on time. We would ask for a little more spice next time.'],
  ['rosa', 'chris', 5, 41, 'Three dinners sorted in one visit.'],
  ['imani', 'jordan', 5, 9, 'My kids asked for the jollof rice again the next morning.'],
  ['imani', 'mei', 5, 33, 'Checked every label with me because of our peanut allergy.'],
  ['wei', 'chris', 4, 15, 'Great noodles and very quick. The soup needed a bit more salt.'],
  ['wei', 'priya', 4, 37, ''],
  ['arjun', 'mei', 5, 7, 'The dal is the best I have had outside my family’s home.'],
  ['arjun', 'jordan', 4, 29, 'Everything was labelled clearly, with the date to eat it by.'],
  ['arjun', 'chris', 5, 48, ''],
  ['elena', 'priya', 5, 18, 'Lasagna for a week of lunches. Worth every dollar.'],
]
const REVIEWERS: Record<string, string> = { jordan: 'Jordan Price', priya: 'Priya Nair', chris: 'Chris Novak', mei: 'Mei Tan' }

/** Adds sample people, visits and reviews that this database doesn't have yet. */
export async function newerSamples(db: Db): Promise<boolean> {
  const has = (n: string) => db.get('SELECT id FROM users WHERE email=?', `${n}@example.com`)?.id as number | undefined
  if (!has('rosa')) return false
  let added = false
  for (const [n, [zip, radius]] of Object.entries(AREA)) if (db.run("UPDATE cooks SET zip=?, radius=? WHERE zip='' AND user_id=(SELECT id FROM users WHERE email=?)", zip, radius, `${n}@example.com`).changes) added = true
  // Two cooks learned another cuisine, so that one request can go to several cooks.
  for (const [n, was, now] of [['imani', ['African'], ['African', 'Caribbean']], ['daniel', ['Korean', 'Vietnamese', 'American'], ['Korean', 'Vietnamese', 'American', 'Japanese']]] as const)
    if (db.run('UPDATE cooks SET cuisines=? WHERE cuisines=? AND user_id=(SELECT id FROM users WHERE email=?)', JSON.stringify(now), JSON.stringify(was), `${n}@example.com`).changes) added = true
  for (const c of COOKS) if (c.diets.length && db.run("UPDATE cooks SET diets=? WHERE diets='[]' AND user_id=(SELECT id FROM users WHERE email=?)", JSON.stringify(c.diets), c.email).changes) added = true
  for (const n of Object.keys(REVIEWERS)) {
    const id = has(n)
    if (id === undefined) continue
    db.run("UPDATE clients SET zip='48084' WHERE zip='' AND user_id=?", id)
    db.run("UPDATE bookings SET zip='48084' WHERE zip='' AND client_id=?", id)
  }
  if (has('jordan')) return added
  const pass = await hashPassword(DEMO_PASSWORD)
  db.tx(() => {
    for (const c of COOKS) {
      const id = has(c.email.split('@')[0]!)
      if (id === undefined) addCook(db, pass, c)
      else db.run("UPDATE cooks SET cuisines=? WHERE user_id=? AND json_array_length(cuisines)<2", JSON.stringify(c.cuisines), id)
    }
    for (const [key, name] of Object.entries(REVIEWERS)) {
      const id = db.insert('INSERT INTO users(email,pass,role,name) VALUES(?,?,?,?)', `${key}@example.com`, pass, 'client', name)
      db.run('INSERT INTO clients(user_id,city,state,zip) VALUES(?,?,?,?)', id, 'Troy', 'MI', '48084')
    }
    for (const [cook, client, stars, ago, body] of REVIEWS) {
      const cookId = has(cook)
      if (cookId === undefined) continue
      const k = db.get('SELECT zone, rate_cents FROM cooks WHERE user_id=?', cookId)!, day = addDays(new Date().toISOString().slice(0, 10), -ago), slot = `${day}T13`
      const visit = db.insert(`INSERT INTO bookings(client_id,cook_id,status,offered,slot,zone,people,allergens,avoid,has_allergy,rate_cents,hours,city,state,client_ok,cook_ok,created_at,zip)
        VALUES(?,?,'completed',?,?,?,2,'[]','',0,?,?,'Troy','MI',1,1,?,'48084')`, has(client)!, cookId, JSON.stringify([slot]), slot, k.zone, k.rate_cents, VISIT_HOURS, `${addDays(day, -4)} 15:00:00`)
      if (cook === 'elena') db.run("INSERT INTO booking_dishes(booking_id,menu,name,servings,by_role,agreed) VALUES(?,'lasagna','Lasagna',4,'client',1)", visit)
      db.run('INSERT INTO reviews(booking_id,cook_id,stars,body,at) VALUES(?,?,?,?,?)', visit, cookId, stars, body, `${addDays(day, 1)} 15:00:00`)
    }
  })
  return true
}

/** Gives the sample cooks' dishes their photos, also in a database made before the dishes had any. Returns how many it added. */
export function samplePhotos(db: Db): number {
  let added = 0
  db.tx(() => {
    for (const c of COOKS) for (const [name, ingredients, utensils, photo, was] of c.dishes) {
      const dish = db.get('SELECT d.id, d.cook_id FROM dishes d JOIN users u ON u.id=d.cook_id WHERE u.email=? AND d.name IN (?,?) AND d.photo IS NULL', c.email, name, was ?? name)
      if (!dish) continue
      const id = savePhoto(db, dish.cook_id, readFileSync(resolve(import.meta.dirname, `../../app/assets/dishes/${photo}.jpg`)))
      db.run('UPDATE dishes SET name=?, ingredients=?, utensils=?, photo=? WHERE id=?', name, JSON.stringify(ingredients), JSON.stringify(utensils), id, dish.id)
      added++
    }
  })
  return added
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  if (process.env.NODE_ENV === 'production') { console.error('Sample accounts are only for trying the app on your own computer.'); process.exit(1) }
  const db = new Db(process.env.DATABASE ?? resolve(import.meta.dirname, '../../data/app.db'))
  if (db.get('SELECT 1 FROM users')) {
    const n = samplePhotos(db), more = await newerSamples(db)
    console.log(n || more ? 'Added the newer sample cooks, dishes and reviews. Your own accounts and visits are unchanged.' : 'There are already accounts here, so nothing was added.')
    process.exit(0)
  }
  await seed(db)
  console.log(`Added sample people. Sign in as sam@example.com (client), rosa@example.com (cook) or team@example.com (team). Password: ${DEMO_PASSWORD}`)
}
