// ─────────────────────────────────────────────────────────────
// ClearPlate store — shared data via Supabase
//
// Data lives in the Supabase database (see supabase/schema.sql), so it
// follows you across devices and is shared with people in each gathering.
// The database's privacy rules decide what each person can see or change;
// this file just loads it into one simple shape for the screens:
//
//   g = { id, name, date, time, location, description, slots,
//         hostId, isHost, inviteCode,
//         people:   [{ id, name, isMe, isHost }],
//         needs:    [{ id, personId, label, kind, watchFor, note }],
//         dishes:   [{ id, name, category, description, ingredients, bringerId, createdBy }],
//         activity: [{ id, at, text }] }
// ─────────────────────────────────────────────────────────────
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase.js';

let state = {
  ready: false, // finished checking whether someone is signed in
  loading: false,
  session: null,
  me: { id: null, name: '', email: '', city: '', bio: '', likes: [], dislikes: [], autoShare: false },
  profileNeeds: [], // your saved needs — private until shared
  savedRestaurants: [], // restaurant ids
  savedRecipes: [], // recipe ids (migration-7)
  recipeSuggestions: [], // sent to you or by you (migration-7)
  gatherings: [],
  error: '',
  profileLoaded: false, // true once your profile row has been read
  features: { rsvp: true, wall: true, votes: true, v9: true, dishQuestions: false }, // switched off if the database update for it hasn't been run yet
};
const listeners = new Set();

function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}

export function useStore() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state
  );
}

/** Current state outside React (e.g. right after an await). */
export const getState = () => state;

export const uid = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Turn Supabase errors into sentences people can act on.
export function friendlyError(error) {
  const msg = error?.message || String(error || '');
  if (/invalid login credentials/i.test(msg)) return 'That email and password don’t match an account.';
  if (/already registered|already been registered/i.test(msg)) return 'There’s already an account with that email. Try signing in.';
  if (/password should be at least/i.test(msg)) return 'Use a password with at least 6 characters.';
  if (/email not confirmed/i.test(msg)) return 'Confirm your email first — check your inbox for a link from Supabase.';
  if (/kind_check/i.test(msg)) return 'This need type needs a database update. Run supabase/migration-5.sql in Supabase.';
  if (/rate limit/i.test(msg)) return 'Too many attempts. Wait a minute and try again.';
  if (/failed to fetch|network/i.test(msg)) return 'Can’t reach the server. Check your internet connection.';
  if (/relation .* does not exist|could not find the table|schema cache/i.test(msg))
    return 'The database isn’t set up yet. Run supabase/schema.sql in the Supabase SQL Editor.';
  if (/row-level security|permission denied/i.test(msg)) return 'You don’t have permission to do that.';
  return msg || 'Something went wrong.';
}

function fail(error) {
  throw new Error(friendlyError(error));
}

// ── Loading ───────────────────────────────────────────────────

const EMBED_RSVP = '*, members(user_id, joined_at, rsvp, profile:profiles(id, name, city, likes, dislikes)), needs(*), dishes(*), activity(*)';
const EMBED = '*, members(user_id, joined_at, profile:profiles(id, name, city, likes, dislikes)), needs(*), dishes(*), activity(*)';

/** Load gatherings; if the RSVP column isn't in the database yet (migration-4 not run), load without it. */
async function loadGatherings() {
  if (state.features.rsvp) {
    const res = await supabase.from('gatherings').select(EMBED_RSVP).order('date', { ascending: true });
    if (!res.error || !/rsvp/i.test(res.error.message || '')) return res;
    setState((s) => ({ features: { ...s.features, rsvp: false } }));
  }
  return supabase.from('gatherings').select(EMBED).order('date', { ascending: true });
}

