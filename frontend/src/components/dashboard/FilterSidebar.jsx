import React, { useState, useEffect } from 'react';
import { X, DollarSign, Percent, Settings, Calendar, Briefcase } from 'lucide-react';
import { useDisplayMode } from '../../context/DisplayModeContext';
import DatePicker from '../ui/DatePicker';
import { getTodayKyiv, formatDateLocal, getNowKyiv } from '../../utils/timezoneUtils';
import SettingsModal from './SettingsModal';
import { portfolioService } from '../../services/api';

const FilterSidebar = ({ filters, setFilters, onAddTradeClick, activeTab, setActiveTab }) => {
    const { displayMode, toggleDisplayMode } = useDisplayMode();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const types = ['Futures', 'Option'];
    const styles = ['Swing', 'Intraday', 'Smart Idea'];
    const [showCustomDates, setShowCustomDates] = useState(false);
    const [activePreset, setActivePreset] = useState('all');
    const [portfolios, setPortfolios] = useState([]);

    // Fetch portfolios on mount
    useEffect(() => {
        const fetchPortfolios = async () => {
            try {
                const response = await portfolioService.getAll();
                setPortfolios(response.data.filter(p => p.is_active));
            } catch (error) {
                console.error('Failed to fetch portfolios:', error);
            }
        };
        fetchPortfolios();
    }, []);

    // Функції для розрахунку пресетів
    const getDatePresets = () => {
        // Використовуємо київський час для всіх розрахунків
        const today = getNowKyiv();
        const year = today.getFullYear();
        const month = today.getMonth();
        const date = today.getDate();
        const day = today.getDay(); // 0 = Sunday, 1 = Monday, etc.

        // Понеділок поточного тижня
        const monday = new Date(today);
        const diff = day === 0 ? -6 : 1 - day; // якщо неділя, то -6, інакше 1 - day
        monday.setDate(date + diff);

        // Початок місяця - обов'язково перше число ПОТОЧНОГО місяця
        const monthStart = new Date(year, month, 1);

        // Початок кварталу (Q1: Jan-Mar, Q2: Apr-Jun, Q3: Jul-Sep, Q4: Oct-Dec)
        const quarter = Math.floor(month / 3);
        const quarterStart = new Date(year, quarter * 3, 1);

        // Початок року
        const yearStart = new Date(year, 0, 1);

        return {
            week: formatDateLocal(monday),
            month: formatDateLocal(monthStart),
            quarter: formatDateLocal(quarterStart),
            year: formatDateLocal(yearStart),
            today: getTodayKyiv()
        };
    };

    const applyDatePreset = (preset) => {
        if (preset === 'all') {
            clearDateFilter();
            setActivePreset('all');
            return;
        }
        const presets = getDatePresets();

        // Для пресетів встановлюємо date_from та date_to (сьогодні)
        // Це гарантує, що ми фільтруємо тільки від початку періоду до сьогодні
        setFilters(prev => ({
            ...prev,
            date_from: presets[preset],
            date_to: presets.today
        }));
        setActivePreset(preset);
        setShowCustomDates(false);
    };

    const clearDateFilter = () => {
        setFilters(prev => {
            const { date_from, date_to, ...rest } = prev;
            return rest;
        });
        setActivePreset('all');
        setShowCustomDates(false);
    };

    const toggleFilter = (category, value) => {
        setFilters(prev => {
            const current = prev[category] || [];
            const isSelected = current.includes(value);

            return {
                ...prev,
                [category]: isSelected
                    ? current.filter(v => v !== value)
                    : [...current, value]
            };
        });
    };

    const isSelected = (category, value) => {
        return filters[category]?.includes(value) || false;
    };

    const isAllPortfoliosSelected = () => {
        return !filters.portfolio_id || filters.portfolio_id.length === 0;
    };

    const handleAllPortfoliosClick = () => {
        setFilters(prev => {
            const { portfolio_id, ...rest } = prev;
            return rest;
        });
    };

    const clearFilters = () => {
        setFilters({});
        setShowCustomDates(false);
    };

    const hasActiveFilters = (Object.keys(filters).length > 0 &&
        Object.values(filters).some(val =>
            Array.isArray(val) ? val.length > 0 : val !== undefined && val !== ''
        ));

    return (
        <div className="w-72 bg-surface border-l border-border flex flex-col h-full z-40 relative shadow-2xl">
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                {/* Display Mode Toggle + Settings */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 bg-surface-highlight/30 p-1 rounded-sm border border-border">
                        <button
                            onClick={toggleDisplayMode}
                            className={`flex items-center gap-1 px-2 py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all duration-200 ${displayMode === 'currency'
                                ? 'bg-primary text-black'
                                : 'bg-transparent text-text-secondary hover:text-text-primary'
                                }`}
                        >
                            <DollarSign size={10} />
                        </button>
                        <button
                            onClick={toggleDisplayMode}
                            className={`flex items-center gap-1 px-2 py-1.5 rounded-sm text-[9px] font-bold uppercase tracking-wider transition-all duration-200 ${displayMode === 'percentage'
                                ? 'bg-primary text-black'
                                : 'bg-transparent text-text-secondary hover:text-text-primary'
                                }`}
                        >
                            <Percent size={10} />
                        </button>
                    </div>
                    <button
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex items-center justify-center p-2 rounded-sm bg-surface-highlight/30 border border-border text-text-secondary hover:text-text-primary hover:bg-surface-highlight/50 transition-all duration-200"
                        title="Settings"
                    >
                        <Settings size={14} />
                    </button>
                </div>

                {/* Tab Navigation */}
                <div className="space-y-2">
                    <button
                        onClick={() => setActiveTab('live')}
                        className={`w-full px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-sm transition-all duration-200 ${activeTab === 'live'
                            ? 'bg-primary/10 text-primary border border-primary/30'
                            : 'bg-surface-highlight/30 text-text-muted hover:text-text-primary hover:bg-surface-highlight/50 border border-transparent'
                            }`}
                    >
                        Live
                    </button>
                    <button
                        onClick={() => setActiveTab('main')}
                        className={`w-full px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-sm transition-all duration-200 ${activeTab === 'main'
                            ? 'bg-primary/10 text-primary border border-primary/30'
                            : 'bg-surface-highlight/30 text-text-muted hover:text-text-primary hover:bg-surface-highlight/50 border border-transparent'
                            }`}
                    >
                        Metrics
                    </button>
                    <button
                        onClick={() => setActiveTab('trades')}
                        className={`w-full px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-sm transition-all duration-200 ${activeTab === 'trades'
                            ? 'bg-primary/10 text-primary border border-primary/30'
                            : 'bg-surface-highlight/30 text-text-muted hover:text-text-primary hover:bg-surface-highlight/50 border border-transparent'
                            }`}
                    >
                        Trades
                    </button>
                </div>

                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-border">
                    <h3 className="text-xs font-bold text-text-muted uppercase tracking-widest">
                        Filters
                    </h3>
                    {hasActiveFilters && (
                        <button
                            onClick={clearFilters}
                            className="text-[10px] text-text-secondary hover:text-text-primary transition-colors uppercase tracking-wider font-bold"
                        >
                            Reset
                        </button>
                    )}
                </div>

                {/* Portfolio Filter */}
                {portfolios.length > 0 && (
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-text-muted tracking-widest uppercase flex items-center gap-2">
                            <Briefcase size={12} />
                            Portfolio
                        </label>
                        <div className="flex flex-col gap-2">
                            <button
                                onClick={handleAllPortfoliosClick}
                                className={`
                                    px-2 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider transition-all duration-200 border text-left
                                    ${isAllPortfoliosSelected()
                                        ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                        : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                    }
                                `}
                            >
                                ALL
                            </button>
                            {portfolios.map(portfolio => (
                                <button
                                    key={portfolio.id}
                                    onClick={() => toggleFilter('portfolio_id', portfolio.id)}
                                    className={`
                                        px-2 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider transition-all duration-200 border text-left
                                        ${isSelected('portfolio_id', portfolio.id)
                                            ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                            : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                        }
                                    `}
                                >
                                    {portfolio.name}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Type & Class Filters - Table Layout */}
                <div className="grid grid-cols-2 gap-3">
                    {/* Type Column */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-text-muted tracking-widest uppercase block">
                            Type
                        </label>
                        <div className="flex flex-col gap-2">
                            {types.map(type => (
                                <button
                                    key={type}
                                    onClick={() => toggleFilter('type', type)}
                                    className={`
                                        px-2 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider transition-all duration-200 border
                                        ${isSelected('type', type)
                                            ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                            : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                        }
                                    `}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Class Column */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-text-muted tracking-widest uppercase block">
                            Class
                        </label>
                        <div className="flex flex-col gap-2">
                            {styles.map(style => (
                                <button
                                    key={style}
                                    onClick={() => toggleFilter('style', style)}
                                    className={`
                                        px-2 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider transition-all duration-200 border
                                        ${isSelected('style', style)
                                            ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                            : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                        }
                                    `}
                                >
                                    {style}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Date Range Filter */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-text-muted tracking-widest uppercase block">
                            Date Range
                        </label>
                        {(filters.date_from || filters.date_to) && (
                            <button
                                onClick={clearDateFilter}
                                className="text-[10px] text-text-secondary hover:text-text-primary transition-colors uppercase tracking-wider font-bold"
                            >
                                Clear
                            </button>
                        )}
                    </div>

                    {/* Presets */}
                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={() => applyDatePreset('week')}
                            className={`px-3 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-all duration-200 border ${activePreset === 'week'
                                ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                }`}
                        >
                            Week
                        </button>
                        <button
                            onClick={() => applyDatePreset('month')}
                            className={`px-3 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-all duration-200 border ${activePreset === 'month'
                                ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                }`}
                        >
                            Month
                        </button>
                        <button
                            onClick={() => applyDatePreset('quarter')}
                            className={`px-3 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-all duration-200 border ${activePreset === 'quarter'
                                ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                }`}
                        >
                            Quarter
                        </button>
                        <button
                            onClick={() => applyDatePreset('year')}
                            className={`px-3 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-all duration-200 border ${activePreset === 'year'
                                ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                }`}
                        >
                            Year
                        </button>
                        <button
                            onClick={() => applyDatePreset('all')}
                            className={`px-3 py-1.5 rounded-sm text-[11px] font-bold uppercase tracking-wider transition-all duration-200 border ${activePreset === 'all'
                                ? 'bg-text-primary text-black border-text-primary hover:bg-white/90'
                                : 'bg-transparent text-text-secondary border-border hover:border-text-secondary hover:text-text-primary'
                                }`}
                        >
                            All Time
                        </button>
                    </div>

                    {/* Custom Range Toggle */}
                    <button
                        onClick={() => setShowCustomDates(!showCustomDates)}
                        className="flex items-center gap-2 text-[11px] text-text-secondary hover:text-text-primary transition-colors uppercase tracking-wider font-bold"
                    >
                        <Calendar size={12} />
                        <span>Custom Range</span>
                    </button>

                    {/* Custom Date Inputs */}
                    {showCustomDates && (
                        <div className="space-y-4 pt-2">
                            <DatePicker
                                label="From"
                                value={filters.date_from || ''}
                                onChange={(date) => {
                                    setFilters(prev => ({ ...prev, date_from: date }));
                                    setActivePreset(null);
                                }}
                                placeholder="Select start date"
                            />
                            <DatePicker
                                label="To"
                                value={filters.date_to || ''}
                                onChange={(date) => {
                                    setFilters(prev => ({ ...prev, date_to: date }));
                                    setActivePreset(null);
                                }}
                                placeholder="Select end date"
                            />
                        </div>
                    )}
                </div>
            </div>

            <div className="p-4 border-t border-border bg-surface-highlight/30">
                <button
                    onClick={onAddTradeClick}
                    className="w-full py-3 bg-primary text-black font-bold uppercase tracking-widest text-xs hover:bg-white transition-all duration-300"
                >
                    + New Entry
                </button>
            </div>

            <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
            />
        </div>
    );
};

export default FilterSidebar;
