import React from 'react';

const BadgesRow = ({ badges }) => {
    if (!badges || badges.length === 0) return null;
    return (
        <div className="flex space-x-3 overflow-x-auto py-2">
            {badges.map((b, i) => (
                <div key={i} className="flex-none bg-gradient-to-r from-neutral-800 to-neutral-700 px-3 py-2 rounded-lg shadow-md hover:scale-105 transform transition">
                    <div className="text-sm font-semibold text-white">{b}</div>
                </div>
            ))}
        </div>
    );
};

export default BadgesRow;
