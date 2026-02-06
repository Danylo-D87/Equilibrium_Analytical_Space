import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Plus } from 'lucide-react';

const PairSelector = ({ value, onChange, existingPairs = [], label, placeholder = "Select or add pair" }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [inputValue, setInputValue] = useState(value || '');
    const [filteredPairs, setFilteredPairs] = useState(existingPairs);
    const containerRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        setInputValue(value || '');
    }, [value]);

    useEffect(() => {
        if (inputValue) {
            const filtered = existingPairs.filter(pair =>
                pair.toLowerCase().includes(inputValue.toLowerCase())
            );
            setFilteredPairs(filtered);
        } else {
            setFilteredPairs(existingPairs);
        }
    }, [inputValue, existingPairs]);

    const handleInputChange = (e) => {
        const newValue = e.target.value.toUpperCase();
        setInputValue(newValue);
        onChange(newValue);
        if (!isOpen) setIsOpen(true);
    };

    const handleSelect = (pair) => {
        setInputValue(pair);
        onChange(pair);
        setIsOpen(false);
    };

    const handleInputFocus = () => {
        setIsOpen(true);
    };

    const showDropdown = isOpen && (filteredPairs.length > 0 || inputValue);

    return (
        <div className="space-y-2" ref={containerRef}>
            {label && (
                <label className="block text-[10px] font-medium uppercase tracking-[0.15em] text-text-secondary pl-1">
                    {label}
                </label>
            )}
            <div className="relative font-sans">
                <div className="relative">
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={handleInputChange}
                        onFocus={handleInputFocus}
                        placeholder={placeholder}
                        className="w-full bg-surface-hover/50 border border-border/50 rounded-md px-4 py-3 pr-10 text-sm font-medium tracking-wide text-text-primary transition-all duration-300 outline-none placeholder:text-text-muted/70 placeholder:font-light hover:border-border hover:bg-surface-highlight/50 focus:border-primary/50 focus:bg-surface-highlight focus:ring-1 focus:ring-primary/10"
                    />
                    <button
                        type="button"
                        onClick={() => setIsOpen(!isOpen)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
                    >
                        <ChevronDown
                            size={14}
                            className={`transition-transform duration-300 ${isOpen ? 'rotate-180 text-primary' : ''}`}
                        />
                    </button>
                </div>

                {showDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#121212]/95 backdrop-blur-xl border border-border/50 rounded-md shadow-2xl max-h-60 overflow-auto animate-in fade-in zoom-in-95 duration-200">
                        <div className="p-1">
                            {filteredPairs.length > 0 && (
                                <>
                                    {filteredPairs.map((pair) => (
                                        <div
                                            key={pair}
                                            onClick={() => handleSelect(pair)}
                                            className={`flex items-center justify-between px-3 py-2.5 cursor-pointer text-sm rounded-sm transition-all duration-200 ${value === pair
                                                ? 'bg-primary/10 text-primary font-medium'
                                                : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
                                                }`}
                                        >
                                            <span className="tracking-wide">{pair}</span>
                                        </div>
                                    ))}
                                </>
                            )}

                            {inputValue && !existingPairs.includes(inputValue) && (
                                <div
                                    onClick={() => handleSelect(inputValue)}
                                    className="flex items-center gap-2 px-3 py-2.5 cursor-pointer text-sm rounded-sm transition-all duration-200 text-primary hover:bg-primary/10 border-t border-white/5"
                                >
                                    <Plus size={14} />
                                    <span className="tracking-wide">Add "{inputValue}"</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PairSelector;
