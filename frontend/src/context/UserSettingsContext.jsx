import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations, getTranslation } from '../i18n/translations';

const UserSettingsContext = createContext();

export const UserSettingsProvider = ({ children }) => {
    const [nickname, setNickname] = useState(() => {
        return localStorage.getItem('user_nickname') || '';
    });

    const [language, setLanguage] = useState(() => {
        return localStorage.getItem('user_language') || 'en';
    });

    const updateNickname = (newNickname) => {
        setNickname(newNickname);
        localStorage.setItem('user_nickname', newNickname);
    };

    const updateLanguage = (newLanguage) => {
        setLanguage(newLanguage);
        localStorage.setItem('user_language', newLanguage);
    };

    // Translation helper: t(translationObj) returns value for current language
    const t = (translationObj) => {
        return getTranslation(translationObj, language);
    };

    return (
        <UserSettingsContext.Provider value={{ nickname, updateNickname, language, updateLanguage, t }}>
            {children}
        </UserSettingsContext.Provider>
    );
};

export const useUserSettings = () => {
    const context = useContext(UserSettingsContext);
    if (!context) {
        throw new Error('useUserSettings must be used within UserSettingsProvider');
    }
    return context;
};