function shape(row, meId) {
  const members = [...(row.members || [])].sort((a, b) => {
    if (a.user_id === row.host_id) return -1;
    if (b.user_id === row.host_id) return 1;
    return String(a.joined_at).localeCompare(String(b.joined_at));
  });
  return {
    id: row.id,
    kind: row.kind || 'potluck',
    restaurantIds: row.restaurant_ids || [],
    // Eat-out voting (migration-7); undefined columns just read as empty.
    voteClosesAt: row.vote_closes_at ? Date.parse(row.vote_closes_at) : null,
    chosenPlace: row.chosen_place || null,
    pollDate: row.poll_date || null,
    pollTime: row.poll_time ? String(row.poll_time).slice(0, 5) : null,
    name: row.name,
    date: row.date,
    time: String(row.time || '').slice(0, 5),
    location: row.location,
    description: row.description,
    accessNote: row.access_note || '',
    slots: row.slots || {},
    createdAt: Date.parse(row.created_at),
    hostId: row.host_id,
    isHost: row.host_id === meId,
    inviteCode: row.invite_code,
    people: members.map((m) => ({
      id: m.user_id,
      name: m.profile?.name || 'Guest',
      city: m.profile?.city || '',
      likes: m.profile?.likes || [],
      dislikes: m.profile?.dislikes || [],
      isMe: m.user_id === meId,
      isHost: m.user_id === row.host_id,
      // 'going' | 'not_going' | null (no reply yet). Hosts always count as going.
      rsvp: m.user_id === row.host_id ? 'going' : m.rsvp || null,
    })),
    needs: [...(row.needs || [])]
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((n) => ({ id: n.id, personId: n.person_id, sourceId: n.source_id || null, label: n.label, kind: n.kind, watchFor: n.watch_for || [], note: n.note || '', hostOnly: Boolean(n.host_only) })),
    dishes: [...(row.dishes || [])]
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((d) => ({
        id: d.id,
        name: d.name,
        category: d.category,
        description: d.description || '',
        ingredients: Array.isArray(d.ingredients) ? d.ingredients : [],
        bringerId: d.bringer_id,
        createdBy: d.created_by,
      })),
    activity: [...(row.activity || [])]
      .map((a) => ({ id: a.id, at: Date.parse(a.at), text: a.text, actorId: a.actor_id || null }))
      .sort((a, b) => b.at - a.at),
  };
}

let refreshTimer = null;
let refreshing = null;

export async function refresh() {
  const meId = state.session?.user?.id;
  if (!meId) return;
  if (refreshing) return refreshing; // one at a time
  refreshing = (async () => {
    const v7 = state.features.votes;
    const none = () => Promise.resolve({ data: [] });
    const [{ data: rows, error }, { data: profile }, { data: pneeds }, { data: saved }, wallRes, votesRes, placesRes, addedRes, timesRes, suggRes, savedRecRes, v9Res, accessRes, dishMsgRes] = await Promise.all([
      loadGatherings(),
      supabase.from('profiles').select('*').eq('id', meId).maybeSingle(),
      supabase.from('profile_needs').select('*').order('created_at', { ascending: true }),
      supabase.from('saved_restaurants').select('restaurant_id'),
      state.features.wall
        ? supabase.from('wall_posts').select('*').order('created_at', { ascending: false }).limit(1000)
        : Promise.resolve({ data: [] }),
      v7 ? supabase.from('place_votes').select('*') : none(),
      v7 ? supabase.from('custom_places').select('*').order('created_at', { ascending: true }) : none(),
      v7 ? supabase.from('shortlist_added_by').select('*') : none(),
      v7 ? supabase.from('time_votes').select('*') : none(),
      v7 ? supabase.from('recipe_suggestions').select('*').order('created_at', { ascending: false }) : none(),
      v7 ? supabase.from('saved_recipes').select('recipe_id') : none(),
      supabase.from('profile_needs').select('host_only').limit(1),
      supabase.from('gatherings').select('access_note').limit(1),
      // Questions on a dish (migration-11). If the table isn't there yet, the feature stays hidden.
      supabase.from('dish_messages').select('*').order('created_at', { ascending: true }).limit(2000),
    ]);
    // Voting + recipe suggestions (migration-7). If not there yet, hide those features.
    const votesMissing = Boolean(votesRes.error || placesRes.error || timesRes.error || suggRes.error);
    const by = (list, gid) => (list || []).filter((x) => x.gathering_id === gid);
    // Wall (migration-5). If the table isn't there yet, hide the Wall instead of failing.
    const wallMissing = Boolean(wallRes.error);
    const posts = wallRes.data || [];
    if (error) {
      setState({ loading: false, error: friendlyError(error) });
      return;
    }
    setState((s) => ({
      loading: false,
      error: '',
      profileLoaded: Boolean(profile),
      me: {
        ...s.me,
        name: profile ? profile.name || '' : s.me.name,
        city: profile?.city || '',
        bio: profile?.bio || '',
        likes: profile?.likes || [],
        dislikes: profile?.dislikes || [],
        autoShare: Boolean(profile?.auto_share),
        sharePrefs: profile?.share_prefs && typeof profile.share_prefs === 'object' ? profile.share_prefs : null,
        createdAt: profile?.created_at ? Date.parse(profile.created_at) : null,
      },
      profileNeeds: (pneeds || []).map((n) => ({ id: n.id, label: n.label, kind: n.kind, watchFor: n.watch_for || [], note: n.note || '', hostOnly: Boolean(n.host_only) })),
      savedRestaurants: (saved || []).map((x) => x.restaurant_id),
      features: { ...s.features, v9: !v9Res.error, access: !accessRes.error, dishQuestions: !dishMsgRes.error, sharePrefs: Boolean(profile && 'share_prefs' in profile), wall: s.features.wall && !wallMissing, votes: s.features.votes && !votesMissing },
      savedRecipes: votesMissing ? [] : (savedRecRes.data || []).map((x) => x.recipe_id),
      recipeSuggestions: votesMissing
        ? []
        : (suggRes.data || []).map((x) => ({ id: x.id, gatheringId: x.gathering_id, recipeId: x.recipe_id, fromUser: x.from_user, toUser: x.to_user, message: x.message, at: Date.parse(x.created_at) })),
      gatherings: (rows || []).map((r) => {
        const g = shape(r, meId);
        g.wall = posts
          .filter((p) => p.gathering_id === g.id)
          .map((p) => ({ id: p.id, authorId: p.author_id, body: p.body, at: Date.parse(p.created_at) }));
        g.dishMessages = dishMsgRes.error
          ? []
          : by(dishMsgRes.data, g.id).map((m) => ({ id: m.id, dishId: m.dish_id, authorId: m.author_id, body: m.body, at: Date.parse(m.created_at) }));
        const inGathering = new Set(g.people.map((p) => p.id));
        g.placeVotes = by(votesRes.data, g.id).filter((v) => inGathering.has(v.user_id)).map((v) => ({ placeId: v.place_id, userId: v.user_id, vote: v.vote }));
        g.customPlaces = by(placesRes.data, g.id).map((x) => ({ id: x.id, name: x.name, url: x.url || '', addedBy: x.added_by, at: Date.parse(x.created_at) }));
        g.shortlistBy = Object.fromEntries(by(addedRes.data, g.id).map((x) => [x.restaurant_id, x.added_by]));
        g.timeVotes = by(timesRes.data, g.id).filter((v) => inGathering.has(v.user_id)).map((v) => ({ date: v.slot_date, time: String(v.slot_time).slice(0, 5), userId: v.user_id }));
        return g;
      }),
    }));
  })();
  try {
    await refreshing;
  } finally {
    refreshing = null;
  }
  if (channel && state.features.dishQuestions !== subscribedDishQ) {
    unsubscribe();
    subscribe();
  }
}

