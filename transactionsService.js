import { auth, db } from '../firebase';
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    increment,
    onSnapshot,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from 'firebase/firestore';
import { createTipNotification, createTipPendingNotification, createTipFailedNotification } from './notificationService';
import { convertPendingRequestsAfterTip } from './messageService';
import { updateBadgeOnConfirmedTip, updateSupporterLevelByAmount } from './badgeService';
import { getUserById } from './userService';
import { grantTipAccess } from './tipAccessService';

export async function createTipTransaction({ receiverId, amount, message = '' }) {
    if (!auth.currentUser) throw new Error('Not signed in');
    const sender = auth.currentUser;
    const payload = {
        senderId: sender.uid,
        senderName: sender.displayName || sender.email || 'Listener',
        receiverId,
        amount: Number(amount || 0),
        message: String(message || ''),
        status: 'pending',
        adminApproved: false,
        timestamp: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'transactions'), payload);
    createTipPendingNotification(sender.uid, receiverId, Number(amount || 0)).catch((err) => {
        console.error('Failed to create pending tip notification:', err);
    });
    return ref.id;
}

export async function createPendingAdminTip({ receiverId, amount, message = '', songId = null }) {
    if (!auth.currentUser) throw new Error('Not signed in');
    const sender = auth.currentUser;
    const payload = {
        txnId: null, // Will be set after doc creation
        senderId: sender.uid,
        receiverId,
        amount: Number(amount || 0),
        message: String(message || ''),
        songId: songId || null,
        status: 'pending',
        adminApproved: false,
        userConfirmed: false,
        createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, 'transactions'), payload);
    // Update with txnId
    await updateDoc(ref, { txnId: ref.id });
    createTipPendingNotification(sender.uid, receiverId, Number(amount || 0)).catch((err) => {
        console.error('Failed to create pending tip notification:', err);
    });
    return ref.id;
}

export async function updateTransactionUserConfirmed(txnId) {
    if (!auth.currentUser) throw new Error('Not signed in');
    const txRef = doc(db, 'transactions', txnId);
    const snap = await getDoc(txRef);
    if (!snap.exists()) throw new Error('Transaction not found');
    const tx = snap.data();
    if (tx.senderId !== auth.currentUser.uid) {
        throw new Error('Unauthorized: You can only confirm your own transactions');
    }
    await updateDoc(txRef, {
        userConfirmed: true,
        updatedAt: serverTimestamp(),
    });
    return 'confirmed';
}

export async function confirmTransaction(txnId, { adminUid = null } = {}) {
    const txRef = doc(db, 'transactions', txnId);
    const snap = await getDoc(txRef);
    if (!snap.exists()) throw new Error('Transaction not found');
    const tx = snap.data();
    if (tx.status !== 'pending') return 'already-confirmed';

    const amount = Number(tx.amount || 0);
    const receiverId = tx.receiverId;

    await updateDoc(txRef, {
        status: 'confirmed',
        adminApproved: true,
        confirmedAt: serverTimestamp(),
        confirmedBy: adminUid || null,
        updatedAt: serverTimestamp(),
    });

    const walletRef = doc(db, 'wallets', receiverId);
    await setDoc(
        walletRef,
        {
            userId: receiverId,
            balance: increment(amount),
            updatedAt: serverTimestamp(),
        },
        { merge: true }
    );

    // Unlock messaging by granting tip access
    try {
        await grantTipAccess({
            senderId: tx.senderId,
            receiverId,
            tipId: txnId,
            source: 'tip',
            grantedBy: adminUid || 'system',
        });
        await convertPendingRequestsAfterTip({
            senderId: tx.senderId,
            receiverId,
            tipId: txnId,
        });
    } catch (e) {
        console.warn('Auto-accept message requests on tip failed', e);
    }

    // Update badge - properly await to ensure it completes
    // This happens after transaction status update, so we add retry in UI
    try {
        const artist = await getUserById(receiverId);
        if (artist && artist.role === 'artist') {
            const artistName = artist.name || artist.displayName || 'Artist';
            // Properly await badge update (remove .catch() to ensure it completes)
            await updateBadgeOnConfirmedTip(tx.senderId, receiverId, artistName);
            await updateSupporterLevelByAmount(tx.senderId);
        }
    } catch (badgeErr) {
        console.error('Error updating badge:', badgeErr);
        // Don't fail transaction if badge update fails, but log it
    }

    // Create tip_confirmed notification
    createTipNotification(tx.senderId, receiverId, amount).catch(err => {
        console.error('Failed to create tip notification:', err);
    });

    return 'confirmed';
}

export async function declineTransaction(txnId, { adminUid = null, reason = 'Tip declined by admin' } = {}) {
    const txRef = doc(db, 'transactions', txnId);
    const snap = await getDoc(txRef);
    if (!snap.exists()) throw new Error('Transaction not found');
    const tx = snap.data();
    if (tx.status !== 'pending') return 'not-pending';

    await updateDoc(txRef, {
        status: 'failed',
        adminApproved: false,
        failureReason: reason,
        updatedAt: serverTimestamp(),
        failedAt: serverTimestamp(),
        failedBy: adminUid || null,
    });

    // Create tip_failed notification
    // DO NOT unlock messaging
    // DO NOT update wallet
    createTipFailedNotification(tx.senderId, tx.receiverId, Number(tx.amount || 0)).catch((err) => {
        console.error('Failed to create tip failed notification:', err);
    });

    return 'failed';
}

export async function adminConfirmAllPending() {
    const q = query(collection(db, 'transactions'), where('status', '==', 'pending'));
    const snaps = await getDocs(q);
    const ops = [];
    for (const d of snaps.docs) {
        ops.push(confirmTransaction(d.id));
    }
    await Promise.allSettled(ops);
    return 'ok';
}

export function observeWalletBalance(userId, cb) {
    const ref = doc(db, 'wallets', userId);
    return onSnapshot(ref, (snap) => cb(snap.exists() ? snap.data()?.balance || 0 : 0));
}


