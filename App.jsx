import { useCallback, useEffect, useState } from 'react';
import { useStore } from './lib/store.js';
import { Icon, Logo, Toast } from './components/ui.jsx';
import TopNav from './components/TopNav.jsx';
import Home from './pages/Home.jsx';
import GatheringsList from './pages/GatheringsList.jsx';
import GatheringForm from './pages/GatheringForm.jsx';
import Gathering from './pages/Gathering.jsx';
import DishEditor from './pages/DishEditor.jsx';
import Profile from './pages/Profile.jsx';
import SignIn, { NameStep } from './pages/SignIn.jsx';
import Join from './pages/Join.jsx';
import Landing from './pages/Landing.jsx';
import Explore from './pages/Explore.jsx';
import Restaurant from './pages/Restaurant.jsx';
import Friends from './pages/Friends.jsx';
import Recipes from './pages/Recipes.jsx';
import RecipeDetail from './pages/RecipeDetail.jsx';

// ── Tiny hash router: #/, #/new, #/g/<id>/<tab> ───────────────
function parseHash() {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return parts;
}

function useRoute() {
  const [parts, setParts] = useState(parseHash);
  useEffect(() => {
    const onChange = () => {
      setParts(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parts;
}

// Pages that need you to be signed in (signed-out visitors get the sign-in page).
const APP_SECTIONS = ['g', 'new', 'gatherings', 'profile', 'explore', 'r', 'friends', 'recipes', 'recipe'];

// Phone bottom tabs. (Desktop uses TopNav, which has the same pages.)
const NAV = [
  { key: 'home', label: 'Home', icon: 'home', href: '#/' },
  { key: 'gatherings', label: 'Gatherings', icon: 'calendar', href: '#/gatherings' },
  // Recipes is out of the main navigation for the potluck beta (see TopNav.jsx).
  { key: 'friends', label: 'Friends', icon: 'users', href: '#/friends' },
  { key: 'profile', label: 'Profile', icon: 'user', href: '#/profile' },
];

export default function App() {
  const state = useStore();
  const parts = useRoute();
  const [toast, setToastState] = useState(null);
  const setToast = useCallback((text, tone = 'ok') => setToastState(text ? { text, tone } : null), []);
  const clearToast = useCallback(() => setToastState(null), []);
  const [section, id, tab, sub, sub2] = parts;

  // Once signed in, the sign-in address becomes Home, or Profile setup for a brand-new account.
  const signedIn = Boolean(state.session);
  useEffect(() => {
    if (!signedIn || (section !== 'signin' && section !== 'signup')) return;
    let welcome = false;
    try {
      welcome = sessionStorage.getItem('cp-welcome') === '1';
    } catch {
      /* ignore */
    }
    window.location.replace(welcome ? '#/profile' : '#/');
  }, [signedIn, section]);

  // Still checking whether someone is signed in.
  if (!state.ready) return <Splash />;

  // Invite links: the guest flow has its own full-screen layout, signed in or not.
  // (Same position in the tree either way, so signing in mid-flow keeps its state.)
  if (section === 'join') {
    return (
      <>
        <Join key={id} code={id} state={state} onToast={setToast} />
        <Toast message={toast?.text} tone={toast?.tone} onDone={clearToast} />
      </>
    );
  }

  // Signed out: everything else asks to sign in.
  if (!state.session) {
    return (
      <>
        {section === 'signin' || section === 'signup' || APP_SECTIONS.includes(section) ? (
          <SignIn />
        ) : (
          <Landing />
        )}
        <Toast message={toast?.text} tone={toast?.tone} onDone={clearToast} />
      </>
    );
  }

  // Accounts without a name (shouldn’t happen with email sign-up, but just in case) — ask once.
  if (state.profileLoaded && !state.me.name.trim()) {
    return (
      <>
        <NameStep onToast={setToast} />
        <Toast message={toast?.text} tone={toast?.tone} onDone={clearToast} />
      </>
    );
  }

  let page;
  let active = 'home';
  if (!section || section === 'signin' || section === 'signup') {
    page = <Home state={state} />;
  } else if (section === 'explore') {
    page = <Explore state={state} gid={id} />;
    active = 'explore';
  } else if (section === 'r') {
    page = <Restaurant key={`${id}-${tab}`} state={state} rid={id} gid={tab} onToast={setToast} />;
    active = 'explore';
  } else if (section === 'recipes') {
    page = <Recipes state={state} onToast={setToast} />;
    active = 'recipes';
  } else if (section === 'recipe') {
    // #/recipe/<id>[/suggest]
    page = <RecipeDetail key={id} state={state} recipeId={id} focus={tab} onToast={setToast} />;
    active = 'recipes';
  } else if (section === 'friends') {
    page = <Friends state={state} onToast={setToast} />;
    active = 'friends';
  } else if (section === 'new' && id === 'again') {
    // "Plan again": a new gathering pre-filled from a past one
    const from = state.gatherings.find((x) => x.id === tab);
    page = <GatheringForm key={`again-${tab}`} state={state} onToast={setToast} template={from} defaultKind="potluck" />;
    active = 'gatherings';
  } else if (section === 'new') {
    page = <GatheringForm key={id || 'potluck'} state={state} onToast={setToast} defaultKind="potluck" />;
    active = 'gatherings';
  } else if (section === 'gatherings') {
    page = <GatheringsList state={state} onToast={setToast} filter={id} />;
    active = 'gatherings';
  } else if (section === 'profile') {
    page = <Profile state={state} onToast={setToast} />;
    active = 'profile';
  } else if (section === 'g') {
    active = 'gatherings';
    const g = state.gatherings.find((x) => x.id === id);
    if (!g) {
      page = state.loading ? <Loading /> : <NotFound />;
    } else if (tab === 'edit') {
      page = <GatheringForm state={state} existing={g} onToast={setToast} />;
    } else if (tab === 'dish' && sub && g.kind !== 'eatout') {
      // #/g/<id>/dish/new[/<category>] or #/g/<id>/dish/<dishId>
      page = <DishEditor key={`${sub}-${sub2 || ''}`} g={g} dishId={sub} defaultCategory={sub2} onToast={setToast} />;
    } else {
      page = <Gathering key={g.id} g={g} tab={tab || 'overview'} onToast={setToast} state={state} />;
    }
  } else {
    page = <NotFound />;
  }

  return (
    <div className="app app-v2">
      <TopNav state={state} active={active} />

      <main className="main">{page}</main>

      <nav className="bottom-nav" aria-label="Main">
        {NAV.map((item) => (
          <a key={item.key} href={item.href} className={active === item.key ? 'active' : ''} aria-current={active === item.key ? 'page' : undefined}>
            <Icon name={item.icon} size={22} />
            <span>{item.short || item.label}</span>
          </a>
        ))}
      </nav>

      {state.error && (
        <div className="error-bar" role="alert">
          {state.error} <button type="button" onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      <Toast message={toast?.text} tone={toast?.tone} onDone={clearToast} />
    </div>
  );
}

function NotFound() {
  return (
    <div className="empty-page">
      <h1 className="h1">This gathering isn’t here</h1>
      <p className="muted">
        It may have been deleted, or you’re not a member. To join someone’s gathering, open the invite link they sent
        you.
      </p>
      <a href="#/" className="btn btn-ink"><Icon name="arrowRight" /> Back to Home</a>
    </div>
  );
}

function Splash() {
  return (
    <div className="splash">
      <Logo />
    </div>
  );
}

function Loading() {
  return <p className="muted pad">Loading…</p>;
}
