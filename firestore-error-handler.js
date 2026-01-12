// Firestore Error Handler - Loads before everything else
// This script must be loaded in index.html before React
(function() {
    'use strict';
    
    if (typeof window === 'undefined') return;
    
    // Function to check if error is Firestore internal
    function isFirestoreInternalError(str) {
        if (!str) return false;
        const lower = str.toLowerCase();
        return lower.includes('internal assertion failed') || 
               (lower.includes('firestore') && lower.includes('internal')) ||
               lower.includes('targetstate.ke') ||
               lower.includes('watchchangeaggregator') ||
               lower.includes('id: ca9') ||
               lower.includes('id: b815') ||
               lower.includes('__private__fail') ||
               lower.includes('__private_hardassert') ||
               lower.includes('persistentlistenstream') ||
               lower.includes('watchchangeaggregator.tt');
    }
    
    // Override console.error FIRST
    const originalConsoleError = console.error;
    console.error = function(...args) {
        const errorString = args.map(arg => {
            if (typeof arg === 'string') return arg;
            if (arg && typeof arg === 'object') {
                return arg.message || arg.toString() || JSON.stringify(arg);
            }
            return String(arg);
        }).join(' ');
        
        if (isFirestoreInternalError(errorString)) {
            return; // Silently suppress
        }
        originalConsoleError.apply(console, args);
    };
    
    // Override console.warn too (some errors might come through here)
    const originalConsoleWarn = console.warn;
    console.warn = function(...args) {
        const errorString = args.map(arg => {
            if (typeof arg === 'string') return arg;
            if (arg && typeof arg === 'object') {
                return arg.message || arg.toString() || JSON.stringify(arg);
            }
            return String(arg);
        }).join(' ');
        
        if (isFirestoreInternalError(errorString)) {
            return; // Silently suppress
        }
        originalConsoleWarn.apply(console, args);
    };
    
    // Handle all errors - use capture phase
    window.addEventListener('error', function(event) {
        const error = event.error || {};
        const message = event.message || error.message || '';
        const stack = error.stack || '';
        const name = error.name || '';
        const fullError = message + ' ' + stack + ' ' + name;
        
        if (isFirestoreInternalError(fullError)) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            return false;
        }
    }, true);
    
    // Handle promise rejections
    window.addEventListener('unhandledrejection', function(event) {
        const reason = event.reason || {};
        const message = reason.message || String(reason) || '';
        const stack = reason.stack || '';
        const fullError = message + ' ' + stack;
        
        if (isFirestoreInternalError(fullError)) {
            event.preventDefault();
            return false;
        }
    }, true);
    
    // Also intercept React error overlay if it exists
    if (window.__REACT_ERROR_OVERLAY_GLOBAL_HANDLER__) {
        const originalHandler = window.__REACT_ERROR_OVERLAY_GLOBAL_HANDLER__;
        window.__REACT_ERROR_OVERLAY_GLOBAL_HANDLER__ = function(error, isFatal) {
            const errorString = (error.message || '') + ' ' + (error.stack || '');
            if (isFirestoreInternalError(errorString)) {
                return; // Don't show overlay for Firestore errors
            }
            originalHandler(error, isFatal);
        };
    }
})();

