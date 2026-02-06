import React from 'react';

const variants = {
    neutral: 'bg-surface-highlight text-text-secondary border border-border',
    success: 'bg-success/10 text-success-fg border border-success/20',
    warning: 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20',
    danger: 'bg-destructive/10 text-destructive-fg border border-destructive/20',
    outline: 'bg-transparent text-text-primary border border-text-secondary'
};

export const Badge = ({ children, variant = 'neutral', className = '' }) => {
    return (
        <span className={`
      inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] uppercase tracking-wider font-medium
      ${variants[variant]}
      ${className}
    `}>
            {children}
        </span>
    );
};