// Refresh soon — groups several quick changes into one reload.
function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, 250);
}

// ── Live updates: reload when anyone changes something we can see ──
let channel = null;
// dish_messages (migration-11) is only listened to once we know the table exists,
// so live updates for everything else keep working before the migration is run.
let subscribedDishQ = false;
function subscribe() {
  if (channel) return;
  subscribedDishQ = state.features.dishQuestions;
  channel = supabase.channel('clearplate-changes');
  for (const table of ['gatherings', 'members', 'needs', 'dishes', 'activity', 'profile_needs', 'wall_posts', 'place_votes', 'custom_places', 'shortlist_added_by', 'time_votes', 'recipe_suggestions', ...(subscribedDishQ ? ['dish_messages'] : [])]) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, refreshSoon);
  }
  channel.subscribe();
}
function unsubscribe() {
  if (channel) supabase.removeChannel(channel);
  channel = null;
}

// ── Sign-in state ─────────────────────────────────────────────

function applySession(session) {
  const user = session?.user || null;
  const changedUser = user?.id !== state.session?.user?.id;
  setState({
    ready: true,
    session,
    me: user ? { ...state.me, id: user.id, email: user.email, name: user.user_metadata?.name || state.me.name } : { id: null, name: '', email: '', city: '', bio: '', likes: [], dislikes: [], autoShare: false },
    ...(changedUser ? { gatherings: [], profileNeeds: [], savedRestaurants: [], savedRecipes: [], recipeSuggestions: [], loading: Boolean(user) } : {}),
  });
  if (user && changedUser) {
    refresh();
    subscribe();
  }
  if (!user) unsubscribe();
}

if (typeof window !== 'undefined') {
  supabase.auth.getSession().then(({ data }) => applySession(data.session));
  supabase.auth.onAuthStateChange((_event, session) => applySession(session));
  // Catch up when coming back to the tab (e.g. phone was asleep).
  window.addEventListener('focus', refreshSoon);
}

export async function signUp({ name, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() }, emailRedirectTo: window.location.href },
  });
  if (error) fail(error);
  // If "Confirm email" is on in Supabase, there's no session until they click the link.
  return { needsConfirmation: !data.session };
}

// ── Questions on a dish (migration-11) ─────────────────────────
// Everyone in the gathering can read them. Only what the person types is
// saved: no dietary needs are attached.

export async function postDishMessage(g, dishId, body) {
  const text = body.trim();
  if (!text) return;
  if (text.length > 500) throw new Error('Keep it under 500 characters.');
  const { error } = await supabase.from('dish_messages').insert({ gathering_id: g.id, dish_id: dishId, author_id: state.me.id, body: text });
  if (error) fail(error);
  await refresh();
}

