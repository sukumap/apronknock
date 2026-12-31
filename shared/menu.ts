/**
 * Dishes offered on the menu of every cook who is comfortable with the cuisine.
 * Each needs a photo with the same name in app/assets/dishes, and a line in credits.ts.
 * To add a dish, add a line here. The first word is its key and must never change once people have booked it.
 * Oil, salt, pepper and everyday spices are left out, because every client has those ready.
 */
const DISHES: Record<string, [key: string, name: string, ingredients: string, equipment?: string][]> = {
  Mexican: [
    ['tacos', 'Vegetable tacos', 'Taco shells, Bell peppers, Corn, Canned tomatoes'],
    ['enchiladas', 'Chicken enchiladas', 'Tortillas, Chicken thighs, Cheddar, Canned tomatoes', 'Baking dish'],
    ['beans-rice', 'Red beans and rice', 'Kidney beans, Rice, Bell peppers'],
    ['guacamole', 'Guacamole', 'Avocados, Limes, Onions, Tomatoes, Cilantro'],
    ['chicken-mole', 'Chicken in mole sauce', 'Chicken thighs, Mole paste, Chicken stock, Rice, Sesame seeds'],
    ['pozole', 'Pozole', 'Pork shoulder, Hominy, Dried chilies, Cabbage, Radishes, Limes', 'Large pot'],
    ['chiles-rellenos', 'Stuffed peppers', 'Poblano peppers, White cheese, Eggs, Flour, Canned tomatoes'],
    ['tamales', 'Tamales', 'Masa harina, Corn husks, Pork shoulder, Dried chilies', 'Steamer'],
  ],
  Caribbean: [
    ['jerk-chicken', 'Jerk chicken', 'Chicken legs, Scallions, Scotch bonnet peppers, Limes, Allspice'],
    ['rice-peas', 'Rice and peas', 'Rice, Kidney beans, Coconut milk, Scallions, Thyme'],
    ['ropa-vieja', 'Ropa vieja', 'Flank steak, Bell peppers, Onions, Canned tomatoes, Olives'],
    ['oxtail', 'Oxtail stew', 'Oxtail, Butter beans, Carrots, Onions, Thyme', 'Large pot'],
    ['arroz-con-pollo', 'Chicken and rice', 'Chicken thighs, Rice, Green peas, Bell peppers, Chicken stock', 'Large pot'],
    ['ackee', 'Ackee and saltfish', 'Canned ackee, Salt cod, Onions, Bell peppers, Tomatoes'],
  ],
  American: [
    ['mac-cheese', 'Macaroni and cheese', 'Macaroni, Cheddar, Milk, Butter, Flour', 'Baking dish'],
    ['chili', 'Beef chili', 'Ground beef, Kidney beans, Canned tomatoes, Onions, Chili powder', 'Large pot'],
    ['meatloaf', 'Meatloaf', 'Ground beef, Breadcrumbs, Eggs, Onions, Ketchup', 'Loaf pan'],
    ['fried-chicken', 'Fried chicken', 'Chicken pieces, Buttermilk, Flour, Frying oil', 'Deep pan'],
    ['gumbo', 'Gumbo', 'Shrimp, Smoked sausage, Okra, Celery, Bell peppers, Flour, Rice', 'Large pot'],
    ['pot-pie', 'Chicken pot pie', 'Chicken breast, Pie crust, Carrots, Green peas, Milk, Butter', 'Pie dish'],
    ['clam-chowder', 'Clam chowder', 'Clams, Potatoes, Bacon, Milk, Cream, Celery', 'Large pot'],
    ['jambalaya', 'Jambalaya', 'Rice, Smoked sausage, Shrimp, Bell peppers, Celery, Canned tomatoes', 'Large pot'],
  ],
  Italian: [
    ['lasagna', 'Lasagna', 'Lasagna sheets, Ground beef, Canned tomatoes, Milk, Mozzarella, Parmesan', 'Baking dish'],
    ['bolognese', 'Pasta bolognese', 'Pasta, Ground beef, Canned tomatoes, Carrots, Celery, Parmesan'],
    ['parmigiana', 'Eggplant parmigiana', 'Eggplants, Canned tomatoes, Mozzarella, Parmesan, Basil', 'Baking dish'],
    ['minestrone', 'Minestrone', 'White beans, Zucchini, Carrots, Celery, Canned tomatoes, Small pasta', 'Large pot'],
    ['risotto', 'Risotto', 'Risotto rice, Vegetable stock, Onions, Butter, Parmesan'],
    ['gnocchi', 'Gnocchi', 'Potatoes, Flour, Eggs, Canned tomatoes, Parmesan'],
    ['caponata', 'Caponata', 'Eggplants, Celery, Canned tomatoes, Olives, Capers, Vinegar'],
  ],
  French: [
    ['ratatouille', 'Ratatouille', 'Eggplants, Zucchini, Bell peppers, Tomatoes, Onions, Thyme'],
    ['boeuf-bourguignon', 'Beef bourguignon', 'Beef chuck, Red wine, Bacon, Mushrooms, Carrots, Onions', 'Large pot'],
    ['quiche', 'Quiche', 'Pie crust, Eggs, Cream, Bacon, Cheese', 'Pie dish'],
    ['onion-soup', 'French onion soup', 'Onions, Beef stock, Baguette, Gruyère, Butter', 'Large pot'],
    ['coq-au-vin', 'Chicken in red wine', 'Chicken legs, Red wine, Bacon, Mushrooms, Onions', 'Large pot'],
    ['gratin', 'Potato gratin', 'Potatoes, Cream, Milk, Garlic, Cheese', 'Baking dish'],
    ['cassoulet', 'Cassoulet', 'White beans, Sausages, Duck legs, Canned tomatoes, Breadcrumbs', 'Large pot'],
  ],
  Greek: [
    ['moussaka', 'Moussaka', 'Eggplants, Ground lamb, Potatoes, Canned tomatoes, Milk, Flour, Eggs', 'Baking dish'],
    ['greek-salad', 'Greek salad', 'Tomatoes, Cucumbers, Feta, Olives, Red onions'],
    ['souvlaki', 'Souvlaki', 'Pork loin, Lemons, Pita bread, Greek yogurt, Oregano', 'Skewers'],
    ['spanakopita', 'Spinach pie', 'Spinach, Feta, Filo pastry, Eggs, Butter', 'Baking dish'],
    ['gemista', 'Stuffed tomatoes and peppers', 'Tomatoes, Bell peppers, Rice, Mint, Parsley', 'Baking dish'],
  ],
  'Middle Eastern': [
    ['hummus', 'Hummus', 'Chickpeas, Tahini, Lemons, Garlic', 'Blender'],
    ['falafel', 'Falafel', 'Dried chickpeas, Parsley, Cilantro, Onions, Frying oil', 'Blender'],
    ['shakshuka', 'Shakshuka', 'Eggs, Canned tomatoes, Bell peppers, Onions, Cumin'],
    ['tabbouleh', 'Tabbouleh', 'Parsley, Bulgur wheat, Tomatoes, Lemons, Mint'],
    ['kebab', 'Grilled kofta', 'Ground lamb, Onions, Parsley, Rice', 'Skewers'],
    ['dolma', 'Stuffed grape leaves', 'Grape leaves, Rice, Onions, Lemons, Dill'],
  ],
  African: [
    ['jollof', 'Jollof rice', 'Rice, Canned tomatoes, Bell peppers', 'Large pot'],
    ['peanut-stew', 'Peanut stew with fish', 'White fish, Peanut butter, Sweet potatoes, Canned tomatoes', 'Large pot'],
    ['plantains', 'Fried plantains', 'Ripe plantains, Cooking oil'],
    ['fufu', 'Fufu with palm nut soup', 'Cassava flour, Plantain flour, Palm nut cream, Fish, Tomatoes, Onions', 'Large pot'],
    ['light-soup', 'Fufu with goat soup', 'Goat meat, Tomatoes, Onions, Ginger, Chilies, Cassava flour', 'Large pot'],
    ['injera', 'Vegetable platter with injera', 'Injera bread, Red lentils, Cabbage, Collard greens, Carrots'],
  ],
  Indian: [
    ['dal', 'Dal makhani', 'Black lentils, Kidney beans, Butter, Cream'],
    ['paneer', 'Spinach paneer', 'Spinach, Paneer, Onions, Garlic', 'Blender'],
    ['biryani', 'Vegetable biryani', 'Rice, Carrots, Green peas, Onions'],
    ['chana-masala', 'Chana masala', 'Chickpeas, Canned tomatoes, Onions, Ginger, Garam masala'],
    ['butter-chicken', 'Butter chicken', 'Chicken thighs, Canned tomatoes, Yogurt, Butter, Cream'],
    ['aloo-gobi', 'Aloo gobi', 'Potatoes, Cauliflower, Onions, Ginger, Turmeric'],
    ['tikka-masala', 'Chicken tikka masala', 'Chicken breast, Yogurt, Canned tomatoes, Cream, Garam masala'],
    ['samosa', 'Samosas', 'Flour, Potatoes, Green peas, Frying oil', 'Deep pan'],
  ],
  Chinese: [
    ['noodles', 'Shrimp noodles', 'Egg noodles, Shrimp, Bean sprouts, Soy sauce', 'Wok'],
    ['tofu', 'Mapo tofu', 'Tofu, Ground pork, Chili bean paste, Green onions', 'Wok'],
    ['corn-soup', 'Creamy corn soup', 'Corn, Milk, Butter, Bread', 'Blender'],
    ['kung-pao', 'Kung pao chicken', 'Chicken breast, Peanuts, Dried chilies, Scallions, Soy sauce', 'Wok'],
    ['fried-rice', 'Fried rice', 'Rice, Eggs, Shrimp, Green peas, Scallions, Soy sauce', 'Wok'],
    ['dumplings', 'Pork dumplings', 'Dumpling wrappers, Ground pork, Napa cabbage, Scallions, Soy sauce'],
    ['sweet-sour', 'Sweet and sour pork', 'Pork loin, Pineapple, Bell peppers, Vinegar, Cornstarch, Rice', 'Wok'],
  ],
  Japanese: [
    ['curry-rice', 'Japanese curry', 'Beef chuck, Potatoes, Carrots, Onions, Japanese curry roux, Rice'],
    ['teriyaki', 'Salmon teriyaki', 'Salmon, Soy sauce, Mirin, Sugar, Rice'],
    ['gyudon', 'Beef rice bowl', 'Thin sliced beef, Onions, Soy sauce, Mirin, Rice'],
    ['okonomiyaki', 'Okonomiyaki', 'Cabbage, Flour, Eggs, Pork belly, Okonomiyaki sauce, Mayonnaise'],
    ['tonkatsu', 'Tonkatsu', 'Pork loin, Panko, Eggs, Flour, Cabbage, Frying oil', 'Deep pan'],
    ['miso-soup', 'Miso soup', 'Miso paste, Tofu, Seaweed, Scallions, Dashi'],
    ['onigiri', 'Rice balls', 'Sushi rice, Seaweed, Salmon, Sesame seeds'],
    ['yakisoba', 'Yakisoba', 'Wheat noodles, Pork belly, Cabbage, Carrots, Yakisoba sauce', 'Wok'],
  ],
  Korean: [
    ['bibimbap', 'Bibimbap', 'Rice, Ground beef, Eggs, Spinach, Bean sprouts, Carrots, Chili paste'],
    ['bulgogi', 'Bulgogi', 'Thin sliced beef, Soy sauce, Pears, Garlic, Sesame oil, Scallions'],
    ['japchae', 'Japchae', 'Sweet potato noodles, Beef, Spinach, Carrots, Mushrooms, Sesame oil'],
    ['kimchi-stew', 'Kimchi stew', 'Kimchi, Pork belly, Tofu, Scallions, Chili flakes', 'Large pot'],
    ['kimbap', 'Kimbap', 'Rice, Seaweed sheets, Eggs, Carrots, Spinach, Pickled radish'],
    ['tteokbokki', 'Spicy rice cakes', 'Rice cakes, Fish cakes, Chili paste, Scallions, Sugar'],
    ['pajeon', 'Scallion pancakes', 'Scallions, Flour, Eggs, Shrimp, Soy sauce'],
  ],
  Thai: [
    ['pad-thai', 'Pad thai', 'Rice noodles, Shrimp, Eggs, Peanuts, Bean sprouts, Fish sauce, Limes', 'Wok'],
    ['green-curry', 'Green curry', 'Chicken thighs, Green curry paste, Coconut milk, Eggplants, Basil, Fish sauce'],
    ['massaman', 'Massaman curry', 'Beef chuck, Massaman curry paste, Coconut milk, Potatoes, Peanuts'],
    ['tom-yum', 'Tom yum soup', 'Shrimp, Mushrooms, Lemongrass, Limes, Fish sauce, Chilies', 'Large pot'],
    ['basil-chicken', 'Thai basil stir-fry', 'Ground meat, Thai basil, Chilies, Garlic, Fish sauce, Rice, Eggs', 'Wok'],
    ['satay', 'Chicken satay', 'Chicken breast, Peanut butter, Coconut milk, Cucumbers', 'Skewers'],
    ['papaya-salad', 'Green papaya salad', 'Green papaya, Tomatoes, Peanuts, Green beans, Limes, Fish sauce'],
  ],
  Vietnamese: [
    ['pho', 'Pho', 'Beef bones, Thin sliced beef, Rice noodles, Star anise, Basil, Limes', 'Large pot'],
    ['banh-mi', 'Banh mi', 'Baguettes, Pork, Carrots, Pickled radish, Cilantro, Mayonnaise'],
    ['summer-rolls', 'Summer rolls', 'Rice paper, Shrimp, Rice noodles, Lettuce, Mint, Peanuts'],
    ['bun-cha', 'Grilled pork with noodles', 'Pork belly, Rice noodles, Fish sauce, Lettuce, Mint'],
    ['bo-kho', 'Beef stew', 'Beef chuck, Carrots, Lemongrass, Star anise, Baguettes', 'Large pot'],
    ['spring-rolls', 'Fried spring rolls', 'Rice paper, Ground pork, Carrots, Mushrooms, Eggs, Frying oil', 'Deep pan'],
  ],
}

/** Something a client can pick: a dish from the shared menu, or one of the cook's own (the key then starts with "own-" and there is no cuisine). */
export interface MenuDish { key: string; cuisine: string; name: string; photo: string | null; ingredients: string[]; utensils: string[] }

export const CUISINES = Object.keys(DISHES)
export const MENU: MenuDish[] = Object.entries(DISHES).flatMap(([cuisine, list]) => list.map(([key, name, ingredients, equipment]) =>
  ({ key, cuisine, name, photo: `menu-${key}`, ingredients: ingredients.split(', '), utensils: equipment ? [equipment] : [] })))
/** The menu photo with this id, for example "menu-tacos", or undefined for a photo a cook added. */
export const menuPhoto = (id: string) => MENU.find(d => d.photo === id)?.key
