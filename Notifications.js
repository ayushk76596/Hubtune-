import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { collectionGroup, query, where, getDocs } from 'firebase/firestore';
import { getUserById } from '../services/userService';
import './Notifications.css';

const Notifications = () => {
    const [notifications] = useState([]);
    const [totalTips, setTotalTips] = useState(0);
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Get current user and calculate total tips for artists
    useEffect(() => {
        (async () => {
            if (!auth.currentUser) {
                setLoading(false);
                return;
            }
            try {
                const userData = await getUserById(auth.currentUser.uid);
                setUser(userData);
                // Only calculate total tips for artists
                if (userData?.role === 'artist') {
                    calculateTotalTips(auth.currentUser.uid);
                } else {
                    setLoading(false);
                }
            } catch (err) {
                console.error('Error fetching user:', err);
                setLoading(false);
            }
        })();
        return () => {};
    }, []);

    // Calculate total tips received by artist
    const calculateTotalTips = async (userId) => {
        try {
            // Query all transactions where receiverId is the artist's userId
            const q = query(
                collectionGroup(db, 'transactions'),
                where('receiverId', '==', userId)
            );
            const snaps = await getDocs(q);
            
            // Sum all tip amounts
            let total = 0;
            snaps.forEach((doc) => {
                const data = doc.data();
                total += Number(data.amount || 0);
            });
            
            setTotalTips(total);
        } catch (err) {
            console.error('Error calculating total tips:', err);
            setTotalTips(0);
        } finally {
            setLoading(false);
        }
    };

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'tip':
            case 'tip_confirmed':
                return '💰';
            case 'tip_pending':
                return '⏳';
            case 'tip_failed':
                return '⚠️';
            case 'follow':
                return '👥';
            case 'like':
                return '❤️';
            default:
                return '🔔';
        }
    };

    const getNotificationColor = (type) => {
        switch (type) {
            case 'tip':
            case 'tip_confirmed':
                return '#ffd700';
            case 'tip_pending':
                return '#facc15';
            case 'tip_failed':
                return '#f87171';
            case 'follow':
                return '#ff2a2a';
            case 'like':
                return '#ff69b4';
            default:
                return '#888';
        }
    };

    return (
        <div className="notifications-container">
            <header className="notifications-header">
                <h1 className="notifications-title">Notifications</h1>
            </header>

            {loading ? (
                <div className="loading-state">Loading notifications...</div>
            ) : (
                <>
                    {user?.role === 'artist' && (
                        <div className="notification-summary">
                            <span className="summary-label">Total tips received:</span>
                            <span className="summary-value">
                                ₹{Number(totalTips || 0).toLocaleString('en-IN')}
                            </span>
                        </div>
                    )}

                    <div className="notifications-list">
                        {notifications.length === 0 && (
                            <div className="empty-state">No notifications yet</div>
                        )}
                        {notifications.map(notification => (
                            <div key={notification.id} className={`notification-item ${notification.unread ? 'unread' : ''}`}>
                                <div 
                                    className="notification-icon"
                                    style={{ color: getNotificationColor(notification.type) }}
                                >
                                    {getNotificationIcon(notification.type)}
                                </div>
                                <div className="notification-content">
                                    <p className="notification-message">{notification.message}</p>
                                    <div className="notification-footer">
                                        <span className="notification-time">{notification.time}</span>
                                        {notification.amount && (
                                            <span className="notification-amount">{notification.amount}</span>
                                        )}
                                    </div>
                                </div>
                                {notification.unread && <div className="unread-dot"></div>}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

export default Notifications;
