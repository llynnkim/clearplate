// ─────────────────────────────────────────────────────────────
// SAMPLE restaurants and menus.
//
// These are made up for the prototype. They are NOT real menus and
// were not checked with any restaurant. Every screen that shows them
// is labeled "Sample data". A real version would need restaurants to
// provide (and keep updating) their own ingredient information.
// ─────────────────────────────────────────────────────────────
import { checkDish } from './matching.js';

const item = (name, price, ingredients, note) => ({ name, price, ingredients, note });

export const RESTAURANTS = [
  {
    id: 'olive-ember', name: 'Olive & Ember', cuisine: 'Mediterranean', tags: ['Mediterranean'], area: 'Shadyside', price: '$$',
    rating: 4.6, reviews: 212, address: '5523 Walnut St, Shadyside', hours: 'Open until 10 PM',
    blurb: 'Small-plates spot with a wood-fired grill.',
    missing: ['No allergen info for desserts', 'Fryer and grill sharing not listed'],
    menu: [
      item('Roasted cauliflower', 14, ['Cauliflower', 'Tahini', 'Pomegranate', 'Herbs']),
      item('Falafel plate', 17, ['Chickpeas', 'Herbs', 'Tahini', 'Pickles', 'Pita'], 'Frying oil and fryer sharing not listed'),
      item('Grilled halloumi salad', 16, ['Halloumi', 'Greens', 'Za’atar', 'Lemon']),
      item('Lamb kofta', 24, ['Lamb', 'Onion', 'Parsley', 'Spices', 'Flatbread']),
      item('Shrimp saganaki', 22, ['Shrimp', 'Tomato', 'Feta', 'Ouzo']),
      item('Hummus & warm pita', 11, ['Chickpeas', 'Tahini', 'Lemon', 'Olive oil', 'Pita']),
      item('Charred eggplant', 15, ['Eggplant', 'Yogurt', 'Garlic', 'Mint']),
      item('Lentil soup', 9, ['Lentils', 'Carrot', 'Cumin', 'Lemon']),
      item('Baklava', 9, [], 'Ingredients not listed by restaurant — often contains nuts and butter'),
    ],
  },
  {
    id: 'little-ikaria', name: 'Little Ikaria', cuisine: 'Greek', tags: ['Mediterranean'], area: 'Lawrenceville', price: '$$',
    rating: 4.4, reviews: 98, address: '4410 Butler St, Lawrenceville', hours: 'Open until 9 PM',
    blurb: 'Family-style Greek plates and island seafood.',
    missing: ['Shellfish prep surfaces not listed'],
    menu: [
      item('Chicken souvlaki', 19, ['Chicken', 'Lemon', 'Oregano', 'Pita', 'Tzatziki']),
      item('Spanakopita', 13, ['Spinach', 'Feta', 'Phyllo', 'Butter', 'Egg']),
      item('Shrimp saganaki', 21, ['Shrimp', 'Tomato', 'Feta']),
      item('Greek salad', 12, ['Tomato', 'Cucumber', 'Olives', 'Feta', 'Red onion']),
      item('Gigantes beans', 11, ['Butter beans', 'Tomato', 'Dill', 'Olive oil']),
      item('Grilled octopus', 24, ['Octopus', 'Lemon', 'Capers']),
      item('Lemon potatoes', 8, ['Potatoes', 'Lemon', 'Oregano'], 'Cooking fat not listed'),
    ],
  },
  {
    id: 'zaatar-table', name: 'Za’atar Table', cuisine: 'Lebanese', tags: ['Mediterranean', 'Vegetarian'], area: 'Squirrel Hill', price: '$',
    rating: null, reviews: 0, address: '2018 Murray Ave, Squirrel Hill', hours: 'Open until 8 PM',
    blurb: 'Counter-service manakish and soups.',
    missing: ['Bakery shares ovens with nut pastries'],
    menu: [
      item('Za’atar manakish', 7, ['Flatbread', 'Za’atar', 'Olive oil']),
      item('Cheese manakish', 8, ['Flatbread', 'Akkawi cheese']),
      item('Lentil soup', 6, ['Lentils', 'Onion', 'Cumin']),
      item('Chicken shawarma bowl', 14, ['Chicken', 'Rice', 'Garlic sauce', 'Pickles']),
      item('Fattoush', 10, ['Lettuce', 'Tomato', 'Sumac', 'Pita chips']),
      item('Falafel wrap', 11, ['Falafel', 'Tahini', 'Tomato', 'Wrap'], 'Frying oil not listed'),
    ],
  },
  {
    id: 'cedar-salt', name: 'Cedar & Salt', cuisine: 'Mediterranean', tags: ['Mediterranean'], area: 'Downtown', price: '$$$',
    rating: 4.7, reviews: 340, address: '301 Fifth Ave, Downtown', hours: 'Open until 11 PM',
    blurb: 'Whole fish, mezze boards and a long wine list.',
    missing: ['Sauces made in-house; full ingredients not published'],
    menu: [
      item('Whole branzino', 38, ['Branzino', 'Lemon', 'Herbs', 'Olive oil']),
      item('Mezze board', 26, ['Hummus', 'Labneh', 'Olives', 'Pita', 'Muhammara'], 'Muhammara often contains walnuts'),
      item('Grilled prawns', 29, ['Prawns', 'Garlic', 'Chili', 'Butter']),
      item('Saffron rice', 9, ['Rice', 'Saffron', 'Butter']),
      item('Lamb shoulder', 42, ['Lamb', 'Yogurt', 'Pomegranate']),
      item('Roasted carrots', 12, ['Carrots', 'Honey', 'Pistachio']),
      item('Baklava', 11, ['Phyllo', 'Walnuts', 'Pistachio', 'Butter', 'Honey']),
    ],
  },
  {
    id: 'pita-lab', name: 'Pita Lab', cuisine: 'Fast casual', tags: ['Mediterranean', 'Vegetarian'], area: 'Oakland', price: '$',
    rating: 4.2, reviews: 61, address: '3800 Forbes Ave, Oakland', hours: 'Open until 10 PM',
    blurb: 'Build-your-own bowls and falafel wraps.',
    missing: ['Toppings share scoops and prep line'],
    menu: [
      item('Build-your-own bowl', 12, ['Rice', 'Greens', 'Chickpeas', 'Cucumber', 'Tomato']),
      item('Falafel wrap', 10, ['Falafel', 'Wrap', 'Tahini', 'Pickles'], 'Shared fryer not listed'),
      item('Chicken bowl', 13, ['Chicken', 'Rice', 'Garlic sauce']),
      item('Hummus side', 4, ['Chickpeas', 'Tahini', 'Lemon']),
      item('Tabbouleh', 5, ['Bulgur', 'Parsley', 'Tomato', 'Lemon']),
    ],
  },
  {
    id: 'green-ladle', name: 'Green Ladle', cuisine: 'Vegetarian café', tags: ['Vegetarian'], area: 'Bloomfield', price: '$',
    rating: 4.5, reviews: 150, address: '4700 Liberty Ave, Bloomfield', hours: 'Open until 9 PM',
    blurb: 'Grain bowls, soups and a peanut-free satay.',
    missing: ['Ask about peanut oil — kitchen uses several oils'],
    menu: [
      item('Harvest grain bowl', 13, ['Farro', 'Squash', 'Kale', 'Pumpkin seeds']),
      item('Sunflower “satay” tofu', 14, ['Tofu', 'Sunflower seed butter', 'Lime', 'Rice']),
      item('Tomato bisque', 7, ['Tomato', 'Cream', 'Basil']),
      item('Black bean chili', 9, ['Black beans', 'Peppers', 'Cumin', 'Onion']),
      item('Mushroom toast', 11, ['Sourdough', 'Mushrooms', 'Garlic', 'Thyme']),
      item('Carrot cake', 6, [], 'Ingredients not listed'),
    ],
  },
  {
    id: 'nori-house', name: 'Nori House', cuisine: 'Japanese', tags: ['Japanese'], area: 'Strip District', price: '$$$',
    rating: 4.6, reviews: 288, address: '2101 Penn Ave, Strip District', hours: 'Open until 10 PM',
    blurb: 'Sushi counter and noodle bar.',
    missing: ['Shared knives and boards at the sushi counter'],
    menu: [
      item('Salmon nigiri', 9, ['Salmon', 'Rice', 'Rice vinegar']),
      item('Shrimp tempura roll', 14, ['Shrimp', 'Tempura batter', 'Rice', 'Nori']),
      item('Vegetable udon', 16, ['Udon', 'Dashi', 'Mushrooms', 'Scallions']),
      item('Edamame', 6, ['Edamame', 'Sea salt']),
      item('Crab salad', 12, ['Crab', 'Cucumber', 'Mayo']),
      item('Miso soup', 4, ['Miso', 'Tofu', 'Seaweed', 'Dashi']),
      item('Avocado roll', 8, ['Avocado', 'Rice', 'Nori']),
    ],
  },
  {
    id: 'basil-lime', name: 'Basil & Lime', cuisine: 'Thai', tags: ['Thai'], area: 'Squirrel Hill', price: '$$',
    rating: 4.3, reviews: 176, address: '5813 Forbes Ave, Squirrel Hill', hours: 'Open until 10 PM',
    blurb: 'Curries, noodles and street snacks.',
    missing: ['Curry pastes are store-bought; brands not listed'],
    menu: [
      item('Pad thai', 15, ['Rice noodles', 'Peanuts', 'Egg', 'Tamarind', 'Fish sauce']),
      item('Green curry', 16, ['Green curry paste', 'Coconut milk', 'Bamboo shoots', 'Basil']),
      item('Chicken satay', 11, ['Chicken', 'Peanut sauce', 'Cucumber']),
      item('Papaya salad', 10, ['Green papaya', 'Lime', 'Chili', 'Dried shrimp']),
      item('Sticky rice', 4, ['Glutinous rice']),
      item('Tofu stir-fry', 14, ['Tofu', 'Broccoli', 'Garlic', 'Soy sauce']),
    ],
  },
  {
    id: 'casa-verde', name: 'Casa Verde', cuisine: 'Mexican', tags: ['Mexican'], area: 'East Liberty', price: '$$',
    rating: 4.4, reviews: 203, address: '6000 Penn Ave, East Liberty', hours: 'Open until 11 PM',
    blurb: 'Tacos, mole and big shared plates.',
    missing: ['Corn and flour tortillas share a griddle'],
    menu: [
      item('Carnitas tacos', 13, ['Pork', 'Corn tortilla', 'Onion', 'Cilantro']),
      item('Mushroom tacos', 12, ['Mushrooms', 'Corn tortilla', 'Salsa verde']),
      item('Chicken mole', 19, ['Chicken', 'Mole sauce'], 'Mole often contains nuts, seeds and chocolate'),
      item('Elote', 6, ['Corn', 'Mayo', 'Cotija', 'Chili']),
      item('Guacamole & chips', 9, ['Avocado', 'Lime', 'Onion', 'Tortilla chips'], 'Frying oil not listed'),
      item('Black beans & rice', 5, ['Black beans', 'Rice', 'Lard']),
    ],
  },
  {
    id: 'saffron-lane', name: 'Saffron Lane', cuisine: 'Indian', tags: ['Indian', 'Vegetarian'], area: 'Oakland', price: '$$',
    rating: 4.5, reviews: 310, address: '3610 Forbes Ave, Oakland', hours: 'Open until 10 PM',
    blurb: 'North Indian curries and a big vegetarian menu.',
    missing: ['Many sauces use ghee or cashew paste'],
    menu: [
      item('Chana masala', 14, ['Chickpeas', 'Tomato', 'Onion', 'Spices']),
      item('Paneer tikka', 16, ['Paneer', 'Yogurt', 'Spices']),
      item('Butter chicken', 18, ['Chicken', 'Butter', 'Cream', 'Cashews', 'Tomato']),
      item('Dal tadka', 12, ['Lentils', 'Ghee', 'Cumin', 'Garlic']),
      item('Garlic naan', 4, ['Naan', 'Garlic', 'Butter']),
      item('Vegetable biryani', 15, ['Rice', 'Vegetables', 'Saffron', 'Fried onions'], 'Spice blend not listed'),
    ],
  },
  {
    id: 'trattoria-nona', name: 'Trattoria Nona', cuisine: 'Italian', tags: ['Italian'], area: 'Bloomfield', price: '$$',
    rating: 4.6, reviews: 401, address: '4600 Liberty Ave, Bloomfield', hours: 'Open until 10 PM',
    blurb: 'Fresh pasta and wood-oven pizza.',
    missing: ['Pasta water shared between dishes'],
    menu: [
      item('Cacio e pepe', 18, ['Spaghetti', 'Pecorino', 'Black pepper']),
      item('Margherita pizza', 16, ['Pizza dough', 'Tomato', 'Mozzarella', 'Basil']),
      item('Pesto gnocchi', 19, ['Gnocchi', 'Pesto']),
      item('Arugula salad', 11, ['Arugula', 'Lemon', 'Parmesan', 'Pine nuts']),
      item('Roasted vegetables', 10, ['Zucchini', 'Peppers', 'Olive oil', 'Garlic']),
      item('Tiramisu', 9, ['Mascarpone', 'Egg', 'Coffee', 'Ladyfingers', 'Cocoa']),
    ],
  },
].map((r) => ({ ...r, menu: r.menu.map((m, i) => ({ ...m, id: `${r.id}-${i}` })) }));

