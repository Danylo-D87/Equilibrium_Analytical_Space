import React from 'react';

export const Card = ({ children, className = '', variant = 'default', ...props }) => {
    const baseClasses = "rounded-sm transition-all duration-300";
    const variants = {
        default: "bg-surface border border-border",
        glass: "bg-surface/80 border border-border/50 backdrop-blur-sm",
        outlined: "bg-transparent border border-border"
    };

    return (
        <div className={`${baseClasses} ${variants[variant]} ${className}`} {...props}>
            {children}
        </div>
    );
};

export const CardHeader = ({ children, className = '' }) => {
    return (
        <div className={`p-6 pb-4 border-b border-border/50 flex flex-col gap-1 ${className}`}>
            {children}
        </div>
    );
};

export const CardTitle = ({ children, className = '' }) => {
    return (
        <h3 className={`text-sm font-medium uppercase tracking-widest text-text-primary ${className}`}>
            {children}
        </h3>
    );
};

export const CardContent = ({ children, className = '' }) => {
    return (
        <div className={`p-6 ${className}`}>
            {children}
        </div>
    );
};