export async function deleteDishMessage(messageId) {
  const { data, error } = await supabase.from('dish_messages').delete().eq('id', messageId).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the person who wrote it or the host can delete this.');
  await refresh();
}

/** Who answers questions on a dish: the person bringing it, else whoever added it. */
export const dishAnswererId = (d) => d.bringerId || d.createdBy || null;

/** A dish "needs a reply" when its newest message isn't from the person answering. */
export function dishThread(g, d) {
  const messages = (g.dishMessages || []).filter((m) => m.dishId === d.id);
  const answerer = dishAnswererId(d);
  const last = messages[messages.length - 1];
  return { messages, answerer, waiting: Boolean(last && answerer && last.authorId !== answerer) };
}

// ── Wall ──────────────────────────────────────────────────────

export async function postToWall(gatheringId, body) {
  const text = body.trim();
  if (!text) return;
  const { error } = await supabase.from('wall_posts').insert({ gathering_id: gatheringId, author_id: state.me.id, body: text });
  if (error) fail(error);
  await refresh();
}

export async function deleteWallPost(postId) {
  const { data, error } = await supabase.from('wall_posts').delete().eq('id', postId).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the person who wrote it or the host can delete this.');
  await refresh();
}

// ── Inviting people you've gathered with ──────────────────────

/** Adds friends to a gathering you host. They see it as "Reply needed". Returns how many were added. */
export async function inviteFriends(gatheringId, friendIds) {
  if (!friendIds.length) return 0;
  const { data, error } = await supabase.rpc('invite_friends', { gid: gatheringId, friend_ids: friendIds });
  if (error) fail(error);
  await refresh();
  return data || 0;
}