export const CUISINES = ['Mediterranean', 'Japanese', 'Italian', 'Vegetarian', 'Thai', 'Mexican', 'Indian'];

export const restaurantById = (id) => RESTAURANTS.find((r) => r.id === id);

/** Check one menu item. Notes like "frying oil not listed" make it Needs confirmation. */
export function checkItem(it, needs) {
  const dish = { ingredients: it.ingredients.map((name, i) => ({ id: `${it.id}-${i}`, name, unsure: false })) };
  const check = checkDish(dish, needs);
  if (check.status === 'none' && it.note) return { ...check, status: 'confirm', reason: it.note };
  if (check.status === 'confirm' && !it.ingredients.length) return { ...check, reason: it.note || 'Ingredients not listed by restaurant' };
  return check;
}

/** Counts for a restaurant against a set of needs. */
export function checkRestaurant(r, needs) {
  const results = r.menu.map((it) => ({ item: it, check: checkItem(it, needs) }));
  const count = (s) => results.filter((x) => x.check.status === s).length;
  return { results, none: count('none'), confirm: count('confirm'), conflict: count('conflict'), total: r.menu.length };
}

/** Plain-language questions for staff, built from the group's needs and this menu. */
export function staffQuestions(r, needs) {
  const qs = [];
  const { results } = checkRestaurant(r, needs);
  for (const n of needs.filter((x) => x.kind === 'allergy')) {
    qs.push(`Do any dishes or sauces contain ${n.label.toLowerCase()}? How do you keep it separate in the kitchen?`);
  }
  for (const n of needs.filter((x) => x.kind === 'crosscontact')) {
    qs.push(`We have a cross-contact concern (${n.label.toLowerCase()}). ${n.note || 'How are shared fryers, grills and utensils handled?'}`);
  }
  for (const { item: it, check } of results) {
    if (check.status === 'confirm' && !it.ingredients.length) qs.push(`What’s in the ${it.name.toLowerCase()}?`);
    else if (check.status === 'confirm' && it.note) qs.push(`${it.name}: ${it.note.replace(/\.$/, '')} — can you tell us more?`);
  }
  // "Can it be made without X?" only makes sense when X isn't the main ingredient (listed first).
  const swappable = results.filter(
    (x) => x.check.status === 'conflict' && !x.check.conflicts.some((c) => c.ingredientName === x.item.ingredients[0])
  );
  for (const { item: it, check } of swappable.slice(0, 3)) {
    const ings = [...new Set(check.conflicts.map((c) => c.ingredientName.toLowerCase()))].join(' and ');
    qs.push(`Can the ${it.name.toLowerCase()} be made without ${ings}?`);
  }
  return [...new Set(qs)].slice(0, 8);
}
