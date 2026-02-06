import React from 'react';

const variants = {
    primary: 'bg-primary text-primary-foreground border border-transparent shadow-none hover:bg-white hover:text-black hover:border-white',
    secondary: 'bg-transparent border border-border text-text-primary hover:border-text-primary hover:bg-surface-hover',
    danger: 'bg-destructive-bg text-destructive-fg border border-destructive/20 hover:bg-destructive-bg/80',
    ghost: 'bg-transparent text-text-secondary hover:text-text-primary hover:bg-surface-hover',
    glass: 'bg-white/5 border border-white/10 text-text-primary hover:bg-white/10 backdrop-blur-sm'
};

const sizes = {
    xs: 'px-3 py-1 text-xs',
    sm: 'px-4 py-1.5 text-xs tracking-wide uppercase',
    md: 'px-6 py-2.5 text-sm tracking-wide',
    lg: 'px-8 py-3 text-sm tracking-wide'
};

export const Button = ({
    children,
    variant = 'primary',
    size = 'md',
    className = '',
    onClick,
    disabled = false,
    type = 'button'
}) => {
    return (
        <button
            type={type}
            disabled={disabled}
            onClick={onClick}
            className={`
        inline-flex items-center justify-center rounded-sm font-medium transition-all duration-300
        disabled:opacity-50 disabled:cursor-not-allowed
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
        >
            {children}
        </button>
    );
};
