import React from 'react';

export const Input = ({ label, error, className = '', ...props }) => {
    return (
        <div className={`space-y-2 ${className}`}>
            {label && (
                <label className="block text-[10px] font-medium uppercase tracking-[0.15em] text-text-secondary pl-1">
                    {label}
                </label>
            )}
            <input
                className={`
                    w-full bg-surface-hover/60 border rounded-md px-4 py-3 text-sm font-medium tracking-wide text-text-primary transition-all duration-300 outline-none
                    placeholder:text-text-muted/70 placeholder:font-light
                    ${error
                        ? 'border-destructive/50 focus:border-destructive focus:ring-1 focus:ring-destructive/20'
                        : 'border-border/50 focus:border-primary/50 focus:bg-surface-highlight focus:ring-1 focus:ring-primary/10 hover:border-border'}
                `}
                {...props}
            />
            {error && (
                <p className="text-[10px] text-destructive pl-1">{error}</p>
            )}
        </div>
    );
};
