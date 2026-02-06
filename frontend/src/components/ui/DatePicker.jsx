import React, { useState, useRef, useEffect } from 'react';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const DatePicker = ({ value, onChange, placeholder = "Select date", label }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const containerRef = useRef(null);

    useEffect(() => {
        if (value) {
            setCurrentMonth(new Date(value));
        }
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

    const handleDateClick = (date) => {
        onChange(format(date, 'yyyy-MM-dd'));
        setIsOpen(false);
    };

    const renderHeader = () => {
        return (
            <div className="flex items-center justify-between py-3 px-2 border-b border-white/5 mb-2">
                <button type="button" onClick={prevMonth} className="p-1 hover:bg-white/5 hover:text-text-primary rounded-md text-text-secondary transition-colors">
                    <ChevronLeft size={16} />
                </button>
                <div className="text-sm font-medium text-text-primary tracking-wide">
                    {format(currentMonth, 'MMMM yyyy')}
                </div>
                <button type="button" onClick={nextMonth} className="p-1 hover:bg-white/5 hover:text-text-primary rounded-md text-text-secondary transition-colors">
                    <ChevronRight size={16} />
                </button>
            </div>
        );
    };

    const renderDays = () => {
        const dateFormat = "EEEEE";
        const days = [];
        let startDate = startOfWeek(currentMonth, { weekStartsOn: 1 });

        for (let i = 0; i < 7; i++) {
            days.push(
                <div key={i} className="text-[10px] uppercase font-bold text-text-muted/50 text-center py-2 tracking-wider">
                    {format(new Date(startDate.setDate(startDate.getDate() + i)), dateFormat)}
                </div>
            );
        }
        return <div className="grid grid-cols-7 mb-1">{days}</div>;
    };

    const renderCells = () => {
        const monthStart = startOfMonth(currentMonth);
        const monthEnd = endOfMonth(monthStart);
        const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
        const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

        const days = eachDayOfInterval({ start: startDate, end: endDate });

        return (
            <div className="grid grid-cols-7 gap-1 bg-transparent">
                {days.map((day, idx) => {
                    const isSelected = value ? isSameDay(day, new Date(value)) : false;
                    const isCurrentMonth = isSameMonth(day, monthStart);

                    return (
                        <div
                            key={day.toString()}
                            onClick={() => handleDateClick(day)}
                            className={`
                                h-8 w-8 mx-auto flex items-center justify-center text-xs cursor-pointer transition-all duration-200 rounded-full
                                ${!isCurrentMonth ? 'text-text-muted/10 pointer-events-none' : ''}
                                ${isSelected
                                    ? 'bg-primary text-black font-bold shadow-lg shadow-primary/20 scale-110'
                                    : isCurrentMonth
                                        ? 'text-text-secondary hover:bg-white/10 hover:text-text-primary'
                                        : ''}
                                ${isToday(day) && !isSelected ? 'text-primary font-semibold ring-1 ring-primary/30' : ''}
                            `}
                        >
                            {format(day, 'd')}
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="space-y-2" ref={containerRef}>
            {label && (
                <label className="block text-[10px] font-medium uppercase tracking-[0.15em] text-text-secondary pl-1">
                    {label}
                </label>
            )}
            <div className="relative font-sans">
                <div
                    onClick={() => setIsOpen(!isOpen)}
                    className={`
                        w-full bg-surface-hover/60 border rounded-md px-4 py-3 cursor-pointer transition-all duration-300
                        ${isOpen
                            ? 'border-primary/50 bg-surface-highlight ring-1 ring-primary/10 text-text-primary'
                            : 'border-border/50 text-text-muted hover:border-border hover:bg-surface-highlight/50 hover:text-text-primary'}
                    `}
                >
                    <span className={`block truncate text-sm font-medium tracking-wide ${!value ? 'text-text-muted/70 font-light' : 'text-text-primary'}`}>
                        {value || placeholder}
                    </span>
                </div>

                {isOpen && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 bg-[#121212]/95 backdrop-blur-xl border border-border/50 rounded-md shadow-2xl p-4 w-[260px] animate-in fade-in zoom-in-95 duration-200">
                        {renderHeader()}
                        {renderDays()}
                        {renderCells()}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DatePicker;