/** Everyone you've been in a gathering with (most gatherings together first). */
export function knownPeople(gatherings) {
  const map = new Map();
  for (const g of gatherings) {
    for (const p of g.people) {
      if (p.isMe) continue;
      const f = map.get(p.id) || { id: p.id, name: p.name, count: 0 };
      f.count += 1;
      map.set(p.id, f);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// ── RSVPs ─────────────────────────────────────────────────────

/** status: 'going' | 'not_going' */
export async function setRsvp(gatheringId, status) {
  const { error } = await supabase.rpc('set_rsvp', { gid: gatheringId, status });
  if (error) fail(error);
  await refresh();
}

export async function signIn({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) fail(error);
}

export async function signOut() {
  await supabase.auth.signOut();
}

// ── People helpers ────────────────────────────────────────────

export const personName = (g, personId) => {
  const p = g.people.find((x) => x.id === personId);
  if (!p) return 'Someone';
  return p.isMe ? 'You' : p.name;
};

/** "Lynn Park (you)" or a guest's name. */
export const displayName = (p) => (!p ? 'Someone' : p.isMe ? `${p.name} (you)` : p.name);

const myName = () => state.me.name || 'Someone';

async function logActivity(gatheringId, text) {
  // Activity is nice-to-have: don't fail the real change if this doesn't save.
  await supabase.from('activity').insert({ gathering_id: gatheringId, actor_id: state.me.id, text });
}

// ── Profile ───────────────────────────────────────────────────

export async function setMyName(name) {
  const clean = name.trim();
  const { error } = await supabase.from('profiles').update({ name: clean }).eq('id', state.me.id);
  if (error) fail(error);
  await supabase.auth.updateUser({ data: { name: clean } });
  setState((s) => ({ me: { ...s.me, name: clean } }));
  await refresh();
}

// ── Gatherings ────────────────────────────────────────────────

export const DEFAULT_SLOTS = { main: 2, side: 2, dessert: 2, drink: 1 };

const gatheringRow = (v) => ({
  ...(v.kind === 'eatout' ? { kind: 'eatout' } : {}),
  name: v.name.trim(),
  date: v.date,
  time: v.time,
  location: v.location.trim(),
  description: v.description.trim(),
  // "Getting there" (migration-10). Only sent when the column exists.
  ...(state.features.access ? { access_note: (v.accessNote || '').trim().slice(0, 300) } : {}),
  slots: v.slots,
  // Voting deadline (eat-out, migration-7). Only sent when the column exists.
  ...(v.kind === 'eatout' && state.features.votes ? { vote_closes_at: v.voteClosesAt ? new Date(v.voteClosesAt).toISOString() : null } : {}),
});

/** values: { name, date, time, location, description, slots } → new id */
export async function createGathering(values) {
  const { data, error } = await supabase
    .from('gatherings')
    .insert({ ...gatheringRow(values), host_id: state.me.id })
    .select('id')
    .single();
  if (error) fail(error);
  await logActivity(data.id, `${myName()} created this gathering`);
  await refresh();
  return data.id;
}

export async function editGatheringDetails(id, values) {
  const { error } = await supabase.from('gatherings').update(gatheringRow(values)).eq('id', id);
  if (error) fail(error);
  await logActivity(id, `${myName()} edited the details`);
  await refresh();
}

export async function deleteGathering(id) {
  const { error } = await supabase.from('gatherings').delete().eq('id', id);
  if (error) fail(error);
  await refresh();
}

export async function leaveGathering(id) {
  await logActivity(id, `${myName()} left`);
  const { error } = await supabase.from('members').delete().eq('gathering_id', id).eq('user_id', state.me.id);
  if (error) fail(error);
  await refresh();
}

export async function removeGuest(gatheringId, personId, name) {
  const { error } = await supabase.from('members').delete().eq('gathering_id', gatheringId).eq('user_id', personId);
  if (error) fail(error);
  await logActivity(gatheringId, `${myName()} removed ${name}`);
  await refresh();
}

// ── Invites ───────────────────────────────────────────────────

export const inviteLink = (g) => `${window.location.origin}${window.location.pathname}#/join/${g.inviteCode}`;

export async function getInvite(code) {
  // get_invite_details() comes from migration-6; fall back to the original get_invite().
  const detailed = await supabase.rpc('get_invite_details', { code });
  if (!detailed.error) {
    const row = Array.isArray(detailed.data) ? detailed.data[0] : detailed.data;
    if (!row) return null;
    return {
      detailed: true,
      gatheringId: row.gathering_id,
      name: row.name,
      kind: row.kind || 'potluck',
      date: row.date,
      time: String(row.time || '').slice(0, 5),
      description: row.description || '',
      hostName: row.host_name,
      goingNames: row.going_names || [],
      goingCount: row.going_count || 0,
      openSpots: row.open_spots || 0,
      alreadyMember: row.already_member,
      myRsvp: row.my_rsvp || null,
    };
  }
  if (!/get_invite_details|could not find the function|does not exist/i.test(detailed.error.message || '')) fail(detailed.error);
  const { data, error } = await supabase.rpc('get_invite', { code });
  if (error) fail(error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    detailed: false,
    gatheringId: row.gathering_id,
    name: row.name,
    kind: null,
    date: row.date,
    time: String(row.time || '').slice(0, 5),
    description: '',
    hostName: row.host_name,
    goingNames: [],
    goingCount: null,
    openSpots: null,
    memberCount: row.member_count,
    alreadyMember: row.already_member,
    myRsvp: null,
  };
}

export async function joinGathering(code) {
  const { data, error } = await supabase.rpc('join_gathering', { code });
  if (error) fail(error);
  // Nothing is shared on join. The guest flow's "Share your food needs" step
  // fills in toggles from your sharing preferences, and you confirm there.
  await refresh();
  return data;
}

// ── Profile details and saved needs ───────────────────────────

/** patch: any of { name, city, bio, likes, dislikes, autoShare } */
export async function updateProfile(patch) {
  const row = {};
  if ('name' in patch) row.name = patch.name.trim();
  if ('city' in patch) row.city = patch.city.trim();
  if ('bio' in patch) row.bio = patch.bio.trim();
  if ('likes' in patch) row.likes = patch.likes;
  if ('dislikes' in patch) row.dislikes = patch.dislikes;
  if ('autoShare' in patch) row.auto_share = patch.autoShare;
  if ('sharePrefs' in patch) row.share_prefs = patch.sharePrefs;
  setState((s) => ({ me: { ...s.me, ...patch } })); // feels instant
  const { error } = await supabase.from('profiles').update(row).eq('id', state.me.id);
  if (error) {
    await refresh();
    fail(error);
  }
  if (row.name) await supabase.auth.updateUser({ data: { name: row.name } });
  await refresh();
}

const needRowFromProfile = (gatheringId, n) => ({
  gathering_id: gatheringId,
  person_id: state.me.id,
  source_id: n.id,
  label: n.label,
  kind: n.kind,
  watch_for: n.watchFor || [],
  note: n.note || '',
  ...(state.features.v9 ? { host_only: Boolean(n.hostOnly) } : {}),
});

/** Save a need to your profile (private). Returns its id. Editing updates every gathering it's shared with. */
export async function saveProfileNeed(need) {
  const row = {
    label: need.label.trim(),
    kind: need.kind,
    note: (need.note || '').trim(),
    watch_for: (need.watchFor || []).map((w) => w.trim()).filter(Boolean),
    ...(state.features.v9 ? { host_only: need.kind === 'other' && Boolean(need.hostOnly) } : {}),
  };
  if (need.id) {
    const { error } = await supabase.from('profile_needs').update(row).eq('id', need.id);
    if (error) fail(error);
    await refresh();
    return need.id;
  }
  const { data, error } = await supabase.from('profile_needs').insert({ ...row, user_id: state.me.id }).select('id').single();
  if (error) fail(error);
  await refresh();
  return data.id;
}

/** Delete a saved need — also un-shares it from every gathering. */
export async function deleteProfileNeed(id) {
  const { error } = await supabase.from('profile_needs').delete().eq('id', id);
  if (error) fail(error);
  await refresh();
}

/** Is this saved need shared with this gathering? */
export const isShared = (g, profileNeedId) => g.needs.some((n) => n.sourceId === profileNeedId && g.people.find((p) => p.id === n.personId)?.isMe);

/** Share or un-share one saved need with one gathering. */
export async function setNeedShared(gatheringId, profileNeed, on) {
  const { error } = on
    ? await supabase.from('needs').insert(needRowFromProfile(gatheringId, profileNeed))
    : await supabase.from('needs').delete().eq('gathering_id', gatheringId).eq('source_id', profileNeed.id).eq('person_id', state.me.id);
  if (error && !/duplicate/i.test(error.message)) fail(error);
  if (on) await logActivity(gatheringId, `${myName()} shared a need: ${profileNeed.label}`);
  await refresh();
}

// ── Restaurants (sample data) ─────────────────────────────────

export async function toggleSavedRestaurant(rid) {
  const saved = state.savedRestaurants.includes(rid);
  setState((s) => ({ savedRestaurants: saved ? s.savedRestaurants.filter((x) => x !== rid) : [...s.savedRestaurants, rid] }));
  const { error } = saved
    ? await supabase.from('saved_restaurants').delete().eq('user_id', state.me.id).eq('restaurant_id', rid)
    : await supabase.from('saved_restaurants').insert({ user_id: state.me.id, restaurant_id: rid });
  if (error) {
    await refresh();
    fail(error);
  }
  return !saved;
}

/** Add or remove a restaurant from an eat-out gathering's shortlist. Returns true if now on it. */
export async function toggleShortlist(gatheringId, restaurant) {
  const { data, error } = await supabase.rpc('toggle_restaurant', { gid: gatheringId, rid: restaurant.id, rname: restaurant.name });
  if (error) fail(error);
  await refresh();
  return data;
}

// ── Dietary needs (always your own) ───────────────────────────

/** need: { id?, label, kind, watchFor: [], note } */
export async function saveNeed(gatheringId, need) {
  const row = {
    label: need.label.trim(),
    kind: need.kind,
    note: (need.note || '').trim(),
    watch_for: (need.watchFor || []).map((w) => w.trim()).filter(Boolean),
  };
  const { error } = need.id
    ? await supabase.from('needs').update(row).eq('id', need.id)
    : await supabase.from('needs').insert({ ...row, gathering_id: gatheringId, person_id: state.me.id });
  if (error) fail(error);
  await logActivity(gatheringId, need.id ? `${myName()} updated a shared need` : `${myName()} shared a need: ${row.label}`);
  await refresh();
}

export async function deleteNeed(gatheringId, needId) {
  const { error } = await supabase.from('needs').delete().eq('id', needId);
  if (error) fail(error);
  await logActivity(gatheringId, `${myName()} removed a shared need`);
  await refresh();
}

// ── Dishes ────────────────────────────────────────────────────

/** dish: { id?, name, category, description, ingredients: [{id, name, unsure}], bringerId } */
export async function saveDish(gatheringId, dish) {
  const row = {
    name: dish.name.trim(),
    category: dish.category,
    description: (dish.description || '').trim(),
    ingredients: dish.ingredients.map((i) => ({ id: i.id, name: i.name.trim(), unsure: Boolean(i.unsure) })),
    bringer_id: dish.bringerId || null,
  };
  if (dish.id) {
    // The database only lets the dish's creator, its bringer or the host edit it.
    // A blocked edit isn't an error from Supabase — it just changes 0 rows — so check.
    const { data, error } = await supabase.from('dishes').update(row).eq('id', dish.id).select('id');
    if (error) fail(error);
    if (!data?.length) {
      await refresh();
      throw new Error('Only the person who added this dish, the person bringing it, or the host can edit it.');
    }
  } else {
    const { error } = await supabase.from('dishes').insert({ ...row, gathering_id: gatheringId, created_by: state.me.id });
    if (error) fail(error);
  }
  const g = state.gatherings.find((x) => x.id === gatheringId);
  const bringer = g?.people.find((p) => p.id === row.bringer_id);
  const text = dish.id
    ? `${myName()} updated ${row.name}`
    : bringer
      ? bringer.isMe
        ? `${myName()} is bringing ${row.name}`
        : `${myName()} added ${row.name} for ${bringer.name}`
      : `${myName()} added ${row.name} (unclaimed)`;
  await logActivity(gatheringId, text);
  await refresh();
}

/** Who may edit a dish (the database enforces the same rule). */
export function canEditDish(g, dish) {
  const me = state.me.id;
  return Boolean(me) && (dish.createdBy === me || dish.bringerId === me || g.isHost);
}

/** Who may remove a dish (the database enforces the same rule). */
export const canRemoveDish = (g, dish) => dish.createdBy === state.me.id || g.isHost;

/** "I'll bring it" for an unclaimed dish. Only sets you as the bringer. */
export async function claimDish(gatheringId, dish) {
  const { data, error } = await supabase.rpc('claim_dish', { did: dish.id });
  if (error) fail(error);
  await refresh();
  if (!data) throw new Error('Someone already claimed this dish.');
}

export async function deleteDish(gatheringId, dish) {
  const { data, error } = await supabase.from('dishes').delete().eq('id', dish.id).select('id');
  if (error) fail(error);
  if (!data?.length) {
    await refresh();
    throw new Error('Only the person who added this dish or the host can remove it.');
  }
  await logActivity(gatheringId, `${myName()} removed ${dish.name}`);
  await refresh();
}

// ── Eat-out voting (migration-7) ──────────────────────────────

/** vote: 'yes' | 'no' | null (take it back) */
export async function castVote(gatheringId, placeId, vote) {
  const { error } = vote
    ? await supabase.from('place_votes').upsert({ gathering_id: gatheringId, place_id: placeId, user_id: state.me.id, vote, updated_at: new Date().toISOString() })
    : await supabase.from('place_votes').delete().eq('gathering_id', gatheringId).eq('place_id', placeId).eq('user_id', state.me.id);
  if (error) fail(/row-level security/i.test(error.message) ? { message: 'Voting is closed for this gathering.' } : error);
  await refresh();
}

/** Suggest a place by name or link. Returns the new place's name. */
export async function suggestPlace(g, text, sample) {
  const raw = text.trim();
  if (!raw) throw new Error('Type a place name or paste a link.');
  if (sample) {
    if (!g.restaurantIds.includes(sample.id)) await toggleShortlist(g.id, sample);
    return sample.name;
  }
  let name = raw;
  let url = '';
  if (/^https?:\/\//i.test(raw) || /^www\./i.test(raw)) {
    url = /^https?:/i.test(raw) ? raw : `https://${raw}`;
    try {
      name = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      throw new Error('That link doesn’t look right. Try pasting it again.');
    }
  }
  if (name.length > 80) throw new Error('Keep the name under 80 characters.');
  const { error } = await supabase.from('custom_places').insert({ gathering_id: g.id, added_by: state.me.id, name, url });
  if (error) fail(/row-level security/i.test(error.message) ? { message: 'Voting is closed, so new places can’t be added.' } : error);
  await logActivity(g.id, `${myName()} suggested ${name}`);
  await refresh();
  return name;
}

export async function removeCustomPlace(g, place) {
  const { data, error } = await supabase.from('custom_places').delete().eq('id', place.id).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the person who suggested it or the host can remove it.');
  await logActivity(g.id, `${myName()} removed ${place.name}`);
  await refresh();
}

/** "When works?": mark or unmark a time you can make. */
export async function toggleTime(gatheringId, date, time, on) {
  const { error } = on
    ? await supabase.from('time_votes').insert({ gathering_id: gatheringId, slot_date: date, slot_time: time, user_id: state.me.id })
    : await supabase.from('time_votes').delete().eq('gathering_id', gatheringId).eq('slot_date', date).eq('slot_time', time).eq('user_id', state.me.id);
  if (error && !/duplicate/i.test(error.message)) fail(/row-level security/i.test(error.message) ? { message: 'Voting is closed for this gathering.' } : error);
  await refresh();
}

/** Host: lock in a place and time. Voting closes. */
export async function lockIn(g, { placeId, placeName, location, date, time }) {
  const patch = { chosen_place: placeId, date, time, location: location || g.location };
  // Remember what the "When works?" grid was built around, so it doesn't move.
  if (!g.pollDate) Object.assign(patch, { poll_date: g.date, poll_time: g.time });
  const { data, error } = await supabase.from('gatherings').update(patch).eq('id', g.id).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the host can lock it in.');
  await logActivity(g.id, `${myName()} locked in ${placeName}`);
  await refresh();
}

/** Host: undo a lock-in so people can vote again. */
export async function reopenVoting(g) {
  const { data, error } = await supabase.from('gatherings').update({ chosen_place: null }).eq('id', g.id).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the host can reopen voting.');
  await logActivity(g.id, `${myName()} reopened voting`);
  await refresh();
}

// ── Recipes (migration-7) ─────────────────────────────────────

/** Suggest a recipe to people in a gathering. Returns how many were sent. */
export async function suggestRecipe(gatheringId, recipe, toIds, message) {
  const rows = toIds.map((to) => ({ gathering_id: gatheringId, recipe_id: recipe.id, from_user: state.me.id, to_user: to, message: message.trim().slice(0, 300) }));
  if (!rows.length) return 0;
  const { error } = await supabase.from('recipe_suggestions').insert(rows);
  if (error) fail(error);
  await refresh();
  return rows.length;
}

export async function dismissSuggestion(id) {
  const { error } = await supabase.from('recipe_suggestions').delete().eq('id', id);
  if (error) fail(error);
  await refresh();
}

export async function toggleSavedRecipe(recipeId) {
  const saved = state.savedRecipes.includes(recipeId);
  setState((s) => ({ savedRecipes: saved ? s.savedRecipes.filter((x) => x !== recipeId) : [...s.savedRecipes, recipeId] }));
  const { error } = saved
    ? await supabase.from('saved_recipes').delete().eq('recipe_id', recipeId).eq('user_id', state.me.id)
    : await supabase.from('saved_recipes').insert({ recipe_id: recipeId, user_id: state.me.id });
  if (error && !/duplicate/i.test(error.message)) {
    await refresh();
    fail(error);
  }
}

// ── Sharing preferences (migration-8) ─────────────────────────

/** Default per-category choice when "Fill in my needs" is on. */
// P3.4 ethics fix: every category defaults to "Ask each time" (was: allergies, diets and cross-contact "Always share").
export const DEFAULT_SHARE_PREFS = { allergy: 'ask', intolerance: 'ask', preference: 'ask', dislike: 'ask', crosscontact: 'ask', other: 'ask' };

/** Should this saved need start switched on when joining a gathering? */
export function prefillsOn(me, need) {
  if (!me.autoShare) return false;
  const prefs = { ...DEFAULT_SHARE_PREFS, ...(me.sharePrefs || {}) };
  return prefs[need.kind] === 'always';
}

/** Change your password (you're already signed in). */
export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) fail(error);
}

// ── Invite link reset (P3.4 ethics fix) ───────────────────────

/** Host: replace the invite code. The old link stops working immediately. */
export async function resetInviteLink(g) {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const code = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { data, error } = await supabase.from('gatherings').update({ invite_code: code }).eq('id', g.id).select('id');
  if (error) fail(error);
  if (!data?.length) throw new Error('Only the host can reset the invite link.');
  await logActivity(g.id, `${myName()} made a new invite link`);
  await refresh();
}

// ── Data and privacy (P3.4 ethics fix, migration-9) ───────────

/** Everything ClearPlate holds about you that this app can read, as a JSON file. */
export function downloadMyData() {
  const meId = state.me.id;
  const data = {
    exportedAt: new Date().toISOString(),
    profile: { name: state.me.name, email: state.me.email, city: state.me.city, bio: state.me.bio, likes: state.me.likes, fillInWhenRsvp: state.me.autoShare, sharePrefs: state.me.sharePrefs },
    savedNeeds: state.profileNeeds,
    savedRestaurants: state.savedRestaurants,
    savedRecipes: state.savedRecipes,
    gatherings: state.gatherings.map((g) => ({
      name: g.name,
      date: g.date,
      youAreHost: g.isHost,
      yourReply: g.people.find((p) => p.isMe)?.rsvp || null,
      needsYouShare: g.needs.filter((n) => n.personId === meId).map((n) => ({ label: n.label, kind: n.kind, hostOnly: n.hostOnly })),
      dishesYouAddedOrBring: g.dishes.filter((d) => d.createdBy === meId || d.bringerId === meId).map((d) => ({ name: d.name, ingredients: d.ingredients.map((i) => i.name) })),
      yourWallPosts: (g.wall || []).filter((p) => p.authorId === meId).map((p) => p.body),
      yourDishQuestionsAndReplies: (g.dishMessages || []).filter((m) => m.authorId === meId).map((m) => ({ dish: g.dishes.find((d) => d.id === m.dishId)?.name || '', message: m.body })),
    })),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'clearplate-my-data.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Delete every saved need (and stop sharing them everywhere). */
export async function deleteAllSavedNeeds() {
  const { error } = await supabase.from('profile_needs').delete().eq('user_id', state.me.id);
  if (error) fail(error);
  await refresh();
}

/** Permanently delete your account and everything tied to it. */
export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account', {});
  if (error) fail(/function|schema cache/i.test(error.message) ? { message: 'Account deletion needs a database update (supabase/migration-9.sql).' } : error);
  await supabase.auth.signOut();
}
