import React, { useState, useEffect } from 'react';
import { X, Download, Upload, Trash2, AlertCircle, CheckCircle, Database, Briefcase, Plus, Pencil, Check, DollarSign, User, Globe } from 'lucide-react';
import { tradeService, portfolioService } from '../../services/api';
import { Input } from '../ui/Input';
import { useUserSettings } from '../../context/UserSettingsContext';
import { translations, languageNames } from '../../i18n/translations';

const SettingsModal = ({ isOpen, onClose }) => {
    const [activeSection, setActiveSection] = useState('profile');
    const [exportLoading, setExportLoading] = useState(false);
    const [importLoading, setImportLoading] = useState(false);
    const [clearLoading, setClearLoading] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [message, setMessage] = useState(null);
    const [importStats, setImportStats] = useState(null);
    const { nickname, updateNickname, language, updateLanguage, t } = useUserSettings();
    const [tempNickname, setTempNickname] = useState(nickname);

    // Portfolio state
    const [portfolios, setPortfolios] = useState([]);
    const [portfolioLoading, setPortfolioLoading] = useState(false);
    const [editingPortfolio, setEditingPortfolio] = useState(null);
    const [showNewPortfolioForm, setShowNewPortfolioForm] = useState(false);
    const [newPortfolio, setNewPortfolio] = useState({ name: '', initial_capital: '', description: '' });
    const [deleteConfirm, setDeleteConfirm] = useState(null);

    useEffect(() => {
        if (isOpen) {
            fetchPortfolios();
            setTempNickname(nickname);
        }
    }, [isOpen, nickname]);

    const fetchPortfolios = async () => {
        try {
            setPortfolioLoading(true);
            const response = await portfolioService.getAll();
            setPortfolios(response.data);
        } catch (error) {
            console.error('Failed to fetch portfolios:', error);
            setMessage({ type: 'error', text: t(translations.settings.portfolios.loadError) });
        } finally {
            setPortfolioLoading(false);
        }
    };

    const handleCreatePortfolio = async () => {
        if (!newPortfolio.name || !newPortfolio.initial_capital) {
            setMessage({ type: 'error', text: t(translations.settings.portfolios.fillRequired) });
            return;
        }

        try {
            await portfolioService.create({
                name: newPortfolio.name,
                initial_capital: parseFloat(newPortfolio.initial_capital),
                description: newPortfolio.description || null
            });
            setMessage({ type: 'success', text: t(translations.settings.portfolios.createSuccess) });
            setNewPortfolio({ name: '', initial_capital: '', description: '' });
            setShowNewPortfolioForm(false);
            fetchPortfolios();
        } catch (error) {
            console.error('Failed to create portfolio:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.portfolios.createError)
            });
        }
    };

    const handleUpdatePortfolio = async () => {
        try {
            await portfolioService.update(editingPortfolio.id, {
                name: editingPortfolio.name,
                initial_capital: parseFloat(editingPortfolio.initial_capital),
                description: editingPortfolio.description || null
            });
            setMessage({ type: 'success', text: t(translations.settings.portfolios.updateSuccess) });
            setEditingPortfolio(null);
            fetchPortfolios();
        } catch (error) {
            console.error('Failed to update portfolio:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.portfolios.updateError)
            });
        }
    };

    const handleDeletePortfolio = async (portfolioId) => {
        try {
            await portfolioService.delete(portfolioId);
            setMessage({ type: 'success', text: t(translations.settings.portfolios.deleteSuccess) });
            setDeleteConfirm(null);
            fetchPortfolios();
        } catch (error) {
            console.error('Failed to delete portfolio:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.portfolios.deleteError)
            });
        }
    };

    const formatCurrency = (value) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(value);
    };

    const formatPercent = (value) => {
        return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
    };

    if (!isOpen) return null;

    const handleExport = async () => {
        try {
            setExportLoading(true);
            setMessage(null);
            setImportStats(null);

            await tradeService.exportTrades({}, { nickname, language });

            setMessage({
                type: 'success',
                text: t(translations.settings.database.exportSuccess)
            });
        } catch (error) {
            console.error('Export error:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.database.exportError)
            });
        } finally {
            setExportLoading(false);
        }
    };

    const handleImportClick = () => {
        document.getElementById('import-file-input').click();
    };

    const handleFileSelected = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        if (!file.name.endsWith('.zip')) {
            setMessage({
                type: 'error',
                text: t(translations.settings.database.importFileError)
            });
            return;
        }

        try {
            setImportLoading(true);
            setMessage(null);
            setImportStats(null);

            const response = await tradeService.importTrades(file);
            const result = response.data;

            setImportStats(result.stats);
            setMessage({
                type: 'success',
                text: result.message
            });

            // Apply user config from imported backup
            if (result.stats?.user_config) {
                const config = result.stats.user_config;
                if (config.nickname !== undefined) {
                    updateNickname(config.nickname || '');
                    setTempNickname(config.nickname || '');
                }
                if (config.language) {
                    updateLanguage(config.language);
                }
            }

            setTimeout(() => {
                window.location.reload();
            }, 3000);
        } catch (error) {
            console.error('Import error:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.database.importError)
            });
        } finally {
            setImportLoading(false);
            event.target.value = '';
        }
    };

    const handleClearDatabase = async () => {
        try {
            setClearLoading(true);
            setMessage(null);
            setImportStats(null);

            const response = await tradeService.clearDatabase();
            const result = response.data;

            setMessage({
                type: 'success',
                text: `${result.message}. ${t(translations.settings.database.clearSuccess)(result.stats.trades_deleted, result.stats.images_deleted)}`
            });

            setShowClearConfirm(false);

            setTimeout(() => {
                window.location.reload();
            }, 3000);
        } catch (error) {
            console.error('Clear database error:', error);
            setMessage({
                type: 'error',
                text: error.response?.data?.detail || t(translations.settings.database.clearError)
            });
        } finally {
            setClearLoading(false);
        }
    };

    const sections = [
        { id: 'profile', label: t(translations.settings.tabs.profile), icon: User },
        { id: 'portfolios', label: t(translations.settings.tabs.portfolios), icon: Briefcase },
        { id: 'database', label: t(translations.settings.tabs.database), icon: Database }
    ];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-xl p-4 transition-all duration-300">
            <div className="w-full max-w-6xl h-[85vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-300 rounded-sm shadow-2xl">
                {/* Header */}
                <div className="px-8 py-4 flex items-center justify-between shrink-0 bg-transparent">
                    <h2 className="text-xl font-light text-white/90 tracking-wide uppercase">{t(translations.settings.title)}</h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-all duration-300"
                    >
                        <X size={20} strokeWidth={1.5} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex flex-1 overflow-hidden">
                    {/* Sidebar Menu */}
                    <div className="w-64 bg-transparent border-r border-white/5 p-6">
                        <nav className="space-y-2">
                            {sections.map((section) => {
                                const Icon = section.icon;
                                return (
                                    <button
                                        key={section.id}
                                        onClick={() => setActiveSection(section.id)}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-sm transition-all duration-200 text-sm ${activeSection === section.id
                                            ? 'bg-primary text-black font-medium'
                                            : 'text-text-secondary hover:bg-white/5 hover:text-white'
                                            }`}
                                    >
                                        <Icon size={18} strokeWidth={1.5} />
                                        <span className="tracking-wide">{section.label}</span>
                                    </button>
                                );
                            })}
                        </nav>
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 overflow-y-auto p-8 bg-transparent" style={{
                        scrollbarWidth: 'thin',
                        scrollbarColor: 'rgba(255, 255, 255, 0.1) transparent'
                    }}>
                        {activeSection === 'profile' && (
                            <div className="space-y-6">
                                {/* Messages */}
                                {message && (
                                    <div className={`p-4 rounded-sm flex items-start gap-3 border ${message.type === 'success'
                                        ? 'bg-green-500/10 border-green-500/20'
                                        : 'bg-red-500/10 border-red-500/20'
                                        }`}>
                                        {message.type === 'success' ? (
                                            <CheckCircle className="text-green-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        ) : (
                                            <AlertCircle className="text-red-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        )}
                                        <p className={`text-sm ${message.type === 'success' ? 'text-green-300' : 'text-red-300'}`}>
                                            {message.text}
                                        </p>
                                    </div>
                                )}

                                {/* Nickname Section */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6 space-y-4">
                                    <div>
                                        <h3 className="text-base font-medium text-white mb-2 tracking-wide">{t(translations.settings.profile.nicknameTitle)}</h3>
                                        <p className="text-white/50 text-sm">
                                            {t(translations.settings.profile.nicknameDescription)}
                                        </p>
                                    </div>
                                    <div className="space-y-3">
                                        <Input
                                            label={t(translations.settings.profile.nicknameLabel)}
                                            value={tempNickname}
                                            onChange={(e) => setTempNickname(e.target.value)}
                                            placeholder={t(translations.settings.profile.nicknamePlaceholder)}
                                        />
                                        <div className="flex gap-3">
                                            <button
                                                onClick={() => {
                                                    updateNickname(tempNickname);
                                                    setMessage({ type: 'success', text: t(translations.settings.profile.nicknameSaved) });
                                                    setTimeout(() => setMessage(null), 3000);
                                                }}
                                                className="flex-1 px-4 py-3 bg-primary hover:bg-white text-black font-medium rounded-sm transition-all duration-200 text-sm tracking-wide"
                                            >
                                                {t(translations.settings.profile.save)}
                                            </button>
                                            {tempNickname && (
                                                <button
                                                    onClick={() => {
                                                        setTempNickname('');
                                                        updateNickname('');
                                                        setMessage({ type: 'success', text: t(translations.settings.profile.nicknameCleared) });
                                                        setTimeout(() => setMessage(null), 3000);
                                                    }}
                                                    className="px-4 py-3 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium border border-white/10 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                >
                                                    {t(translations.settings.profile.clear)}
                                                </button>
                                            )}
                                        </div>
                                        {tempNickname && (
                                            <div className="mt-3 p-3 bg-surface/50 rounded-sm border border-white/5">
                                                <p className="text-white/50 text-xs mb-1">{t(translations.settings.profile.preview)}</p>
                                                <p className="text-white text-sm font-semibold tracking-[0.3em] uppercase">
                                                    Equilibrium x {tempNickname}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Language Section */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6 space-y-4">
                                    <div>
                                        <h3 className="text-base font-medium text-white mb-2 tracking-wide flex items-center gap-2">
                                            <Globe size={18} strokeWidth={1.5} />
                                            {t(translations.settings.profile.languageTitle)}
                                        </h3>
                                        <p className="text-white/50 text-sm">
                                            {t(translations.settings.profile.languageDescription)}
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        {['uk', 'en', 'ru'].map((lang) => (
                                            <button
                                                key={lang}
                                                onClick={() => updateLanguage(lang)}
                                                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-sm transition-all duration-200 text-sm tracking-wide ${language === lang
                                                    ? 'bg-primary text-black font-medium'
                                                    : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10'
                                                    }`}
                                            >
                                                <span className="text-lg">{lang === 'uk' ? '🇺🇦' : lang === 'en' ? '🇬🇧' : '🇷🇺'}</span>
                                                <span>{languageNames[lang][language]}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeSection === 'portfolios' && (
                            <div className="space-y-6">
                                {/* Messages */}
                                {message && (
                                    <div className={`p-4 rounded-sm flex items-start gap-3 border ${message.type === 'success'
                                        ? 'bg-green-500/10 border-green-500/20'
                                        : 'bg-red-500/10 border-red-500/20'
                                        }`}>
                                        {message.type === 'success' ? (
                                            <CheckCircle className="text-green-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        ) : (
                                            <AlertCircle className="text-red-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        )}
                                        <p className={`text-sm ${message.type === 'success' ? 'text-green-300' : 'text-red-300'}`}>
                                            {message.text}
                                        </p>
                                    </div>
                                )}

                                {/* Create New Portfolio */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6">
                                    {!showNewPortfolioForm ? (
                                        <button
                                            onClick={() => setShowNewPortfolioForm(true)}
                                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary hover:bg-white text-black font-medium rounded-sm transition-all duration-200 text-sm tracking-wide"
                                        >
                                            <Plus size={16} strokeWidth={2} />
                                            {t(translations.settings.portfolios.createNew)}
                                        </button>
                                    ) : (
                                        <div className="space-y-4">
                                            <h3 className="text-base font-medium text-white tracking-wide">{t(translations.settings.portfolios.newPortfolio)}</h3>
                                            <div className="space-y-3">
                                                <Input
                                                    label={t(translations.settings.portfolios.portfolioName)}
                                                    value={newPortfolio.name}
                                                    onChange={(e) => setNewPortfolio({ ...newPortfolio, name: e.target.value })}
                                                    placeholder={t(translations.settings.portfolios.namePlaceholder)}
                                                />
                                                <Input
                                                    label={t(translations.settings.portfolios.initialCapital)}
                                                    type="number"
                                                    step="0.01"
                                                    value={newPortfolio.initial_capital}
                                                    onChange={(e) => setNewPortfolio({ ...newPortfolio, initial_capital: e.target.value })}
                                                    placeholder="10000"
                                                />
                                                <Input
                                                    label={t(translations.settings.portfolios.description)}
                                                    value={newPortfolio.description}
                                                    onChange={(e) => setNewPortfolio({ ...newPortfolio, description: e.target.value })}
                                                    placeholder={t(translations.settings.portfolios.descPlaceholder)}
                                                />
                                            </div>
                                            <div className="flex gap-3">
                                                <button
                                                    onClick={() => {
                                                        setShowNewPortfolioForm(false);
                                                        setNewPortfolio({ name: '', initial_capital: '', description: '' });
                                                    }}
                                                    className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium border border-white/10 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                >
                                                    {t(translations.settings.portfolios.cancel)}
                                                </button>
                                                <button
                                                    onClick={handleCreatePortfolio}
                                                    className="flex-1 px-4 py-3 bg-primary hover:bg-white text-black font-medium rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                >
                                                    {t(translations.settings.portfolios.create)}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Portfolio List */}
                                {portfolioLoading ? (
                                    <div className="text-center py-8">
                                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {portfolios.map((portfolio) => (
                                            <div key={portfolio.id} className="bg-surface/30 border border-white/5 rounded-sm p-6">
                                                {editingPortfolio?.id === portfolio.id ? (
                                                    <div className="space-y-4">
                                                        <h3 className="text-base font-medium text-white tracking-wide">{t(translations.settings.portfolios.editPortfolio)}</h3>
                                                        <div className="space-y-3">
                                                            <Input
                                                                label={t(translations.settings.portfolios.portfolioName)}
                                                                value={editingPortfolio.name}
                                                                onChange={(e) => setEditingPortfolio({ ...editingPortfolio, name: e.target.value })}
                                                            />
                                                            <Input
                                                                label={t(translations.settings.portfolios.initialCapital)}
                                                                type="number"
                                                                step="0.01"
                                                                value={editingPortfolio.initial_capital}
                                                                onChange={(e) => setEditingPortfolio({ ...editingPortfolio, initial_capital: e.target.value })}
                                                            />
                                                            <Input
                                                                label={t(translations.settings.portfolios.descriptionLabel)}
                                                                value={editingPortfolio.description}
                                                                onChange={(e) => setEditingPortfolio({ ...editingPortfolio, description: e.target.value })}
                                                            />
                                                        </div>
                                                        <div className="flex gap-3">
                                                            <button
                                                                onClick={() => setEditingPortfolio(null)}
                                                                className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium border border-white/10 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                            >
                                                                {t(translations.settings.portfolios.cancel)}
                                                            </button>
                                                            <button
                                                                onClick={handleUpdatePortfolio}
                                                                className="flex-1 px-4 py-3 bg-primary hover:bg-white text-black font-medium rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                            >
                                                                {t(translations.settings.portfolios.saveChanges)}
                                                            </button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <div className="flex items-start justify-between mb-4">
                                                            <div>
                                                                <h3 className="text-lg font-medium text-white tracking-wide">{portfolio.name}</h3>
                                                                {portfolio.description && (
                                                                    <p className="text-white/50 text-sm mt-1">{portfolio.description}</p>
                                                                )}
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <button
                                                                    onClick={() => setEditingPortfolio({
                                                                        id: portfolio.id,
                                                                        name: portfolio.name,
                                                                        initial_capital: portfolio.initial_capital,
                                                                        description: portfolio.description || ''
                                                                    })}
                                                                    className="p-2 text-white/40 hover:text-primary hover:bg-white/5 rounded-sm transition-all duration-200"
                                                                >
                                                                    <Pencil size={16} strokeWidth={1.5} />
                                                                </button>
                                                                <button
                                                                    onClick={() => setDeleteConfirm(portfolio.id)}
                                                                    className="p-2 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-sm transition-all duration-200"
                                                                >
                                                                    <Trash2 size={16} strokeWidth={1.5} />
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-4 mb-4">
                                                            <div className="bg-surface/50 rounded-sm p-3">
                                                                <p className="text-white/50 text-xs mb-1 tracking-wide">{t(translations.settings.portfolios.initialCapitalLabel)}</p>
                                                                <p className="text-white font-medium">{formatCurrency(portfolio.initial_capital)}</p>
                                                            </div>
                                                            <div className="bg-surface/50 rounded-sm p-3">
                                                                <p className="text-white/50 text-xs mb-1 tracking-wide">{t(translations.settings.portfolios.currentCapital)}</p>
                                                                <p className="text-white font-medium">{formatCurrency(portfolio.current_capital)}</p>
                                                            </div>
                                                            <div className="bg-surface/50 rounded-sm p-3">
                                                                <p className="text-white/50 text-xs mb-1 tracking-wide">{t(translations.settings.portfolios.totalProfit)}</p>
                                                                <p className={`font-medium ${portfolio.total_profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                                    {formatCurrency(portfolio.total_profit)} ({formatPercent((portfolio.total_profit / portfolio.initial_capital) * 100)})
                                                                </p>
                                                            </div>
                                                            <div className="bg-surface/50 rounded-sm p-3">
                                                                <p className="text-white/50 text-xs mb-1 tracking-wide">{t(translations.settings.portfolios.tradeCount)}</p>
                                                                <p className="text-white font-medium">{portfolio.total_trades}</p>
                                                            </div>
                                                        </div>

                                                        {deleteConfirm === portfolio.id && (
                                                            <div className="mt-4 space-y-3">
                                                                <div className="bg-red-500/10 border border-red-500/20 rounded-sm p-4">
                                                                    <div className="flex items-start gap-3">
                                                                        <AlertCircle className="text-red-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                                                        <div className="text-red-300 text-sm">
                                                                            <p className="font-semibold mb-1">{t(translations.settings.portfolios.deleteWarning)}</p>
                                                                            <p className="text-white/70">{t(translations.settings.portfolios.deleteConfirmText)}</p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="flex gap-3">
                                                                    <button
                                                                        onClick={() => setDeleteConfirm(null)}
                                                                        className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium border border-white/10 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                                    >
                                                                        {t(translations.settings.portfolios.cancel)}
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeletePortfolio(portfolio.id)}
                                                                        className="flex-1 px-4 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium border border-red-500/30 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                                    >
                                                                        {t(translations.settings.portfolios.confirmDelete)}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* View Inactive Portfolio Trades Button */}
                                <div className="mt-6 pt-6 border-t border-white/5">
                                    <button
                                        onClick={() => {
                                            onClose();
                                            window.location.href = '/journal?inactive=true';
                                        }}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 font-medium border border-orange-500/30 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                    >
                                        {t(translations.settings.portfolios.viewInactiveTrades)}
                                    </button>
                                </div>
                            </div>
                        )}

                        {activeSection === 'database' && (
                            <div className="space-y-6">
                                {/* Messages */}
                                {message && (
                                    <div className={`p-4 rounded-sm flex items-start gap-3 border ${message.type === 'success'
                                        ? 'bg-green-500/10 border-green-500/20'
                                        : 'bg-red-500/10 border-red-500/20'
                                        }`}>
                                        {message.type === 'success' ? (
                                            <CheckCircle className="text-green-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        ) : (
                                            <AlertCircle className="text-red-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                        )}
                                        <div className="flex-1">
                                            <p className={`text-sm ${message.type === 'success' ? 'text-green-300' : 'text-red-300'}`}>
                                                {message.text}
                                            </p>
                                            {importStats && (
                                                <div className="mt-3 space-y-1 text-xs text-white/50">
                                                    <p>• {t(translations.settings.database.tradesImported)}: {importStats.imported || 0}</p>
                                                    <p>• {t(translations.settings.database.imagesImported)}: {importStats.images_imported || 0}</p>
                                                    <p>• {t(translations.settings.database.portfoliosImported)}: {importStats.portfolios_imported || 0}</p>
                                                    {importStats.user_config && (
                                                        <p className="text-green-400">• {t(translations.settings.database.settingsRestored)}</p>
                                                    )}
                                                    {(importStats.errors?.length > 0 || importStats.errors > 0) && (
                                                        <p className="text-yellow-400">• {t(translations.settings.database.errors)}: {Array.isArray(importStats.errors) ? importStats.errors.length : importStats.errors}</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Export Section */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6 space-y-4">
                                    <div>
                                        <h3 className="text-base font-medium text-white mb-2 tracking-wide">{t(translations.settings.database.exportTitle)}</h3>
                                        <p className="text-white/50 text-sm">
                                            {t(translations.settings.database.exportDesc)}
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleExport}
                                        disabled={exportLoading}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary hover:bg-white text-black font-medium rounded-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm tracking-wide"
                                    >
                                        <Download size={16} strokeWidth={2} />
                                        {exportLoading ? t(translations.settings.database.exporting) : t(translations.settings.database.exportBtn)}
                                    </button>
                                </div>

                                {/* Import Section */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6 space-y-4">
                                    <div>
                                        <h3 className="text-base font-medium text-white mb-2 tracking-wide">{t(translations.settings.database.importTitle)}</h3>
                                        <p className="text-white/50 text-sm">
                                            {t(translations.settings.database.importDesc)}
                                        </p>
                                    </div>
                                    <input
                                        id="import-file-input"
                                        type="file"
                                        accept=".zip"
                                        onChange={handleFileSelected}
                                        className="hidden"
                                    />
                                    <button
                                        onClick={handleImportClick}
                                        disabled={importLoading}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-500/20 hover:bg-green-500/30 text-green-400 font-medium border border-green-500/30 rounded-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm tracking-wide"
                                    >
                                        <Upload size={16} strokeWidth={2} />
                                        {importLoading ? t(translations.settings.database.importing) : t(translations.settings.database.importBtn)}
                                    </button>
                                </div>

                                {/* Clear Database Section */}
                                <div className="bg-surface/30 border border-white/5 rounded-sm p-6 space-y-4">
                                    <div>
                                        <h3 className="text-base font-medium text-white mb-2 tracking-wide">{t(translations.settings.database.clearTitle)}</h3>
                                        <p className="text-white/50 text-sm">
                                            {t(translations.settings.database.clearDesc)}
                                        </p>
                                    </div>

                                    {!showClearConfirm ? (
                                        <button
                                            onClick={() => setShowClearConfirm(true)}
                                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium border border-red-500/30 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                        >
                                            <Trash2 size={16} strokeWidth={2} />
                                            {t(translations.settings.database.clearBtn)}
                                        </button>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="bg-red-500/10 border border-red-500/20 rounded-sm p-4">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle className="text-red-400 flex-shrink-0" size={18} strokeWidth={1.5} />
                                                    <div className="text-red-300 text-sm">
                                                        <p className="font-semibold mb-1">{t(translations.settings.database.clearWarning)}</p>
                                                        <p className="text-white/70">{t(translations.settings.database.clearConfirmText)}</p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex gap-3">
                                                <button
                                                    onClick={() => setShowClearConfirm(false)}
                                                    className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white font-medium border border-white/10 rounded-sm transition-all duration-200 text-sm tracking-wide"
                                                    disabled={clearLoading}
                                                >
                                                    {t(translations.settings.database.clearCancel)}
                                                </button>
                                                <button
                                                    onClick={handleClearDatabase}
                                                    disabled={clearLoading}
                                                    className="flex-1 px-4 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium border border-red-500/30 rounded-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm tracking-wide"
                                                >
                                                    {clearLoading ? t(translations.settings.database.clearing) : t(translations.settings.database.clearConfirm)}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;
