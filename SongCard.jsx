import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    where,
} from 'firebase/firestore';
import FollowButton from './FollowButton';
import TipModal from './TipModal';
import { getUserById } from '../services/userService';
import useSongAutoPlay from '../hooks/useSongAutoPlay';
import { getBadge } from '../services/badgeService';

// eslint-disable-next-line no-unused-vars
const formatCurrency = (n) => {
    try {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(Number(n || 0));
    } catch {
        return `₹${Number(n || 0).toLocaleString('en-IN')}`;
    }
};

const formatCount = (n) => Number(n || 0).toLocaleString();

// eslint-disable-next-line no-unused-vars
const getBadgeForTotal = (total) => {
    const t = Number(total || 0);
    if (t >= 20) return { emoji: '👑', title: 'Crown' };
    if (t >= 10) return { emoji: '💎', title: 'Diamond' };
    if (t >= 5) return { emoji: '🥇', title: 'Gold' };
    if (t >= 3) return { emoji: '🥈', title: 'Silver' };
    if (t >= 1) return { emoji: '🥉', title: 'Bronze' };
    return null;
};

const SongCard = ({ song, showTipButton = false, onActiveChange }) => {
    const navigate = useNavigate();
    const cardRef = useRef(null);
    const recordingRef = useRef(false);
    const supportersSectionId = useMemo(() => `supporters-${song.id}`, [song.id]);
    const [artist, setArtist] = useState(null);
    const [transactions, setTransactions] = useState([]);
    // eslint-disable-next-line no-unused-vars
    const [recentTips, setRecentTips] = useState([]);
    const [showSupportModal, setShowSupportModal] = useState(false);

    // Log full song object to debug artistId issue
    console.log('🎵 SongCard - Full song object:', {
        songId: song.id,
        title: song.title || song.name,
        rawArtistId: song.artistId,
        rawUserId: song.userId,
        rawOwnerId: song.ownerId,
        rawArtistUID: song.artistUID,
        rawUid: song.uid,
        rawCreatedBy: song.createdBy,
        allKeys: Object.keys(song)
    });

    const realArtistId = song.artistId;
    const playCount = useMemo(
        () => Number(song.playCount ?? song.plays ?? song.totalPlays ?? 0),
        [song.playCount, song.plays, song.totalPlays]
    );

    const { isPlaying, play, pause } = useSongAutoPlay(cardRef, song);

    useEffect(() => {
        if (!realArtistId) {
            setArtist(null);
            return;
        }
        async function fetchArtist() {
            try {
                const ref = doc(db, "users", realArtistId);
                const snap = await getDoc(ref);
                if (snap.exists()) {
                    const data = snap.data();
                    console.log('📋 Raw Firestore data (full):', JSON.stringify(data, null, 2));
                    console.log('📋 Raw Firestore data keys:', Object.keys(data));
                    const artistData = { id: snap.id, ...data };
                    console.log('✅ Artist fetched:', realArtistId, 'UPI fields:', {
                        upi: artistData.upi,
                        'upi:id': artistData['upi:id'],
                        upiId: artistData.upiId,
                        upiID: artistData.upiID,
                        upiHandle: artistData.upiHandle,
                        upi_handle: artistData.upi_handle
                    });
                    console.log('🔍 Raw UPI values (detailed):', {
                        'data.upi': data.upi,
                        'data.upi (type)': typeof data.upi,
                        'data.upiId': data.upiId,
                        'data.upiId (type)': typeof data.upiId,
                        'data.upiHandle': data.upiHandle,
                        'data.upiHandle (type)': typeof data.upiHandle,
                        'data.upiUpdatedAt': data.upiUpdatedAt
                    });
                    setArtist(artistData);
                } else {
                    console.warn('⚠️ Artist document not found:', realArtistId);
                    setArtist(null);
                }
            } catch (err) {
                console.error('❌ Error fetching artist:', err);
                setArtist(null);
            }
        }
        fetchArtist();
    }, [realArtistId]);

    useEffect(() => {
        if (!cardRef.current || !onActiveChange) return;
        const node = cardRef.current;
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting && entry.intersectionRatio >= 0.7) {
                        onActiveChange(song);
                    }
                });
            },
            { threshold: [0.7], rootMargin: '0px' }
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [onActiveChange, song]);

    useEffect(() => {
        if (!song.id) {
            setTransactions([]);
            return () => {};
        }

        const handleSnapshot = (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            // Sort by createdAt (newest first)
            list.sort((a, b) => {
                const aTime = a.createdAt?.toDate
                    ? a.createdAt.toDate().getTime()
                    : a.createdAt?.seconds
                    ? a.createdAt.seconds * 1000
                    : a.createdAt?.toMillis
                    ? a.createdAt.toMillis()
                    : 0;
                const bTime = b.createdAt?.toDate
                    ? b.createdAt.toDate().getTime()
                    : b.createdAt?.seconds
                    ? b.createdAt.seconds * 1000
                    : b.createdAt?.toMillis
                    ? b.createdAt.toMillis()
                    : 0;
                return bTime - aTime;
            });
            console.log('🔥 Transactions updated for song:', song.id, 'Count:', list.length, 'Pending:', list.filter(t => t.status === 'pending').length);
            setTransactions(list);
        };

        const qTx = query(
            collection(db, 'transactions'),
            where('songId', '==', song.id),
            where('status', 'in', ['pending', 'confirmed'])
        );
        
        const unsub = onSnapshot(
            qTx,
            handleSnapshot,
            (err) => {
                console.error('Transactions snapshot error', err);
                setTransactions([]);
            }
        );

        return () => unsub();
    }, [song.id]);

    useEffect(() => {
        // Show both pending and confirmed transactions (latest 3)
        // Show immediately even without user data, then enrich later
        if (transactions.length === 0) {
            setRecentTips([]);
            return;
        }

        const latest = transactions.slice(0, 3);
        
        // First, show transactions immediately (even without user data)
        setRecentTips(latest.map(tx => ({ ...tx, supporterUser: null, badgeInfo: null })));

        // Then enrich with user data asynchronously
        (async () => {
            try {
                const enriched = await Promise.all(
                    latest.map(async (tx) => {
                                let supporterUser = null;
                                let badgeInfo = null;
                                if (tx.senderId) {
                                    try {
                                        supporterUser = await getUserById(tx.senderId);
                                        // Get badge for this supporter-artist pair
                                        // Add retry mechanism for newly confirmed transactions
                                        if (supporterUser && realArtistId) {
                                            try {
                                                badgeInfo = await getBadge(tx.senderId, realArtistId);
                                                // If badge not found and transaction is recently confirmed, retry after delay
                                                if (!badgeInfo && tx.status === 'confirmed') {
                                                    // Wait a bit for badge update to complete, then retry
                                                    await new Promise(resolve => setTimeout(resolve, 500));
                                                    badgeInfo = await getBadge(tx.senderId, realArtistId);
                                                }
                                            } catch {}
                                        }
                                    } catch {}
                                }
                        return { ...tx, supporterUser, badgeInfo };
                    })
                );
                console.log('✅ Recent tips enriched:', enriched.length, 'items');
                setRecentTips(enriched);
            } catch (err) {
                console.error('Error loading recent tips', err);
                // Keep showing transactions even if enrichment fails
            }
        })();
        return () => {};
    }, [transactions, realArtistId]);

    useEffect(() => {
        if (!song.songUrl) return;
        if (isPlaying && !recordingRef.current) {
            recordingRef.current = true;
            (async () => {
                try {
                    await addDoc(collection(db, 'songs', song.id, 'plays'), {
                        userId: auth.currentUser?.uid || null,
                        playedAt: serverTimestamp(),
                    });
                } catch (err) {
                    console.error('Failed to record play', err);
                }
            })();
        } else if (!isPlaying) {
            recordingRef.current = false;
        }
    }, [isPlaying, song.id, song.songUrl]);

    const handlePlayClick = async () => {
        if (!song.songUrl) {
            alert('Song URL missing for this track.');
            return;
        }
        try {
            if (isPlaying) {
                pause();
            } else {
                await play();
            }
        } catch (err) {
            console.error('Failed to play audio', err);
            alert('Unable to play this song. Please try again.');
        }
    };

    const [pendingArtistUpi, setPendingArtistUpi] = useState(null);

    const handleSupportClick = async () => {
        if (!auth.currentUser) {
            alert('Please sign in to tip');
            return;
        }
        
        // Validate that we have a valid artistId (song uploader's UID)
        if (!realArtistId || realArtistId.trim().length === 0) {
            console.error('❌ Cannot tip: No valid artistId found for song:', song.id);
            alert('Error: Cannot determine the artist for this song. Please contact support.');
            return;
        }
        
        console.log('💰 Tip button clicked for song:', song.id, {
            'uploaderUID (artistId)': realArtistId,
            'currentLoggedInUser': auth.currentUser.uid,
            'songData': {
                userId: song.userId,
                ownerId: song.ownerId,
                artistId: song.artistId,
                artistUID: song.artistUID
            },
            '⚠️ IMPORTANT': 'Will fetch UPI from uploader UID (realArtistId)'
        });
        
        // ALWAYS fetch artist data fresh to ensure we have latest UPI
        // This ensures we get UPI from the correct artist UID (song uploader)
        try {
            console.log('🔍 Fetching artist UPI data for uploader UID:', realArtistId);
            const ref = doc(db, "users", realArtistId);
            const snap = await getDoc(ref);
            if (snap.exists()) {
                const artistData = { id: snap.id, ...snap.data() };
                console.log('✅ Artist data fetched for tip from uploader UID:', {
                    'uploaderUID': realArtistId,
                    'documentId': snap.id,
                    'matches': snap.id === realArtistId,
                    'name': artistData.name || artistData.displayName,
                    'upiFields': {
                        upi: artistData.upi,
                        upiId: artistData.upiId,
                        upiHandle: artistData.upiHandle,
                        upiID: artistData.upiID,
                        'upi:id': artistData["upi:id"],
                        upi_handle: artistData.upi_handle
                    }
                });
                
                // Extract UPI from fetched data (priority order)
                const fetchedUpi = artistData.upi || artistData.upiId || artistData.upiHandle || artistData.upiID || artistData["upi:id"] || artistData.upi_handle || "";
                if (fetchedUpi && fetchedUpi.trim()) {
                    setPendingArtistUpi(fetchedUpi.trim());
                    console.log('✅ UPI stored for TipModal:', {
                        'upi': fetchedUpi.trim(),
                        'fromUploaderUID': realArtistId,
                        'willOpenUPIApp': true
                    });
                } else {
                    console.warn('⚠️ No UPI found for uploader UID:', realArtistId);
                    setPendingArtistUpi(null);
                }
                
                // Update artist state with fresh data
                setArtist(artistData);
                
                // Open modal - TipModal will use pendingArtistUpi and artistId (uploader UID)
                setShowSupportModal(true);
            } else {
                console.error('❌ Artist document does not exist for uploader UID:', realArtistId);
                alert('Artist profile not found. The uploader account may have been deleted.');
            }
        } catch (err) {
            console.error('❌ Error fetching artist data from uploader UID:', realArtistId, err);
            alert('Failed to load artist profile. Please try again.');
        }
    };

    console.log("🔍 SongCard - realArtistId for TipModal:", realArtistId, "| song.id:", song.id, "| song raw data:", {
        artistId: song.artistId
    });

    return (
        <section ref={cardRef} className="h-screen snap-start snap-mandatory flex flex-col bg-black overflow-hidden">
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col px-4 pt-20 pb-24 overflow-y-auto">
                <div className="flex items-start gap-4 w-full">
                    {/* Large Circular Cover Image on Left with Follow Button below */}
                    <div className="flex-shrink-0 flex flex-col items-center gap-3">
                        <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-800 ring-2 ring-gray-700/50">
                            {artist?.photoURL ? (
                                <img
                                    src={artist.photoURL}
                                    alt={artist?.name || artist?.displayName || 'Artist'}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-4xl font-bold bg-gradient-to-br from-gray-800 to-gray-900 text-white">
                                    {(artist?.name || artist?.displayName || song.artist || 'A').charAt(0)}
                                </div>
                            )}
                        </div>
                        {/* Follow Button directly below profile picture */}
                        {realArtistId && (
                            <div className="w-24 flex justify-center">
                                <div className="w-full">
                                    <FollowButton targetUid={realArtistId} />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Left Side: Artist Name, Song Title, Play Count */}
                    <div className="flex-1 min-w-0 flex flex-col gap-2">
                        <div className="font-bold text-white text-xl leading-tight">
                            {artist?.name || artist?.displayName || song.artist || 'Unknown Artist'}
                        </div>
                        <div className="text-white/80 text-base leading-tight">
                            {song.title || song.name || 'Untitled'}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-4 h-4 text-white/70"
                            >
                                <path d="M8 5v14l11-7z" />
                            </svg>
                            <span className="text-white/70 text-sm">{formatCount(playCount)}</span>
                        </div>
                    </div>

                    {/* Right Side: Stacked Icons (Play, Comment, Crown) */}
                    <div className="flex flex-col items-center gap-4 flex-shrink-0">
                        {/* Big Play Button */}
                        <button
                            onClick={handlePlayClick}
                            className={`w-16 h-16 rounded-full bg-gradient-to-br from-[#ff3b3b] to-[#ff0000] flex items-center justify-center text-white shadow-lg shadow-red-600/40 transition-transform active:scale-95 hover:bg-red-500 ${
                                isPlaying ? 'animate-pulse' : ''
                            }`}
                            title="Play"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-8 h-8 ml-0.5"
                            >
                                <path d="M8 5v14l11-7z" />
                            </svg>
                        </button>
                        {/* Comment Icon */}
                        <button
                            className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white/90 hover:bg-white/20 transition"
                            title="Comment"
                            onClick={() => {
                                if (!realArtistId) return;
                                navigate(`/messages?to=${realArtistId}`);
                            }}
                        >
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
                        </button>
                        {/* Crown Icon */}
                        <button
                            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ff3b3b] to-[#ff0000] flex items-center justify-center text-white shadow-lg shadow-red-600/40 hover:bg-red-500 transition"
                            title="Tip"
                            onClick={handleSupportClick}
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="w-5 h-5"
                            >
                                <path d="M5 16L3 5l5.5 3L12 4l3.5 4L21 5l-2 11H5zm2.7-1h8.6l1.2-7.4-3.1 2.4L12 8l-2.4 2-3.1-2.4L7.7 15z" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Recent Supporters Section */}
                <div className="mt-8 w-full" id={supportersSectionId}>
                    <div className="text-white font-semibold text-lg mb-4">Recent Supporters</div>
                    <div className="space-y-3">
                        {recentTips.length === 0 ? (
                            <div className="text-white/40 text-sm">No supporters yet</div>
                        ) : (
                            recentTips.map((tip) => {
                                const user = tip.supporterUser;
                                const userName = user?.name || user?.displayName || tip.senderId?.substring(0, 8) || 'User';
                                const userPhoto = user?.photoURL;
                                const badge = tip.badgeInfo;
                                const badgeEmoji = badge?.badgeType === 'crown' ? '👑' : 
                                                  badge?.badgeType === 'diamond' ? '💎' : 
                                                  badge?.badgeType === 'gold' ? '🥇' : 
                                                  badge?.badgeType === 'silver' ? '🥈' : 
                                                  badge?.badgeType === 'bronze' ? '🥉' : null;
                                const badgeText = badge ? `${badge.badgeType.charAt(0).toUpperCase() + badge.badgeType.slice(1)} Badge ${artist?.name || 'Artist'}: ${badgeEmoji || ''} ${badge.tipCount || 0}` : null;
                                
                                return (
                                    <div key={tip.id} className="flex items-start gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                                        {/* Profile Picture */}
                                        <div className="flex-shrink-0">
                                            {userPhoto ? (
                                                <img 
                                                    src={userPhoto} 
                                                    alt={userName}
                                                    className="w-12 h-12 rounded-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center text-white font-semibold text-lg">
                                                    {userName.charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                        </div>
                                        
                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="text-white font-semibold text-base truncate">{userName}</div>
                                                {tip.status === 'pending' && (
                                                    <span className="px-2 py-0.5 text-xs font-medium bg-yellow-500/20 text-yellow-300 rounded-full border border-yellow-500/30">
                                                        Pending
                                                    </span>
                                                )}
                                            </div>
                                            
                                            {/* Message with Amount */}
                                            <div className="text-white/90 text-sm mb-1">
                                                {tip.message ? `${tip.message} ` : ''}
                                                <span className="text-white/70">({formatCurrency(tip.amount)})</span>
                                            </div>
                                            
                                            {/* Badge Info */}
                                            {badgeText && (
                                                <div className="text-white/60 text-xs mt-1">
                                                    {badgeText}
                                                </div>
                                            )}
                                        </div>
                                        
                                        {/* Follow Button */}
                                        {tip.senderId && tip.senderId !== auth.currentUser?.uid && (
                                            <div className="flex-shrink-0">
                                                <FollowButton targetUid={tip.senderId} />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* Sticky Wide Tip Button at Bottom */}
            {showTipButton && (
                <div className="fixed bottom-16 left-0 right-0 z-40 px-4" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
                    <div className="w-full max-w-lg mx-auto">
                        <button
                            className="w-full rounded-xl bg-gradient-to-br from-[#ff3b3b] to-[#ff0000] px-4 py-4 text-base font-semibold text-white shadow-[0_8px_30px_rgba(255,0,0,0.35)] ring-1 ring-red-500/40 active:scale-[0.99] transition"
                            onClick={handleSupportClick}
                        >
                            Be the Next Supporter ❤️ Tip Now
                        </button>
                    </div>
                </div>
            )}

            {showSupportModal && (
                <TipModal
                    key={`tip-${realArtistId}-${song.id}`}
                    artistId={realArtistId}
                    artistName={artist?.name || artist?.displayName || song.artist || 'Artist'}
                    artistUpi={
                        pendingArtistUpi ||
                        artist?.upi ||
                        artist?.["upi:id"] ||
                        artist?.upiId ||
                        artist?.upiID ||
                        artist?.upiHandle ||
                        artist?.upi_handle ||
                        ""
                    }
                    songId={song.id}
                    onClose={() => {
                        setShowSupportModal(false);
                        setPendingArtistUpi(null); // Clear pending UPI when modal closes
                    }}
                />
            )}
        </section>
    );
};

export default SongCard;
