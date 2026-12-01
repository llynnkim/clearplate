// ─────────────────────────────────────────────────────────────
// SAMPLE recipes.
//
// Written for this prototype as simple, everyday ideas. They are not
// tested recipes from a cookbook or a nutrition source, and every screen
// that shows them is labeled "Sample recipe".
//
// Each ingredient has a short `name` that ClearPlate checks against the
// group's needs (the same check used for dishes), plus the amount people
// read. `note` explains anything an ingredient list can't settle.
// A recipe's check is only about its listed ingredients. It can't know
// which brand someone buys or how their kitchen handles cross-contact.
// ─────────────────────────────────────────────────────────────
import { checkDish } from './matching.js';

const ing = (amount, name, note) => ({ amount, name, note: note || '' });

export const RECIPES = [
  {
    id: 'coconut-chickpea-curry',
    name: 'Coconut chickpea curry',
    category: 'main',
    minutes: 45,
    serves: 6,
    blurb: 'A mild, creamy curry that’s easy to make ahead and reheat.',
    ingredients: [
      ing('2 cans', 'chickpeas'),
      ing('1 can', 'coconut milk', 'Coconut milk isn’t dairy, but check the can for added ingredients.'),
      ing('1', 'onion'),
      ing('3 cloves', 'garlic'),
      ing('1 thumb', 'ginger'),
      ing('2 tbsp', 'curry powder'),
      ing('2 cups', 'spinach'),
      ing('2 tbsp', 'olive oil'),
      ing('To serve', 'rice'),
    ],
    steps: [
      'Soften the onion, garlic and ginger in the oil over medium heat, about 8 minutes.',
      'Stir in the curry powder for a minute, then add the chickpeas and coconut milk.',
      'Simmer for 20 minutes, stirring now and then. Fold in the spinach at the end.',
      'Serve with rice.',
    ],
  },
  {
    id: 'lemon-herb-orzo',
    name: 'Lemon herb orzo salad',
    category: 'side',
    minutes: 30,
    serves: 8,
    blurb: 'Bright and fresh, good at room temperature.',
    ingredients: [
      ing('1 lb', 'orzo', 'Orzo is wheat pasta. Gluten-free orzo exists if someone needs it.'),
      ing('2', 'lemons, juice and zest'),
      ing('1 cup', 'parsley and dill'),
      ing('1', 'cucumber'),
      ing('1 cup', 'cherry tomatoes'),
      ing('4 oz', 'feta', 'Leave it on the side if someone avoids dairy.'),
      ing('1/4 cup', 'olive oil'),
    ],
    steps: [
      'Cook the orzo in salted water until just tender, then rinse under cold water.',
      'Whisk the lemon juice, zest and olive oil with a pinch of salt.',
      'Toss everything together. Crumble the feta on top, or serve it on the side.',
    ],
  },
  {
    id: 'sesame-noodle-bowls',
    name: 'Sesame noodle bowls',
    category: 'main',
    minutes: 25,
    serves: 6,
    blurb: 'Cold noodles with crunchy vegetables and a sesame dressing.',
    ingredients: [
      ing('12 oz', 'rice noodles'),
      ing('3 tbsp', 'soy sauce', 'Most soy sauce has wheat. Tamari is usually gluten-free; check the label.'),
      ing('2 tbsp', 'toasted sesame oil'),
      ing('1 tbsp', 'rice vinegar'),
      ing('1 tbsp', 'maple syrup'),
      ing('2', 'carrots'),
      ing('1', 'red pepper'),
      ing('4', 'green onions'),
      ing('To top', 'sesame seeds'),
    ],
    steps: [
      'Cook the noodles, rinse under cold water and drain well.',
      'Whisk the soy sauce, sesame oil, vinegar and maple syrup.',
      'Slice the vegetables thinly and toss everything together. Top with sesame seeds.',
    ],
  },
  {
    id: 'roasted-squash-tahini',
    name: 'Roasted squash with tahini',
    category: 'side',
    minutes: 50,
    serves: 6,
    blurb: 'Sweet roasted squash with a lemony tahini drizzle.',
    ingredients: [
      ing('1 large', 'butternut squash'),
      ing('2 tbsp', 'olive oil'),
      ing('1/4 cup', 'tahini'),
      ing('1', 'lemon'),
      ing('1 clove', 'garlic'),
      ing('Handful', 'parsley'),
      ing('To top', 'pomegranate seeds'),
    ],
    steps: [
      'Heat the oven to 425°F. Cut the squash into wedges, toss with oil and salt.',
      'Roast for 35 to 40 minutes, turning once, until browned.',
      'Whisk the tahini with lemon juice, grated garlic and water until pourable.',
      'Drizzle over the squash and top with parsley and pomegranate.',
    ],
  },
  {
    id: 'olive-oil-citrus-cake',
    name: 'Olive oil citrus cake',
    category: 'dessert',
    minutes: 60,
    serves: 10,
    blurb: 'A moist, not-too-sweet cake that keeps well.',
    ingredients: [
      ing('1 3/4 cups', 'flour'),
      ing('1 cup', 'sugar'),
      ing('3', 'eggs'),
      ing('3/4 cup', 'olive oil'),
      ing('1/2 cup', 'orange juice'),
      ing('2', 'oranges, zest'),
      ing('2 tsp', 'baking powder'),
    ],
    steps: [
      'Heat the oven to 350°F and line a round cake pan.',
      'Whisk the eggs and sugar until pale, then whisk in the oil, juice and zest.',
      'Fold in the flour and baking powder with a pinch of salt.',
      'Bake for 40 to 45 minutes, until a skewer comes out clean.',
    ],
  },
  {
    id: 'berry-crumble-bars',
    name: 'Berry crumble bars',
    category: 'dessert',
    minutes: 40,
    serves: 12,
    blurb: 'Jammy berries between two layers of oat crumble.',
    ingredients: [
      ing('2 cups', 'rolled oats', 'Oats are often processed with wheat. Use certified gluten-free oats if someone needs them.'),
      ing('1 cup', 'flour'),
      ing('3/4 cup', 'brown sugar'),
      ing('1/2 cup', 'butter'),
      ing('3 cups', 'mixed berries'),
      ing('1 tbsp', 'cornstarch'),
    ],
    steps: [
      'Heat the oven to 375°F and line a square pan.',
      'Rub the butter into the oats, flour and sugar until it clumps.',
      'Press two-thirds into the pan, spread the berries tossed in cornstarch, and top with the rest.',
      'Bake for 30 to 35 minutes. Cool before slicing.',
    ],
  },
  {
    id: 'sparkling-cranberry-punch',
    name: 'Sparkling cranberry punch',
    category: 'drink',
    minutes: 10,
    serves: 12,
    blurb: 'Alcohol-free and easy to make in a big bowl.',
    ingredients: [
      ing('4 cups', 'cranberry juice'),
      ing('2 cups', 'orange juice'),
      ing('1 liter', 'sparkling water'),
      ing('1', 'lime, sliced'),
      ing('Handful', 'fresh mint'),
    ],
    steps: ['Stir the juices together in a large bowl or pitcher.', 'Add the sparkling water just before serving, with lime slices, mint and ice.'],
  },
  {
    id: 'peanut-noodle-salad',
    name: 'Peanut noodle salad',
    category: 'main',
    minutes: 25,
    serves: 6,
    blurb: 'Noodles in a creamy peanut-lime sauce.',
    ingredients: [
      ing('12 oz', 'spaghetti'),
      ing('1/2 cup', 'peanut butter'),
      ing('3 tbsp', 'soy sauce'),
      ing('2', 'limes'),
      ing('1 tbsp', 'honey'),
      ing('1', 'cucumber'),
      ing('To top', 'chopped peanuts'),
    ],
    steps: [
      'Cook the spaghetti, rinse and drain.',
      'Whisk the peanut butter, soy sauce, lime juice and honey with a splash of hot water.',
      'Toss with the noodles and cucumber. Top with peanuts.',
    ],
  },
  {
    id: 'black-bean-tacos',
    name: 'Black bean tacos',
    category: 'main',
    minutes: 30,
    serves: 6,
    blurb: 'A build-your-own spread; toppings on the side.',
    ingredients: [
      ing('2 cans', 'black beans'),
      ing('12', 'corn tortillas'),
      ing('1', 'red onion'),
      ing('2 tsp', 'cumin'),
      ing('2', 'avocados'),
      ing('1 cup', 'salsa', 'Jarred salsa is usually simple, but check the label.'),
      ing('On the side', 'sour cream', 'Serve on the side so people can skip it.'),
    ],
    steps: [
      'Cook the onion until soft, add cumin and the beans, and mash lightly.',
      'Warm the tortillas in a dry pan.',
      'Set out the beans, avocado, salsa and sour cream so people build their own.',
    ],
  },
  {
    id: 'greek-salad',
    name: 'Chopped Greek salad',
    category: 'side',
    minutes: 15,
    serves: 6,
    blurb: 'Crunchy, salty and quick.',
    ingredients: [
      ing('2', 'cucumbers'),
      ing('1 pint', 'cherry tomatoes'),
      ing('1/2', 'red onion'),
      ing('1/2 cup', 'kalamata olives'),
      ing('6 oz', 'feta'),
      ing('3 tbsp', 'olive oil'),
      ing('1 tbsp', 'red wine vinegar'),
    ],
    steps: ['Chop the vegetables.', 'Toss with olives, oil, vinegar and a pinch of oregano.', 'Crumble the feta on top.'],
  },
  {
    id: 'chocolate-dipped-strawberries',
    name: 'Chocolate-dipped strawberries',
    category: 'dessert',
    minutes: 20,
    serves: 8,
    blurb: 'Two ingredients, very little fuss.',
    ingredients: [ing('2 lb', 'strawberries'), ing('8 oz', 'dark chocolate')],
    steps: ['Melt the chocolate gently.', 'Dip the strawberries and set them on parchment until firm.'],
  },
  {
    id: 'mint-lemonade',
    name: 'Mint lemonade',
    category: 'drink',
    minutes: 15,
    serves: 8,
    blurb: 'Fresh lemonade with a handful of mint.',
    ingredients: [ing('6', 'lemons'), ing('3/4 cup', 'sugar'), ing('6 cups', 'water'), ing('Handful', 'fresh mint')],
    steps: ['Warm the sugar with a cup of water until dissolved.', 'Mix with lemon juice and the rest of the water. Add mint and ice.'],
  },
];

export const recipeById = (id) => RECIPES.find((r) => r.id === id);

/** Ingredients in the shape the dish checker uses. */
export const recipeIngredients = (r) => r.ingredients.map((x, i) => ({ id: `${r.id}-${i}`, name: x.name, unsure: false }));

/** Check a recipe's listed ingredients against needs (same rules as dishes). */
export function checkRecipe(r, needs) {
  return checkDish({ ingredients: recipeIngredients(r) }, needs);
}
