import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

const Select = ({ value, onChange, options = [], placeholder = "Select option", label }) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Normalize options to { value, label } format
    const normalizedOptions = options.map(opt =>
        typeof opt === 'object' && opt !== null
            ? { value: opt.value, label: opt.label || opt.value }
            : { value: opt, label: opt }
    );

    // Get display label for current value
    const getDisplayLabel = () => {
        const found = normalizedOptions.find(opt => opt.value === value);
        return found ? found.label : value;
    };

    const handleSelect = (optionValue) => {
        onChange(optionValue);
        setIsOpen(false);
    };

    return (
        <div className="relative font-sans" ref={containerRef}>
            {label && (
                <label className="block text-sm text-text-muted mb-2 font-medium">{label}</label>
            )}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className={`
                    w-full bg-surface-hover/60 border rounded-md px-4 py-3 flex items-center justify-between cursor-pointer transition-all duration-200
                    ${isOpen
                        ? 'border-primary/50 bg-surface-highlight ring-1 ring-primary/10 text-text-primary'
                        : 'border-border/50 text-text-muted hover:border-border hover:bg-surface-highlight/50 hover:text-text-primary'}
                `}
            >
                <span className={`block truncate text-sm font-medium tracking-wide ${!value ? 'text-text-muted/70 font-light' : 'text-text-primary'}`}>
                    {value ? getDisplayLabel() : placeholder}
                </span>
                <ChevronDown
                    size={14}
                    className={`transition-transform duration-300 text-text-muted ${isOpen ? 'rotate-180 text-primary' : ''}`}
                />
            </div>

            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#121212]/95 backdrop-blur-xl border border-border/50 rounded-md shadow-2xl max-h-60 overflow-auto animate-in fade-in zoom-in-95 duration-200">
                    <div className="p-1">
                        {normalizedOptions.map((option) => (
                            <div
                                key={option.value}
                                onClick={() => handleSelect(option.value)}
                                className={`
                                    flex items-center justify-between px-3 py-2.5 cursor-pointer text-sm rounded-sm transition-all duration-200
                                    ${option.value === value
                                        ? 'bg-primary/10 text-primary font-medium'
                                        : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'}
                                `}
                            >
                                <span className="tracking-wide">{option.label}</span>
                                {option.value === value && <Check size={14} className="text-primary" />}
                            </div>
                        ))}
                    </div>
                    {normalizedOptions.length === 0 && (
                        <div className="px-4 py-3 text-text-muted text-sm text-center">No options available</div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Select;
