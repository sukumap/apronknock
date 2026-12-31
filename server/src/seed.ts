import { resolve } from 'node:path'
import { STATES } from '@cook/shared'
import { hashPassword } from './auth.ts'
import { Db } from './db.ts'

/** Made-up people for trying the app. The password is public, so this refuses to run on a live server. */
export const DEMO_PASSWORD = 'try-the-app-2027'
type D = [name: string, ingredients: string[], utensils: string[]]
const COOKS: { name: string; email: string; city: string; cuisine: string; rate: number; years: number; bio: string; travel: string; hours: string; dishes: D[] }[] = [
  { name: 'Rosa Marín', email: 'rosa@example.com', city: 'Troy', cuisine: 'Mexican', rate: 38, years: 9, travel: 'Troy, Royal Oak, Birmingham and nearby', hours: '100011010010101001101',
    bio: 'Baked dishes and rice bowls that reheat well after a long day.', dishes: [
      ['Chicken tamale pie', ['Chicken thighs', 'Cornmeal', 'Canned tomatoes', 'Cheddar'], ['Baking dish']],
      ['Black beans and rice', ['Black beans', 'Rice', 'Bell peppers'], []],
      ['Vegetable enchiladas', ['Tortillas', 'Zucchini', 'Cheddar', 'Canned tomatoes'], ['Baking dish']]] },
  { name: 'Imani Kone', email: 'imani@example.com', city: 'Farmington Hills', cuisine: 'West African', rate: 42, years: 12, travel: 'Farmington Hills, Southfield and Novi', hours: '011001000110101001110',
    bio: 'One-pot stews in family portions. Happy to turn the heat down.', dishes: [
      ['Peanut chicken stew', ['Chicken thighs', 'Peanut butter', 'Sweet potatoes', 'Canned tomatoes'], ['Large pot']],
      ['Jollof rice', ['Rice', 'Canned tomatoes', 'Bell peppers'], ['Large pot']],
      ['Braised greens', ['Collard greens', 'Onions', 'Garlic'], ['Large pot']]] },
  { name: 'Wei Lin', email: 'wei@example.com', city: 'Novi', cuisine: 'Chinese', rate: 40, years: 7, travel: 'Within 20 miles of Novi', hours: '110010011001010110001',
    bio: 'Light weeknight food with plenty of vegetables.', dishes: [
      ['Sesame noodles', ['Wheat noodles', 'Sesame paste', 'Cucumber'], []],
      ['Ginger tofu and broccoli', ['Tofu', 'Broccoli', 'Ginger'], ['Wok']],
      ['Chicken and corn soup', ['Chicken thighs', 'Corn', 'Eggs'], ['Large pot']]] },
  { name: 'Arjun Sethi', email: 'arjun@example.com', city: 'Canton', cuisine: 'Indian', rate: 36, years: 5, travel: 'Canton, Livonia, Plymouth and Ann Arbor', hours: '001110101010011001101',
    bio: 'Mostly vegetarian cooking. Dal and rice keep nicely for two days.', dishes: [
      ['Red lentil dal', ['Red lentils', 'Onions', 'Garlic', 'Ginger'], []],
      ['Spinach paneer', ['Spinach', 'Paneer', 'Onions', 'Garlic'], ['Blender']],
      ['Vegetable pulao', ['Rice', 'Carrots', 'Green peas', 'Onions'], []]] },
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
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  if (process.env.NODE_ENV === 'production') { console.error('Sample accounts are only for trying the app on your own computer.'); process.exit(1) }
  const db = new Db(process.env.DATABASE ?? resolve(import.meta.dirname, '../../data/app.db'))
  if (db.get('SELECT 1 FROM users')) { console.log('There are already accounts here, so nothing was added.'); process.exit(0) }
  await seed(db)
  console.log(`Added sample people. Sign in as sam@example.com (client), rosa@example.com (cook) or team@example.com (team). Password: ${DEMO_PASSWORD}`)
}
