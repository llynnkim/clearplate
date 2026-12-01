# ClearPlate — potluck prototype

A working early version of ClearPlate, built from our Figma designs with React + Vite, Supabase and Vercel.

**Shared, early prototype.** People sign in with email and password. Gatherings, dishes, RSVPs and dietary needs are saved in Supabase and shared only with people who joined that gathering through its invite link. Each person controls the needs they share.

**ClearPlate never labels food as safe.** It only compares the ingredients people type in with the dietary needs people shared. It can't verify hidden ingredients, brands, preparation or cross-contact. Restaurants and menus in Explore are made-up sample data.

## Open it

- **Live prototype:** https://clearplate-pi.vercel.app/ (no install; any modern browser)
- **Device:** designed phone-first. Guests usually open an invite link on a phone (iPhone Safari or Android Chrome); hosts can use a phone or laptop. Works from 320px wide.
- **Try it:** create an account with any email + password → **New gathering** → **Create and get link** → open the link in a private window as a second person → reply, share a need, add a dish.

## What's real and what's faked

- **Real:** accounts, gatherings, RSVPs, invite links, dishes, shared needs, votes, recipe suggestions, the Wall. Saved in Supabase, live between people in the same gathering, protected by row-level security.
- **Faked / limited:** restaurants and menus are labelled sample data; recipes are 11 labelled sample recipes; photos are placeholders; no notifications, texts or emails; no SMS sign-in or forgotten-password reset; ingredient matching uses English word lists and can't see brands, preparation or cross-contact.

## Docs

- [P3.4 submission: change log, ethical audit, tests, evidence](docs/P3.4-submission.md)
- [Change log](docs/CHANGELOG.md)
- [Design system](docs/design-system.md)

---

## Stack (all on free plans)

- **React 19 + Vite 6**: the app (`src/`)
- **Supabase**: database, email + password sign-in, row-level security, live updates
- **Vercel**: hosting; deploys automatically from GitHub (`main` is live; other branches get preview links)

No paid services are used.

## Sign-in

Email and password, through Supabase Auth. The sign-in page follows the Figma two-step layout: step 1 asks for your email, and step 2 asks for your password, or for a name and password if you're new. "Confirm email" is turned off in Supabase so classmates can sign up without waiting for an email.

## Guest flow (invite links)

Opening `#/join/<code>` walks a guest through four phone-sized steps: the invite → "I'm going" / "Can't go" → name, email and password (skipped if already signed in) → choose which saved needs to share with this gathering → claim an open dish spot or an unclaimed dish. Progress survives a refresh. Dislikes are listed on dishes but never count as warnings.

## Recipes and eat-out voting

- **Recipes** (`#/recipes`) are out of the main navigation for the potluck beta. The page still works and is linked from Add a dish ("Browse sample recipes"), Profile (when you have saved or suggested recipes) and suggestions shown on the gathering page. They are a small set of sample recipes written for this prototype (`src/lib/recipes.js`), clearly labeled. Each is checked against the needs shared in a gathering you pick, with the same matching used for dishes. "I'll make this" / "Bring this" opens Add a dish with the ingredients filled in. Suggestions go to one person (or to the gathering's Wall).
- **Eat-out gatherings** let members suggest places (sample restaurants or any name/link), vote yes/no, mark times that work, and the host locks in a place and time. Places typed in by name aren't checked against a menu.

## Sharing and privacy

- Saved needs live on your profile and are private. A gathering only sees the ones you turn on for it.
- "Fill in my needs when I RSVP" (Profile) pre-switches categories set to "Always share" on the join screen. Nothing is shared until you press Share.
- Friends shows only what each person shared in gatherings you're both in.

## Database setup

In Supabase → SQL Editor, run these files once, in order:

1. `supabase/schema.sql`: tables, privacy rules, invites
2. `supabase/migration-2.sql`: saved needs, sharing, restaurants, eat-out gatherings
3. `supabase/migration-3.sql`: only a dish's creator, bringer or the host can edit it
4. `supabase/migration-4.sql`: RSVPs (going / can't go)
5. `supabase/migration-5.sql`: the Wall (messages inside a gathering), adding people you've gathered with to a new gathering, and the "Dislike" need type
6. `supabase/migration-6.sql`: a richer invite page for guests (first names of who's going, open dish spots, the host's note). The address stays hidden until someone replies.
7. `supabase/migration-7.sql`: eat-out voting (yes/no on places, places suggested by name or link, "When works?", voting deadline, host lock-in), recipe suggestions and saved recipes
8. `supabase/migration-8.sql`: per-category sharing choices on your profile ("Always share" / "Ask each time")
9. `supabase/migration-9.sql`: P3.4 ethics fixes: sharing defaults to "Ask each time", RSVP "Maybe", "Something else" needs that can be host-only, and Delete my account
10. `supabase/migration-10.sql`: optional "Getting there" access notes on gatherings
11. `supabase/migration-11.sql`: questions on a dish (beta). Everyone in the gathering can read a dish's questions and replies; only members can post, as themselves; the author or host can delete. Doesn't depend on migration-10.

The app still works if a newer migration hasn't been run yet: the features it adds just stay hidden.

`supabase/test-dish-permissions.sql` checks the dish rules on the real database and cleans up after itself.

## Run locally (optional)

```bash
npm install
npm run dev     # http://localhost:5173
```

## Future features (not built yet)

- **Sign in with a text-message code (SMS).** The Figma design uses a phone number and a 6-digit code. Supabase supports this, but it needs a paid SMS provider (for example Twilio), so it's left out of this prototype on purpose.
- Password reset and account deletion
- Notifications (the bell in the design) (adding a friend to a gathering doesn't text or email them; they see it next time they open ClearPlate)
- Real restaurant data (Explore uses sample menus)
- Photos (cover images, dish photos)

## Photo credits

Cover and landing photos are free to use under the [Unsplash License](https://unsplash.com/license) and are loaded from Unsplash's image server (`src/lib/photos.js`):

- Friends at dinner: [Karl Hedin](https://unsplash.com/photos/a-group-of-people-sitting-around-a-table-PS7SeQ-LELY)
- Shared dishes: [Luisa Brimble](https://unsplash.com/photos/people-eating-on-table-with-foods-aFzg83dvnAI)
- Friends talking over snacks: [avansear](https://unsplash.com/photos/three-women-talking-at-a-table-with-snacks-KQo-AY3NNns)

Dish thumbnails stay as icons on purpose: a stock photo next to someone's real dish could suggest ingredients that aren't in it.
