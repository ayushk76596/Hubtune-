import React, { useEffect, useState } from 'react';

const InstallPrompt = () => {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [showPrompt, setShowPrompt] = useState(false);
    const [isInstalled, setIsInstalled] = useState(false);

    useEffect(() => {
        // Check if app is already installed
        const checkIfInstalled = () => {
            if (window.matchMedia('(display-mode: standalone)').matches || 
                window.navigator.standalone === true) {
                setIsInstalled(true);
                return true;
            }
            return false;
        };

        if (checkIfInstalled()) {
            return;
        }

        // Check if user dismissed prompt in this session
        const dismissed = localStorage.getItem('installPromptDismissed') === 'true';
        if (dismissed) {
            return;
        }

        // Show prompt only when deferredPrompt is available (for better UX)
        // If deferredPrompt is not available after 2 seconds, show fallback prompt
        const timer = setTimeout(() => {
            if (!checkIfInstalled()) {
                setShowPrompt(true);
            }
        }, 2000);

        // Listen for beforeinstallprompt event (Android/Chrome)
        const handleBeforeInstallPrompt = (e) => {
            // Prevent the mini-infobar from appearing
            e.preventDefault();
            // Save the event for later use
            setDeferredPrompt(e);
            // Show prompt immediately when deferredPrompt is available
            if (!checkIfInstalled()) {
                setShowPrompt(true);
            }
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            clearTimeout(timer);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!deferredPrompt) {
            // Fallback for iOS or browsers that don't support beforeinstallprompt
            // Try to trigger installation via other methods
            if (window.navigator.userAgent.match(/iPhone|iPad|iPod/i)) {
                // iOS - show instructions
                alert('To install this app:\n\n' +
                    '1. Tap the Share button (square with arrow) at the bottom\n' +
                    '2. Scroll down and tap "Add to Home Screen"\n' +
                    '3. Tap "Add" to confirm');
            } else if (window.navigator.userAgent.match(/Android/i)) {
                // Android - try to trigger install via menu
                alert('To install this app:\n\n' +
                    '1. Tap the menu (3 dots) in your browser\n' +
                    '2. Select "Add to Home Screen" or "Install App"\n' +
                    '3. Tap "Install" or "Add" to confirm');
            } else {
                // Desktop or other browsers
                alert('To install this app:\n\n' +
                    'Look for the install icon in your browser\'s address bar, or use the browser menu to add this site to your home screen.');
            }
            setShowPrompt(false);
            localStorage.setItem('installPromptDismissed', 'true');
            return;
        }

        try {
            // Show the install prompt immediately
            await deferredPrompt.prompt();

            // Wait for the user to respond
            const { outcome } = await deferredPrompt.userChoice;

            if (outcome === 'accepted') {
                console.log('User accepted the install prompt');
                setIsInstalled(true);
                setShowPrompt(false);
                // Clear dismissal flag so prompt can show again if needed
                localStorage.removeItem('installPromptDismissed');
            } else {
                console.log('User dismissed the install prompt');
            }
        } catch (error) {
            console.error('Error showing install prompt:', error);
            // If prompt fails, show fallback instructions
            alert('Installation prompt failed. Please use your browser menu to install this app.');
        }

        // Clear the deferredPrompt
        setDeferredPrompt(null);
        setShowPrompt(false);
    };

    const handleDismiss = () => {
        setShowPrompt(false);
        // Store dismissal in localStorage to not show again for this session
        localStorage.setItem('installPromptDismissed', 'true');
    };

    // Don't show if already installed or if dismissed
    if (isInstalled || !showPrompt) {
        return null;
    }

    return (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] transition-all duration-300">
            <div className="bg-gradient-to-br from-[#1a1a1a] to-[#0e0e0e] rounded-2xl p-4 max-w-sm w-[90%] mx-auto ring-2 ring-white/20 shadow-2xl backdrop-blur-sm">
                <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#ff3b3b] to-[#ff0000] flex items-center justify-center text-2xl">
                            🎵
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <h3 className="text-white font-bold text-base mb-1">Install HubTune</h3>
                        <p className="text-white/70 text-sm mb-3">
                            Add to home screen for quick access and better experience
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={handleInstallClick}
                                className="flex-1 px-4 py-2 bg-gradient-to-br from-[#ff3b3b] to-[#ff0000] text-white rounded-lg font-semibold text-sm hover:opacity-90 transition active:scale-[0.98]"
                            >
                                Install Now
                            </button>
                            <button
                                onClick={handleDismiss}
                                className="px-4 py-2 bg-white/10 text-white rounded-lg font-semibold text-sm hover:bg-white/20 transition active:scale-[0.98]"
                            >
                                Later
                            </button>
                        </div>
                    </div>
                    <button
                        onClick={handleDismiss}
                        className="flex-shrink-0 text-white/50 hover:text-white transition"
                        aria-label="Close"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default InstallPrompt;

