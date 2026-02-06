import React, { createContext, useContext, useState } from 'react';

const DisplayModeContext = createContext();

export const DisplayModeProvider = ({ children }) => {
    const [displayMode, setDisplayMode] = useState('currency'); // 'currency' or 'percentage'

    const toggleDisplayMode = () => {
        setDisplayMode(prev => prev === 'currency' ? 'percentage' : 'currency');
    };

    return (
        <DisplayModeContext.Provider value={{ displayMode, setDisplayMode, toggleDisplayMode }}>
            {children}
        </DisplayModeContext.Provider>
    );
};

export const useDisplayMode = () => {
    const context = useContext(DisplayModeContext);
    if (!context) {
        throw new Error('useDisplayMode must be used within DisplayModeProvider');
    }
    return context;
};
