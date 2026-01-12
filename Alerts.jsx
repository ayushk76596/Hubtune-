import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { getUserById } from '../services/userService';
import ArtistAlerts from './ArtistAlerts';
import ListenerAlerts from './ListenerAlerts';

const Alerts = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            if (!auth.currentUser) {
                navigate('/login');
                return;
            }
            try {
                const userData = await getUserById(auth.currentUser.uid);
                setUser(userData);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching user:', err);
                setLoading(false);
                navigate('/');
            }
        })();
        return () => {};
    }, [navigate]);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0e0e0e] text-white flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
                    <p>Loading...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        navigate('/');
        return null;
    }

    // Route to appropriate alerts component based on user role
    if (user.role === 'artist') {
        return <ArtistAlerts />;
    } else if (user.role === 'listener') {
        return <ListenerAlerts />;
    } else {
        // Unknown role, redirect to home
        navigate('/');
        return null;
    }
};

export default Alerts;

