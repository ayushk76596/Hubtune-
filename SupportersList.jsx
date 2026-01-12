
import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { followUser, unfollowUser, isFollowing } from '../services/userService';
import { auth } from '../firebase';

const SupportersList = () => {
    const [supporters, setSupporters] = useState([]);
    const [loading, setLoading] = useState(true);
    const [followingStates, setFollowingStates] = useState({});

    useEffect(() => {
        // Fetch last 6 supporters from Firestore
        const supportersQuery = query(
            collection(db, 'supporters'),
            orderBy('createdAt', 'desc'),
            limit(6)
        );

        const unsubscribe = onSnapshot(
            supportersQuery,
            (snapshot) => {
                const supportersData = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setSupporters(supportersData);
                setLoading(false);

                // Check follow status for each supporter
                if (auth.currentUser) {
                    // Use Promise.all with map instead of forEach to properly handle async operations
                    Promise.all(
                        supportersData.map(async (supporter) => {
                            if (supporter.userId) {
                                try {
                                    const isFollowingUser = await isFollowing(auth.currentUser.uid, supporter.userId);
                                    setFollowingStates(prev => ({
                                        ...prev,
                                        [supporter.userId]: isFollowingUser
                                    }));
                                } catch (error) {
                                    console.error('Failed to check follow status:', error);
                                }
                            }
                        })
                    ).catch(error => {
                        console.error('Error checking follow statuses:', error);
                    });
                }
            },
            (error) => {
                console.error('Error fetching supporters:', error);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, []);

    const handleFollow = async (supporterUserId) => {
        if (!auth.currentUser) {
            // Silently return if not signed in - no alert
            return;
        }

        // Optimistically update UI immediately
        const currentlyFollowing = followingStates[supporterUserId] || false;
        const newFollowingState = !currentlyFollowing;
        setFollowingStates(prev => ({
            ...prev,
            [supporterUserId]: newFollowingState
        }));

        try {
            if (currentlyFollowing) {
                await unfollowUser(auth.currentUser.uid, supporterUserId);
                // State already updated optimistically
            } else {
                await followUser(auth.currentUser.uid, supporterUserId);
                // State already updated optimistically
            }
        } catch (error) {
            console.error('Follow/unfollow failed:', error);
            // Revert optimistic update on error
            setFollowingStates(prev => ({
                ...prev,
                [supporterUserId]: !newFollowingState
            }));
        }
    };

    const getBadgeEmoji = (badge) => {
        if (!badge) return null;
        const badgeLower = badge.toLowerCase();
        if (badgeLower.includes('gold')) return '🥇';
        if (badgeLower.includes('diamond')) return '💎';
        if (badgeLower.includes('silver')) return '🥈';
        if (badgeLower.includes('crown')) return '👑';
        return '🏅';
    };

    const getBadgeText = (badge) => {
        if (!badge) return '';
        const badgeLower = badge.toLowerCase();
        if (badgeLower.includes('gold')) return 'Gold';
        if (badgeLower.includes('diamond')) return 'Diamond';
        if (badgeLower.includes('silver')) return 'Silver';
        if (badgeLower.includes('crown')) return 'Crown';
        return badge;
    };

    if (loading) {
        return (
            <div className="mt-8">
                <h3 className="text-white font-bold text-lg mb-4">Recent Supporters</h3>
                <div className="text-white/60 text-sm">Loading supporters...</div>
            </div>
        );
    }

    if (supporters.length === 0) {
        return (
            <div className="mt-8">
                <h3 className="text-white font-bold text-lg mb-4">Recent Supporters</h3>
                <div className="text-white/60 text-sm">No supporters yet</div>
            </div>
        );
    }

    return (
        <div className="mt-8">
            <h3 className="text-white font-bold text-lg mb-4">Recent Supporters</h3>
            <div className="space-y-3">
                {supporters.map((supporter) => {
                    const isFollowingUser = followingStates[supporter.userId] || false;
                    const badgeEmoji = getBadgeEmoji(supporter.badge);
                    const badgeText = getBadgeText(supporter.badge);

                    return (
                        <div
                            key={supporter.id}
                            className="bg-[#0d0d0d] border border-red-900/20 rounded-2xl p-4 flex items-center gap-4"
                        >
                            {/* Left: Circular profile image */}
                            <div className="flex-shrink-0">
                                <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-800">
                                    {supporter.profileImage ? (
                                        <img
                                            src={supporter.profileImage}
                                            alt={supporter.userName || 'Supporter'}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-xl bg-gradient-to-br from-red-500/20 to-red-600/20">
                                            {(supporter.userName || 'U').charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Middle: Name, message, amount, badge */}
                            <div className="flex-1 min-w-0">
                                <div className="font-semibold text-white text-sm mb-1 truncate">
                                    {supporter.userName || 'Anonymous'}
                                </div>
                                {supporter.message && (
                                    <div className="text-white/70 text-xs mb-2 truncate">
                                        {supporter.message}
                                    </div>
                                )}
                                <div className="flex items-center gap-3 flex-wrap">
                                    <span className="text-white font-semibold text-sm">
                                        ₹{new Intl.NumberFormat('en-IN').format(supporter.amount || 0)}
                                    </span>
                                    {badgeEmoji && badgeText && (
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/30 text-white/90">
                                            {badgeEmoji} {badgeText}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Right: Follow button */}
                            <div className="flex-shrink-0">
                                <button
                                    onClick={() => handleFollow(supporter.userId)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                                        isFollowingUser
                                            ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                            : 'bg-red-500 text-white shadow-lg shadow-red-500/30'
                                    }`}
                                >
                                    {isFollowingUser ? 'Following' : 'Follow'}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default SupportersList;

