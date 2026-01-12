import React, { useState } from 'react';

const MessageInput = ({ onSend, disabled }) => {
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!text.trim() || disabled || !onSend) return;
        setSending(true);
        try {
            await onSend(text.trim());
            setText('');
        } catch (err) {
            console.error('Message send failed', err);
            alert(err?.message || 'Failed to send message. Please try again.');
        } finally {
            setSending(false);
        }
    };

    return (
        <form className="message-input-container" onSubmit={handleSubmit}>
            <textarea
                className="message-input-field"
                placeholder="Say something nice..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={disabled || sending}
                rows={1}
            />
            <button
                type="submit"
                className="message-input-send"
                disabled={disabled || sending || !text.trim()}
            >
                {sending ? 'Sending...' : 'Send'}
            </button>
        </form>
    );
};

export default MessageInput;

