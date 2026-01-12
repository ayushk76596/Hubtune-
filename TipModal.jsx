import React, { useEffect, useRef, useState } from "react";
import { db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { confirmTransaction, createPendingAdminTip } from "../services/transactionsService";

const TipModal = ({ artistId, artistName, artistUpi, songId, onClose }) => {
    console.log('[TipModal] props:', {
        artistId,
        artistName,
        artistUpi,
        artistUpiType: typeof artistUpi,
        artistUpiLength: artistUpi?.length,
        songId
    });

    const [amount, setAmount] = useState("");
    const [message, setMessage] = useState("");
    const [paymentStarted, setPaymentStarted] = useState(false);
    const [currentTxnId, setCurrentTxnId] = useState(null);
    const [confirming, setConfirming] = useState(false);
    // Initialize with prop UPI if available, otherwise empty
    const initialUpi = (artistUpi && typeof artistUpi === 'string' && artistUpi.trim()) ? artistUpi.trim() : "";
    const [resolvedUpi, setResolvedUpi] = useState(initialUpi);
    const [checkingUpi, setCheckingUpi] = useState(!initialUpi && !!artistId);
    const [upiLoadError, setUpiLoadError] = useState(null);
    const amountRef = useRef(null);

    useEffect(() => {
        if (amountRef.current) amountRef.current.focus();
    }, []);

    // Reset modal state when artistId or songId changes
    useEffect(() => {
        setAmount("");
        setMessage("");
        setPaymentStarted(false);
        setCurrentTxnId(null);
        setConfirming(false);
        const propUpi = (artistUpi && typeof artistUpi === 'string' && artistUpi.trim()) ? artistUpi.trim() : "";
        setResolvedUpi(propUpi);
        setCheckingUpi(!propUpi && !!artistId);
        setUpiLoadError(null);
    }, [artistId, songId, artistUpi]);

    useEffect(() => {
        let active = true;
        async function fetchUpi() {
            console.log('🔍 TipModal useEffect - Props received:', {
                artistId,
                artistName,
                artistUpi: artistUpi || 'EMPTY/UNDEFINED',
                artistUpiType: typeof artistUpi,
                artistUpiLength: artistUpi?.length,
                songId
            });
            
            // Validate artistId before proceeding
            if (!artistId || typeof artistId !== 'string' || artistId.trim().length === 0) {
                console.error('❌ TipModal: Invalid artistId provided:', artistId);
                setCheckingUpi(false);
                setUpiLoadError('Invalid artist ID');
                return;
            }
            
            // First check if UPI is passed as prop (check for truthy and non-empty string)
            const propUpi = artistUpi && typeof artistUpi === 'string' ? artistUpi.trim() : '';
            if (propUpi && propUpi.length > 0) {
                console.log('✅ UPI from prop (using it):', propUpi, 'for artistId:', artistId);
                setResolvedUpi(propUpi);
                setCheckingUpi(false);
                setUpiLoadError(null);
                return;
            }
            // If prop is empty string (not undefined/null), still try to fetch from Firestore
            console.log('⚠️ UPI prop is empty, will fetch from Firestore for artistId:', artistId);
            setCheckingUpi(true);
            try {
                console.log('🔍 TipModal: Fetching UPI for artist:', artistId, '| Type:', typeof artistId, '| Length:', artistId?.length);
                const ref = doc(db, "users", artistId.trim());
                const snap = await getDoc(ref);
                if (!active) return;
                if (snap.exists()) {
                    console.log('✅ TipModal: Document exists, ID:', snap.id);
                    const data = snap.data() || {};
                    console.log('📋 TipModal: Artist data fields:', Object.keys(data));
                    console.log('📋 TipModal: Full artist data (for debugging):', JSON.stringify(data, null, 2));
                    console.log('📋 TipModal: Document ID matches artistId?', snap.id === artistId);
                    
                    // Direct access checks
                    console.log('🔍 Direct UPI field access:', {
                        'data.upi': data.upi,
                        'data.upi (type)': typeof data.upi,
                        'data.upi (value)': String(data.upi || 'undefined'),
                        'data.upiId': data.upiId,
                        'data.upiId (type)': typeof data.upiId,
                        'data.upiId (value)': String(data.upiId || 'undefined'),
                        'data.upiHandle': data.upiHandle,
                        'data.upiHandle (type)': typeof data.upiHandle,
                        'data.upiHandle (value)': String(data.upiHandle || 'undefined'),
                    });
                    
                    // Check all possible UPI field variations with detailed logging
                    // Try direct access first (most common)
                    let upi = "";
                    const upiValue = data.upi || data.upiId || data.upiHandle || data.upiID || data["upi:id"] || data.upi_handle || "";
                    
                    if (upiValue && typeof upiValue === 'string' && upiValue.trim().length > 0) {
                        upi = upiValue.trim();
                        console.log('✅ Found UPI:', upi, 'from field:', data.upi ? 'upi' : data.upiId ? 'upiId' : data.upiHandle ? 'upiHandle' : 'other');
                    } else {
                        // Fallback: check each field individually with detailed logging
                        if (data.upi && typeof data.upi === 'string' && data.upi.trim()) {
                            upi = data.upi.trim();
                            console.log('✅ Found UPI in data.upi:', upi);
                        } else if (data.upiId && typeof data.upiId === 'string' && data.upiId.trim()) {
                            upi = data.upiId.trim();
                            console.log('✅ Found UPI in data.upiId:', upi);
                        } else if (data.upiHandle && typeof data.upiHandle === 'string' && data.upiHandle.trim()) {
                            upi = data.upiHandle.trim();
                            console.log('✅ Found UPI in data.upiHandle:', upi);
                        } else if (data.upiID && typeof data.upiID === 'string' && data.upiID.trim()) {
                            upi = data.upiID.trim();
                            console.log('✅ Found UPI in data.upiID:', upi);
                        } else if (data["upi:id"] && typeof data["upi:id"] === 'string' && data["upi:id"].trim()) {
                            upi = data["upi:id"].trim();
                            console.log('✅ Found UPI in data["upi:id"]:', upi);
                        } else if (data.upi_handle && typeof data.upi_handle === 'string' && data.upi_handle.trim()) {
                            upi = data.upi_handle.trim();
                            console.log('✅ Found UPI in data.upi_handle:', upi);
                        } else {
                            console.log('❌ No UPI found in any field. Data keys:', Object.keys(data));
                            console.log('❌ All UPI-related values:', {
                                upi: data.upi,
                                upiId: data.upiId,
                                upiHandle: data.upiHandle,
                                upiID: data.upiID,
                                'upi:id': data["upi:id"],
                                upi_handle: data.upi_handle
                            });
                        }
                    }
                    
                    console.log('✅ Final Resolved UPI:', upi || 'NOT FOUND', '| Type:', typeof upi, '| Length:', upi?.length);
                    if (upi && upi.trim().length > 0) {
                        setResolvedUpi(upi.trim());
                        setUpiLoadError(null);
                    } else {
                        // Silent log - no warning needed, this is expected for artists without UPI
                        console.log('ℹ️ Artist has not added UPI ID yet');
                        setResolvedUpi("");
                        setUpiLoadError("Artist has not added a UPI ID yet.");
                    }
                } else {
                    console.error('❌ Artist document does not exist:', artistId);
                    setResolvedUpi("");
                    setUpiLoadError("Artist profile not found.");
                }
            } catch (err) {
                if (!active) return;
                console.error("❌ Failed to fetch artist UPI", err);
                // Better error messages based on error type
                if (err?.code === 'permission-denied') {
                    setUpiLoadError("Permission denied. Please check Firestore rules are deployed.");
                } else if (err?.code === 'unavailable') {
                    setUpiLoadError("Network error. Please check your internet connection.");
                } else {
                    setUpiLoadError("Unable to fetch artist UPI. Please try again.");
                }
                setResolvedUpi("");
            } finally {
                if (active) setCheckingUpi(false);
            }
        }
        fetchUpi();
        return () => {
            active = false;
        };
    }, [artistId, artistUpi]);
    
    // Also update resolvedUpi when artistUpi prop changes
    useEffect(() => {
        const propUpi = artistUpi && typeof artistUpi === 'string' ? artistUpi.trim() : '';
        if (propUpi && propUpi !== resolvedUpi) {
            console.log('🔄 UPI prop updated, setting resolved UPI:', propUpi);
            setResolvedUpi(propUpi);
            setCheckingUpi(false);
            setUpiLoadError(null);
        }
    }, [artistUpi, resolvedUpi]);

    const createPendingTransaction = async () => {
        if (!songId) {
            console.error('songId is missing, cannot create transaction');
            return null;
        }

        try {
            const txnId = await createPendingAdminTip({
                receiverId: artistId,
                amount: Number(amount),
                message: message || '',
                songId: songId
            });
            return txnId;
        } catch (error) {
            console.error('Error creating transaction:', error);
            throw error;
        }
    };

    const openUPI = async () => {
        if (!amount || Number(amount) <= 0) {
            alert("Enter a valid amount");
            return;
        }

        // Validate artistId - ensure we have the uploader's UID
        if (!artistId || typeof artistId !== 'string' || artistId.trim().length === 0) {
            console.error('❌ TipModal openUPI: Invalid artistId:', artistId);
            alert("Error: Cannot determine artist. Please try again.");
            return;
        }

        // Validate that artist has a UPI ID (already fetched from Firestore)
            let payeeUpi = (resolvedUpi && resolvedUpi.trim()) ? resolvedUpi.trim().toLowerCase() : null;
        
        // If UPI not resolved yet, try to fetch it one more time from the uploader's UID
        if (!payeeUpi || !payeeUpi.includes('@')) {
            console.log('⚠️ UPI not resolved, fetching from artistId (uploader UID):', artistId);
            try {
                const ref = doc(db, "users", artistId.trim());
                const snap = await getDoc(ref);
                if (snap.exists()) {
                    const data = snap.data() || {};
                    const fetchedUpi = data.upi || data.upiId || data.upiHandle || data.upiID || data["upi:id"] || data.upi_handle || "";
                    if (fetchedUpi && typeof fetchedUpi === 'string' && fetchedUpi.trim().length > 0) {
                        payeeUpi = fetchedUpi.trim().toLowerCase();
                        setResolvedUpi(payeeUpi);
                        console.log('✅ UPI fetched from uploader UID:', artistId, '| UPI:', payeeUpi);
                    }
                }
            } catch (fetchErr) {
                console.error('❌ Error fetching UPI from uploader UID:', fetchErr);
            }
        }

        // Final validation
            if (!payeeUpi || !payeeUpi.includes('@')) {
                alert("This artist has not added a valid UPI ID yet. Please ask them to update it.");
                return;
            }

            // Format amount with 2 decimal places for UPI apps
            const formattedAmount = Number(amount).toFixed(2);
            
            // Encode all parameters properly for UPI P2P transaction
            const payeeName = encodeURIComponent(artistName || 'HubTune Artist');
            const upiMessage = message ? encodeURIComponent(message.trim()) : encodeURIComponent('Tip from HubTune');
            
            // Build UPI P2P payment link (P2P transfer)
        // Using uploader's UID (artistId) to ensure correct artist gets the tip
            const upiLink = `upi://pay?pa=${encodeURIComponent(payeeUpi)}&pn=${payeeName}&am=${formattedAmount}&cu=INR&tn=${upiMessage}`;

        console.log('💰 Opening UPI app with:', {
            artistId: artistId, // Uploader's UID
            payeeUpi: payeeUpi,
            payeeName: artistName,
            amount: formattedAmount,
            upiLink: upiLink
        });

        // Turant UPI app open karo (no delay)
        setPaymentStarted(true);
        
        // Try multiple methods to open UPI app (for better compatibility)
        try {
            // Method 1: Direct window.location (works on most devices)
            window.location.href = upiLink;
            
            // Method 2: Fallback - try opening in new window/tab (for desktop browsers)
            // This won't execute if method 1 works, but serves as fallback
            setTimeout(() => {
                try {
                    const link = document.createElement('a');
                    link.href = upiLink;
                    link.target = '_blank';
                    link.click();
                } catch (e) {
                    console.warn('Fallback UPI open method failed:', e);
                }
            }, 100);
        } catch (err) {
            console.error('❌ Error opening UPI app:', err);
            alert('Failed to open UPI app. Please try again or copy the UPI ID manually.');
        }

        // Transaction creation background mein (non-blocking)
        // User ko wait nahi karna padega
        if (songId) {
            createPendingTransaction()
                .then(txnId => {
                    if (txnId) {
                        setCurrentTxnId(txnId);
                        console.log('✅ Transaction created in background:', txnId, '| For artistId (uploader UID):', artistId);
                    }
                })
                .catch(error => {
                    console.error('Failed to create transaction (background):', error);
                    // Silent fail - don't block user experience
                });
        }
    };

    const confirmPaid = async () => {
        if (!currentTxnId) {
            alert("Tip not started yet. Please initiate a payment first.");
            return;
        }
        setConfirming(true);
        try {
            await confirmTransaction(currentTxnId);
            alert("Great! Payment confirmed and tip added.");
            onClose();
        } catch (error) {
            console.error('Failed to confirm payment:', error);
            alert(error?.message || "Failed to confirm payment. Please try again.");
        } finally {
            setConfirming(false);
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
            onClick={onClose}
        >
            <div
                className="bg-[#111] border border-red-900/30 rounded-2xl p-6 w-full max-w-md mx-4"
                onClick={(e) => e.stopPropagation()}
            >
                <h2 className="text-xl text-white font-semibold mb-4">Support Artist</h2>

                {!paymentStarted ? (
                    <>
                        <input
                            ref={amountRef}
                            type="number"
                            placeholder="Amount (₹)"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white mb-3"
                        />

                        <textarea
                            placeholder="Message (optional)"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white mb-3 resize-none"
                            rows={3}
                        />

                        <button
                            onClick={openUPI}
                            className="w-full bg-red-500 text-white py-3 rounded-xl font-semibold text-lg disabled:opacity-60 disabled:cursor-not-allowed"
                            disabled={checkingUpi || !resolvedUpi}
                        >
                            {checkingUpi ? 'Loading UPI...' : 'Give Tip'}
                        </button>
                        {!checkingUpi && !resolvedUpi && (
                            <p className="text-red-400 text-sm mt-2 text-center">
                                Artist UPI ID not available. Please ask the artist to update it from Edit Profile → Edit UPI ID.
                            </p>
                        )}
                        {upiLoadError && (
                            <p className="text-yellow-400 text-sm mt-2 text-center">
                                {upiLoadError}
                            </p>
                        )}
                    </>
                ) : (
                    <>
                        <p className="text-white/80 text-sm mb-4">
                            After completing payment in your UPI app, tap confirm:
                        </p>

                        <button
                            onClick={confirmPaid}
                            disabled={confirming}
                            className="w-full bg-green-600 text-white py-3 rounded-xl font-semibold text-lg disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {confirming ? 'Confirming...' : 'Confirm Payment'}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default TipModal;
