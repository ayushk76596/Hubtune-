import './App.css';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { getUserById } from './services/userService';
import SignUp from './components/SignUp';
import ErrorBoundary from './components/ErrorBoundary';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { getAnalyticsInstance } from './firebase';
import { logEvent } from 'firebase/analytics';
import SearchUsers from './components/SearchUsers';
import UsersList from './components/UsersList';
import ProfilePage from './components/ProfilePage';
import MyProfile from './components/MyProfile';
import ProfileCard from './components/ProfileCard.jsx';
import SearchResultsPage from './components/SearchResultsPage';
import Wallet from './pages/Wallet.jsx';
import InstallPrompt from './components/InstallPrompt';
import GlobalAudioPlayer from './components/GlobalAudioPlayer';
import Alerts from './components/Alerts.jsx';
import SetupProfile from './pages/SetupProfile.jsx';
import ArtistUpiSetup from './pages/ArtistUpiSetup.jsx';
import NameEntry from './pages/NameEntry.jsx';
import RoleSelection from './pages/RoleSelection.jsx';
import SongFeed from './pages/SongFeed.jsx';
import Messages from './components/Messages';

// Component to check if user has profile before showing home - render immediately
function HomeWithProfileCheck({ user }) {
  const [profileExists, setProfileExists] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await getUserById(user.uid);
        if (!cancelled) {
          setProfileExists(!!profile);
        }
      } catch (err) {
        console.error('Error checking profile:', err);
        if (!cancelled) {
          setProfileExists(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [user.uid]);

  // Redirect if profile doesn't exist, otherwise show feed immediately
  if (profileExists === false) {
    return <Navigate to="/setup-name" replace />;
  }

  // Show feed immediately, even while checking
  return <SongFeed />;
}

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u || null);
      setAuthChecked(true);
    });
    return () => unsub();
  }, []);

  // Show minimal loading only if auth not checked yet
  if (!authChecked) {
    return (
      <div className="App" style={{ color: '#fff', background: '#0e0e0e', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Checking session...
      </div>
    );
  }

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <div className="App">
        <RouteChangeTracker />
        <nav className="top-nav">
          <Link to="/">Home</Link>
          <Link to="/search">Search</Link>
          <Link to="/all-users">All Users</Link>
          <Link to="/me">Profile</Link>
          <Link to="/alerts">Alerts</Link>
        </nav>
        <div className="app-container">
          <ErrorBoundary>
            <Routes>
              {/* Home: if logged in show feed, else redirect to login */}
              <Route
                path="/"
                element={
                  currentUser ? (
                    <HomeWithProfileCheck user={currentUser} />
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />

              {/* Login/Signup: if already logged in, go home */}
              <Route
                path="/login"
                element={
                  currentUser ? (
                    <Navigate to="/" replace />
                  ) : (
                    <SignUp onComplete={() => { /* after signup we rely on auth state to redirect */ }} />
                  )
                }
              />

              <Route path="/search" element={currentUser ? <SearchUsers /> : <Navigate to="/login" replace />} />
              <Route path="/results" element={currentUser ? <SearchResultsPage /> : <Navigate to="/login" replace />} />
              <Route path="/all-users" element={currentUser ? <UsersList /> : <Navigate to="/login" replace />} />
              <Route path="/profile/:uid" element={currentUser ? <ProfilePage /> : <Navigate to="/login" replace />} />
              {/* support /profile (no uid) by redirecting to /me which normalizes to /profile/:uid */}
              <Route path="/profile" element={<Navigate to="/me" replace />} />
              <Route path="/me" element={currentUser ? <MyProfile /> : <Navigate to="/login" replace />} />
              {/* Minimal PWA-style profile card using Firestore realtime */}
              <Route path="/pwa-profile" element={currentUser ? <ProfileCard /> : <Navigate to="/login" replace />} />
              <Route path="/wallet/:uid" element={currentUser ? <Wallet /> : <Navigate to="/login" replace />} />
              <Route path="/alerts" element={currentUser ? <Alerts /> : <Navigate to="/login" replace />} />
              <Route path="/messages" element={currentUser ? <Messages /> : <Navigate to="/login" replace />} />
              <Route path="/song-feed" element={currentUser ? <SongFeed /> : <Navigate to="/login" replace />} />
              <Route path="/setup-profile" element={currentUser ? <SetupProfile /> : <Navigate to="/login" replace />} />
              <Route path="/setup-name" element={currentUser ? <NameEntry /> : <Navigate to="/login" replace />} />
              <Route path="/select-role" element={currentUser ? <RoleSelection /> : <Navigate to="/login" replace />} />
              <Route path="/setup-artist-upi" element={currentUser ? <ArtistUpiSetup /> : <Navigate to="/login" replace />} />

              {/* Fallback: redirect any unknown route based on auth */}
              <Route path="*" element={<Navigate to={currentUser ? '/' : '/login'} replace />} />
            </Routes>
          </ErrorBoundary>
        </div>
        {/* GlobalAudioPlayer removed - user requested to remove bottom audio player */}
        {/* <GlobalAudioPlayer /> */}
        {/* Install Prompt - Shows immediately when site opens */}
        <InstallPrompt />
      </div>
    </BrowserRouter>
  );
}

export default App;

// Tracks route changes as page_view events for Firebase Analytics (SPA)
function RouteChangeTracker() {
  const location = useLocation();
  useEffect(() => {
    try {
      const analytics = getAnalyticsInstance();
      if (analytics) {
        logEvent(analytics, 'page_view', {
          page_title: document?.title || '',
          page_location: window?.location?.href || '',
          page_path: location?.pathname || '',
        });
      }
    } catch (_) {
      // no-op
    }
  }, [location]);
  return null;
}
