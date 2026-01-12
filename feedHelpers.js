// Utilities for assembling and shaping the HubTune feed

/**
 * Merges arrays in given priority order and removes duplicates by key.
 * Returns at most top 30 items by priority order.
 * @param {Array<Array<any>>} songArrays - arrays already ordered by their own criteria
 * @param {string} key - unique key in song object used for deduplication
 * @returns {Array<any>} deduped and ordered list
 */
export function mergeAndDedupe(songArrays, key = 'songId') {
    const seen = new Set();
    const merged = [];
    for (const arr of songArrays) {
        if (!Array.isArray(arr)) continue;
        for (const item of arr) {
            const id = item?.[key];
            if (!id) continue;
            if (seen.has(id)) continue;
            seen.add(id);
            merged.push(item);
            if (merged.length >= 30) return merged; // limit top 30
        }
    }
    return merged;
}

/**
 * Normalize a Firestore song document snapshot or object into a canonical shape
 * @param {import('firebase/firestore').QueryDocumentSnapshot | {id?: string, [k:string]: any}} doc
 * @returns {{ songId: string, title: string, artistId: string, artistName: string,
 *   songUrl: string, songImg: string, genre: string, plays: number, tipsCount: number,
 *   uploadDate: any }}
 */
export function buildSongObject(doc) {
    const id = doc?.id || doc?.songId || '';
    const data = typeof doc?.data === 'function' ? doc.data() : doc || {};
    return {
        songId: id,
        title: data.title || data.name || 'Untitled',
        artistId: data.artistId || data.userId || data.ownerId || data.artistUID || '',
        artistName: data.artistName || data.userName || data.artist || 'Unknown Artist',
        songUrl: data.songUrl || data.audioUrl || data.url || '',
        songImg: data.coverImage || data.thumbnail || data.imageUrl || '',
        genre: data.genre || 'Unknown',
        plays: Number(data.playCount || data.plays || data.totalPlays || 0),
        tipsCount: Number(data.tipsCount || data.tipsTotal || 0),
        uploadDate: data.uploadDate || data.createdAt || data.timestamp || null,
    };
}


