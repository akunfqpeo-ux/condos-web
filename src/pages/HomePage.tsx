import { FAQ, FEATURES, GAMES, type FeatureCard, type Game } from '../data/content';
import { Avatar } from '../components/Avatar';
import { CatMark } from '../components/CatMark';
import { FaqCard } from '../components/FaqCard';
import { GameCard } from '../components/GameCard';
import { LiveNumber } from '../components/LiveNumber';
import { useLiveStats } from '../lib/useLiveStats';
import {
  ArrowRightIcon,
  ChatIcon,
  GamesIcon,
  PlayIcon,
  SparkIcon,
  UsersIcon,
} from '../components/icons';

interface HomePageProps {
  user: string | null;
  avatarUrl: string | null;
  onPlay: (game: Game) => void;
  onBrowse: () => void;
  onRequireLogin: () => void;
}

const FEATURE_ICONS: Record<FeatureCard['art'], typeof GamesIcon> = {
  browser: GamesIcon,
  talk: ChatIcon,
  collect: SparkIcon,
};

export function HomePage({ user, avatarUrl, onPlay, onBrowse, onRequireLogin }: HomePageProps) {
  const stats = useLiveStats();

  function scrollToServers() {
    const section = document.getElementById('condo-games');
    if (!section) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    section.focus({ preventScroll: true });
  }

  return (
    <div className="space-y-4 sm:space-y-12 lg:space-y-14">
      <section className="anim-rise">
        <p className="text-[13px] text-muted">Condo games · free · in your browser</p>

        <h1 className="mt-4 max-w-xl text-[34px] font-extrabold leading-[1.08] tracking-tight text-text sm:text-[46px]">
          The lights are on.
          <br />
          <span className="text-gradient">Come on up.</span>
        </h1>

        <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-muted">
          Play free condo games online. Join live web condo servers in your browser, hang out with
          friends and dress your avatar. No download.
        </p>

        <dl className="mt-6 flex flex-wrap items-start gap-x-8 gap-y-4">
          <div>
            <dd className="text-[30px] font-extrabold leading-none">
              <LiveNumber value={stats.online} className="text-gradient" />
            </dd>
            <dt className="mt-2 flex items-center gap-2 text-[14px] text-muted">
              <span className="anim-pulse-soft h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
              online now
            </dt>
          </div>
          <div>
            <dd className="text-[30px] font-extrabold leading-none text-text">
              <LiveNumber value={stats.inGame} />
            </dd>
            <dt className="mt-2 flex items-center gap-2 text-[14px] text-muted">
              <UsersIcon className="h-[18px] w-[18px]" />
              in a game
            </dt>
          </div>
        </dl>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button type="button" onClick={scrollToServers} className="btn btn-accent sheen px-5">
            <PlayIcon className="h-[15px] w-[15px]" />
            Play now
            <ArrowRightIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={onBrowse} className="btn btn-quiet px-5">
            Browse Condo Games
          </button>
          {user ? (
            <span className="chip gap-2">
              {avatarUrl ? (
                <Avatar
                  name={user}
                  src={avatarUrl}
                  size={20}
                  className="rounded-full"
                  textClassName="text-[10px]"
                />
              ) : null}
              Signed in as {user}
            </span>
          ) : (
            <button type="button" onClick={onRequireLogin} className="btn btn-quiet px-5">
              Log in or sign up
            </button>
          )}
        </div>

        <div className="mt-2 flex justify-center overflow-x-clip sm:mt-0">
          <CatMark
            speech
            draggable
            size={250}
            className="anim-float-slow h-auto w-[200px] sm:w-[250px]"
          />
        </div>
      </section>

      <section
        id="condo-games"
        tabIndex={-1}
        aria-labelledby="condo-games-heading"
        className="scroll-mt-24 outline-none sm:scroll-mt-28"
      >
        <div className="flex items-end justify-between gap-4">
          <h2 id="condo-games-heading" className="text-[22px] font-extrabold tracking-tight text-text">
            Condo Games
          </h2>
          <button
            type="button"
            onClick={onBrowse}
            className="text-[14px] font-medium text-muted transition-colors hover:text-text"
          >
            See all
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((game) => (
            <GameCard key={game.id} game={game} onPlay={onPlay} />
          ))}
        </div>
      </section>

      <section aria-label="What you can do" className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map((feature) => {
          const Icon = FEATURE_ICONS[feature.art];
          return (
            <article key={feature.id} className="card edge p-5 transition-colors duration-300 hover:border-line-strong">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-text/[0.03] text-muted">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <h3 className="mt-3.5 text-[17px] font-bold text-text">{feature.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{feature.body}</p>
            </article>
          );
        })}
      </section>

      <section id="faq" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-[22px] font-extrabold tracking-tight text-text">
          Condo games, explained
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {FAQ.map((entry) => (
            <FaqCard key={entry.id} entry={entry} />
          ))}
        </div>
      </section>
    </div>
  );
}
