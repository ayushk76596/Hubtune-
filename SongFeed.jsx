import React, { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { collection, onSnapshot, orderBy, query, where, doc } from 'firebase/firestore';
import SongCard from '../components/SongCard';
import Search from '../components/Search';
import Messages from '../components/Messages';
import Notifications from '../components/Notifications';
import ProfilePage from '../components/ProfilePage';

const SongFeed = () => {
    const [songs, setSongs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('home');
    const [pendingReqCount, setPendingReqCount] = useState(0);
    const [isArtist, setIsArtist] = useState(false);
    const [unreadNotifCount, setUnreadNotifCount] = useState(0);

    // Load all songs (realtime optional; here initial fetch + snapshot for updates)
    useEffect(() => {
        setLoading(true);
        const qSongs = query(collection(db, 'songs'), orderBy('createdAt', 'desc'));
        
        const unsub = onSnapshot(
            qSongs,
            (snap) => {
                const base = snap.docs.map(d => {
                    const songData = { id: d.id, ...d.data() };
                    // Ensure artistId is set - use song.artistId directly (no fallbacks)
                    if (!songData.artistId) {
                        console.warn('⚠️ SongFeed - Song missing artistId:', {
                            songId: songData.id,
                            title: songData.title || songData.name,
                            availableFields: Object.keys(songData)
                        });
                    }
                    // Log each song's artistId to debug
                    console.log('🎵 SongFeed - Song from Firestore:', {
                        songId: songData.id,
                        title: songData.title || songData.name,
                        artistId: songData.artistId,
                        userId: songData.userId,
                        ownerId: songData.ownerId,
                        artistUID: songData.artistUID,
                        allKeys: Object.keys(songData)
                    });
                    return songData;
                });
                // First, ensure each Firestore document ID appears only once
                const idMap = new Map();
                base.forEach(song => {
                    if (!song.id) return;
                    // If we already have this ID, skip (shouldn't happen, but safety check)
                    if (idMap.has(song.id)) return;
                    idMap.set(song.id, song);
                });
                
                // Then remove duplicates based on songUrl (keep the first/latest one)
                const seenUrls = new Set();
                const deduped = Array.from(idMap.values()).filter(song => {
                    const songUrl = (song.songUrl || song.audioUrl || song.url || '').trim();
                    
                    // If no URL, use title+artistId as fallback key
                    if (!songUrl) {
                        const title = (song.title || song.name || '').toLowerCase().trim();
                        const artistId = song.artistId || song.userId || song.ownerId || '';
                        const fallbackKey = `${title}_${artistId}`;
                        
                        if (!fallbackKey || seenUrls.has(fallbackKey)) {
                            return false; // Duplicate, hide it
                        }
                        seenUrls.add(fallbackKey);
                        return true;
                    }
                    
                    // If URL exists, check for duplicate URLs
                    if (seenUrls.has(songUrl)) {
                        return false; // Duplicate URL, hide it
                    }
                    seenUrls.add(songUrl);
                    return true;
                });
                setSongs(deduped);
                setLoading(false);
            },
            (err) => {
                console.error('Songs snapshot error', err);
                setLoading(false);
            }
        );
        
        return () => unsub();
    }, []);

    // Observe current user's role and unreadNotifications counter
    useEffect(() => {
        if (!auth.currentUser?.uid) {
            setIsArtist(false);
            setUnreadNotifCount(0);
            return () => {};
        }
        const uref = doc(db, 'users', auth.currentUser.uid);
        const unsub = onSnapshot(
            uref,
            (snap) => {
                const data = snap.exists() ? (snap.data() || {}) : {};
                const role = data.role || '';
                setIsArtist(role === 'artist');
                if (typeof data.unreadNotifications === 'number') {
                    setUnreadNotifCount(data.unreadNotifications);
                }
            },
            (err) => {
                console.error('User snapshot error', err);
                setIsArtist(false);
            }
        );
        return () => unsub();
    }, []);

    // Track pending message requests (for artists)
    useEffect(() => {
        if (!auth.currentUser?.uid) {
            setPendingReqCount(0);
            return () => {};
        }
        const q = query(collection(db, 'messageRequests'), where('receiverId', '==', auth.currentUser.uid));
        const unsub = onSnapshot(
            q,
            (snap) => {
                let count = 0;
                snap.forEach(d => { if ((d.data()?.status || 'pending') === 'pending') count += 1; });
                setPendingReqCount(count);
            },
            (err) => {
                console.error('Message requests snapshot error', err);
                setPendingReqCount(0);
            }
        );
        return () => unsub();
    }, []);

    // Unread notifications badge fallback
    useEffect(() => {
        if (!auth.currentUser?.uid) {
            return () => {};
        }
        const q = query(collection(db, 'notifications'), where('userId', '==', auth.currentUser.uid));
        const unsub = onSnapshot(
            q,
            (snap) => {
                let computed = 0;
                snap.forEach(d => { if (!d.data()?.read) computed += 1; });
                setUnreadNotifCount(prev => (prev && prev > 0 ? prev : computed));
            },
            (err) => {
                console.error('Notifications snapshot error', err);
                setUnreadNotifCount(0);
            }
        );
        return () => unsub();
    }, []);

    const renderContent = () => {
        switch (activeTab) {
            case 'messages':
                return <Messages />;
            case 'search':
                return <Search />;
            case 'notifications':
                return <Notifications />;
            case 'profile':
                return <ProfilePage />;
            default:
                return (
                    <>
                        {/* Header - Fixed at top */}
                        <div className="fixed top-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-sm border-b border-white/10 px-4 py-4">
                            <div className="flex items-center justify-between w-full max-w-lg mx-auto">
                                <h1 className="text-xl font-bold text-white">Song Feed</h1>
                                <button 
                                    className="p-2 rounded-full hover:bg-white/10 transition" 
                                    title="Search"
                                    onClick={() => setActiveTab('search')}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="w-5 h-5 text-white/90"
                                    >
                                        <circle cx="11" cy="11" r="8" />
                                        <path d="m21 21-4.35-4.35" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        {/* Feed Container - Reel-style scrolling with snap */}
                        <div className="h-screen overflow-y-scroll snap-y snap-mandatory scroll-smooth">
                            {loading && (
                                <div className="h-screen snap-start snap-always flex items-center justify-center">
                                    <div className="text-white/70">Loading songs...</div>
                                </div>
                            )}
                            {!loading && songs.length === 0 && (
                                <div className="h-screen snap-start snap-always flex items-center justify-center">
                                    <div className="text-white/60">No songs yet.</div>
                                </div>
                            )}
                            {!loading && songs.map((song, index) => (
                                <SongCard
                                    key={`song-${song.id || index}`}
                                    song={song}
                                    showTipButton={activeTab === 'home'}
                                />
                            ))}
                        </div>
                    </>
                );
        }
    };

    return (
        <div className="h-screen w-full bg-black text-white overflow-hidden flex flex-col">
            {/* Content Area */}
            <div className="flex-1 overflow-hidden pb-16">
                {renderContent()}
            </div>

            {/* Bottom Navigation Bar */}
            <nav className="fixed bottom-0 left-0 right-0 z-[100] h-16 bg-[#1b1b1b] border-t border-[#2c2c2c] grid grid-cols-5 gap-0 px-1 shadow-[0_-2px_22px_rgba(255,0,0,0.2)]" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
                <button
                    type="button"
                    className={`flex flex-col items-center justify-center gap-1 bg-transparent border-none text-[#bbb] text-base cursor-pointer transition-colors hover:text-white w-full h-full ${
                        activeTab === 'home' ? 'text-[#ff2a2a]' : ''
                    }`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveTab('home');
                    }}
                    style={{ pointerEvents: 'auto' }}
                >
                    <span className="text-xl">🏠</span>
                    <span className="text-[0.7rem]">Home</span>
                </button>
                <button
                    type="button"
                    className={`flex flex-col items-center justify-center gap-1 bg-transparent border-none text-[#bbb] text-base cursor-pointer transition-colors hover:text-white w-full h-full ${
                        activeTab === 'search' ? 'text-[#ff2a2a]' : ''
                    }`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveTab('search');
                    }}
                    style={{ pointerEvents: 'auto' }}
                >
                    <span className="text-xl">🔎</span>
                    <span className="text-[0.7rem]">Search</span>
                </button>
                <button
                    type="button"
                    className={`flex flex-col items-center justify-center gap-1 bg-transparent border-none text-[#bbb] text-base cursor-pointer transition-colors hover:text-white relative w-full h-full ${
                        activeTab === 'messages' ? 'text-[#ff2a2a]' : ''
                    }`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveTab('messages');
                    }}
                    style={{ pointerEvents: 'auto' }}
                >
                    <div className="relative">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M21 11.5a8.38 8.38 0 0 1-1.9 5.4 8.5 8.5 0 0 1-6.6 3.1 8.38 8.38 0 0 1-5.4-1.9L3 21l1.9-4.1A8.38 8.38 0 0 1 3 11.5 8.5 8.5 0 0 1 6.1 4.9 8.38 8.38 0 0 1 11.5 3h.5a8.48 8.48 0 0 1 9 8.5Z" />
                        </svg>
                        {isArtist && pendingReqCount > 0 && (
                            <span className="absolute -top-2 -right-3 text-[10px] px-1.5 py-0.5 rounded-full bg-[#ff2a2a] text-white shadow-[0_0_8px_rgba(255,0,0,0.6)]">
                                {pendingReqCount}
                            </span>
                        )}
                    </div>
                    <span className="text-[0.7rem]">Comments</span>
                </button>
                <button
                    type="button"
                    className={`flex flex-col items-center justify-center gap-1 bg-transparent border-none text-[#bbb] text-base cursor-pointer transition-colors hover:text-white relative w-full h-full ${
                        activeTab === 'notifications' ? 'text-[#ff2a2a]' : ''
                    }`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveTab('notifications');
                    }}
                    style={{ pointerEvents: 'auto' }}
                >
                    <div className="relative">
                        <span className="text-xl">🔔</span>
                        {unreadNotifCount > 0 && (
                            <span className="absolute -top-2 -right-3 text-[10px] px-1.5 py-0.5 rounded-full bg-[#ff2a2a] text-white shadow-[0_0_8px_rgba(255,0,0,0.6)]">
                                {unreadNotifCount}
                            </span>
                        )}
                    </div>
                    <span className="text-[0.7rem]">Alerts</span>
                </button>
                <button
                    type="button"
                    className={`flex flex-col items-center justify-center gap-1 bg-transparent border-none text-[#bbb] text-base cursor-pointer transition-colors hover:text-white w-full h-full ${
                        activeTab === 'profile' ? 'text-[#ff2a2a]' : ''
                    }`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveTab('profile');
                    }}
                    style={{ pointerEvents: 'auto' }}
                >
                    <span className="text-xl">👤</span>
                    <span className="text-[0.7rem]">Profile</span>
                </button>
            </nav>
        </div>
    );
};

export default SongFeed;