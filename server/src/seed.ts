import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STATES } from '@cook/shared'
import { hashPassword } from './auth.ts'
import { Db } from './db.ts'
import { savePhoto } from './photos.ts'

/** Made-up people for trying the app. The password is public, so this refuses to run on a live server. */
export const DEMO_PASSWORD = 'try-the-app-2027'
/** The photo is a file in app/assets/dishes. `was` is the name this dish had before the photos were added. */
type D = [name: string, ingredients: string[], utensils: string[], photo: string, was?: string]
const COOKS: { name: string; email: string; city: string; cuisine: string; rate: number; years: number; bio: string; travel: string; hours: string; dishes: D[] }[] = [
  { name: 'Rosa Marín', email: 'rosa@example.com', city: 'Troy', cuisine: 'Mexican', rate: 38, years: 9, travel: 'Troy, Royal Oak, Birmingham and nearby', hours: '100011010010101001101',
    bio: 'Tacos, baked dishes and rice that reheat well after a long day.', dishes: [
      ['Vegetable tacos', ['Taco shells', 'Bell peppers', 'Corn', 'Canned tomatoes'], [], 'tacos', 'Chicken tamale pie'],
      ['Red beans and rice', ['Kidney beans', 'Rice', 'Bell peppers'], [], 'beans-rice', 'Black beans and rice'],
      ['Chicken enchiladas', ['Tortillas', 'Chicken thighs', 'Cheddar', 'Canned tomatoes'], ['Baking dish'], 'enchiladas', 'Vegetable enchiladas']] },
  { name: 'Imani Kone', email: 'imani@example.com', city: 'Farmington Hills', cuisine: 'West African', rate: 42, years: 12, travel: 'Farmington Hills, Southfield and Novi', hours: '011001000110101001110',
    bio: 'West African home cooking in family portions. Happy to turn the heat down.', dishes: [
      ['Peanut stew with fish', ['White fish', 'Peanut butter', 'Sweet potatoes', 'Canned tomatoes'], ['Large pot'], 'peanut-stew', 'Peanut chicken stew'],
      ['Jollof rice', ['Rice', 'Canned tomatoes', 'Bell peppers'], ['Large pot'], 'jollof'],
      ['Fried plantains', ['Ripe plantains', 'Cooking oil'], [], 'plantains', 'Braised greens']] },
  { name: 'Wei Lin', email: 'wei@example.com', city: 'Novi', cuisine: 'Chinese', rate: 40, years: 7, travel: 'Within 20 miles of Novi', hours: '110010011001010110001',
    bio: 'Weeknight noodles, tofu and soups. Spice level is up to you.', dishes: [
      ['Shrimp noodles', ['Egg noodles', 'Shrimp', 'Bean sprouts', 'Soy sauce'], ['Wok'], 'noodles', 'Sesame noodles'],
      ['Mapo tofu', ['Tofu', 'Ground pork', 'Chili bean paste', 'Green onions'], ['Wok'], 'tofu', 'Ginger tofu and broccoli'],
      ['Creamy corn soup', ['Corn', 'Milk', 'Butter', 'Bread'], ['Blender'], 'corn-soup', 'Chicken and corn soup']] },
  { name: 'Arjun Sethi', email: 'arjun@example.com', city: 'Canton', cuisine: 'Indian', rate: 36, years: 5, travel: 'Canton, Livonia, Plymouth and Ann Arbor', hours: '001110101010011001101',
    bio: 'Mostly vegetarian cooking. Dal and rice keep nicely for two days.', dishes: [
      ['Dal makhani', ['Black lentils', 'Kidney beans', 'Butter', 'Cream'], [], 'dal', 'Red lentil dal'],
      ['Spinach paneer', ['Spinach', 'Paneer', 'Onions', 'Garlic'], ['Blender'], 'paneer'],
      ['Vegetable biryani', ['Rice', 'Carrots', 'Green peas', 'Onions'], [], 'biryani', 'Vegetable pulao']] },
]

export async function seed(db: Db) {
  const pass = await hashPassword(DEMO_PASSWORD), today = new Date().toISOString().slice(0, 10)
  const user = (email: string, role: string, name: string) => db.insert('INSERT INTO users(email,pass,role,name) VALUES(?,?,?,?)', email, pass, role, name)
  db.tx(() => {
    db.run(`INSERT INTO clients(user_id,street,city,state,zip,entry_notes) VALUES(?,?,?,?,?,?)`, user('sam@example.com', 'client', 'Sam Taylor'), '100 Sample Street', 'Royal Oak', 'MI', '48067', 'Park in the driveway. One friendly dog.')
    user('team@example.com', 'admin', 'Team')
    // A new cook who still has to go through approval.
    db.run('INSERT INTO cooks(user_id,city,state,zone) VALUES(?,?,?,?)', user('noor@example.com', 'cook', 'Noor Haddad'), 'Dearborn', 'MI', STATES.MI!)
    for (const c of COOKS) {
      const id = user(c.email, 'cook', c.name)
      db.run(`INSERT INTO cooks(user_id,city,state,zone,cuisine,bio,rate_cents,years,travel,cert_issuer,cert_number,cert_expires,cert_verified,interview_passed,consent_name,consent_at,consent_version,check_status,check_date)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,?,'clear',?)`, id, c.city, 'MI', STATES.MI!, c.cuisine, c.bio, c.rate * 100, c.years, c.travel, 'Sample certificate', 'SAMPLE', `${Number(today.slice(0, 4)) + 2}-06-30`, c.name, new Date().toISOString(), 'sample', today)
      for (const [n, i, t] of c.dishes) db.run('INSERT INTO dishes(cook_id,name,ingredients,utensils) VALUES(?,?,?,?)', id, n, JSON.stringify(i), JSON.stringify(t))
      ;[...c.hours].forEach((v, i) => { if (v === '1') db.run('INSERT INTO weekly_hours VALUES(?,?,?)', id, i / 3 | 0, [9, 13, 17][i % 3]!) })
    }
  })
  samplePhotos(db)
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
    const n = samplePhotos(db)
    console.log(n ? `Added photos to ${n} sample dishes. Your accounts and visits are unchanged.` : 'There are already accounts here, so nothing was added.')
    process.exit(0)
  }
  await seed(db)
  console.log(`Added sample people. Sign in as sam@example.com (client), rosa@example.com (cook) or team@example.com (team). Password: ${DEMO_PASSWORD}`)
}
