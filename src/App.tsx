import { useCallback, useEffect, useRef, useState } from 'react';
import { Background } from './components/Background';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { GameSheet } from './components/GameSheet';
import { LeftRail } from './components/LeftRail';
import { LoginDialog, type LoginReason } from './components/LoginDialog';
import { MenuDrawer } from './components/MenuDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { TopBar } from './components/TopBar';
import { UsernameGate } from './components/UsernameGate';
import { WelcomeIntro } from './components/WelcomeIntro';
import type { Game } from './data/content';
import {
  clearIdentity,
  loadIdentity,
  lookupRobloxUser,
  saveIdentity,
  type Identity,
} from './lib/identity';
import { applyPrefs, loadPrefs, savePrefs, type Prefs } from './lib/prefs';
import { useNavigate, useRoute } from './lib/router';
import { AccountPage } from './pages/AccountPage';
import { ChatPage } from './pages/ChatPage';
import { GamesPage } from './pages/GamesPage';
import { HomePage } from './pages/HomePage';
import { MessagesPage } from './pages/MessagesPage';
import { MorePage } from './pages/MorePage';

export default function App() {
  const route = useRoute();
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [identity, setIdentity] = useState<Identity | null>(() => loadIdentity());
  const [entered, setEntered] = useState<boolean>(() => loadIdentity() !== null);
  const [intro, setIntro] = useState(false);
  const [unverifiedName, setUnverifiedName] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<LoginReason>('account');
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const lastSyncRef = useRef(0);

  useEffect(() => {
    applyPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function changePrefs(patch: Partial<Prefs>) {
    setPrefs((current) => {
      const next: Prefs = { ...current, ...patch };
      savePrefs(next);
      return next;
    });
  }

  const user = identity?.displayName ?? unverifiedName;

  const member: string | null = null;

  function openLogin(reason: LoginReason = 'account') {
    setActiveGame(null);
    setSearchOpen(false);
    setMenuOpen(false);
    setLoginReason(reason);
    setLoginOpen(true);
  }

  function pickGame(game: Game) {
    setSearchOpen(false);
    setActiveGame(game);
  }

  function logout() {
    clearIdentity();
    setIdentity(null);
    setUnverifiedName(null);
    setLoginOpen(false);
    setSearchOpen(false);
    setMenuOpen(false);
    setActiveGame(null);
    setEntered(false);
    setIntro(false);
  }

  const syncIdentity = useCallback(async () => {
    if (!identity) return;
    const now = Date.now();
    if (now - lastSyncRef.current < 60_000) return;
    lastSyncRef.current = now;
    const result = await lookupRobloxUser(identity.username);
    if (result.status === 'found') {
      saveIdentity(result.identity);
      setIdentity(result.identity);
    }
  }, [identity]);

  if (!entered) {
    return (
      <div className="relative min-h-dvh">
        <Background />
        <UsernameGate
          onEnter={(verified) => {
            saveIdentity(verified);
            setIdentity(verified);
            setEntered(true);
            setIntro(true);
          }}
          onSkip={(name) => {
            setUnverifiedName(name);
            setEntered(true);
            setIntro(true);
          }}
        />
      </div>
    );
  }

  if (intro) {
    return (
      <div className="relative min-h-dvh">
        <Background />
        <WelcomeIntro name={user ?? 'friend'} onDone={() => setIntro(false)} />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh">
      <Background />

      <LeftRail route={route} onOpenMenu={() => setMenuOpen(true)} />

      <div className="lg:pl-[62px]">
        <TopBar
          user={user}
          avatarUrl={identity?.avatarUrl ?? null}
          verified={identity?.verifiedBadge ?? false}
          handle={identity ? identity.username : null}
          sound={prefs.sound}
          onToggleSound={() => changePrefs({ sound: !prefs.sound })}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenLogin={() => openLogin('account')}
          onOpenMenu={() => setMenuOpen(true)}
          onLogout={logout}
        />

        <main className="mx-auto max-w-5xl px-4 pb-2 pt-24 sm:px-6 sm:pt-28 lg:pb-10">
          {route === 'home' ? (
            <HomePage
              user={user}
              avatarUrl={identity?.avatarUrl ?? null}
              onPlay={pickGame}
              onBrowse={() => navigate('games')}
              onRequireLogin={() => openLogin('account')}
            />
          ) : null}
          {route === 'games' ? <GamesPage onPlay={pickGame} /> : null}
          {route === 'chat' ? (
            <ChatPage member={member} onRequireLogin={() => openLogin('chat')} />
          ) : null}
          {route === 'messages' ? (
            <MessagesPage member={member} onRequireLogin={() => openLogin('messages')} />
          ) : null}
          {route === 'more' ? <MorePage /> : null}
          {route === 'account' ? (
            <AccountPage
              name={user ?? 'friend'}
              handle={identity ? identity.username : null}
              avatarUrl={identity?.avatarUrl ?? null}
              verified={identity?.verifiedBadge ?? false}
              created={identity ? identity.created : null}
              onBack={() => navigate('home')}
              onLogout={logout}
              onSync={identity ? syncIdentity : null}
            />
          ) : null}
        </main>

        <Footer />
      </div>

      <BottomNav route={route} />

      <MenuDrawer
        open={menuOpen}
        route={route}
        onClose={() => setMenuOpen(false)}
        onOpenSearch={() => setSearchOpen(true)}
        sound={prefs.sound}
        onToggleSound={() => changePrefs({ sound: !prefs.sound })}
      />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} onPick={pickGame} />
      <LoginDialog
        open={loginOpen}
        reason={loginReason}
        onClose={() => setLoginOpen(false)}
      />
      {!loginOpen && (
        <GameSheet
          game={activeGame}
          member={member}
          onClose={() => setActiveGame(null)}
          onRequireLogin={() => {
            setActiveGame(null);
            openLogin('play');
          }}
        />
      )}
    </div>
  );
}