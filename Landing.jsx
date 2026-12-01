import { Photo } from '../components/ui.jsx';
import { PHOTOS } from '../lib/photos.js';
// Landing page — v2 (Figma "Landing · Desktop"), restyled Dec 1 (see styles.css "Landing v3").
// Copy is adjusted where the design describes features that aren't built yet
// (recipes, voting): nothing here promises something the app can't do.
import { Avatar, Icon, Logo, NeedTag } from '../components/ui.jsx';

// The app uses the URL hash for pages, so in-page links scroll with JavaScript.
function Jump({ to, className, children }) {
  return (
    <button type="button" className={className} onClick={() => document.getElementById(to)?.scrollIntoView({ behavior: 'smooth' })}>
      {children}
    </button>
  );
}

const EXAMPLE_GUESTS = [
  ['Alex', 'yellow'],
  ['Jordan', 'sage'],
  ['Mia', 'ink'],
  ['Sam', 'mint'],
];

export default function Landing() {
  return (
    <div className="lv2">
      <header className="lv2-nav">
        <a href="#/" aria-label="ClearPlate home"><Logo /></a>
        <nav aria-label="Sections">
          <Jump to="how">How it works</Jump>
          <Jump to="about">About</Jump>
        </nav>
        <div className="lv2-nav-right">
          <a href="#/signin" className="lv2-signin">Sign in</a>
          <a href="#/signin" className="btn btn-coral btn-sm">Start a potluck</a>
        </div>
      </header>

      <section className="lv2-hero">
        <div className="lv2-hero-copy">
          <div className="lv2-headline">
            <h1>
              Good food.<br />
              Everyone included.
            </h1>
            {/* Decorative: the example guests' needs floating around the headline. */}
            <div className="lv2-floaters" aria-hidden="true">
              <span className="lv2-float f1"><NeedTag v2 label="Peanut" kind="allergy" /></span>
              <span className="lv2-float f2"><NeedTag v2 label="Dairy" kind="intolerance" /></span>
              <span className="lv2-float f3"><NeedTag v2 label="Vegetarian" kind="preference" /></span>
              <span className="lv2-float f4"><NeedTag v2 label="Shellfish" kind="allergy" /></span>
            </div>
          </div>
          <p>Plan a potluck with friends. Everyone shares what they can eat, and the plan works for the whole table.</p>
          <div className="btn-row">
            <a href="#/signin" className="btn btn-coral"><Icon name="arrowRight" /> Plan a meal</a>
            <Jump to="how" className="btn btn-outline">See how it works</Jump>
          </div>
          <p className="lv2-fine"><Icon name="link" size={16} /> Friends join from one link — nothing to download.</p>
        </div>

        {/* Illustration of a gathering card — example data, not a real event */}
        <figure className="lv2-example" aria-label="Example of a gathering in ClearPlate">
          <span className="lv2-example-tag">Example</span>
          <Photo photo={PHOTOS.friendsAtTable} width={900} alt={PHOTOS.friendsAtTable.alt} className="tint-green" />
          <div className="lv2-example-body">
            <strong className="lv2-example-title">Friday potluck at Lynn’s</strong>
            <p className="lv2-example-meta"><Avatar name="Lynn" tone="coral" size={24} /> Hosted by Lynn · Sat, Nov 14 · 6:30 PM</p>
            <p className="lv2-example-meta">
              <span className="avatar-stack">{EXAMPLE_GUESTS.map(([n, t]) => <Avatar key={n} name={n} tone={t} size={28} />)}</span>
              4 going · 6 of 8 dishes claimed
            </p>
            <div className="tag-wrap">
              <NeedTag v2 label="Peanut" kind="allergy" />
              <NeedTag v2 label="Dairy" kind="intolerance" />
              <NeedTag v2 label="Vegetarian" kind="preference" />
              <NeedTag v2 label="Shellfish" kind="allergy" />
            </div>
            {/* Example card: both RSVP buttons start sign-up / sign-in, so every button on the page goes somewhere. */}
            <div className="lv2-example-buttons">
              <a href="#/signin" className="btn btn-coral">I’m going</a>
              <a href="#/signin" className="btn btn-outline">Can’t make it</a>
            </div>
          </div>
        </figure>
      </section>

      <section className="lv2-how" id="how">
        <div className="lv2-wrap">
          <h2>How it works</h2>
          <p className="lv2-sub">Three steps, and nobody has to explain their allergy twice.</p>
          <div className="lv2-steps">
            {[
              ['Send one link', 'Make a gathering and text the link to your group. Friends join and reply in a minute.'],
              ['Share what you can eat', 'Each guest picks what this group sees: allergies, intolerances, diets or cross-contact concerns.'],
              ['Plan food that fits', 'Claim a dish. ClearPlate checks it against what the group shared.'],
            ].map(([title, body], i) => (
              <div key={title} className="lv2-step">
                <span className="lv2-step-n">{i + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lv2-ways" id="ways">
        <div className="lv2-wrap">
          <h2>Plan a potluck</h2>
          <div className="lv2-ways-grid one">
            <div className="lv2-potluck">
              <Photo photo={PHOTOS.sharedDishes} width={700} alt={PHOTOS.sharedDishes.alt} />
              <div className="lv2-way-body">
                <h3>Potluck</h3>
                <p>Everyone brings something. ClearPlate checks each dish’s listed ingredients against what the group shared.</p>
                <ul>
                  <li><Icon name="check" size={16} /> Claim a dish so nothing doubles up</li>
                  <li><Icon name="check" size={16} /> List ingredients as you cook</li>
                  <li><Icon name="check" size={16} /> See which dishes need a closer look</li>
                </ul>
                <a href="#/signin" className="btn btn-ink"><Icon name="arrowRight" /> Start a potluck</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="lv2-cta" id="about">
        <h2>Make room at the table.</h2>
        <p>Start a gathering in under a minute.</p>
        <a href="#/signin" className="btn btn-ink"><Icon name="arrowRight" /> Start planning</a>
      </section>

      <footer className="lv2-foot">
        <Logo />
        <span>ClearPlate shows listed ingredients. It never labels food as allergy-safe.</span>
        <span>Class prototype · Sample data</span>
      </footer>
    </div>
  );
}
