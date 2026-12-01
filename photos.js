// Real photos, free to use under the Unsplash License (https://unsplash.com/license).
// No attribution is required, but we credit the photographers here and in the README.
// Gathering covers are generic table scenes on purpose: a photo of a specific dish
// next to someone's real dish could suggest ingredients that aren't in it.
const u = (id, w) => `https://images.unsplash.com/photo-${id}?w=${w}&q=75&auto=format&fit=crop`;

export const PHOTOS = {
  friendsAtTable: {
    id: '1661006117166-6227bfc9c8b0',
    alt: 'Friends sitting around a dinner table in an apartment',
    credit: 'Karl Hedin on Unsplash',
    page: 'https://unsplash.com/photos/a-group-of-people-sitting-around-a-table-PS7SeQ-LELY',
  },
  sharedDishes: {
    id: '1592417817038-d13fd7342605',
    alt: 'Homemade dishes shared on a table, seen from above',
    credit: 'Luisa Brimble on Unsplash',
    page: 'https://unsplash.com/photos/people-eating-on-table-with-foods-aFzg83dvnAI',
  },
  friendsTalking: {
    id: '1762392633652-fa8ce811da3e',
    alt: 'Friends talking at a table with snacks',
    credit: 'avansear on Unsplash',
    page: 'https://unsplash.com/photos/three-women-talking-at-a-table-with-snacks-KQo-AY3NNns',
  },
};

export const photoSrc = (photo, width = 800) => u(photo.id, width);

const COVERS = [PHOTOS.sharedDishes, PHOTOS.friendsAtTable, PHOTOS.friendsTalking];

/** A stable cover for a gathering, picked from its name so the create-form preview matches. */
export function coverFor(name = '') {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COVERS[h % COVERS.length];
}
